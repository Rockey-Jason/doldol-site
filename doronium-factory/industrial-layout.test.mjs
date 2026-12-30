import test from "node:test";
import assert from "node:assert/strict";
import {
  INDUSTRIAL_GRID_SIZE, INDUSTRIAL_PLOT_TILE_SIZE, INDUSTRIAL_ORIGIN, INDUSTRIAL_GATE, INDUSTRIAL_STARTER_PLOTS,
  INDUSTRIAL_START_POSITION, INDUSTRIAL_CORE_PLOTS, INDUSTRIAL_CONVEYORS, createIndustrialState,
  normalizeIndustrialState, isIndustrialPlotInBounds, worldToIndustrialPlot, industrialPlotToWorld,
  industrialPlotCenterToWorld, isIndustrialPlotOwned, isIndustrialServiceRoadCell,
  calculateIndustrialPlotPrice, purchaseIndustrialPlot, calculateIndustrialFloorPrice, purchaseIndustrialFloor,
  canBuildOnIndustrialPlot, isIndustrialPlotCellBlocked, isIndustrialMovementBlocked, toggleIndustrialDoor,
  harvestIndustrialProducer, INDUSTRIAL_OUTDOOR_SITES, INDUSTRIAL_OUTDOOR_YARD,
  relocateIndustrialOutdoorSupplierNodes
} from "./industrial-layout.js";

test("industrial estate remains an 8x8 parcel grid, with each parcel expanded to 8x8 world tiles", () => {
  assert.equal(INDUSTRIAL_GRID_SIZE, 8);
  assert.equal(INDUSTRIAL_PLOT_TILE_SIZE, 8);
  assert.deepEqual(INDUSTRIAL_ORIGIN, { x: 36, z: 20 });
  assert.equal(INDUSTRIAL_STARTER_PLOTS.length, 6);
  assert.deepEqual(INDUSTRIAL_STARTER_PLOTS.map(plot => [plot.x, plot.z]), [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]]);
  assert.deepEqual(INDUSTRIAL_START_POSITION, { x: 68, z: 80 });
  assert.equal(isIndustrialPlotInBounds(0, 0), true);
  assert.equal(isIndustrialPlotInBounds(7, 7), true);
  assert.equal(isIndustrialPlotInBounds(8, 7), false);
  assert.equal(isIndustrialPlotInBounds(-1, 0), false);
});
test("fresh estates begin with six contiguous south-perimeter plots", () => {
  const state = createIndustrialState();
  assert.equal(isIndustrialPlotOwned(state, 1, 7), true);
  assert.equal(isIndustrialPlotOwned(state, 6, 7), true);
  assert.equal(isIndustrialPlotOwned(state, 0, 7), false);
  assert.equal(isIndustrialPlotOwned(state, 3, 4), false);
  assert.deepEqual(worldToIndustrialPlot(48, 80), { x: 1, z: 7 });
  assert.deepEqual(worldToIndustrialPlot(68, 80), { x: 4, z: 7 });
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
  assert.equal(normalized.ownedPlots.includes("0:1:7"), true);
  assert.equal(normalized.ownedPlots.includes("0:4:5"), true);
  assert.equal(normalized.ownedPlots.includes("0:4:6"), true);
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
  assert.equal(canBuildOnIndustrialPlot(state, 48, 80), true);
  assert.equal(canBuildOnIndustrialPlot(state, 68, 80), true);
  assert.equal(canBuildOnIndustrialPlot(state, 88, 80), true);
  assert.equal(canBuildOnIndustrialPlot(state, 52, 52), false);
  assert.equal(isIndustrialPlotCellBlocked(state, 52, 52), true);
  assert.equal(isIndustrialPlotCellBlocked(state, 68, 80), false);
});
test("plot walls stop movement into locked land and wall-to-wall traversal", () => {
  const state = createIndustrialState();
  assert.equal(isIndustrialMovementBlocked(state, 68, 80, 69, 80), false);
  assert.equal(isIndustrialMovementBlocked(state, 68, 80, 67, 80), false);
  assert.equal(isIndustrialMovementBlocked(state, 91, 80, 92, 80), true);
  assert.equal(isIndustrialMovementBlocked(state, 92, 80, 93, 80), true);
});
test("all five service sites are outside the wall and reachable through the outdoor yard", () => {
  const state = createIndustrialState(), opened = toggleIndustrialDoor(state).state;
  const maxZ = INDUSTRIAL_ORIGIN.z + INDUSTRIAL_GRID_SIZE * INDUSTRIAL_PLOT_TILE_SIZE - 1;
  const yardMinX = INDUSTRIAL_ORIGIN.x + INDUSTRIAL_OUTDOOR_YARD.minXOffset;
  const yardMaxXExclusive = INDUSTRIAL_ORIGIN.x + INDUSTRIAL_GRID_SIZE * INDUSTRIAL_PLOT_TILE_SIZE + INDUSTRIAL_OUTDOOR_YARD.maxXOffset;
  for (const [name, site] of Object.entries(INDUSTRIAL_OUTDOOR_SITES)) {
    assert.ok(site.z > maxZ, name + " must be outside the south wall");
    assert.ok(site.z <= maxZ + INDUSTRIAL_OUTDOOR_YARD.depth, name + " must remain in the outdoor yard");
    assert.ok(site.x >= yardMinX && site.x < yardMaxXExclusive, name + " must remain in the yard's horizontal bounds");
    assert.equal(worldToIndustrialPlot(site.x, site.z), null, name + " is not a purchasable factory plot");
    assert.equal(isIndustrialServiceRoadCell(opened, site.x, site.z), true);
    assert.equal(canBuildOnIndustrialPlot(opened, site.x, site.z), false);
    // Walk from the gate through the outdoor aisle to a neighbouring tile.
    let current = { x: INDUSTRIAL_GATE.centerX, z: maxZ + 1 };
    const target = { x: site.x, z: site.z - 1 };
    const dx = site.x >= current.x ? 1 : -1;
    while (current.x !== target.x) {
      const next = { x: current.x + dx, z: current.z };
      assert.equal(isIndustrialMovementBlocked(opened, current.x, current.z, next.x, next.z), false);
      current = next;
    }
    while (current.z !== target.z) {
      const next = { x: current.x, z: current.z + 1 };
      assert.equal(isIndustrialMovementBlocked(opened, current.x, current.z, next.x, next.z), false);
      current = next;
    }
  }
  assert.equal(isIndustrialServiceRoadCell(opened, yardMinX - 1, maxZ + 4), false);
  assert.equal(isIndustrialServiceRoadCell(opened, yardMaxXExclusive, maxZ + 4), false);
  assert.equal(isIndustrialServiceRoadCell(opened, INDUSTRIAL_GATE.centerX, maxZ + INDUSTRIAL_OUTDOOR_YARD.depth + 1), false);
});

