import test from "node:test";
import assert from "node:assert/strict";
import {
  createAdaptivePerformanceController,
  detectFactoryDeviceProfile
} from "./performance-runtime.js";

test("device profiling respects mobile, constrained, standard and high-end capabilities", () => {
  assert.equal(detectFactoryDeviceProfile({ isMobile: true, memoryGB: 8, cpuCores: 8 }).deviceClass, "mobile");
  assert.equal(detectFactoryDeviceProfile({ memoryGB: 4, cpuCores: 8 }).deviceClass, "low");
  assert.equal(detectFactoryDeviceProfile({ memoryGB: 8, cpuCores: 8 }).deviceClass, "standard");
  assert.equal(detectFactoryDeviceProfile({ memoryGB: 16, cpuCores: 12 }).deviceClass, "high");
});

test("data saver and slow connections choose conservative defaults", () => {
  const saved = detectFactoryDeviceProfile({ memoryGB: 16, cpuCores: 12, saveData: true });
  const slow = detectFactoryDeviceProfile({ memoryGB: 16, cpuCores: 12, slowConnection: true });
  assert.equal(saved.deviceClass, "low");
  assert.equal(slow.deviceClass, "low");
  assert.equal(saved.supportsShadows, false);
});

test("invalid or missing browser capability values fall back safely", () => {
  const profile = detectFactoryDeviceProfile({ memoryGB: 0, cpuCores: NaN, devicePixelRatio: 8 });
  assert.equal(profile.memoryGB, 4);
  assert.equal(profile.cpuCores, 4);
  assert.equal(profile.devicePixelRatio, 3);
  assert.equal(profile.basePixelRatio, 1);
});

test("automatic mode degrades after sustained missed frames and disables optional shadows", () => {
  const profile = detectFactoryDeviceProfile({ memoryGB: 16, cpuCores: 12 });
  const controller = createAdaptivePerformanceController({ profile, downgradeAfterMs: 300 });
  assert.equal(controller.getSettings().tier, "quality");
  for (let i = 0; i < 30; i++) {
    controller.observeFrame({ frameMs: 16.7, renderMs: 8, renderIntervalMs: 34 });
  }
  const result = controller.getSettings();
  assert.equal(result.tier, "balanced");
  assert.equal(result.shadows, false);
  assert.ok(result.pixelRatio < result.basePixelRatio);
});

test("stable performance restores quality gradually without exceeding device limits", () => {
  const profile = detectFactoryDeviceProfile({ memoryGB: 8, cpuCores: 8 });
  const controller = createAdaptivePerformanceController({
    profile,
    downgradeAfterMs: 300,
    upgradeAfterMs: 3000
  });
  for (let i = 0; i < 25; i++) {
    controller.observeFrame({ frameMs: 16.7, renderMs: 15, renderIntervalMs: 34 });
  }
  assert.equal(controller.getSettings().level, 2);
  for (let i = 0; i < 210; i++) {
    controller.observeFrame({ frameMs: 16.7, renderMs: 3, renderIntervalMs: 16.7 });
  }
  assert.equal(controller.getSettings().level, 0);
  assert.equal(controller.getSettings().deviceClass, "standard");
});

test("manual performance and quality modes stay fixed under changing load", () => {
  const profile = detectFactoryDeviceProfile({ memoryGB: 16, cpuCores: 12 });
  const controller = createAdaptivePerformanceController({ profile, mode: "performance" });
  assert.equal(controller.getSettings().tier, "economy");
  for (let i = 0; i < 120; i++) {
    controller.observeFrame({ frameMs: 40, renderMs: 35, renderIntervalMs: 45 });
  }
  assert.equal(controller.getSettings().tier, "economy");
  assert.equal(controller.setMode("quality"), true);
  assert.equal(controller.getSettings().tier, "quality");
});

test("automatic mode recovers to mobile-safe quality, never to desktop-only high settings", () => {
  const profile = detectFactoryDeviceProfile({ isMobile: true, memoryGB: 8, cpuCores: 8 });
  const controller = createAdaptivePerformanceController({ profile, downgradeAfterMs: 300, upgradeAfterMs: 3000 });
  for (let i = 0; i < 25; i++) {
    controller.observeFrame({ frameMs: 16.7, renderMs: 10, renderIntervalMs: 34 });
  }
  for (let i = 0; i < 500; i++) {
    controller.observeFrame({ frameMs: 16.7, renderMs: 2, renderIntervalMs: 16.7 });
  }
  assert.equal(controller.getSettings().level, 1);
  assert.equal(controller.getSettings().shadows, false);
});

test("invalid frame samples do not alter the adaptive tier", () => {
  const controller = createAdaptivePerformanceController({
    profile: detectFactoryDeviceProfile({ memoryGB: 16, cpuCores: 12 })
  });
  for (let i = 0; i < 30; i++) {
    controller.observeFrame({ frameMs: 900, renderMs: 900, renderIntervalMs: 900 });
  }
  assert.equal(controller.getSettings().level, 0);
});
