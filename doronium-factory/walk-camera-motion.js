export const WALK_CAMERA_MAX_SPEED = 7.1;

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

export function createWalkCameraMotion() {
  return {
    phase: 0,
    intensity: 0,
    frequency: 0,
    vertical: 0,
    lateral: 0,
    roll: 0,
    pitch: 0
  };
}

export function updateWalkCameraMotion(state, {
  speed = 0,
  dt = 1 / 60,
  enabled = true
} = {}) {
  if (!state || typeof state !== "object") {
    throw new TypeError("A walk-camera motion state is required");
  }

  if (!enabled) {
    state.phase = 0;
    state.intensity = 0;
    state.frequency = 0;
    state.vertical = 0;
    state.lateral = 0;
    state.roll = 0;
    state.pitch = 0;
    return state;
  }

  const elapsed = clamp(Number.isFinite(Number(dt)) ? Number(dt) : 0, 0, 0.1);
  const velocity = Math.max(0, Number.isFinite(Number(speed)) ? Number(speed) : 0);
  const speedRatio = clamp(velocity / WALK_CAMERA_MAX_SPEED, 0, 1);
  const targetIntensity = speedRatio > 0.008 ? Math.pow(speedRatio, 0.84) : 0;
  const blendRate = targetIntensity > state.intensity ? 18 : 12;
  const blend = 1 - Math.exp(-elapsed * blendRate);

  state.intensity += (targetIntensity - state.intensity) * blend;
  if (speedRatio > 0.008) {
    state.frequency = 1.55 + speedRatio * 1.05;
    state.phase = (state.phase + elapsed * Math.PI * 2 * state.frequency) % (Math.PI * 2);
  } else {
    state.frequency = 0;
  }

  const strength = clamp(state.intensity, 0, 1);
  state.vertical = Math.sin(state.phase * 2) * (0.35 + speedRatio * 0.7) * strength;
  state.lateral = Math.sin(state.phase) * (0.12 + speedRatio * 0.36) * strength;
  state.roll = Math.sin(state.phase) * (0.003 + speedRatio * 0.012) * strength;
  state.pitch = Math.cos(state.phase * 2) * (0.0015 + speedRatio * 0.005) * strength;

  return state;
}