test("legacy suppliers relocate while all node and meat-drop data remain intact", () => {
  const nodes = {
    "48,80": { type: "wildDori", amount: 1, cooldown: 12, producerId: "dori", customField: "preserve" },
    "56,80": { type: "meatTree", amount: 999999, meatDropCounter: 3, nextMeatDropAt: 901,
      meatDrops: [{ id: "MEAT-1", x: 56.25, z: 80.5, qty: 2, quality: 97, purity: 96, synthetic: false }] },
    "72,80": { type: "salesShop", amount: 1 },
    "80,80": { type: "mineEntrance", amount: 1 },
    "88,80": { type: "harbor", amount: 1 }
  };
  const seen = { "48,80": true, "56,80": true, "72,80": true, "80,80": true, "88,80": true };
  const result = relocateIndustrialOutdoorSupplierNodes(nodes, seen);
  assert.equal(result.changed, true);
  assert.equal(result.moved.length, 5);
  for (const [name, type] of [["dori","wildDori"],["meatTree","meatTree"],["salesShop","salesShop"],["mineEntrance","mineEntrance"],["harbor","harbor"]]) {
    const site = INDUSTRIAL_OUTDOOR_SITES[name];
    assert.equal(nodes[site.x + "," + site.z].type, type);
    assert.equal(seen[site.x + "," + site.z], true);
  }
  assert.equal(nodes["48,80"], undefined);
  const dori = nodes[INDUSTRIAL_OUTDOOR_SITES.dori.x + "," + INDUSTRIAL_OUTDOOR_SITES.dori.z];
  assert.equal(dori.cooldown, 12);
  assert.equal(dori.customField, "preserve");
  const tree = nodes[INDUSTRIAL_OUTDOOR_SITES.meatTree.x + "," + INDUSTRIAL_OUTDOOR_SITES.meatTree.z];
  assert.equal(tree.meatDropCounter, 3);
  assert.equal(tree.nextMeatDropAt, 901);
  assert.deepEqual(tree.meatDrops[0], { id: "MEAT-1", x: 52.25, z: 94.5, qty: 2, quality: 97, purity: 96, synthetic: false });
  assert.equal(seen["48,80"], undefined);
});

test("legacy relocation is idempotent and never overwrites an unrelated destination node", () => {
  const nodes = {
    "48,80": { type: "wildDori", amount: 1 },
    "43,94": { type: "unrelatedNode", amount: 9 },
    "56,80": { type: "notMeatTree", amount: 1 }
  };
  const result = relocateIndustrialOutdoorSupplierNodes(nodes, { "48,80": true, "56,80": true });
  assert.equal(result.changed, false);
  assert.deepEqual(result.moved, []);
  assert.equal(nodes["43,94"].type, "unrelatedNode");
  assert.equal(nodes["48,80"].type, "wildDori");
  assert.equal(nodes["56,80"].type, "notMeatTree");
});

test("south perimeter gate joins the six starter plots to a bidirectional service road", () => {
  const state = createIndustrialState();
  const from = { x: 68, z: 83 }, to = { x: 68, z: 84 };
  assert.equal(isIndustrialPlotOwned(state, 4, 7), true);
  assert.equal(isIndustrialMovementBlocked(state, from.x, from.z, to.x, to.z), true);
  assert.equal(isIndustrialMovementBlocked(state, to.x, to.z, from.x, from.z), true);
  const opened = toggleIndustrialDoor(state);
  assert.equal(opened.ok, true);
  assert.equal(opened.isOpen, true);
  assert.equal(isIndustrialMovementBlocked(opened.state, from.x, from.z, to.x, to.z), false);
  assert.equal(isIndustrialMovementBlocked(opened.state, to.x, to.z, from.x, from.z), false);
  assert.equal(isIndustrialServiceRoadCell(opened.state, 68, 84), true);
  assert.equal(isIndustrialServiceRoadCell(opened.state, 78, 84), true);
  assert.equal(isIndustrialServiceRoadCell(opened.state, 43, 94), true);
  const closed = toggleIndustrialDoor(opened.state);
  assert.equal(closed.isOpen, false);
  assert.equal(isIndustrialMovementBlocked(closed.state, 68, 83, 68, 84), true);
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
  assert.equal(isIndustrialPlotOwned(bought.state, 1, 7, 0), true);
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
