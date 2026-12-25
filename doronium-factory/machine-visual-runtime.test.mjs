import test from "node:test";
import assert from "node:assert/strict";
import { resolveMachineVisualProfile, sampleMachineVisual } from "./machine-visual-runtime.js";

test("running production machines show green status and full motion", () => {
  const profile = resolveMachineVisualProfile({ status: "RUNNING", condition: 100 });
  assert.equal(profile.state, "running");
  assert.equal(profile.indicator, "green");
  assert.equal(profile.segment, 0);
  assert.equal(profile.motionMultiplier, 1);
});

test("brownout and cooling states visibly warn while reducing machine motion", () => {
  const brownout = resolveMachineVisualProfile({ status: "BROWNOUT_RUNNING" });
  const cooling = resolveMachineVisualProfile({ status: "COOLING" });
  assert.equal(brownout.state, "warning");
  assert.equal(brownout.indicator, "amber");
  assert.ok(brownout.motionMultiplier > 0 && brownout.motionMultiplier < 1);
  assert.equal(cooling.state, "warning");
  assert.equal(cooling.motionMultiplier, 0.2);
});

test("waiting states stop mechanical motion and keep a clear amber indicator", () => {
  for (const status of ["WAITING_INPUT", "NO_INPUT", "PAUSED_OUTPUT", "PAUSED_INPUT", "PAUSED_CONTROL"]) {
    const profile = resolveMachineVisualProfile({ status });
    assert.equal(profile.state, "waiting", status);
    assert.equal(profile.indicator, "amber", status);
    assert.equal(profile.motionMultiplier, 0, status);
  }
});

test("power faults, machine failures and process errors show red and stop motion", () => {
  for (const status of ["PAUSED_POWER", "PAUSED_FAILURE", "BROKEN", "ERROR", "QUALITY_REJECTED"]) {
    const profile = resolveMachineVisualProfile({ status });
    assert.equal(profile.state, "fault", status);
    assert.equal(profile.indicator, "red", status);
    assert.equal(profile.motionMultiplier, 0, status);
  }
});

test("low machine condition creates a warning without modifying authoritative data", () => {
  const machine = { status: "RUNNING", condition: 18, progress: 3.5 };
  const before = structuredClone(machine);
  const profile = resolveMachineVisualProfile(machine);
  assert.equal(profile.state, "warning");
  assert.equal(profile.indicator, "amber");
  assert.deepEqual(machine, before);
});

test("unknown or idle states resolve safely to a stationary blue presentation", () => {
  for (const status of ["IDLE", "DEPLETED", "NOT_A_REAL_STATUS"]) {
    const profile = resolveMachineVisualProfile({ status });
    assert.equal(profile.state, "idle", status);
    assert.equal(profile.indicator, "blue", status);
    assert.equal(profile.motionMultiplier, 0.035, status);
  }
});

test("visual samples remain deterministic, bounded and finite", () => {
  const profile = resolveMachineVisualProfile({ status: "RUNNING" });
  const a = sampleMachineVisual(profile, 2.5);
  const b = sampleMachineVisual(profile, 2.5);
  assert.deepEqual(a, b);
  assert.ok(a.indicatorScale >= 1 && a.indicatorScale <= 1.12);
  assert.ok(a.glowOpacity >= 0.04 && a.glowOpacity <= 0.95);
  assert.equal(a.motionMultiplier, 1);
  assert.ok(Number.isFinite(sampleMachineVisual(profile, NaN).glowOpacity));
});
