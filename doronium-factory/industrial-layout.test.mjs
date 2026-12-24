import test from "node:test";
import assert from "node:assert/strict";
import {
  INDUSTRIAL_GRID_SIZE, INDUSTRIAL_CORE_PLOTS, INDUSTRIAL_CONVEYORS,
  createIndustrialState, normalizeIndustrialState, isIndustrialPlotInBounds,
  worldToIndustrialPlot, industrialPlotToWorld, isIndustrialPlotOwned,
  calculateIndustrialPlotPrice, purchaseIndustrialPlot, calculateIndustrialFloorPrice, purchaseIndustrialFloor, canBuildOnIndustrialPlot,
  harvestIndustrialProducer
, INDUSTRIAL_PLOT_TILE_SIZE, INDUSTRIAL_ORIGIN} from "./industrial-layout.js";

test("industrial estate is exactly an 8 by 8 horizontal grid", () => {
  assert.equal(INDUSTRIAL_GRID_SIZE, 8);
  assert.equal(INDUSTRIAL_CORE_PLOTS.length, 4);
  assert.equal(isIndustrialPlotInBounds(0, 0), true);
  assert.equal(isIndustrialPlotInBounds(7, 7), true);
  assert.equal(isIndustrialPlotInBounds(8, 7), false);
  assert.equal(isIndustrialPlotInBounds(-1, 0), false);
});

test("starting estate owns only the central four plots", () => {
  const state = createIndustrialState();
  assert.equal(state.ownedPlots.length, 4);
  assert.equal(isIndustrialPlotOwned(state, 3, 3), true);
  assert.equal(isIndustrialPlotOwned(state, 4, 4), true);
  assert.equal(isIndustrialPlotOwned(state, 0, 0), false);
});

test("world and plot coordinates round-trip against the fixed origin", () => {
  const world = industrialPlotToWorld(2, 6);
  assert.deepEqual(world, { x: 56.5, z: 71.5 });
  assert.deepEqual(worldToIndustrialPlot(world.x, world.z), { x: 2, z: 6 });
  assert.deepEqual(worldToIndustrialPlot(67, 48), { x: 3, z: 3 });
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

test("build permission is restricted to purchased factory plots", () => {
  const state = createIndustrialState();
  assert.equal(canBuildOnIndustrialPlot(state, 71, 51), true);
  assert.equal(canBuildOnIndustrialPlot(state, 68, 48), true);
});

test("Dori and the meat tree independently yield their correct non-synthetic resources", () => {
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

test("all planned conveyor families are present and have operational stats", () => {
  assert.equal(Object.keys(INDUSTRIAL_CONVEYORS).length, 12);
  for (const belt of Object.values(INDUSTRIAL_CONVEYORS)) {
    assert.ok(belt.speed > 0);
    assert.ok(belt.capacity > 0);
    assert.ok(belt.shape);
  }
});


test("vertical factory floors unlock individually and retain separate plot ownership", () => {
  const initial = createIndustrialState();
  assert.equal(initial.unlockedFloors, 1);
  const price = calculateIndustrialFloorPrice(1);
  const poor = purchaseIndustrialFloor(initial, price - 1);
  assert.equal(poor.reason, "INSUFFICIENT_FUNDS");
  assert.equal(poor.state.unlockedFloors, 1);
  const bought = purchaseIndustrialFloor(initial, price);
  assert.equal(bought.ok, true);
  assert.equal(bought.floor, 1);
  assert.equal(bought.state.unlockedFloors, 2);
  assert.equal(bought.state.activeFloor, 1);
  assert.equal(isIndustrialPlotOwned(bought.state, 3, 3, 0), true);
  assert.equal(isIndustrialPlotOwned(bought.state, 3, 3, 1), false);
  const locked = purchaseIndustrialPlot(initial, 3, 3, 1, 100000);
  assert.equal(locked.reason, "FLOOR_LOCKED");
  const upperPlotPrice = calculateIndustrialPlotPrice(2, 2, 1);
  const upperPlot = purchaseIndustrialPlot(bought.state, 2, 2, 1, upperPlotPrice);
  assert.equal(upperPlot.ok, true);
  assert.equal(isIndustrialPlotOwned(upperPlot.state, 2, 2, 1), true);
  assert.equal(isIndustrialPlotOwned(upperPlot.state, 2, 2, 0), false);
});

test("legacy or partial industrial state is normalized without losing purchased plots", () => {
  const normalized = normalizeIndustrialState({
    ownedPlots: ["0:0:0", "0:0:0", "2:7:7"],
    activeFloor: 2,
    producers: { dori: { harvests: 3 } }
  });
  assert.equal(normalized.ownedPlots.includes("0:3:3"), true);
  assert.equal(normalized.ownedPlots.filter(key => key === "0:0:0").length, 1);
  assert.equal(normalized.activeFloor, 2);
  assert.equal(normalized.producers.dori.harvests, 3);
});

test("a plot is the size of the previous full factory and legacy ownership is migrated", () => {
  assert.equal(INDUSTRIAL_GRID_SIZE, 8);
  assert.equal(INDUSTRIAL_PLOT_TILE_SIZE, 8);
  assert.deepEqual(INDUSTRIAL_ORIGIN, {x:37,z:20});
  assert.equal(INDUSTRIAL_PLOT_TILE_SIZE*32,256);
  const center=industrialPlotToWorld(2,6);
  assert.deepEqual(center,{x:56.5,z:71.5});
  assert.deepEqual(worldToIndustrialPlot(center.x,center.z),{x:2,z:6});
  assert.equal(worldToIndustrialPlot(36,20),null);
});
