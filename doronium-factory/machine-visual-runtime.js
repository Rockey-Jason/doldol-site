const ACTIVE_STATUSES = new Set([
  "RUNNING", "GROWING", "SORTING", "DISTRIBUTING", "MERGING",
  "ELEVATING", "INSERTING", "QUALITY_PASS"
]);
const WAITING_STATUSES = new Set([
  "WAITING_INPUT", "NO_INPUT", "PAUSED_OUTPUT", "PAUSED_INPUT",
  "PAUSED_CONTROL", "CONFIG_REQUIRED", "INVALID_COPY_TARGET"
]);
const FAULT_STATUSES = new Set([
  "PAUSED_POWER", "PAUSED_FAILURE", "BROKEN", "ERROR", "QUALITY_REJECTED"
]);

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

/**
 * Resolves a machine's simulation status into a renderer-only presentation profile.
 * This module never mutates the machine or changes authoritative production state.
 */
export function resolveMachineVisualProfile(machine = {}) {
  const status = String(machine?.status || "IDLE").trim().toUpperCase();
  const rawCondition = Number(machine?.condition ?? machine?.durability ?? 100);
  const condition = Number.isFinite(rawCondition) ? clamp(rawCondition, 0, 100) : 100;

  let state = "idle";
  let indicator = "blue";
  let segment = 0;
  let motionMultiplier = 0.035;
  let glowColor = 0x638aa6;
  let glowBase = 0.12;
  let glowAmplitude = 0.025;
  let pulseFrequency = 1.25;

  if (FAULT_STATUSES.has(status) || condition <= 0) {
    state = "fault";
    indicator = "red";
    segment = 2;
    motionMultiplier = 0;
    glowColor = 0xef766c;
    glowBase = 0.18;
    glowAmplitude = 0.3;
    pulseFrequency = 5.6;
  } else if (status === "BROWNOUT_RUNNING" || status === "COOLING" || condition <= 25) {
    state = "warning";
    indicator = "amber";
    segment = 1;
    motionMultiplier = status === "BROWNOUT_RUNNING" ? 0.62 : status === "COOLING" ? 0.2 : 0.28;
    glowColor = 0xe1ae52;
    glowBase = 0.3;
    glowAmplitude = 0.2;
    pulseFrequency = 3.8;
  } else if (ACTIVE_STATUSES.has(status)) {
    state = "running";
    indicator = "green";
    segment = 0;
    motionMultiplier = 1;
    glowColor = 0x43d8ae;
    glowBase = 0.58;
    glowAmplitude = 0.16;
    pulseFrequency = 3.1;
  } else if (WAITING_STATUSES.has(status)) {
    state = "waiting";
    indicator = "amber";
    segment = 1;
    motionMultiplier = 0;
    glowColor = 0x71afce;
    glowBase = 0.16;
    glowAmplitude = 0.045;
    pulseFrequency = 1.8;
  }

  return Object.freeze({
    state, indicator, segment, motionMultiplier, glowColor,
    glowBase, glowAmplitude, pulseFrequency, condition, status
  });
}

/** Samples smooth, deterministic presentation values from a profile and elapsed time. */
export function sampleMachineVisual(profile, seconds = 0) {
  const safeProfile = profile && typeof profile === "object"
    ? profile
    : resolveMachineVisualProfile();
  const time = Number.isFinite(Number(seconds)) ? Number(seconds) : 0;
  const frequency = Number.isFinite(Number(safeProfile.pulseFrequency))
    ? Math.max(0.1, Number(safeProfile.pulseFrequency))
    : 1;
  const wave = 0.5 + 0.5 * Math.sin(time * frequency);
  const motion = Number.isFinite(Number(safeProfile.motionMultiplier))
    ? clamp(Number(safeProfile.motionMultiplier), 0, 1)
    : 0;
  const glowBase = Number.isFinite(Number(safeProfile.glowBase))
    ? Number(safeProfile.glowBase)
    : 0.12;
  const glowAmplitude = Number.isFinite(Number(safeProfile.glowAmplitude))
    ? Number(safeProfile.glowAmplitude)
    : 0.02;

  return Object.freeze({
    motionMultiplier: motion,
    indicatorScale: 1 + wave * 0.12,
    glowOpacity: clamp(glowBase + wave * glowAmplitude, 0.04, 0.95),
    pulse: wave
  });
}
