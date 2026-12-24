/* Doronium Factory — fixed industrial estate, plot ownership and producer rules.
   Pure simulation data: no renderer, DOM, storage or network dependencies. */

export const INDUSTRIAL_GRID_SIZE = 8;
// One plot is a 4×4 group of the original world tiles (128m × 128m).
export const INDUSTRIAL_PLOT_TILE_SIZE = 8;
// The origin is the north-west plot boundary in world-tile coordinates.
export const INDUSTRIAL_ORIGIN = Object.freeze({ x: 37, z: 20 });
export const INDUSTRIAL_LEGACY_ORIGIN = Object.freeze({ x: 68, z: 48 });
export const INDUSTRIAL_CORE_PLOTS = Object.freeze([
  Object.freeze({ x: 3, z: 3 }),
  Object.freeze({ x: 4, z: 3 }),
  Object.freeze({ x: 3, z: 4 }),
  Object.freeze({ x: 4, z: 4 })
]);
export const INDUSTRIAL_STARTING_FLOOR = 0;

export const INDUSTRIAL_PRODUCERS = Object.freeze({
  dori: Object.freeze({
    id: "dori",
    label: "돌이",
    output: "doriFur",
    cooldownSeconds: 45,
    quality: 92,
    purity: 96
  }),
  meatTree: Object.freeze({
    id: "meatTree",
    label: "고기가 자라는 나무",
    output: "doriMeat",
    cooldownSeconds: 60,
    quality: 90,
    purity: 90
  })
});

export const INDUSTRIAL_CONVEYORS = Object.freeze({
  straight: Object.freeze({ id: "straight", label: "기본 컨테이너 벨트", speed: 1, capacity: 4, power: 0, shape: "straight" }),
  fast: Object.freeze({ id: "fast", label: "고속 컨테이너 벨트", speed: 1.8, capacity: 6, power: 1, shape: "straight" }),
  ultra: Object.freeze({ id: "ultra", label: "초고속 컨테이너 벨트", speed: 3, capacity: 8, power: 2, shape: "straight" }),
  curved: Object.freeze({ id: "curved", label: "곡선 컨테이너 벨트", speed: 1, capacity: 4, power: 0, shape: "curve" }),
  inclined: Object.freeze({ id: "inclined", label: "경사 컨테이너 벨트", speed: 0.9, capacity: 4, power: 1, shape: "incline" }),
  vertical: Object.freeze({ id: "vertical", label: "수직 컨테이너 벨트", speed: 0.75, capacity: 4, power: 2, shape: "vertical" }),
  splitter: Object.freeze({ id: "splitter", label: "분기 컨테이너 벨트", speed: 1, capacity: 6, power: 1, shape: "splitter" }),
  merger: Object.freeze({ id: "merger", label: "합류 컨테이너 벨트", speed: 1, capacity: 8, power: 1, shape: "merger" }),
  filter: Object.freeze({ id: "filter", label: "필터 컨테이너 벨트", speed: 1, capacity: 4, power: 1, shape: "filter" }),
  sorter: Object.freeze({ id: "sorter", label: "자동 분류 컨테이너 벨트", speed: 1, capacity: 6, power: 2, shape: "sorter" }),
  smart: Object.freeze({ id: "smart", label: "스마트 컨테이너 벨트", speed: 1.5, capacity: 8, power: 2, shape: "smart" }),
  highCapacity: Object.freeze({ id: "highCapacity", label: "대용량 컨테이너 벨트", speed: 0.8, capacity: 16, power: 2, shape: "wide" })
});

export function industrialPlotKey(floor, x, z) {
  return `${Math.max(0, Math.floor(Number(floor) || 0))}:${Math.floor(Number(x))}:${Math.floor(Number(z))}`;
}

export function isIndustrialPlotInBounds(x, z) {
  const px = Number(x), pz = Number(z);
  return Number.isInteger(px) && Number.isInteger(pz) &&
    px >= 0 && pz >= 0 && px < INDUSTRIAL_GRID_SIZE && pz < INDUSTRIAL_GRID_SIZE;
}

export function worldToIndustrialPlot(worldX, worldZ, origin = INDUSTRIAL_ORIGIN) {
  const x = Math.floor((Number(worldX) - Number(origin.x)) / INDUSTRIAL_PLOT_TILE_SIZE);
  const z = Math.floor((Number(worldZ) - Number(origin.z)) / INDUSTRIAL_PLOT_TILE_SIZE);
  return isIndustrialPlotInBounds(x, z) ? { x, z } : null;
}

