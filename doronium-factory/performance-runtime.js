const QUALITY_LEVELS = Object.freeze([
  Object.freeze({ id: "quality", label: "고화질", pixelScale: 1, renderFps: 60 }),
  Object.freeze({ id: "balanced", label: "균형", pixelScale: 0.92, renderFps: 60 }),
  Object.freeze({ id: "performance", label: "성능", pixelScale: 0.82, renderFps: 60 }),
  Object.freeze({ id: "economy", label: "절전", pixelScale: 0.68, renderFps: 30 })
]);

const VALID_MODES = new Set(["auto", "performance", "quality"]);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function detectFactoryDeviceProfile({
  isMobile = false,
  memoryGB = 4,
  cpuCores = 4,
  devicePixelRatio = 1,
  saveData = false,
  slowConnection = false
} = {}) {
  const memory = Number.isFinite(Number(memoryGB)) && Number(memoryGB) > 0 ? Number(memoryGB) : 4;
  const cores = Number.isFinite(Number(cpuCores)) && Number(cpuCores) > 0 ? Math.floor(Number(cpuCores)) : 4;
  const dpr = clamp(Number(devicePixelRatio) || 1, 0.5, 3);
  const mobile = Boolean(isMobile);
  const constrained = mobile || saveData || slowConnection || memory <= 4 || cores <= 4;
  const highEnd = !mobile && !saveData && !slowConnection && memory >= 12 && cores >= 8;
  const deviceClass = mobile ? "mobile" : constrained ? "low" : highEnd ? "high" : "standard";
  const baseTier = constrained ? 2 : highEnd ? 0 : 1;
  const basePixelRatio = Math.min(
    dpr,
    mobile ? 0.88 : constrained ? 1 : highEnd ? 1.2 : 1.05
  );
  const minPixelRatio = Math.min(
    basePixelRatio,
    mobile ? 0.55 : constrained ? 0.6 : highEnd ? 0.7 : 0.65
  );

  return Object.freeze({
    deviceClass,
    deviceLabel: ({ mobile: "모바일", low: "저사양", standard: "일반", high: "고성능" })[deviceClass],
    memoryGB: memory,
    cpuCores: cores,
    devicePixelRatio: dpr,
    saveData: Boolean(saveData),
    slowConnection: Boolean(slowConnection),
    baseTier,
    bestTier: mobile || constrained ? 1 : 0,
    basePixelRatio,
    minPixelRatio,
    supportsShadows: highEnd
  });
}

export function createAdaptivePerformanceController({
  profile = detectFactoryDeviceProfile(),
  mode = "auto",
  downgradeAfterMs = 1200,
  upgradeAfterMs = 15000
} = {}) {
  const device = profile && typeof profile === "object" ? profile : detectFactoryDeviceProfile();
  const safeMode = VALID_MODES.has(mode) ? mode : "auto";
  const downgradeThreshold = Math.max(300, Number(downgradeAfterMs) || 1200);
  const upgradeThreshold = Math.max(3000, Number(upgradeAfterMs) || 15000);
  let currentMode = safeMode;
  let level = currentMode === "performance" ? 3 : currentMode === "quality" ? device.bestTier : device.baseTier;
  let slowDuration = 0;
  let stableDuration = 0;
  let totalObservedMs = 0;
  let averageFrameMs = 16.67;
  let averageRenderMs = 0;
  let averageRenderIntervalMs = 16.67;
  let samples = 0;
  let lastChange = "기기 성능 분석 완료";

  function getSettings() {
    const quality = QUALITY_LEVELS[level] || QUALITY_LEVELS[2];
    const pixelRatio = clamp(
      device.basePixelRatio * quality.pixelScale,
      device.minPixelRatio,
      device.basePixelRatio
    );
    return {
      mode: currentMode,
      modeLabel: currentMode === "auto" ? "자동 최적화" : currentMode === "performance" ? "성능 우선" : "화질 우선",
      level,
      tier: quality.id,
      tierLabel: quality.label,
      deviceClass: device.deviceClass,
      deviceLabel: device.deviceLabel,
      memoryGB: device.memoryGB,
      cpuCores: device.cpuCores,
      saveData: device.saveData,
      basePixelRatio: device.basePixelRatio,
      minPixelRatio: device.minPixelRatio,
      pixelRatio,
      shadows: Boolean(device.supportsShadows && level === 0),
      renderFps: quality.renderFps,
      averageFrameMs: Number(averageFrameMs.toFixed(2)),
      averageRenderMs: Number(averageRenderMs.toFixed(2)),
      averageRenderIntervalMs: Number(averageRenderIntervalMs.toFixed(2)),
      observedFrames: samples,
      slowDurationMs: Math.round(slowDuration),
      stableDurationMs: Math.round(stableDuration),
      lastChange
    };
  }

  function setMode(nextMode) {
    if (!VALID_MODES.has(nextMode)) return false;
    if (currentMode === nextMode) return false;
    currentMode = nextMode;
    level = currentMode === "performance" ? 3 : currentMode === "quality" ? device.bestTier : device.baseTier;
    slowDuration = 0;
    stableDuration = 0;
    lastChange = currentMode === "auto" ? "자동 최적화로 전환" : currentMode === "performance" ? "성능 우선 모드 적용" : "기기 한도 내 최고 화질 적용";
    return true;
  }

  function observeFrame({ frameMs, renderMs = 0, renderIntervalMs = 0 } = {}) {
    const frame = Number(frameMs);
    const render = Number(renderMs);
    const renderInterval = Number(renderIntervalMs);
    if (!Number.isFinite(frame) || frame <= 0 || frame > 250) return false;

    const elapsed = clamp(frame, 1, 40);
    totalObservedMs += elapsed;
    samples++;
    averageFrameMs += (frame - averageFrameMs) * 0.08;
    if (Number.isFinite(render) && render >= 0 && render <= 250) {
      averageRenderMs += (render - averageRenderMs) * 0.12;
    }
    if (Number.isFinite(renderInterval) && renderInterval > 0 && renderInterval <= 500) {
      averageRenderIntervalMs += (renderInterval - averageRenderIntervalMs) * 0.08;
    }

    if (currentMode !== "auto") return false;

    const targetInterval = 1000 / (QUALITY_LEVELS[level]?.renderFps || 60);
    const frameDropped = frame > 25;
    const renderDropped = renderInterval > 0 && renderInterval > targetInterval * 1.45;
    const renderExpensive = Number.isFinite(render) && render > targetInterval * 0.78;
    const underPressure = frameDropped || renderDropped || renderExpensive;
    const stable = frame < 22
      && (!renderInterval || renderInterval <= targetInterval * 1.15)
      && (!Number.isFinite(render) || render <= targetInterval * 0.45);

    if (underPressure) {
      slowDuration += elapsed;
      stableDuration = 0;
    } else {
      slowDuration = Math.max(0, slowDuration - elapsed * 0.45);
      if (stable) stableDuration += elapsed;
      else stableDuration = Math.max(0, stableDuration - elapsed * 0.25);
    }

    if (slowDuration >= downgradeThreshold && level < 3) {
      level++;
      slowDuration = 0;
      stableDuration = 0;
      lastChange = QUALITY_LEVELS[level].label + " 단계로 자동 조정";
      return true;
    }
    if (stableDuration >= upgradeThreshold && level > device.bestTier) {
      level--;
      slowDuration = 0;
      stableDuration = 0;
      lastChange = QUALITY_LEVELS[level].label + " 단계로 자동 회복";
      return true;
    }
    return false;
  }

  return Object.freeze({
    getSettings,
    setMode,
    observeFrame,
    getMode: () => currentMode
  });
}
