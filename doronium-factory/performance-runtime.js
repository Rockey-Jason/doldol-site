export const PERFORMANCE_TIERS = Object.freeze([
  Object.freeze({
    id: "high", label: "높음", targetFps: 60, maxPixelRatio: 1.2,
    renderIntervalMs: 1000 / 60, animationStride: 1, animationRange: 2400, shadows: true,
    fogDensity: 0.00092, cameraFar: 1320,
    degradeFps: 46, degradeP95: 24, recoverFps: 56, recoverP95: 18.8
  }),
  Object.freeze({
    id: "balanced", label: "균형", targetFps: 60, maxPixelRatio: 1.02,
    renderIntervalMs: 1000 / 60, animationStride: 1, animationRange: 1900, shadows: false,
    fogDensity: 0.00102, cameraFar: 1120,
    degradeFps: 42, degradeP95: 27, recoverFps: 57, recoverP95: 18.5
  }),
  Object.freeze({
    id: "performance", label: "성능", targetFps: 50, maxPixelRatio: 0.86,
    renderIntervalMs: 20, animationStride: 2, animationRange: 1350, shadows: false,
    fogDensity: 0.00118, cameraFar: 920,
    degradeFps: 40, degradeP95: 30, recoverFps: 56, recoverP95: 18.5
  }),
  Object.freeze({
    id: "emergency", label: "최저 부하", targetFps: 30, maxPixelRatio: 0.68,
    renderIntervalMs: 1000 / 30, animationStride: 3, animationRange: 900, shadows: false,
    fogDensity: 0.00142, cameraFar: 760,
    degradeFps: 0, degradeP95: Infinity, recoverFps: 54, recoverP95: 18
  })
]);

const TIER_INDEX = new Map(PERFORMANCE_TIERS.map((tier, index) => [tier.id, index]));
const finitePositive = value => Number.isFinite(Number(value)) && Number(value) > 0;
const percentile = (values, fraction) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * fraction) - 1))];
};

export function analyzeDeviceProfile(input = {}) {
  const viewportWidth = finitePositive(input.viewportWidth) ? Number(input.viewportWidth) : 1280;
  const viewportHeight = finitePositive(input.viewportHeight) ? Number(input.viewportHeight) : 720;
  const devicePixelRatio = finitePositive(input.devicePixelRatio) ? Number(input.devicePixelRatio) : 1;
  const cpuCores = finitePositive(input.cpuCores) ? Math.floor(Number(input.cpuCores)) : null;
  const memoryGB = finitePositive(input.memoryGB) ? Number(input.memoryGB) : null;
  const maxTextureSize = finitePositive(input.maxTextureSize) ? Math.floor(Number(input.maxTextureSize)) : null;
  const compactPointer = input.coarsePointer === true;
  const mobilePlatform = input.mobilePlatform === true;
  const compactDevice = viewportWidth <= 760 || compactPointer || mobilePlatform;
  const saveData = input.saveData === true;
  const knownLowMemory = memoryGB !== null && memoryGB <= 4;
  const knownLowCpu = cpuCores !== null && cpuCores <= 4;
  const weakGpuLimit = maxTextureSize !== null && maxTextureSize < 4096;
  const lowEndDevice = compactDevice || knownLowMemory || knownLowCpu || weakGpuLimit || saveData;
  const highEndDevice = !compactDevice && !saveData &&
    memoryGB !== null && memoryGB >= 8 &&
    cpuCores !== null && cpuCores >= 8 &&
    (maxTextureSize === null || maxTextureSize >= 8192);
  const initialTier = highEndDevice ? "high" : lowEndDevice ? "performance" : "balanced";
  const reasons = [];
  if (compactDevice) reasons.push("작은 화면 또는 터치 기기");
  if (knownLowMemory) reasons.push("메모리 여유가 적은 기기");
  if (knownLowCpu) reasons.push("CPU 코어 수가 적은 기기");
  if (weakGpuLimit) reasons.push("그래픽 최대 텍스처 크기 제한");
  if (saveData) reasons.push("데이터 절약 모드");
  if (!reasons.length) reasons.push(highEndDevice ? "고성능 데스크톱 기준" : "일반 기기 기준");
  return {
    viewportWidth, viewportHeight, devicePixelRatio,
    cpuCores, memoryGB, maxTextureSize,
    compactDevice, lowEndDevice, highEndDevice, saveData,
    initialTier, reasons
  };
}

