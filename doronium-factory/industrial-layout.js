/* Doronium Factory — 8×8 large industrial plots, ownership, gate and producer rules.
   Pure simulation data: no renderer, DOM, storage or network dependencies. */
export const INDUSTRIAL_GRID_SIZE = 8;
export const INDUSTRIAL_PLOT_TILE_SIZE = 8;
export const INDUSTRIAL_TILE_METERS = 32;
export const INDUSTRIAL_ESTATE_TILE_SIZE = INDUSTRIAL_GRID_SIZE * INDUSTRIAL_PLOT_TILE_SIZE;
export const INDUSTRIAL_ORIGIN = Object.freeze({ x: 36, z: 20 });
export const INDUSTRIAL_STARTER_LAYOUT_VERSION = 2;
export const INDUSTRIAL_STARTER_PLOTS = Object.freeze(
  Array.from({ length: 6 }, (_, index) => Object.freeze({ x: index + 1, z: 7 }))
);
export const INDUSTRIAL_CORE_PLOTS = INDUSTRIAL_STARTER_PLOTS;
export const INDUSTRIAL_STARTING_FLOOR = 0;
export const INDUSTRIAL_GATE = Object.freeze({
  side: "south",
  centerX: INDUSTRIAL_ORIGIN.x + INDUSTRIAL_ESTATE_TILE_SIZE / 2,
  outsideDepth: 18,
  halfWidth: 1.5
});
export const INDUSTRIAL_START_POSITION = Object.freeze({
  x: INDUSTRIAL_GATE.centerX,
  z: INDUSTRIAL_ORIGIN.z + INDUSTRIAL_ESTATE_TILE_SIZE - 4
});

export const INDUSTRIAL_PRODUCERS = Object.freeze({
  dori: Object.freeze({ id: "dori", label: "돌이", output: "doriFur", cooldownSeconds: 45, quality: 92, purity: 96 }),
  meatTree: Object.freeze({ id: "meatTree", label: "고기가 자라는 나무", output: "doriMeat", cooldownSeconds: 60, quality: 90, purity: 90 })
});

