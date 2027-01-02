import test from "node:test";
import assert from "node:assert/strict";
import { SIMULATION_STEP_SECONDS, TICK_STAGE_ORDER, TICK_STAGE_CONTRACTS, runCanonicalTick } from "./simulation-core.js";
import { canonicalSerializeSimulationState, hashSimulationState, replaySimulation } from "./simulation-determinism.js";

const handlersFor = () => Object.fromEntries(TICK_STAGE_ORDER.map(stage => [stage, context => {
  context.state.stageCounts ||= {};
  context.state.stageCounts[stage] = (context.state.stageCounts[stage] || 0) + 1;
  if (stage === "PRODUCTION_PROGRESS") context.state.output = (context.state.output || 0) + Number(context.input?.produce || 0);
}]));

test("canonical state serialization sorts object keys but preserves array order", () => {
  assert.equal(canonicalSerializeSimulationState({ z: 1, a: { y: 2, x: 3 } }), '{"a":{"x":3,"y":2},"z":1}');
  assert.notEqual(hashSimulationState({ queue: [1, 2] }), hashSimulationState({ queue: [2, 1] }));
});

test("state hashing is stable across insertion order and sensitive to simulation changes", () => {
  const a = { tick: 4, inventory: { iron: 2, coal: 1 }, runtime: { failureRngState: 42 } };
  const b = { runtime: { failureRngState: 42 }, inventory: { coal: 1, iron: 2 }, tick: 4 };
  assert.equal(hashSimulationState(a), hashSimulationState(b));
  b.inventory.iron = 3;
  assert.notEqual(hashSimulationState(a), hashSimulationState(b));
});

test("canonical serializer rejects cycles and non-plain objects instead of hashing ambiguously", () => {
  const cyclic = {}; cyclic.self = cyclic;
  assert.throws(() => canonicalSerializeSimulationState(cyclic), /SIMULATION_STATE_CYCLE/);
  assert.throws(() => canonicalSerializeSimulationState({ when: new Date(0) }), /SIMULATION_STATE_MUST_USE_PLAIN_OBJECTS/);
});

test("strict tick mode preflights every stage before mutating state", () => {
  const state = { tick: 0, runtime: {} };
  const context = { state, dt: SIMULATION_STEP_SECONDS };
  assert.throws(
    () => runCanonicalTick(context, { STATE_READ: () => { state.tick++; } }, { requireAllHandlers: true }),
    error => error.code === "TICK_STAGE_HANDLERS_MISSING" && error.missingStages.length === TICK_STAGE_ORDER.length - 1
  );
  assert.equal(state.tick, 0);
  assert.equal(context.stageResults.length, 0);
});

test("tick coverage reports unhandled stages instead of silently counting them as executed", () => {
  const state = { tick: 3, runtime: {} };
  const context = { state, dt: SIMULATION_STEP_SECONDS };
  runCanonicalTick(context, { STATE_READ: () => { state.tick++; } });
  assert.equal(context.stageResults[0].status, "executed");
  assert.equal(context.stageResults[1].status, "unhandled");
  assert.equal(context.unhandledStages.length, TICK_STAGE_ORDER.length - 1);
  assert.equal(Object.keys(TICK_STAGE_CONTRACTS).length, TICK_STAGE_ORDER.length);
});

test("failed stage is identified and later stages are not executed", () => {
  const state = { tick: 0, runtime: {} };
  const context = { state, dt: SIMULATION_STEP_SECONDS };
  const handlers = handlersFor();
  handlers.QUALITY = () => { throw new Error("fixture failure"); };
  assert.throws(() => runCanonicalTick(context, handlers), /fixture failure/);
  assert.equal(context.failedStage, "QUALITY");
  assert.equal(context.stageResults.at(-1).status, "failed");
  assert.equal(context.stageResults.length, TICK_STAGE_ORDER.indexOf("QUALITY") + 1);
});

test("identical command streams produce identical per-tick replay hashes", () => {
  const initialState = { tick: 0, output: 0, runtime: { failureRngState: 12345 }, stageCounts: {} };
  const steps = [
    { command: { produce: 2 } }, { command: { produce: 1 } },
    { command: { produce: 4 } }, { command: { produce: 0 } }
  ];
  const options = {
    initialState, steps,
    applyCommand(state) { state.tick++; },
    createHandlers: handlersFor
  };
  const first = replaySimulation(options);
  const second = replaySimulation(options);
  assert.deepEqual(first.hashes, second.hashes);
  assert.equal(first.finalHash, second.finalHash);
  assert.equal(first.state.output, 7);
  assert.equal(first.hashes.length, steps.length);
});

test("replay rejects invalid deltas and missing deterministic stage handlers", () => {
  const base = { initialState: { tick: 0 }, steps: [{ dt: 0 }], createHandlers: handlersFor };
  assert.throws(() => replaySimulation(base), /REPLAY_STEP_DELTA_INVALID/);
  assert.throws(() => replaySimulation({
    initialState: { tick: 0 }, steps: [{}], createHandlers: () => ({ STATE_READ() {} })
  }), error => error.code === "TICK_STAGE_HANDLERS_MISSING");
});


test("explicit stage delegation satisfies strict live-tick coverage only when its target handler exists", () => {
  const state = { tick: 0, runtime: {} };
  const context = { state, dt: SIMULATION_STEP_SECONDS };
  const handlers = Object.fromEntries(TICK_STAGE_ORDER.filter(stage => stage !== "QUALITY").map(stage => [stage, () => {}]));
  const delegations = { QUALITY: "PRODUCTION_PROGRESS" };
  runCanonicalTick(context, handlers, { requireAllHandlers: true, delegations });
  const quality = context.stageResults.find(row => row.stage === "QUALITY");
  assert.equal(quality.status, "delegated");
  assert.equal(quality.delegatedTo, "PRODUCTION_PROGRESS");
  assert.deepEqual(context.unhandledStages, []);
  assert.deepEqual(context.delegatedStages, ["QUALITY"]);
});

test("strict delegation preflight rejects missing, backward and unhandled targets before mutation", () => {
  const state = { tick: 0, runtime: {} };
  const context = { state, dt: SIMULATION_STEP_SECONDS };
  let mutated = false;
  const handlers = { STATE_READ: () => { mutated = true; } };
  assert.throws(() => runCanonicalTick(context, handlers, {
    requireAllHandlers: true,
    delegations: { QUALITY: "STATE_READ" }
  }), error => error.code === "TICK_STAGE_HANDLERS_MISSING");
  assert.equal(mutated, false);
  assert.ok(context.unhandledStages.length > 0);
});

test("delegated stages become failed when their owning handler throws", () => {
  const state = { tick: 0, runtime: {} };
  const context = { state, dt: SIMULATION_STEP_SECONDS };
  const handlers = Object.fromEntries(TICK_STAGE_ORDER.filter(stage => stage !== "QUALITY").map(stage => [stage, () => {}]));
  handlers.PRODUCTION_PROGRESS = () => { throw new Error("production delegation failed"); };
  assert.throws(() => runCanonicalTick(context, handlers, {
    requireAllHandlers: true,
    delegations: { QUALITY: "PRODUCTION_PROGRESS" }
  }), /production delegation failed/);
  const quality = context.stageResults.find(row => row.stage === "QUALITY");
  assert.equal(quality.status, "failed");
  assert.equal(quality.failureStage, "PRODUCTION_PROGRESS");
});
