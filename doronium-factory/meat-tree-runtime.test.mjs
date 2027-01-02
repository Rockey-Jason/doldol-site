import test from "node:test";
import assert from "node:assert/strict";
import {
  MEAT_TREE_DROP_CAPACITY,
  MEAT_TREE_DROP_INTERVAL_SECONDS,
  advanceMeatTreeProduction,
  ensureMeatTreeProductionState,
  findMeatDropById,
  findNearestMeatDrop,
  removeMeatDrop,
  invalidateMeatTreeIndex
} from "./meat-tree-runtime.js";

function fixture(extra = {}) {
  return {
    "56,80": {
      type: "meatTree",
      amount: 999999,
      seed: 12345,
      ...extra
    }
  };
}

test("a legacy meat tree receives drop fields without losing producer state", () => {
  const nodes = fixture({ cooldown: 12, producerId: "meatTree" });
  const result = ensureMeatTreeProductionState(nodes, 100);
  assert.equal(result.changed, true);
  assert.deepEqual(nodes["56,80"].meatDrops, []);
  assert.equal(nodes["56,80"].cooldown, 12);
  assert.equal(nodes["56,80"].producerId, "meatTree");
  assert.equal(nodes["56,80"].nextMeatDropAt, 145);
});

test("production waits for the scheduled interval and spawns a real persisted item", () => {
  const nodes = fixture({ nextMeatDropAt: 160 });
  ensureMeatTreeProductionState(nodes, 100);
  assert.equal(advanceMeatTreeProduction(nodes, 159).count, 0);
  const result = advanceMeatTreeProduction(nodes, 160);
  assert.equal(result.count, 1);
  assert.equal(result.spawned[0].drop.itemID, "doriMeat");
  assert.equal(result.spawned[0].drop.synthetic, false);
  assert.equal(nodes["56,80"].meatDrops.length, 1);
  const restored = JSON.parse(JSON.stringify(nodes));
  assert.equal(findMeatDropById(restored, result.spawned[0].drop.id).drop.id, result.spawned[0].drop.id);
});

test("catch-up creates due drops but never exceeds the tree capacity", () => {
  const nodes = fixture({ nextMeatDropAt: 100 });
  const result = advanceMeatTreeProduction(nodes, 100 + MEAT_TREE_DROP_INTERVAL_SECONDS * 20);
  assert.equal(result.count, MEAT_TREE_DROP_CAPACITY);
  assert.equal(nodes["56,80"].meatDrops.length, MEAT_TREE_DROP_CAPACITY);
  assert.equal(nodes["56,80"].nextMeatDropAt, 100 + MEAT_TREE_DROP_INTERVAL_SECONDS * 21);
});

test("full ground storage advances and persists its next production deadline", () => {
  const drops = Array.from({ length: MEAT_TREE_DROP_CAPACITY }, (_, index) => ({
    id: "meat:56,80:" + (index + 1), itemID: "doriMeat", qty: 1, x: 56, z: 80,
    createdAt: 0, quality: 90, purity: 90, synthetic: false
  }));
  const nodes = fixture({ nextMeatDropAt: 100, meatDrops: drops });
  const first = advanceMeatTreeProduction(nodes, 100);
  assert.equal(first.count, 0);
  assert.equal(nodes["56,80"].meatDrops.length, MEAT_TREE_DROP_CAPACITY);
  assert.equal(nodes["56,80"].nextMeatDropAt, 160);
  assert.equal(advanceMeatTreeProduction(nodes, 101).count, 0);
  assert.equal(nodes["56,80"].nextMeatDropAt, 160);
  nodes["56,80"].meatDrops.pop();
  assert.equal(advanceMeatTreeProduction(nodes, 159).count, 0);
  assert.equal(advanceMeatTreeProduction(nodes, 160).count, 1);
});
test("drop ids and positions remain deterministic for the same tree seed", () => {
  const left = fixture({ nextMeatDropAt: 60 });
  const right = fixture({ nextMeatDropAt: 60 });
  advanceMeatTreeProduction(left, 60);
  advanceMeatTreeProduction(right, 60);
  assert.deepEqual(left["56,80"].meatDrops, right["56,80"].meatDrops);
});

test("nearest pickup observes radius and exact collection removes one item only", () => {
  const nodes = fixture({ nextMeatDropAt: 60 });
  advanceMeatTreeProduction(nodes, 60);
  const drop = nodes["56,80"].meatDrops[0];
  assert.ok(findNearestMeatDrop(nodes, drop.x, drop.z, 0.01));
  assert.equal(findNearestMeatDrop(nodes, drop.x + 8, drop.z, 1.8), null);
  const removed = removeMeatDrop(nodes, drop.id);
  assert.equal(removed.id, drop.id);
  assert.equal(nodes["56,80"].meatDrops.length, 0);
  assert.equal(removeMeatDrop(nodes, drop.id), null);
  assert.equal(MEAT_TREE_DROP_INTERVAL_SECONDS, 60);
});


test("meat-tree index cache refreshes after explicit world-node invalidation", () => {
  const nodes = {
    "1,1": { type: "meatTree", seed: 1, meatDrops: [], meatDropCounter: 0, nextMeatDropAt: 45 }
  };
  assert.equal(advanceMeatTreeProduction(nodes, 45).count, 1);
  nodes["2,2"] = { type: "meatTree", seed: 2, meatDrops: [], meatDropCounter: 0, nextMeatDropAt: 45 };
  invalidateMeatTreeIndex(nodes);
  assert.equal(advanceMeatTreeProduction(nodes, 45).count, 1);
  assert.equal(nodes["2,2"].meatDrops.length, 1);
});
