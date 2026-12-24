import test from "node:test";
import assert from "node:assert/strict";
import {
  INDUSTRIAL_GRID_SIZE, INDUSTRIAL_PLOT_TILE_SIZE, INDUSTRIAL_ORIGIN, INDUSTRIAL_CORE_PLOTS,
  INDUSTRIAL_CONVEYORS, createIndustrialState, normalizeIndustrialState, isIndustrialPlotInBounds,
  worldToIndustrialPlot, industrialPlotToWorld, industrialPlotCenterToWorld, isIndustrialPlotOwned,
  calculateIndustrialPlotPrice, purchaseIndustrialPlot, calculateIndustrialFloorPrice, purchaseIndustrialFloor,
  canBuildOnIndustrialPlot, isIndustrialPlotCellBlocked, isIndustrialMovementBlocked, toggleIndustrialDoor,
  harvestIndustrialProducer
} from "./industrial-layout.js";

test("industrial estate remains an 8x8 parcel grid, with each parcel expanded to 8x8 world tiles", () => {
  assert.equal(INDUSTRIAL_GRID_SIZE, 8);
  assert.equal(INDUSTRIAL_PLOT_TILE_SIZE, 8);
  assert.deepEqual(INDUSTRIAL_ORIGIN, { x: 36, z: 20 });
  assert.equal(INDUSTRIAL_CORE_PLOTS.length, 4);
  assert.equal(isIndustrialPlotInBounds(0, 0), true);
  assert.equal(isIndustrialPlotInBounds(7, 7), true);
  assert.equal(isIndustrialPlotInBounds(8, 7), false);
  assert.equal(isIndustrialPlotInBounds(-1, 0), false);
});
test("legacy world coordinates keep all four central starter parcels and suppliers", () => {
  const state = createIndustrialState();
  assert.deepEqual(worldToIndustrialPlot(72, 52), { x: 4, z: 4 });
  assert.deepEqual(worldToIndustrialPlot(69, 51), { x: 4, z: 3 });
  assert.deepEqual(worldToIndustrialPlot(66, 52), { x: 3, z: 4 });
  assert.equal(isIndustrialPlotOwned(state, 3, 3), true);
  assert.equal(isIndustrialPlotOwned(state, 4, 4), true);
  assert.equal(isIndustrialPlotOwned(state, 0, 0), false);
});
test("plot world coordinates convert by 8 tiles and round-trip", () => {
  const world = industrialPlotToWorld(2, 6);
  assert.deepEqual(world, { x: 52, z: 68 });
  assert.deepEqual(worldToIndustrialPlot(world.x + 7, world.z + 7), { x: 2, z: 6 });
  assert.deepEqual(industrialPlotCenterToWorld(3, 3), { x: 63.5, z: 47.5 });
  assert.equal(worldToIndustrialPlot(35, 20), null);
});
test("v1 saves migrate plot scale and origin without losing owned plots, floor progress or producer history", () => {
  const normalized = normalizeIndustrialState({
    version: 1, origin: { x: 68, z: 48 }, ownedPlots: ["0:0:0", "0:3:3", "2:7:7"],
    unlockedFloors: 3, activeFloor: 2, producers: { dori: { harvests: 17, cooldownUntil: 90 } }
  });
  assert.equal(normalized.version, 2);
  assert.deepEqual(normalized.origin, INDUSTRIAL_ORIGIN);
  assert.equal(normalized.plotTileSize, 8);
  assert.equal(normalized.ownedPlots.includes("0:0:0"), true);
  assert.equal(normalized.ownedPlots.includes("2:7:7"), true);
  assert.equal(normalized.activeFloor, 2);
  assert.equal(normalized.producers.dori.harvests, 17);
  assert.equal(normalized.producers.dori.cooldownUntil, 90);
});
test("plot purchases are individual, balance-safe and idempotent", () => {
  const initial = createIndustrialState();
  const price = calculateIndustrialPlotPrice(2, 3, 0);
  const bought = purchaseIndustrialPlot(initial, 2, 3, 0, price);
  assert.equal(bought.ok, true);
  assert.equal(bought.money, 0);
  assert.equal(isIndustrialPlotOwned(bought.state, 2, 3), true);
  const duplicate = purchaseIndustrialPlot(bought.state, 2, 3, 0, 100000);
  assert.equal(duplicate.reason, "ALREADY_OWNED");
  const poor = purchaseIndustrialPlot(initial, 0, 0, 0, price - 1);
  assert.equal(poor.reason, "INSUFFICIENT_FUNDS");
  assert.equal(poor.money, price - 1);
});
test("build permission covers every tile in a purchased parcel and rejects locked land", () => {
  const state = createIndustrialState();
  assert.equal(canBuildOnIndustrialPlot(state, 72, 52), true);
  assert.equal(canBuildOnIndustrialPlot(state, 66, 52), true);
  assert.equal(canBuildOnIndustrialPlot(state, 68, 51), true);
  assert.equal(canBuildOnIndustrialPlot(state, 52, 52), false);
  assert.equal(isIndustrialPlotCellBlocked(state, 52, 52), true);
  assert.equal(isIndustrialPlotCellBlocked(state, 72, 52), false);
});
test("plot walls stop movement into locked land and wall-to-wall traversal", () => {
  const state = createIndustrialState();
  assert.equal(isIndustrialMovementBlocked(state, 72, 52, 73, 52), false);
  assert.equal(isIndustrialMovementBlocked(state, 72, 52, 68, 52), false);
  assert.equal(isIndustrialMovementBlocked(state, 60, 52, 59, 52), true);
  assert.equal(isIndustrialMovementBlocked(state, 52, 52, 53, 52), true);
});
test("south factory gate opens for passage only when its saved state is open", () => {
  const initial = createIndustrialState();
  const entrancePlot = purchaseIndustrialPlot(initial, 4, 7, 0, 100000);
  assert.equal(entrancePlot.ok, true);
  const state = entrancePlot.state;
  const from = { x: 68, z: 83 }, to = { x: 68, z: 84 };
  assert.equal(isIndustrialMovementBlocked(state, from.x, from.z, to.x, to.z), true);
  assert.equal(isIndustrialMovementBlocked(state, 68, 84, 68, 83), true);
  const opened = toggleIndustrialDoor(state);
  assert.equal(opened.ok, true);
  assert.equal(opened.isOpen, true);
  assert.equal(isIndustrialMovementBlocked(opened.state, from.x, from.z, to.x, to.z), false);
  assert.equal(isIndustrialMovementBlocked(opened.state, 68, 84, 68, 83), false);
  const closed = toggleIndustrialDoor(opened.state);
  assert.equal(closed.isOpen, false);
  assert.equal(isIndustrialMovementBlocked(closed.state, from.x, from.z, to.x, to.z), true);
  assert.equal(isIndustrialMovementBlocked(opened.state, 68, 83, 68, 84), false);
  assert.equal(isIndustrialMovementBlocked(opened.state, 61, 83, 61, 84), true);
});
test("upper factory floors unlock individually and keep plot ownership separate", () => {
  const initial = createIndustrialState();
  const locked = purchaseIndustrialPlot(initial, 2, 2, 1, 100000);
  assert.equal(locked.reason, "FLOOR_LOCKED");
  const price = calculateIndustrialFloorPrice(1);
  const poor = purchaseIndustrialFloor(initial, price - 1);
  assert.equal(poor.reason, "INSUFFICIENT_FUNDS");
  const bought = purchaseIndustrialFloor(initial, price);
  assert.equal(bought.ok, true);
  assert.equal(bought.floor, 1);
  assert.equal(bought.state.unlockedFloors, 2);
  assert.equal(bought.state.activeFloor, 1);
  assert.equal(isIndustrialPlotOwned(bought.state, 3, 3, 0), true);
  assert.equal(isIndustrialPlotOwned(bought.state, 3, 3, 1), false);
  const upperPrice = calculateIndustrialPlotPrice(2, 2, 1);
  const upper = purchaseIndustrialPlot(bought.state, 2, 2, 1, upperPrice);
  assert.equal(upper.ok, true);
  assert.equal(isIndustrialPlotOwned(upper.state, 2, 2, 1), true);
  assert.equal(isIndustrialPlotOwned(upper.state, 2, 2, 0), false);
});
test("all planned conveyor families remain present and operational", () => {
  assert.equal(Object.keys(INDUSTRIAL_CONVEYORS).length, 12);
  for (const belt of Object.values(INDUSTRIAL_CONVEYORS)) {
    assert.ok(belt.speed > 0);
    assert.ok(belt.capacity > 0);
    assert.ok(belt.shape);
  }
});
test("Dori and the meat tree yield their correct non-synthetic resources", () => {
  let state = createIndustrialState();
  const fur = harvestIndustrialProducer(state, "dori", 100);
  assert.equal(fur.ok, true);
  assert.equal(fur.item.id, "doriFur");
  assert.equal(fur.item.synthetic, false);
  const blocked = harvestIndustrialProducer(fur.state, "dori", 120);
  assert.equal(blocked.reason, "COOLDOWN");
  const meat = harvestIndustrialProducer(fur.state, "meatTree", 100);
  assert.equal(meat.ok, true);
  assert.equal(meat.item.id, "doriMeat");
  assert.equal(meat.item.synthetic, false);
});
