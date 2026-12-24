import test from "node:test";
import assert from "node:assert/strict";
import {
  MEAT_TREE_DROP_INTERVAL_SECONDS, MEAT_TREE_DROP_RETRY_SECONDS, MAX_GROUND_DROPS,
  normalizeGroundDrops, spawnTimedMeatDrops, collectGroundDrop
} from "./ground-drop-runtime.js";

function fixture(nextDropAt = 60) {
  return {
    industrial: { producers: { meatTree: { nextDropAt, dropsSpawned: 0 } } },
    groundDrops: [],
    tile: { x: 55, z: 79 }
  };
}

test("meat-tree producer waits for a full interval before spawning a physical item", () => {
  const state = fixture();
  const early = spawnTimedMeatDrops({
    ...state, nowSeconds: 59.9, findSpawnTile: () => state.tile
  });
  assert.equal(early.spawned.length, 0);
  const due = spawnTimedMeatDrops({
    ...state, nowSeconds: 60, findSpawnTile: () => state.tile
  });
  assert.equal(due.spawned.length, 1);
  assert.equal(due.spawned[0].itemID, "doriMeat");
  assert.equal(due.spawned[0].qty, 1);
  assert.equal(due.spawned[0].synthetic, false);
  assert.equal(due.spawned[0].x, 55);
  assert.equal(due.spawned[0].z, 79);
  assert.equal(due.spawned[0].createdAt, 60);
  assert.equal(due.nextDropAt, 60 + MEAT_TREE_DROP_INTERVAL_SECONDS);
});

test("legacy saves initialize the drop timer without an immediate free item", () => {
  const state = fixture(0);
  const result = spawnTimedMeatDrops({
    ...state, nowSeconds: 1200, findSpawnTile: () => state.tile
  });
  assert.equal(result.initialized, true);
  assert.equal(result.spawned.length, 0);
  assert.equal(state.industrial.producers.meatTree.nextDropAt, 1200 + MEAT_TREE_DROP_INTERVAL_SECONDS);
});

test("catch-up spawning is capped, deterministic and preserves the next scheduled time", () => {
  const state = fixture(60);
  const tiles = Array.from({ length: MAX_GROUND_DROPS }, (_, i) => ({ x: 50 + i, z: 79 }));
  const result = spawnTimedMeatDrops({
    ...state, nowSeconds: 60 + MEAT_TREE_DROP_INTERVAL_SECONDS * 20,
    findSpawnTile: ({ sequence }) => tiles[sequence] || null
  });
  assert.equal(result.spawned.length, MAX_GROUND_DROPS);
  assert.equal(result.drops.length, MAX_GROUND_DROPS);
  assert.equal(result.nextDropAt, 60 + MAX_GROUND_DROPS * MEAT_TREE_DROP_INTERVAL_SECONDS);
  assert.equal(result.drops[0].id, "meat-1-1o");
  assert.equal(new Set(result.drops.map(drop => drop.id)).size, MAX_GROUND_DROPS);
});

test("a blocked spawn retries shortly without discarding the accumulated production time", () => {
  const state = fixture(60);
  const blocked = spawnTimedMeatDrops({
    ...state, nowSeconds: 60, findSpawnTile: () => null
  });
  assert.equal(blocked.spawned.length, 0);
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.nextDropAt, 60 + MEAT_TREE_DROP_RETRY_SECONDS);
  const resumed = spawnTimedMeatDrops({
    ...state, nowSeconds: blocked.nextDropAt, findSpawnTile: () => state.tile
  });
  assert.equal(resumed.spawned.length, 1);
  assert.equal(resumed.spawned[0].createdAt, 60);
});

test("collection removes exactly one physical drop and rejects repeat collection", () => {
  const drops = normalizeGroundDrops([
    { id: "meat-a", itemID: "doriMeat", x: 55, z: 79, qty: 1, createdAt: 60, quality: 90, purity: 92 },
    { id: "meat-b", itemID: "doriMeat", x: 57, z: 79, qty: 1, createdAt: 120, quality: 90, purity: 90 }
  ]);
  const first = collectGroundDrop(drops, "meat-a");
  assert.equal(first.ok, true);
  assert.equal(first.drop.id, "meat-a");
  assert.deepEqual(first.drops.map(drop => drop.id), ["meat-b"]);
  const repeated = collectGroundDrop(first.drops, "meat-a");
  assert.equal(repeated.ok, false);
  assert.equal(repeated.reason, "NOT_FOUND");
});

test("save normalization rejects malformed, duplicate and out-of-world drops", () => {
  const drops = normalizeGroundDrops([
    { id: "a", itemID: "doriMeat", x: 1, z: 1 },
    { id: "a", itemID: "doriMeat", x: 2, z: 2 },
    { id: "b", itemID: "unknown", x: 3, z: 3 },
    { id: "c", itemID: "doriMeat", x: 999, z: 2 },
    { id: "d", itemID: "doriMeat", x: 2, z: 3, synthetic: true }
  ], { worldWidth: 100, worldHeight: 100 });
  assert.deepEqual(drops.map(drop => drop.id), ["a", "d"]);
  assert.equal(drops.every(drop => drop.synthetic === false), true,
    "Tree fruit must always normalize to non-synthetic provenance, regardless of an incoming flag");
});