export function industrialPlotToWorld(x, z, origin = INDUSTRIAL_ORIGIN) {
  if (!isIndustrialPlotInBounds(x, z)) return null;
  const centerOffset = (INDUSTRIAL_PLOT_TILE_SIZE - 1) / 2;
  return {
    x: Number(origin.x) + Number(x) * INDUSTRIAL_PLOT_TILE_SIZE + centerOffset,
    z: Number(origin.z) + Number(z) * INDUSTRIAL_PLOT_TILE_SIZE + centerOffset
  };
}

export function createIndustrialState() {
  return {
    version: 2,
    plotTileSize: INDUSTRIAL_PLOT_TILE_SIZE,
    origin: { ...INDUSTRIAL_ORIGIN },
    mainGateOpen: false,
    gridWidth: INDUSTRIAL_GRID_SIZE,
    gridDepth: INDUSTRIAL_GRID_SIZE,
    activeFloor: INDUSTRIAL_STARTING_FLOOR,
    unlockedFloors: 1,
    ownedPlots: INDUSTRIAL_CORE_PLOTS.map(plot => industrialPlotKey(0, plot.x, plot.z)),
    producers: {
      dori: { cooldownUntil: 0, harvests: 0 },
      meatTree: { cooldownUntil: 0, harvests: 0 }
    },
    sales: { unpackaged: true, packagedStages: [1, 2, 3] }
  };
}

export function normalizeIndustrialState(value) {
  const fresh = createIndustrialState();
  if (!value || typeof value !== "object") return fresh;

  const savedScale = Math.floor(Number(value.plotTileSize) || 1);
  const legacyScale = savedScale !== INDUSTRIAL_PLOT_TILE_SIZE;
  const savedOrigin = value.origin && Number.isFinite(Number(value.origin.x)) && Number.isFinite(Number(value.origin.z))
    ? { x: Number(value.origin.x), z: Number(value.origin.z) }
    : { ...INDUSTRIAL_LEGACY_ORIGIN };
  const origin = legacyScale
    ? { ...INDUSTRIAL_ORIGIN }
    : { x: Number(savedOrigin.x), z: Number(savedOrigin.z) };

  const sourceOwned = Array.isArray(value.ownedPlots)
    ? value.ownedPlots.filter(key => typeof key === "string" && /^\d+:\d+:\d+$/.test(key))
    : fresh.ownedPlots;
  const sourceFloors = sourceOwned.reduce((max,key)=>Math.max(max,Number(key.split(":")[0])||0),0);
  const unlockedFloors = Math.max(1,Math.floor(Number(value.unlockedFloors)||1),sourceFloors+1);
  const owned = [];
  for (const key of sourceOwned) {
    const [floor, oldX, oldZ] = key.split(":").map(Number);
    if (floor >= unlockedFloors || !Number.isInteger(oldX) || !Number.isInteger(oldZ)) continue;
    if (legacyScale) {
      // Preserve the real-world location of each legacy plot center when
      // compressing the old 1×1 plot grid into the new 4×4 plot grid.
      const worldX = savedOrigin.x + oldX;
      const worldZ = savedOrigin.z + oldZ;
      const mappedX = Math.floor((worldX - INDUSTRIAL_ORIGIN.x) / INDUSTRIAL_PLOT_TILE_SIZE);
      const mappedZ = Math.floor((worldZ - INDUSTRIAL_ORIGIN.z) / INDUSTRIAL_PLOT_TILE_SIZE);
      if (isIndustrialPlotInBounds(mappedX, mappedZ)) owned.push(industrialPlotKey(floor, mappedX, mappedZ));
    } else if (isIndustrialPlotInBounds(oldX, oldZ)) {
      owned.push(industrialPlotKey(floor, oldX, oldZ));
    }
  }

  const producers = {};
  for (const id of Object.keys(INDUSTRIAL_PRODUCERS)) {
    const source = value.producers?.[id] || {};
    producers[id] = {
      cooldownUntil: Math.max(0, Number(source.cooldownUntil) || 0),
      harvests: Math.max(0, Math.floor(Number(source.harvests) || 0))
    };
  }
  return {
    ...fresh,
    ...value,
    version: 2,
    plotTileSize: INDUSTRIAL_PLOT_TILE_SIZE,
    origin,
    mainGateOpen: value.mainGateOpen === true,
    gridWidth: INDUSTRIAL_GRID_SIZE,
    gridDepth: INDUSTRIAL_GRID_SIZE,
    activeFloor: Math.min(unlockedFloors - 1, Math.max(0, Math.floor(Number(value.activeFloor) || 0))),
    unlockedFloors,
    ownedPlots: [...new Set([...fresh.ownedPlots, ...owned])],
    producers
  };
}