// Suppliers and service destinations live in the outdoor apron south of the wall.
export const INDUSTRIAL_OUTDOOR_YARD = Object.freeze({
  minXOffset: -1,
  maxXOffset: 3, // exclusive, relative to the estate's east edge
  depth: 26
});
export const INDUSTRIAL_OUTDOOR_SITES = Object.freeze({
  dori: Object.freeze({ x: 43, z: 94 }),
  meatTree: Object.freeze({ x: 52, z: 94 }),
  salesShop: Object.freeze({ x: 61, z: 94 }),
  mineEntrance: Object.freeze({ x: 70, z: 94 }),
  harbor: Object.freeze({ x: 80, z: 94 })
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
  return Number.isInteger(px) && Number.isInteger(pz) && px >= 0 && pz >= 0 && px < INDUSTRIAL_GRID_SIZE && pz < INDUSTRIAL_GRID_SIZE;
}
export function worldToIndustrialPlot(worldX, worldZ, origin = INDUSTRIAL_ORIGIN) {
  const x = Math.floor((Number(worldX) - Number(origin.x)) / INDUSTRIAL_PLOT_TILE_SIZE);
  const z = Math.floor((Number(worldZ) - Number(origin.z)) / INDUSTRIAL_PLOT_TILE_SIZE);
  return isIndustrialPlotInBounds(x, z) ? { x, z } : null;
}
export function industrialPlotToWorld(x, z, origin = INDUSTRIAL_ORIGIN) {
  if (!isIndustrialPlotInBounds(x, z)) return null;
  return { x: Number(origin.x) + Number(x) * INDUSTRIAL_PLOT_TILE_SIZE, z: Number(origin.z) + Number(z) * INDUSTRIAL_PLOT_TILE_SIZE };
}
export function industrialPlotCenterToWorld(x, z, origin = INDUSTRIAL_ORIGIN) {
  const topLeft = industrialPlotToWorld(x, z, origin);
  return topLeft ? { x: topLeft.x + (INDUSTRIAL_PLOT_TILE_SIZE - 1) / 2, z: topLeft.z + (INDUSTRIAL_PLOT_TILE_SIZE - 1) / 2 } : null;
}
export function isIndustrialCellInsideEstate(x, z, origin = INDUSTRIAL_ORIGIN) {
  const px = Number(x), pz = Number(z);
  return Number.isFinite(px) && Number.isFinite(pz) &&
    px >= origin.x && pz >= origin.z &&
    px < origin.x + INDUSTRIAL_ESTATE_TILE_SIZE &&
    pz < origin.z + INDUSTRIAL_ESTATE_TILE_SIZE;
}
export function isIndustrialPlotOwned(industrial, x, z, floor = 0) {
  if (!isIndustrialPlotInBounds(x, z)) return false;
  const state = industrial?.version === 2 && Array.isArray(industrial.ownedPlots) ? industrial : normalizeIndustrialState(industrial);
  const level = Math.max(0, Math.floor(Number(floor) || 0));
  return level < state.unlockedFloors && state.ownedPlots.includes(industrialPlotKey(level, x, z));
}
export function isIndustrialPlotCellBlocked(industrial, worldX, worldZ, floor = 0) {
  const state = industrial?.version === 2 && Array.isArray(industrial.ownedPlots) ? industrial : normalizeIndustrialState(industrial);
  const plot = worldToIndustrialPlot(worldX, worldZ, state.origin);
  if (!plot) return false;
  const level = Math.max(0, Math.floor(Number(floor) || 0));
  return level >= state.unlockedFloors || !state.ownedPlots.includes(industrialPlotKey(level, plot.x, plot.z));
}
export function isIndustrialServiceRoadCell(industrial, worldX, worldZ) {
  const state = industrial?.version === 2 && Array.isArray(industrial.ownedPlots) ? industrial : normalizeIndustrialState(industrial);
  const cellX = Math.floor(Number(worldX) + .5), cellZ = Math.floor(Number(worldZ) + .5);
  const maxX = state.origin.x + INDUSTRIAL_ESTATE_TILE_SIZE - 1;
  const maxZ = state.origin.z + INDUSTRIAL_ESTATE_TILE_SIZE - 1;
  const yardMinX = state.origin.x + INDUSTRIAL_OUTDOOR_YARD.minXOffset;
  const yardMaxXExclusive = state.origin.x + INDUSTRIAL_ESTATE_TILE_SIZE + INDUSTRIAL_OUTDOOR_YARD.maxXOffset;
  return cellZ > maxZ && cellZ <= maxZ + INDUSTRIAL_OUTDOOR_YARD.depth &&
    cellX >= yardMinX && cellX < yardMaxXExclusive && cellX <= maxX + INDUSTRIAL_OUTDOOR_YARD.maxXOffset;
}
export function isIndustrialMovementBlocked(industrial, fromX, fromZ, toX, toZ, floor = 0) {
  const state = industrial?.version === 2 && Array.isArray(industrial.ownedPlots) ? industrial : normalizeIndustrialState(industrial);
  const fromCellX = Math.floor(Number(fromX) + .5), fromCellZ = Math.floor(Number(fromZ) + .5);
  const toCellX = Math.floor(Number(toX) + .5), toCellZ = Math.floor(Number(toZ) + .5);
  const origin = state.origin;
  const maxX = origin.x + INDUSTRIAL_ESTATE_TILE_SIZE - 1;
  const maxZ = origin.z + INDUSTRIAL_ESTATE_TILE_SIZE - 1;
  const fromInside = isIndustrialCellInsideEstate(fromCellX, fromCellZ, origin);
  const toInside = isIndustrialCellInsideEstate(toCellX, toCellZ, origin);
  if (toInside && isIndustrialPlotCellBlocked(state, toCellX, toCellZ, floor)) return true;
  if (fromInside !== toInside) {
    const southExit = fromInside && toCellZ > maxZ && fromCellZ === maxZ &&
      toCellX === fromCellX && Math.abs(toCellX - INDUSTRIAL_GATE.centerX) <= INDUSTRIAL_GATE.halfWidth;
    const southEntry = !fromInside && toInside && fromCellZ > maxZ && toCellZ === maxZ &&
      toCellX === fromCellX && Math.abs(toCellX - INDUSTRIAL_GATE.centerX) <= INDUSTRIAL_GATE.halfWidth;
    return !(state.doors.factoryGateOpen && (southExit || southEntry));
  }
  if (!toInside) {
    return !isIndustrialServiceRoadCell(state, toCellX, toCellZ);
  }
  return false;
}

export function createIndustrialState() {
  return {
    version: 2,
    starterLayoutVersion: INDUSTRIAL_STARTER_LAYOUT_VERSION,
    origin: { ...INDUSTRIAL_ORIGIN },
    plotTileSize: INDUSTRIAL_PLOT_TILE_SIZE,
    gridWidth: INDUSTRIAL_GRID_SIZE,
    gridDepth: INDUSTRIAL_GRID_SIZE,
    activeFloor: INDUSTRIAL_STARTING_FLOOR,
    unlockedFloors: 1,
    ownedPlots: INDUSTRIAL_CORE_PLOTS.map(plot => industrialPlotKey(0, plot.x, plot.z)),
    doors: { factoryGateOpen: false },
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
  // Version-one saves used one world tile per plot. Keep plot ownership IDs and
  // building/player world coordinates; remap only the estate origin/plot scale.
  const migrated = Number(value.version || 1) < 2 || Number(value.plotTileSize || 1) < INDUSTRIAL_PLOT_TILE_SIZE;
  const origin = migrated
    ? { ...INDUSTRIAL_ORIGIN }
    : value.origin && Number.isFinite(Number(value.origin.x)) && Number.isFinite(Number(value.origin.z))
      ? { x: Math.floor(Number(value.origin.x)), z: Math.floor(Number(value.origin.z)) }
      : fresh.origin;
  const owned = Array.isArray(value.ownedPlots)
    ? value.ownedPlots.filter(key => typeof key === "string" && /^\d+:\d+:\d+$/.test(key))
    : fresh.ownedPlots;
  const legacyCentralOwnership = value.starterLayoutVersion !== INDUSTRIAL_STARTER_LAYOUT_VERSION &&
    owned.some(key => ["0:3:3", "0:4:3", "0:3:4", "0:4:4"].includes(key));
  const legacyAccessPlots = legacyCentralOwnership ? ["0:4:5", "0:4:6"] : [];
  const maxOwnedFloor = owned.reduce((max, key) => Math.max(max, Number(key.split(":")[0]) || 0), 0);
  const unlockedFloors = Math.max(1, Math.floor(Number(value.unlockedFloors) || 1), maxOwnedFloor + 1);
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
    starterLayoutVersion: INDUSTRIAL_STARTER_LAYOUT_VERSION,
    origin,
    plotTileSize: INDUSTRIAL_PLOT_TILE_SIZE,
    gridWidth: INDUSTRIAL_GRID_SIZE,
    gridDepth: INDUSTRIAL_GRID_SIZE,
    activeFloor: Math.min(unlockedFloors - 1, Math.max(0, Math.floor(Number(value.activeFloor) || 0))),
    unlockedFloors,
    ownedPlots: [...new Set([...fresh.ownedPlots, ...legacyAccessPlots, ...owned.filter(key => (Number(key.split(":")[0]) || 0) < unlockedFloors)])],
    doors: { ...fresh.doors, ...(value.doors || {}), factoryGateOpen: value.doors?.factoryGateOpen === true },
    producers
  };
}

 // Relocate the original fixed service nodes outside the enclosed factory.
 // Preserve all node fields and translate saved meat drops by the same delta.
export function relocateIndustrialOutdoorSupplierNodes(nodes, seen = {}) {
  if (!nodes || typeof nodes !== "object" || Array.isArray(nodes)) return { nodes, seen, changed: false, moved: [] };
  const legacy = [
    { type: "wildDori", from: { x: 48, z: 80 }, to: INDUSTRIAL_OUTDOOR_SITES.dori },
    { type: "meatTree", from: { x: 56, z: 80 }, to: INDUSTRIAL_OUTDOOR_SITES.meatTree },
    { type: "salesShop", from: { x: 72, z: 80 }, to: INDUSTRIAL_OUTDOOR_SITES.salesShop },
    { type: "mineEntrance", from: { x: 80, z: 80 }, to: INDUSTRIAL_OUTDOOR_SITES.mineEntrance },
    { type: "harbor", from: { x: 88, z: 80 }, to: INDUSTRIAL_OUTDOOR_SITES.harbor }
  ];
  const visibility = seen && typeof seen === "object" && !Array.isArray(seen) ? seen : {};
  const moved = [];
  for (const entry of legacy) {
    const fromKey = entry.from.x + "," + entry.from.z;
    const toKey = entry.to.x + "," + entry.to.z;
    const node = nodes[fromKey];
    if (!node || node.type !== entry.type || fromKey === toKey) continue;
    // Never overwrite an unrelated saved node occupying the destination.
    if (Object.prototype.hasOwnProperty.call(nodes, toKey) && nodes[toKey] !== node) continue;
    const dx = entry.to.x - entry.from.x, dz = entry.to.z - entry.from.z;
    if (entry.type === "meatTree" && Array.isArray(node.meatDrops)) {
      node.meatDrops = node.meatDrops.map(drop => {
        if (!drop || typeof drop !== "object") return drop;
        return {
          ...drop,
          ...(Number.isFinite(Number(drop.x)) ? { x: Number(drop.x) + dx } : {}),
          ...(Number.isFinite(Number(drop.z)) ? { z: Number(drop.z) + dz } : {})
        };
      });
    }
    delete nodes[fromKey];
    nodes[toKey] = node;
    if (visibility[fromKey]) visibility[toKey] = true;
    delete visibility[fromKey];
    moved.push({ type: entry.type, from: fromKey, to: toKey });
  }
  return { nodes, seen: visibility, changed: moved.length > 0, moved };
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
export function toggleIndustrialDoor(industrial, doorId = "factoryGate") {
  const state = normalizeIndustrialState(industrial);
  if (doorId !== "factoryGate") return { ok: false, reason: "UNKNOWN_DOOR", state };
  state.doors.factoryGateOpen = !state.doors.factoryGateOpen;
  return { ok: true, state, isOpen: state.doors.factoryGateOpen };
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
  return { ok: true, state, item: { id: definition.output, qty: 1, quality: definition.quality, purity: definition.purity, synthetic: false } };
}
