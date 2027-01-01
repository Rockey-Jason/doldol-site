import test from "node:test";
import assert from "node:assert/strict";
import {
  PERFORMANCE_TIERS,
  analyzeDeviceProfile,
  createAdaptivePerformanceGovernor
} from "./performance-runtime.js";

function feedWindow(governor, frameMs, renderFrameMs = frameMs) {
  let change = null;
  const count = Math.ceil(1800 / frameMs) + 1;
  for (let i = 0; i < count; i++) {
    governor.recordRenderFrame(renderFrameMs);
    change = governor.pushFrame(frameMs) || change;
  }
  return change;
}

test("small touch devices start with a performance-first graphics profile", () => {
  const profile = analyzeDeviceProfile({
    viewportWidth: 390, viewportHeight: 844, devicePixelRatio: 3,
    cpuCores: 8, memoryGB: 8, coarsePointer: true, maxTextureSize: 8192
  });
  assert.equal(profile.compactDevice, true);
  assert.equal(profile.initialTier, "performance");
  assert.ok(profile.reasons.length > 0);
});

test("high-memory desktop devices start at the high quality tier", () => {
  const profile = analyzeDeviceProfile({
    viewportWidth: 1920, viewportHeight: 1080, devicePixelRatio: 1.5,
    cpuCores: 12, memoryGB: 16, maxTextureSize: 16384
  });
  assert.equal(profile.highEndDevice, true);
  assert.equal(profile.initialTier, "high");
});

test("unknown hardware data uses a safe balanced profile instead of a false high-end claim", () => {
  const profile = analyzeDeviceProfile({viewportWidth: 1366, viewportHeight: 768, devicePixelRatio: 1});
  assert.equal(profile.initialTier, "balanced");
  assert.equal(profile.memoryGB, null);
  assert.equal(profile.cpuCores, null);
});

test("weak CPU, memory, GPU and data-saver signals lower the initial profile", () => {
  const profile = analyzeDeviceProfile({
    viewportWidth: 1440, viewportHeight: 900, cpuCores: 2,
    memoryGB: 2, maxTextureSize: 2048, saveData: true
  });
  assert.equal(profile.lowEndDevice, true);
  assert.equal(profile.initialTier, "performance");
  assert.ok(profile.reasons.length >= 3);
});

test("sustained poor frame time updates diagnostics without changing the initial visual profile", () => {
  const profile = analyzeDeviceProfile({viewportWidth: 1920, cpuCores: 12, memoryGB: 16});
  const governor = createAdaptivePerformanceGovernor(profile);
  assert.equal(governor.snapshot().tier, "high");
  const lockedVisualProfile = PERFORMANCE_TIERS.find(tier => tier.id === governor.snapshot().initialTier);
  const visualSignature = JSON.stringify(lockedVisualProfile);
  feedWindow(governor, 34);
  assert.equal(governor.snapshot().tier, "high", "One ordinary bad window should not cause a flicker downgrade");
  feedWindow(governor, 34);
  assert.equal(governor.snapshot().tier, "balanced");
  feedWindow(governor, 33);
  feedWindow(governor, 33);
  assert.equal(governor.snapshot().tier, "performance");
  assert.equal(governor.snapshot().totalDowngrades, 2);
  assert.equal(governor.snapshot().initialTier, "high");
  assert.equal(JSON.stringify(lockedVisualProfile), visualSignature,
    "The immutable initial render profile must remain unchanged while diagnostic tiers move");
});

test("GPU-limited rendered FPS is detected even when the browser animation loop stays smooth", () => {
  const profile = analyzeDeviceProfile({viewportWidth: 1920, cpuCores: 12, memoryGB: 16});
  const governor = createAdaptivePerformanceGovernor(profile);
  feedWindow(governor, 1000 / 60, 32);
  assert.equal(governor.snapshot().tier, "high",
    "One slow-render window should not cause a quality change");
  feedWindow(governor, 1000 / 60, 32);
  assert.equal(governor.snapshot().tier, "balanced",
    "Sustained low rendered FPS must lower quality even when RAF timing remains smooth");
});

test("the performance tier steps down again when it cannot hold a usable frame rate", () => {
  const profile = analyzeDeviceProfile({viewportWidth: 390, coarsePointer: true, cpuCores: 8, memoryGB: 8});
  const governor = createAdaptivePerformanceGovernor(profile);
  assert.equal(governor.snapshot().tier, "performance");
  feedWindow(governor, 29);
  assert.equal(governor.snapshot().tier, "performance");
  feedWindow(governor, 29);
  assert.equal(governor.snapshot().tier, "emergency");
});

test("a severe hitch can immediately reduce one quality tier", () => {
  const profile = analyzeDeviceProfile({viewportWidth: 1920, cpuCores: 12, memoryGB: 16});
  const governor = createAdaptivePerformanceGovernor(profile);
  feedWindow(governor, 55);
  assert.equal(governor.snapshot().tier, "balanced");
});

test("quality recovers only after a sustained stable period", () => {
  const profile = analyzeDeviceProfile({viewportWidth: 390, coarsePointer: true, cpuCores: 8, memoryGB: 8});
  const governor = createAdaptivePerformanceGovernor(profile);
  assert.equal(governor.snapshot().tier, "performance");
  for (let i = 0; i < 5; i++) feedWindow(governor, 10);
  assert.equal(governor.snapshot().tier, "performance");
  feedWindow(governor, 10);
  assert.equal(governor.snapshot().tier, "balanced");
  assert.equal(governor.snapshot().totalRecoveries, 1);
});

test("background resume gaps are ignored while severe foreground stalls are counted", () => {
  const profile = analyzeDeviceProfile({viewportWidth: 1280, cpuCores: 8, memoryGB: 8});
  const governor = createAdaptivePerformanceGovernor(profile);
  assert.equal(governor.pushFrame(1500), null);
  assert.equal(governor.snapshot().samples, 0);
  assert.equal(governor.snapshot().tier, "high");
  for (let i = 0; i < 12; i++) governor.pushFrame(250);
  assert.equal(governor.snapshot().tier, "balanced");
  assert.equal(governor.snapshot().totalDowngrades, 1,
    "Repeated long foreground frames must lower quality by one controlled tier");
});

test("simulation cost telemetry is bounded and reported separately from render frame time", () => {
  const profile = analyzeDeviceProfile({viewportWidth: 1280});
  const governor = createAdaptivePerformanceGovernor(profile);
  governor.recordSimulationCost(18.245);
  governor.recordSimulationCost(4.5);
  assert.equal(governor.snapshot().lastSimulationCostMs, 4.5);
  assert.equal(governor.snapshot().maxSimulationCostMs, 18.25);
});

test("all quality tiers declare safe render and visual load controls", () => {
  for (const tier of PERFORMANCE_TIERS) {
    assert.ok(tier.maxPixelRatio > 0 && tier.maxPixelRatio <= 1.2);
    assert.ok(tier.renderIntervalMs >= 1000 / 60 && tier.renderIntervalMs <= 1000 / 30);
    assert.ok([1, 2, 3].includes(tier.animationStride));
    assert.ok(tier.cameraFar >= 700);
  }
});
