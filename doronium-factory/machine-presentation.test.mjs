import test from "node:test";
import assert from "node:assert/strict";
import { getMachineSignalIntensity, resolveMachinePresentation } from "./machine-presentation.js";

test("normal production is green and remains an operating machine", () => {
  const state = resolveMachinePresentation({ status: "RUNNING", condition: 96 });
  assert.equal(state.signal, "running");
  assert.equal(state.label, "가동 중");
  assert.equal(state.operating, true);
});

test("brownout production stays operational but reports a warning", () => {
  const state = resolveMachinePresentation({ status: "BROWNOUT_RUNNING", condition: 90 });
  assert.equal(state.signal, "warning");
  assert.equal(state.operating, true);
});

test("measured low power produces a warning without changing the input", () => {
  const input = { status: "RUNNING", condition: 88, requiresPower: true, powerRatio: 0.72 };
  const before = { ...input };
  const state = resolveMachinePresentation(input);
  assert.equal(state.signal, "warning");
  assert.equal(state.label, "저전력 가동");
  assert.match(state.detail, /72%/);
  assert.deepEqual(input, before);
});

test("low condition warns, while zero condition faults", () => {
  assert.equal(resolveMachinePresentation({ status: "RUNNING", condition: 24 }).signal, "warning");
  const broken = resolveMachinePresentation({ status: "IDLE", condition: 0 });
  assert.equal(broken.signal, "fault");
  assert.equal(broken.operating, false);
});

test("failure and blocked statuses map to fault or warning signals", () => {
  assert.equal(resolveMachinePresentation({ status: "PAUSED_FAILURE" }).signal, "fault");
  assert.equal(resolveMachinePresentation({ status: "ERROR" }).signal, "fault");
  assert.equal(resolveMachinePresentation({ status: "WAITING_INPUT" }).signal, "warning");
  assert.equal(resolveMachinePresentation({ status: "PAUSED_OUTPUT" }).signal, "warning");
});

test("fluid-network error statuses are not presented as idle", () => {
  assert.equal(resolveMachinePresentation({ status: "PIPE_REQUIRED" }).signal, "warning");
  assert.equal(resolveMachinePresentation({ status: "UNKNOWN_TANK_FLUID" }).signal, "warning");
  assert.equal(resolveMachinePresentation({ status: "MIXED_FLUID" }).signal, "fault");
});

test("warehouse stored, capacity and ledger error states have distinct signals", () => {
  const stored = resolveMachinePresentation({ status: "STORED" });
  const full = resolveMachinePresentation({ status: "STORAGE_FULL" });
  const error = resolveMachinePresentation({ status: "STORAGE_ERROR" });
  assert.equal(stored.signal, "complete");
  assert.equal(stored.label, "보관 완료");
  assert.equal(full.signal, "warning");
  assert.equal(error.signal, "fault");
});

test("completed states use a steady green completion signal", () => {
  assert.equal(resolveMachinePresentation({ status: "QUALITY_PASS" }).signal, "complete");
  assert.equal(resolveMachinePresentation({ status: "SHIPPED" }).signal, "complete");
});

test("unknown statuses safely fall back to idle without claiming operation", () => {
  const state = resolveMachinePresentation({ status: "FUTURE_STATUS" });
  assert.equal(state.signal, "idle");
  assert.equal(state.operating, false);
});

test("signal intensities remain bounded and reduced motion is steady", () => {
  for (const signal of ["running", "warning", "fault", "complete", "idle"]) {
    for (const seconds of [-12, 0, 1.25, 100000]) {
      const intensity = getMachineSignalIntensity(signal, seconds, false);
      assert.ok(intensity >= 0 && intensity <= 1);
    }
    assert.equal(
      getMachineSignalIntensity(signal, 1, true),
      getMachineSignalIntensity(signal, 999, true)
    );
  }
});


test("maintenance, ready-to-commit and maintenance error states are explicit",()=>{
 const maintenance=resolveMachinePresentation({status:"MAINTENANCE",condition:35});
 const ready=resolveMachinePresentation({status:"MAINTENANCE_READY",condition:35});
 const error=resolveMachinePresentation({status:"MAINTENANCE_ERROR",condition:35});
 assert.equal(maintenance.signal,"warning");
 assert.match(maintenance.label,/정비 진행/);
 assert.equal(ready.signal,"warning");
 assert.match(ready.label,/정비 마무리/);
 assert.equal(error.signal,"fault");
 assert.match(error.label,/정비 오류/);
 assert.equal(maintenance.operating,false);
});
