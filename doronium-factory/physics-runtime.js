/* DORONIUM FACTORY — deterministic lightweight 3D cargo rigid-body runtime.
 * Units are world metres. Simulation is fixed-step and renderer-independent.
 * This is a focused crate/contact solver, not a general-purpose vehicle/character engine.
 */
export const CARGO_PHYSICS_STEP = 1 / 60;
export const CARGO_PHYSICS_MAX_SUBSTEPS = 8;
export const CARGO_PHYSICS_MAX_BODIES = 48;
const EPSILON = 1e-7;
const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const clone = value => typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value));

export function createCargoPhysicsState() {
  return { schemaVersion: 1, nextBodyId: 1, carriedBodyId: null, accumulator: 0, stepIndex: 0, droppedCount: 0, bodies: [] };
}

export function ensureCargoPhysicsState(runtime) {
  if (!runtime || typeof runtime !== "object") throw new TypeError("Runtime state is required");
  if (!runtime.physics || typeof runtime.physics !== "object") runtime.physics = createCargoPhysicsState();
  const state = runtime.physics;
  const declaredSchemaVersion = state.schemaVersion;
  if (declaredSchemaVersion !== undefined && declaredSchemaVersion !== null &&
      Number.isFinite(Number(declaredSchemaVersion)) && Number(declaredSchemaVersion) > 1) {
    throw new Error("CARGO_PHYSICS_SCHEMA_NEWER_THAN_RUNTIME");
  }
  state.schemaVersion = 1;
  if (!Array.isArray(state.bodies)) state.bodies = [];
  state.bodies = state.bodies.filter(body => body && typeof body === "object" && typeof body.id === "string");
  state.nextBodyId = Math.max(1, Math.floor(finite(state.nextBodyId, 1)));
  state.stepIndex = Math.max(0, Math.floor(finite(state.stepIndex)));
  state.accumulator = clamp(finite(state.accumulator), 0, CARGO_PHYSICS_STEP * CARGO_PHYSICS_MAX_SUBSTEPS);
  state.droppedCount = Math.max(0, Math.floor(finite(state.droppedCount)));
  if (state.carriedBodyId && !state.bodies.some(body => body.id === state.carriedBodyId && body.carried)) state.carriedBodyId = null;
  for (const body of state.bodies) {
    body.kind = "cargo-crate";
    body.itemID = String(body.itemID || body.payload?.id || "");
    body.quantity = Math.max(1, Math.floor(finite(body.quantity, body.payload?.qty || 1)));
    body.mass = clamp(finite(body.mass, 8), 0.5, 200);
    body.halfX = clamp(finite(body.halfX, 11), 2, 32);
    body.halfY = clamp(finite(body.halfY, 11), 2, 32);
    body.halfZ = clamp(finite(body.halfZ, 11), 2, 32);
    for (const axis of ["x", "y", "z", "vx", "vy", "vz", "angleY", "carryYawOffset", "angularVelocityY"]) body[axis] = finite(body[axis]);
    body.restitution = clamp(finite(body.restitution, 0.08), 0, 0.65);
    body.friction = clamp(finite(body.friction, 0.72), 0.05, 1);
    body.sleepTime = Math.max(0, finite(body.sleepTime));
    body.sleeping = !!body.sleeping;
    body.grounded = !!body.grounded;
    body.carried = !!body.carried;
    body.payload = body.payload && typeof body.payload === "object" ? body.payload : {
      id: body.itemID, qty: body.quantity, meta: { quality: 90, purity: 90, synthetic: false }
    };
    body.payload.id = String(body.payload.id || body.itemID);
    body.payload.qty = Math.max(1, Math.floor(finite(body.payload.qty, body.quantity)));
    body.payload.meta = body.payload.meta && typeof body.payload.meta === "object" ? body.payload.meta : {};
  }
  const maxNumericId = state.bodies.reduce((max, body) => {
    const match = /^CR-(\d+)$/.exec(body.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  state.nextBodyId = Math.max(state.nextBodyId, maxNumericId + 1);
  return state;
}

export function createCargoCrate(runtime, payload, position = {}, options = {}) {
  const state = ensureCargoPhysicsState(runtime);
  if (state.bodies.length >= CARGO_PHYSICS_MAX_BODIES) return { ok: false, reason: "BODY_LIMIT" };
  const id = "CR-" + state.nextBodyId++;
  const itemID = String(payload?.id || payload?.itemID || "");
  const quantity = Math.floor(finite(payload?.qty ?? payload?.quantity, 0));
  if (!itemID || quantity <= 0) return { ok: false, reason: "INVALID_PAYLOAD" };
  if (state.bodies.some(body => body.id === id)) return { ok: false, reason: "DUPLICATE_BODY_ID" };
  const body = {
    id, kind: "cargo-crate", itemID, quantity,
    payload: { id: itemID, qty: quantity, meta: clone(payload?.meta || {}), stackID: payload?.stackID || null },
    x: finite(position.x), y: Math.max(11, finite(position.y, 18)), z: finite(position.z),
    vx: finite(options.vx), vy: finite(options.vy), vz: finite(options.vz),
    halfX: clamp(finite(options.halfX, 11), 2, 32),
    halfY: clamp(finite(options.halfY, 11), 2, 32),
    halfZ: clamp(finite(options.halfZ, 11), 2, 32),
    mass: clamp(finite(options.mass, 8), 0.5, 200),
    restitution: clamp(finite(options.restitution, 0.08), 0, 0.65),
    friction: clamp(finite(options.friction, 0.72), 0.05, 1),
    angleY: finite(options.angleY), rotationQuat: { x: 0, y: Math.sin(finite(options.angleY) * .5), z: 0, w: Math.cos(finite(options.angleY) * .5) },
    angularVelocityX: 0, angularVelocityY: 0, angularVelocityZ: 0, carryYawOffset: 0,
    sleepTime: 0, sleeping: false, carried: false, createdStep: state.stepIndex,
    owner: "GROUND_DROP"
  };
  state.bodies.push(body);
  state.droppedCount++;
  return { ok: true, body: clone(body) };
}

export function setCargoCarried(runtime, bodyId, carried = true) {
  const state = ensureCargoPhysicsState(runtime);
  const body = state.bodies.find(row => row.id === bodyId);
  if (!body) return false;
  if (carried) {
    if (state.carriedBodyId && state.carriedBodyId !== bodyId) return false;
    state.carriedBodyId = bodyId;
    body.carried = true;
    body.sleeping = false;
    body.sleepTime = 0;
    body.vx = body.vy = body.vz = body.angularVelocityY = 0;
    body.owner = "CARRIED";
  } else {
    if (state.carriedBodyId === bodyId) state.carriedBodyId = null;
    body.carried = false;
    body.owner = "GROUND_DROP";
    body.sleeping = false;
    body.sleepTime = 0;
  }
  return true;
}

export function removeCargoCrate(runtime, bodyId) {
  const state = ensureCargoPhysicsState(runtime);
  const before = state.bodies.length;
  state.bodies = state.bodies.filter(body => body.id !== bodyId);
  if (state.carriedBodyId === bodyId) state.carriedBodyId = null;
  return before !== state.bodies.length;
}

export function applyCargoImpulse(runtime, bodyId, impulse = {}) {
  const state = ensureCargoPhysicsState(runtime);
  const body = state.bodies.find(row => row.id === bodyId);
  if (!body || body.carried) return false;
  const invMass = 1 / body.mass;
  body.vx += finite(impulse.x) * invMass;
  body.vy += finite(impulse.y) * invMass;
  body.vz += finite(impulse.z) * invMass;
  body.angularVelocityY += finite(impulse.angularY) * invMass;
  body.sleeping = false;
  body.sleepTime = 0;
  return true;
}

export function rotateCargoCrate(runtime, bodyId, radians = Math.PI / 2) {
  const state = ensureCargoPhysicsState(runtime);
  const body = state.bodies.find(row => row.id === bodyId);
  if (!body || !body.carried) return false;
  const delta = finite(radians, Math.PI / 2);
  body.angleY = (body.angleY + delta) % (Math.PI * 2);
  body.carryYawOffset = finite(body.carryYawOffset) + delta;
  const half=body.angleY*.5;
  body.rotationQuat={x:0,y:Math.sin(half),z:0,w:Math.cos(half)};
  return true;
}

function applyGround(body, floorY) {
  const bottom = body.y - body.halfY;
  if (bottom > floorY + 0.001) { body.grounded = false; return; }
  body.y = floorY + body.halfY;
  if (body.vy < 0) {
    body.vy = -body.vy * body.restitution;
    if (body.vy < 0.75) body.vy = 0;
  }
  body.grounded = body.vy === 0;
  const damping = Math.max(0, 1 - body.friction * 5.5 * CARGO_PHYSICS_STEP);
  body.vx *= damping;
  body.vz *= damping;
}

function applyBounds(body, bounds) {
  if (!bounds) return;
  for (const axis of ["x", "z"]) {
    const half = axis === "x" ? body.halfX : body.halfZ;
    const min = finite(bounds["min" + axis.toUpperCase()], -Infinity) + half;
    const max = finite(bounds["max" + axis.toUpperCase()], Infinity) - half;
    if (body[axis] < min) { body[axis] = min; if (body["v" + axis] < 0) body["v" + axis] *= -0.12; }
    if (body[axis] > max) { body[axis] = max; if (body["v" + axis] > 0) body["v" + axis] *= -0.12; }
  }
}

function resolveAabb(body, collider, iterations = 1) {
  const dx = body.x - finite(collider.x), dy = body.y - finite(collider.y), dz = body.z - finite(collider.z);
  const overlapX = body.halfX + Math.max(0, finite(collider.halfX)) - Math.abs(dx);
  const overlapY = body.halfY + Math.max(0, finite(collider.halfY)) - Math.abs(dy);
  const overlapZ = body.halfZ + Math.max(0, finite(collider.halfZ)) - Math.abs(dz);
  if (overlapX <= 0 || overlapY <= 0 || overlapZ <= 0) return false;
  let axis = "x", penetration = overlapX, sign = dx >= 0 ? 1 : -1;
  if (overlapY <= penetration) { axis = "y"; penetration = overlapY; sign = dy >= 0 ? 1 : -1; }
  if (overlapZ < penetration && overlapZ < overlapY) { axis = "z"; penetration = overlapZ; sign = dz >= 0 ? 1 : -1; }
  body[axis] += sign * Math.max(0, penetration - 0.002) * iterations;
  const velocityKey = "v" + axis, velocity = body[velocityKey];
  if (velocity * sign < 0) body[velocityKey] = -velocity * Math.min(body.restitution, clamp(finite(collider.restitution, 0.08), 0, 0.65));
  const tangentA = axis === "x" ? "z" : "x";
  const tangentB = "y";
  body["v" + tangentA] *= Math.max(0.05, 1 - body.friction * 2.5 * CARGO_PHYSICS_STEP);
  if (axis !== "y") body["v" + tangentB] *= Math.max(0.05, 1 - body.friction * 1.2 * CARGO_PHYSICS_STEP);
  return true;
}

function applyConveyorSurfaces(body, surfaces) {
  for (const surface of surfaces || []) {
    const dx = Math.abs(body.x - finite(surface.x)), dz = Math.abs(body.z - finite(surface.z));
    if (dx > body.halfX + finite(surface.halfX, 14) || dz > body.halfZ + finite(surface.halfZ, 14)) continue;
    const top = finite(surface.surfaceY, 8);
    const bottom = body.y - body.halfY;
    if (bottom < top - 1.2 || bottom > top + 2.5 || body.vy > 1.5) continue;
    body.y = top + body.halfY;
    body.vy = Math.max(0, body.vy);
    const blend = clamp(finite(surface.grip, 0.72) * CARGO_PHYSICS_STEP * 5, 0, 1);
    body.vx += (finite(surface.velocityX) - body.vx) * blend;
    body.vz += (finite(surface.velocityZ) - body.vz) * blend;
    body.sleeping = false;
    body.sleepTime = 0;
  }
}

function resolveDynamicPair(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
  const ox = a.halfX + b.halfX - Math.abs(dx);
  const oy = a.halfY + b.halfY - Math.abs(dy);
  const oz = a.halfZ + b.halfZ - Math.abs(dz);
  if (ox <= 0 || oy <= 0 || oz <= 0) return false;
  const fixedA = !!a.grounded || !!a.sleeping, fixedB = !!b.grounded || !!b.sleeping;
  let axis = "x", penetration = ox, sign = dx >= 0 ? 1 : -1;
  if (fixedA && !fixedB) {
    // If A is the floor-supported base, always resolve B upward—even if the
    // previous frame allowed B to cross its center and appear below A.
    axis = "y"; penetration = oy; sign = -1;
  } else if (!fixedA && fixedB) {
    axis = "y"; penetration = oy; sign = 1;
  } else {
    if (oy <= penetration) { axis = "y"; penetration = oy; sign = dy >= 0 ? 1 : -1; }
    if (oz < penetration && oz < oy) { axis = "z"; penetration = oz; sign = dz >= 0 ? 1 : -1; }
  }
  const invA = fixedA ? 0 : 1 / a.mass, invB = fixedB ? 0 : 1 / b.mass;
  const total = invA + invB;
  if (total <= 0) return false;
  const correction = Math.max(0, penetration - 0.001) * 0.92 / total;
  a[axis] += sign * correction * invA;
  b[axis] -= sign * correction * invB;
  const key = "v" + axis, relative = (a[key] - b[key]) * sign;
  if (relative < 0) {
    const restitution = Math.min(a.restitution, b.restitution);
    const impulse = -(1 + restitution) * relative / total;
    a[key] += impulse * invA * sign;
    b[key] -= impulse * invB * sign;
  }
  const tangent = axis === "x" ? "z" : "x";
  const friction = Math.sqrt(a.friction * b.friction);
  const diff = a["v" + tangent] - b["v" + tangent];
  const frictionImpulse = clamp(-diff / total, -friction * penetration * 0.15, friction * penetration * 0.15);
  a["v" + tangent] += frictionImpulse * invA;
  b["v" + tangent] -= frictionImpulse * invB;
  if (!fixedA) { a.sleeping = false; a.sleepTime = 0; }
  if (!fixedB) { b.sleeping = false; b.sleepTime = 0; }
  return true;
}

function fixedStep(state, options) {
  const floorY = finite(options.floorY, 0);
  const gravity = finite(options.gravity, -9.81);
  const staticColliders = Array.isArray(options.staticColliders) ? options.staticColliders : [];
  const conveyorSurfaces = Array.isArray(options.conveyorSurfaces) ? options.conveyorSurfaces : [];
  const bodies = state.bodies.filter(body => !body.carried && !body.sleeping);
  const collisionBodies = state.bodies.filter(body => !body.carried);
  for (const body of bodies) {
    body.vy += gravity * CARGO_PHYSICS_STEP;
    body.vx *= 0.999;
    body.vz *= 0.999;
    body.angularVelocityY *= 0.985;
    body.x += body.vx * CARGO_PHYSICS_STEP;
    body.y += body.vy * CARGO_PHYSICS_STEP;
    body.z += body.vz * CARGO_PHYSICS_STEP;
    body.angleY += body.angularVelocityY * CARGO_PHYSICS_STEP;
    applyGround(body, floorY);
    applyConveyorSurfaces(body, conveyorSurfaces);
    applyBounds(body, options.bounds);
  }
  // Six deterministic impulse/position passes keep small crate stacks stable.
  for (let pass = 0; pass < 6; pass++) {
    for (const body of bodies) {
      for (const collider of staticColliders) resolveAabb(body, collider);
      applyGround(body, floorY);
      applyBounds(body, options.bounds);
    }
    for (let i = 0; i < collisionBodies.length; i++) for (let j = i + 1; j < collisionBodies.length; j++) resolveDynamicPair(collisionBodies[i], collisionBodies[j]);
  }
  for (const body of bodies) {
    const quiet = body.grounded && Math.abs(body.vx) < 0.045 && Math.abs(body.vy) < 0.045 && Math.abs(body.vz) < 0.045 && Math.abs(body.angularVelocityY) < 0.01;
    if (quiet) {
      body.vx = body.vy = body.vz = body.angularVelocityY = 0;
      body.sleepTime += CARGO_PHYSICS_STEP;
      if (body.sleepTime >= 1.1) body.sleeping = true;
    } else body.sleepTime = 0;
  }
  state.stepIndex++;
}

export function stepCargoPhysics(runtime, deltaSeconds, options = {}) {
  const state = ensureCargoPhysicsState(runtime);
  const delta = clamp(finite(deltaSeconds), 0, 0.25);
  state.accumulator = Math.min(state.accumulator + delta, CARGO_PHYSICS_STEP * CARGO_PHYSICS_MAX_SUBSTEPS);
  let steps = 0;
  while (state.accumulator + EPSILON >= CARGO_PHYSICS_STEP && steps < CARGO_PHYSICS_MAX_SUBSTEPS) {
    fixedStep(state, options);
    state.accumulator = Math.max(0, state.accumulator - CARGO_PHYSICS_STEP);
    steps++;
  }
  return { steps, stepIndex: state.stepIndex, bodyCount: state.bodies.length, accumulator: state.accumulator };
}

export function validateCargoPhysicsState(runtime) {
  const state = ensureCargoPhysicsState(runtime), errors = [], ids = new Set();
  if (state.bodies.length > CARGO_PHYSICS_MAX_BODIES) errors.push("cargo-body-limit-exceeded");
  if (!Number.isSafeInteger(state.nextBodyId) || state.nextBodyId < 1) errors.push("invalid-next-body-id");
  if (!Number.isSafeInteger(state.stepIndex) || state.stepIndex < 0) errors.push("invalid-step-index");
  if (state.carriedBodyId && state.bodies.filter(body => body.id === state.carriedBodyId && body.carried).length !== 1) errors.push("carried-body-reference-invalid");
  for (const body of state.bodies) {
    if (ids.has(body.id)) errors.push("duplicate-cargo-body-id:" + body.id);
    ids.add(body.id);
    if (!body.id || !body.itemID || !Number.isSafeInteger(body.quantity) || body.quantity <= 0) errors.push("invalid-cargo-payload:" + body.id);
    for (const key of ["x","y","z","vx","vy","vz","halfX","halfY","halfZ","mass","angleY"]) if (!Number.isFinite(Number(body[key]))) errors.push("non-finite-cargo-" + key + ":" + body.id);
    if (body.halfX <= 0 || body.halfY <= 0 || body.halfZ <= 0 || body.mass <= 0) errors.push("invalid-cargo-shape:" + body.id);
    if (body.carried && state.carriedBodyId !== body.id) errors.push("untracked-carried-cargo:" + body.id);
    if (body.payload?.id !== body.itemID || Number(body.payload?.qty) !== body.quantity) errors.push("cargo-payload-projection-mismatch:" + body.id);
  }
  return { valid: errors.length === 0, errors, bodyCount: state.bodies.length, carriedBodyId: state.carriedBodyId, stepIndex: state.stepIndex };
}

export function snapshotCargoPhysics(runtime) {
  return clone(ensureCargoPhysicsState(runtime));
}