export function createAdaptivePerformanceGovernor(profile = analyzeDeviceProfile(), options = {}) {
  const windowDurationMs = Math.max(500, Number(options.windowDurationMs) || 1800);
  const degradeWindowsRequired = Math.max(1, Math.floor(Number(options.degradeWindowsRequired) || 2));
  const recoverWindowsRequired = Math.max(2, Math.floor(Number(options.recoverWindowsRequired) || 6));
  let tierIndex = TIER_INDEX.get(options.initialTier) ?? TIER_INDEX.get(profile.initialTier) ?? 1;
  const initialTierIndex = tierIndex;
  const maximumTierIndex = profile.highEndDevice ? 0 : 1;
  let badWindows = 0, goodWindows = 0;
  let frameWindow = [], windowDuration = 0;
  let renderFrameWindow = [], renderWindowDuration = 0;
  let lastWindow = {
    fps: 0, frameP50Ms: 0, frameP95Ms: 0, samples: 0,
    state: "측정 중", changed: false
  };
  let lastSimulationCostMs = 0, maxSimulationCostMs = 0;
  let totalDowngrades = 0, totalRecoveries = 0;
  let lastChangeReason = "기기 성능 분석 결과로 초기 품질을 설정했습니다.";

  function currentTier() { return PERFORMANCE_TIERS[tierIndex]; }
  function snapshot() {
    const tier = currentTier();
    return {
      tier: tier.id,
      tierLabel: tier.label,
      targetFps: tier.targetFps,
      renderIntervalMs: tier.renderIntervalMs,
      animationStride: tier.animationStride,
      deviceProfile: profile,
      fps: lastWindow.fps,
      frameP50Ms: lastWindow.frameP50Ms,
      frameP95Ms: lastWindow.frameP95Ms,
      samples: lastWindow.samples,
      renderFps: lastWindow.renderFps || 0,
      renderFrameP95Ms: lastWindow.renderFrameP95Ms || 0,
      renderSamples: lastWindow.renderSamples || 0,
      state: lastWindow.state,
      lastSimulationCostMs: Number(lastSimulationCostMs.toFixed(2)),
      maxSimulationCostMs: Number(maxSimulationCostMs.toFixed(2)),
      totalDowngrades, totalRecoveries,
      lastChangeReason,
      stableWindows: goodWindows,
      pressureWindows: badWindows,
      initialTier: PERFORMANCE_TIERS[initialTierIndex].id
    };
  }

  function recordSimulationCost(costMs) {
    if (!Number.isFinite(costMs) || costMs < 0) return;
    lastSimulationCostMs = costMs;
    maxSimulationCostMs = Math.max(maxSimulationCostMs, costMs);
  }

  function recordRenderFrame(frameMs) {
    if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 1000) return;
    const measuredFrameMs = Math.min(250, frameMs);
    renderFrameWindow.push(measuredFrameMs);
    renderWindowDuration += measuredFrameMs;
    if (renderFrameWindow.length > 240) renderWindowDuration -= renderFrameWindow.shift();
  }

  function pushFrame(frameMs) {
    if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 1000) return null;
    const measuredFrameMs = Math.min(250, frameMs);
    frameWindow.push(measuredFrameMs);
    windowDuration += measuredFrameMs;
    if (frameWindow.length > 240) windowDuration -= frameWindow.shift();
    if (windowDuration < windowDurationMs || frameWindow.length < 12) return null;

    const sampleCount = frameWindow.length;
    const fps = sampleCount * 1000 / windowDuration;
    const p50 = percentile(frameWindow, 0.50);
    const p95 = percentile(frameWindow, 0.95);
    const tier = currentTier();
    const renderSampleCount = renderFrameWindow.length;
    const renderFps = renderSampleCount >= 12 ? renderSampleCount * 1000 / renderWindowDuration : null;
    const renderP95 = renderSampleCount >= 12 ? percentile(renderFrameWindow, 0.95) : 0;
    const renderOverloaded = renderFps !== null && renderFps < tier.targetFps * 0.82;
    const renderComfortable = renderFps === null || renderFps >= tier.targetFps * 0.95;
    const overloaded = fps < tier.degradeFps || p95 > tier.degradeP95 || renderOverloaded;
    const comfortablyStable = fps >= tier.recoverFps && p95 <= tier.recoverP95 && renderComfortable;
    let changed = false;

    if (overloaded && tierIndex < PERFORMANCE_TIERS.length - 1) {
      badWindows++;
      goodWindows = 0;
      const severe = fps < 20 || p95 > 48;
      if (severe || badWindows >= degradeWindowsRequired) {
        tierIndex = Math.min(PERFORMANCE_TIERS.length - 1, tierIndex + 1);
        totalDowngrades++;
        changed = true;
        badWindows = 0;
        lastChangeReason = "프레임 지연이 지속됩니다. 현재 그래픽 프로필은 유지합니다.";
      }
    } else if (comfortablyStable && tierIndex > maximumTierIndex) {
      goodWindows++;
      badWindows = 0;
      if (goodWindows >= recoverWindowsRequired) {
        tierIndex = Math.max(0, tierIndex - 1);
        totalRecoveries++;
        changed = true;
        goodWindows = 0;
        lastChangeReason = "프레임 여유가 회복되었습니다. 현재 그래픽 프로필을 유지합니다.";
      }
    } else {
      badWindows = Math.max(0, badWindows - 1);
      goodWindows = 0;
    }

    lastWindow = {
      fps: Math.round(fps),
      frameP50Ms: Number(p50.toFixed(2)),
      frameP95Ms: Number(p95.toFixed(2)),
      samples: sampleCount,
      renderFps: renderFps === null ? 0 : Math.round(renderFps),
      renderFrameP95Ms: Number(renderP95.toFixed(2)),
      renderSamples: renderSampleCount,
      state: overloaded ? "부하 감지" : comfortablyStable ? "안정" : "관찰 중",
      changed
    };
    frameWindow = [];
    windowDuration = 0;
    renderFrameWindow = [];
    renderWindowDuration = 0;
    return changed ? snapshot() : null;
  }

  return {
    pushFrame,
    recordRenderFrame,
    recordSimulationCost,
    snapshot,
    currentTier,
    getTierIndex: () => tierIndex
  };
}