export function calculateIndustrialFloorPrice(nextFloorIndex, basePrice = 12000) {
  const floor = Math.max(1, Math.floor(Number(nextFloorIndex) || 1));
  return Math.ceil((Math.max(1, Number(basePrice) || 12000) + (floor - 1) * 14000) / 100) * 100;
}

export function purchaseIndustrialFloor(industrial, money, basePrice = 12000) {
  const state = normalizeIndustrialState(industrial);
  const floor = state.unlockedFloors;
  const cost = calculateIndustrialFloorPrice(floor, basePrice);
  const balance = Math.max(0, Number(money) || 0);
  if (balance < cost) return { ok: false, reason: "INSUFFICIENT_FUNDS", cost, state, money: balance };
  state.unlockedFloors = floor + 1;
  state.activeFloor = floor;
  return { ok: true, reason: "PURCHASED", floor, cost, state, money: balance - cost };
}

export function isIndustrialPlotOwned(industrial, x, z, floor = 0) {
  if (!isIndustrialPlotInBounds(x, z)) return false;
  const state = normalizeIndustrialState(industrial);
  const level = Math.max(0,Math.floor(Number(floor)||0));
  return level < state.unlockedFloors && state.ownedPlots.includes(industrialPlotKey(level, x, z));
}

export function calculateIndustrialPlotPrice(x, z, floor = 0, basePrice = 500) {
  if (!isIndustrialPlotInBounds(x, z)) return Infinity;
  const distance = Math.abs(Number(x) - 3.5) + Math.abs(Number(z) - 3.5);
  const level = Math.max(0, Math.floor(Number(floor) || 0));
  return Math.ceil((Math.max(1, Number(basePrice) || 500) + distance * 90 + level * 350) / 10) * 10;
}

export function purchaseIndustrialPlot(industrial, x, z, floor, money, basePrice = 500) {
  const state = normalizeIndustrialState(industrial);
  const level = Math.max(0, Math.floor(Number(floor) || 0));
  if (!isIndustrialPlotInBounds(x, z)) return { ok: false, reason: "OUT_OF_BOUNDS", state, money: Number(money) || 0 };
  if (level >= state.unlockedFloors) return { ok: false, reason: "FLOOR_LOCKED", state, money: Number(money) || 0 };
  const key = industrialPlotKey(level, x, z);
  if (state.ownedPlots.includes(key)) return { ok: false, reason: "ALREADY_OWNED", state, money: Number(money) || 0 };
  const cost = calculateIndustrialPlotPrice(x, z, level, basePrice);
  const balance = Math.max(0, Number(money) || 0);
  if (balance < cost) return { ok: false, reason: "INSUFFICIENT_FUNDS", cost, state, money: balance };
  state.ownedPlots.push(key);
  return { ok: true, reason: "PURCHASED", cost, state, money: balance - cost };
}

export function canBuildOnIndustrialPlot(industrial, worldX, worldZ, floor = 0) {
  const plot = worldToIndustrialPlot(worldX, worldZ, industrial?.origin || INDUSTRIAL_ORIGIN);
  return !!plot && isIndustrialPlotOwned(industrial, plot.x, plot.z, floor);
}

export function harvestIndustrialProducer(industrial, producerId, nowSeconds) {
  const state = normalizeIndustrialState(industrial);
  const definition = INDUSTRIAL_PRODUCERS[producerId];
  if (!definition) return { ok: false, reason: "UNKNOWN_PRODUCER", state };
  const producer = state.producers[producerId];
  const now = Math.max(0, Number(nowSeconds) || 0);
  if (now < producer.cooldownUntil) {
    return { ok: false, reason: "COOLDOWN", remainingSeconds: producer.cooldownUntil - now, state };
  }
  producer.cooldownUntil = now + definition.cooldownSeconds;
  producer.harvests += 1;
  return {
    ok: true,
    state,
    item: { id: definition.output, qty: 1, quality: definition.quality, purity: definition.purity, synthetic: false }
  };
}
