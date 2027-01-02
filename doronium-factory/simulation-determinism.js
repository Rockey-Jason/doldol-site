/* Deterministic replay and canonical state hashing for Doronium Factory.
 * Operates on synthetic/test states and never touches browser storage or live saves.
 */
import { SIMULATION_STEP_SECONDS, runCanonicalTick } from "./simulation-core.js";

const clone = value => typeof structuredClone === "function"
  ? structuredClone(value)
  : JSON.parse(JSON.stringify(value));

function canonicalValue(value, seen = new WeakSet()) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? (Object.is(value, -0) ? 0 : value) : null;
  if (typeof value === "undefined") return null;
  if (typeof value !== "object") throw new TypeError("SIMULATION_STATE_NOT_JSON_COMPATIBLE");
  if (seen.has(value)) throw new TypeError("SIMULATION_STATE_CYCLE");
  seen.add(value);
  let result;
  if (Array.isArray(value)) {
    result = value.map(entry => canonicalValue(entry, seen));
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError("SIMULATION_STATE_MUST_USE_PLAIN_OBJECTS");
    result = {};
    for (const key of Object.keys(value).sort()) {
      if (typeof value[key] !== "undefined") result[key] = canonicalValue(value[key], seen);
    }
  }
  seen.delete(value);
  return result;
}

export function canonicalSerializeSimulationState(state) {
  return JSON.stringify(canonicalValue(state));
}

export function hashSimulationState(state) {
  const bytes = new TextEncoder().encode(canonicalSerializeSimulationState(state));
  let hash = 0x811c9dc5;
  for (const byte of bytes) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * Replays a serializable command sequence against a cloned initial state.
 * createHandlers must return the same pure/deterministic stage handlers for a
 * given input; strictHandlers refuses to start if any tick stage is missing.
 */
export function replaySimulation({
  initialState, steps, applyCommand = () => {}, createHandlers,
  strictHandlers = true
} = {}) {
  if (!initialState || typeof initialState !== "object" || Array.isArray(initialState)) {
    throw new TypeError("REPLAY_INITIAL_STATE_REQUIRED");
  }
  if (!Array.isArray(steps)) throw new TypeError("REPLAY_STEPS_MUST_BE_ARRAY");
  if (typeof createHandlers !== "function") throw new TypeError("REPLAY_HANDLER_FACTORY_REQUIRED");
  if (typeof applyCommand !== "function") throw new TypeError("REPLAY_COMMAND_APPLIER_REQUIRED");

  const state = clone(initialState);
  const hashes = [];
  for (let index = 0; index < steps.length; index++) {
    const step = steps[index] || {};
    const dt = step.dt === undefined ? SIMULATION_STEP_SECONDS : Number(step.dt);
    if (!Number.isFinite(dt) || dt <= 0) throw new RangeError("REPLAY_STEP_DELTA_INVALID");
    const context = { state, dt, input: clone(step.command ?? null), replayIndex: index };
    applyCommand(state, context.input, context);
    const handlers = createHandlers(context, index, step);
    runCanonicalTick(context, handlers, { requireAllHandlers: strictHandlers });
    hashes.push(hashSimulationState(state));
  }
  return { state, hashes, finalHash: hashSimulationState(state) };
}
