import test from "node:test";
import assert from "node:assert/strict";
import {
  WALK_CAMERA_MAX_SPEED,
  createWalkCameraMotion,
  updateWalkCameraMotion
} from "./walk-camera-motion.js";

function advance(state, speed, seconds, options = {}) {
  const frames = Math.ceil(seconds * 60);
  for (let frame = 0; frame < frames; frame += 1) {
    updateWalkCameraMotion(state, { speed, dt: 1 / 60, ...options });
  }
  return state;
}

test("stationary player has no walking camera shake", () => {
  const state = advance(createWalkCameraMotion(), 0, 1);
  assert.equal(state.intensity, 0);
  assert.equal(state.vertical, 0);
  assert.equal(state.lateral, 0);
  assert.equal(state.roll, 0);
});

test("walking and sprinting produce speed-scaled cadence and intensity", () => {
  const walking = advance(createWalkCameraMotion(), 4.6, 1.2);
  const sprinting = advance(createWalkCameraMotion(), WALK_CAMERA_MAX_SPEED, 1.2);

  assert.ok(walking.intensity > 0.5 && walking.intensity < 0.9);
  assert.ok(sprinting.intensity > walking.intensity);
  assert.ok(sprinting.intensity > 0.99);
  assert.ok(sprinting.frequency > walking.frequency);
  assert.ok(Math.abs(walking.vertical) + Math.abs(walking.lateral) > 0);
  assert.ok(Math.abs(sprinting.roll) + Math.abs(sprinting.pitch) > 0);
});

test("shake fades smoothly after the player stops", () => {
  const state = advance(createWalkCameraMotion(), 4.6, 0.8);
  const movingIntensity = state.intensity;
  advance(state, 0, 0.45);

  assert.ok(movingIntensity > 0.5);
  assert.ok(state.intensity < movingIntensity * 0.02);
  assert.ok(Math.abs(state.vertical) < 0.02);
  assert.ok(Math.abs(state.lateral) < 0.02);
});

test("reduced-motion mode immediately clears every camera offset", () => {
  const state = advance(createWalkCameraMotion(), WALK_CAMERA_MAX_SPEED, 0.5);
  updateWalkCameraMotion(state, { speed: WALK_CAMERA_MAX_SPEED, dt: 1 / 60, enabled: false });

  assert.equal(state.intensity, 0);
  assert.equal(state.frequency, 0);
  assert.equal(state.vertical, 0);
  assert.equal(state.lateral, 0);
  assert.equal(state.roll, 0);
  assert.equal(state.pitch, 0);
});

test("large frame gaps are clamped to prevent a resume-time camera jump", () => {
  const state = createWalkCameraMotion();
  updateWalkCameraMotion(state, { speed: WALK_CAMERA_MAX_SPEED, dt: 5 });
  assert.ok(state.phase > 0);
  assert.ok(state.phase < Math.PI * 2);
  assert.ok(state.intensity < 1);
});
