import test from "node:test";
import assert from "node:assert/strict";
import {
  createWarehouseStorageState, ensureWarehouseStorageState, depositWarehousePayload,
  withdrawWarehouseItems, warehouseItemCount, warehouseTotals, warehouseUsedCapacity,
  listWarehouseStacks, validateWarehouseStorage, WAREHOUSE_CAPACITY_BY_TYPE, WAREHOUSE_STORAGE_SCHEMA_VERSION
} from "./warehouse-runtime.js";

function state() {
  return { tick: 7, warehouseStorage: createWarehouseStorageState() };
}

test("storage and warehouse receive distinct deterministic capacities", () => {
  const game = state();
  const small = depositWarehousePayload(game, "storage-1", { id: "ironPlate", qty: 1 }, { buildingType: "storage" });
  const large = depositWarehousePayload(game, "warehouse-1", { id: "ironPlate", qty: 1 }, { buildingType: "warehouse" });
  assert.equal(small.capacity, WAREHOUSE_CAPACITY_BY_TYPE.storage);
  assert.equal(large.capacity, WAREHOUSE_CAPACITY_BY_TYPE.warehouse);
  assert.equal(validateWarehouseStorage(game).valid, true);
});

test("deposit preserves quality, purity, synthetic, package and source lineage", () => {
  const game = state();
  const result = depositWarehousePayload(game, "wh-a", {
    id: "doronium_blue", qty: 3, stackID: "IS-17",
    meta: { quality: 96, purity: 94, synthetic: true, packaging: { stage: 2 }, sourceStackIDs: ["IS-4"] }
  }, { buildingType: "warehouse" });
  assert.equal(result.ok, true);
  const stack = listWarehouseStacks(game, "wh-a")[0];
  assert.equal(stack.quality, 96);
  assert.equal(stack.purity, 94);
  assert.equal(stack.synthetic, true);
  assert.deepEqual(stack.packaging, { stage: 2 });
  assert.deepEqual(stack.sourceStackIDs.sort(), ["IS-17", "IS-4"]);
});

test("capacity rejection is atomic and leaves previous stock unchanged", () => {
  const game = state();
  const first = depositWarehousePayload(game, "small", { id: "ironPlate", qty: 4 }, { capacity: 5 });
  const rejected = depositWarehousePayload(game, "small", { id: "ironPlate", qty: 2 }, { capacity: 5 });
  assert.equal(first.ok, true);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, "WAREHOUSE_FULL");
  assert.equal(warehouseItemCount(game, "small", "ironPlate"), 4);
  assert.equal(warehouseUsedCapacity(game.warehouseStorage.warehouses.small), 4);
});

test("withdraw rejects insufficient requests without partial mutation", () => {
  const game = state();
  depositWarehousePayload(game, "wh-a", { id: "coal", qty: 5, meta: { quality: 88, purity: 91 } });
  const rejected = withdrawWarehouseItems(game, "wh-a", "coal", 6);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, "INSUFFICIENT_STOCK");
  assert.equal(warehouseItemCount(game, "wh-a", "coal"), 5);
});

test("withdraw is FIFO, metadata preserving and supports partial stacks", () => {
  const game = state();
  depositWarehousePayload(game, "wh-a", { id: "ironPlate", qty: 4, meta: { quality: 95, purity: 96 } });
  depositWarehousePayload(game, "wh-a", { id: "ironPlate", qty: 3, meta: { quality: 72, purity: 80, synthetic: true } });
  const result = withdrawWarehouseItems(game, "wh-a", "ironPlate", 5);
  assert.equal(result.ok, true);
  assert.equal(result.withdrawn, 5);
  assert.equal(result.stacks.length, 2);
  assert.deepEqual(result.stacks.map(row => row.quantity), [4, 1]);
  assert.deepEqual(result.stacks.map(row => row.quality), [95, 72]);
  assert.deepEqual(result.stacks.map(row => row.synthetic), [false, true]);
  assert.equal(warehouseItemCount(game, "wh-a", "ironPlate"), 2);
  assert.equal(validateWarehouseStorage(game).valid, true);
});

test("filtered withdrawal moves only stacks meeting quality and provenance rules", () => {
  const game = state();
  depositWarehousePayload(game, "fusion-stock", { id: "doronium_blue", qty: 40, meta: { quality: 96, purity: 95, synthetic: false } });
  depositWarehousePayload(game, "fusion-stock", { id: "doronium_blue", qty: 20, meta: { quality: 88, purity: 99, synthetic: false } });
  depositWarehousePayload(game, "fusion-stock", { id: "doronium_blue", qty: 15, meta: { quality: 99, purity: 99, synthetic: true } });
  const result = withdrawWarehouseItems(game, "fusion-stock", "doronium_blue", 35, {
    allowStack: stack => stack.quality >= 90 && stack.purity >= 90 && !stack.synthetic
  });
  assert.equal(result.ok, true);
  assert.equal(result.withdrawn, 35);
  assert.ok(result.stacks.every(stack => stack.quality >= 90 && stack.purity >= 90 && !stack.synthetic));
  assert.equal(warehouseItemCount(game, "fusion-stock", "doronium_blue"), 40);
  const remaining = listWarehouseStacks(game, "fusion-stock");
  assert.equal(remaining.find(stack => stack.quality === 88).quantity, 20);
  assert.equal(remaining.find(stack => stack.synthetic).quantity, 15);
  assert.equal(remaining.find(stack => stack.quality === 96).quantity, 5);
  assert.equal(validateWarehouseStorage(game).valid, true);
});

test("filtered withdrawal fails atomically when enough total stock exists but eligible stock does not", () => {
  const game = state();
  depositWarehousePayload(game, "fusion-stock", { id: "doronium_blue", qty: 30, meta: { quality: 95, purity: 95, synthetic: false } });
  depositWarehousePayload(game, "fusion-stock", { id: "doronium_blue", qty: 40, meta: { quality: 80, purity: 95, synthetic: false } });
  const before = structuredClone(game.warehouseStorage.warehouses["fusion-stock"].stacks);
  const result = withdrawWarehouseItems(game, "fusion-stock", "doronium_blue", 50, {
    allowStack: stack => stack.quality >= 90 && stack.purity >= 90 && !stack.synthetic
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "INSUFFICIENT_STOCK");
  assert.deepEqual(game.warehouseStorage.warehouses["fusion-stock"].stacks, before);
});

test("warehouse ledger survives structured clone and maintains independent sites", () => {
  const game = state();
  depositWarehousePayload(game, "wh-a", { id: "coal", qty: 12 });
  depositWarehousePayload(game, "wh-b", { id: "coal", qty: 8 });
  const restored = structuredClone(game);
  assert.deepEqual(warehouseTotals(restored), { coal: 20 });
  assert.equal(warehouseItemCount(restored, "wh-a", "coal"), 12);
  assert.equal(warehouseItemCount(restored, "wh-b", "coal"), 8);
  assert.equal(validateWarehouseStorage(restored).valid, true);
});

test("legacy saves gain an empty warehouse ledger without mutating other data", () => {
  const legacy = { tick: 1, inventory: { wood: 15 }, buildings: [] };
  const before = structuredClone(legacy);
  const root = ensureWarehouseStorageState(legacy);
  assert.deepEqual(root.warehouses, {});
  assert.equal(validateWarehouseStorage(legacy).valid, true);
  assert.deepEqual({ tick: legacy.tick, inventory: legacy.inventory, buildings: legacy.buildings }, before);
});

test("migrates legacy per-warehouse item maps without losing metadata or quantities", () => {
  const legacy = {
    tick: 12,
    inventory: { wood: 9 },
    warehouseStorage: {
      "legacy-storage": {
        buildingType: "warehouse",
        capacity: 250,
        items: {
          ironPlate: { quantity: 7, quality: 93, purity: 95, synthetic: true },
          coal: 4
        }
      }
    }
  };
  const migrated = ensureWarehouseStorageState(legacy);
  assert.equal(warehouseItemCount(legacy, "legacy-storage", "ironPlate"), 7);
  assert.equal(warehouseItemCount(legacy, "legacy-storage", "coal"), 4);
  assert.equal(listWarehouseStacks(legacy, "legacy-storage").find(row => row.itemID === "ironPlate").quality, 93);
  assert.equal(listWarehouseStacks(legacy, "legacy-storage").find(row => row.itemID === "ironPlate").synthetic, true);
  assert.equal(migrated.warehouses["legacy-storage"].capacity, 250);
  const nextID = migrated.nextStackId;
  ensureWarehouseStorageState(legacy);
  assert.equal(legacy.warehouseStorage.nextStackId, nextID, "Migration must be idempotent");
  assert.equal(validateWarehouseStorage(legacy).valid, true);
  assert.deepEqual(legacy.inventory, { wood: 9 });
});

test("migrates legacy top-level warehouse records that store item counts directly", () => {
  const legacy = {
    warehouseStorage: {
      "storage-legacy-2": {
        ironOre: 11,
        quartz: 5,
        buildingType: "storage",
        capacity: 100
      }
    }
  };
  ensureWarehouseStorageState(legacy);
  assert.equal(warehouseItemCount(legacy, "storage-legacy-2", "ironOre"), 11);
  assert.equal(warehouseItemCount(legacy, "storage-legacy-2", "quartz"), 5);
  assert.equal(validateWarehouseStorage(legacy).valid, true);
});

test("inconsistent withdrawal refuses partial movement", () => {
  const game = state();
  depositWarehousePayload(game, "wh-corrupt", { id: "ironPlate", qty: 3 });
  game.warehouseStorage.warehouses["wh-corrupt"].stacks.push({
    stackID: "WH-wh-corrupt-invalid", itemID: "ironPlate", quantity: 2.5,
    quality: 80, purity: 80, synthetic: false
  });
  const before = structuredClone(game.warehouseStorage.warehouses["wh-corrupt"].stacks);
  const result = withdrawWarehouseItems(game, "wh-corrupt", "ironPlate", 4);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "INSUFFICIENT_STOCK");
  assert.deepEqual(game.warehouseStorage.warehouses["wh-corrupt"].stacks, before);
});


test("future warehouse schema is rejected without downgrading or mutating saved data", () => {
  const future = {
    tick: 42,
    warehouseStorage: {
      schemaVersion: WAREHOUSE_STORAGE_SCHEMA_VERSION + 1,
      nextStackId: 9,
      futureField: { opaque: [1, 2, 3] },
      warehouses: {
        "future-warehouse": {
          warehouseID: "future-warehouse",
          buildingType: "warehouse",
          capacity: 90000,
          stacks: [{ stackID: "FUTURE-1", itemID: "ironPlate", quantity: 7, quality: 99, purity: 98, synthetic: false }],
          futureStackField: "preserve-me"
        }
      }
    }
  };
  const before = structuredClone(future);
  assert.throws(() => ensureWarehouseStorageState(future), /WAREHOUSE_SCHEMA_NEWER_THAN_RUNTIME/);
  assert.deepEqual(future, before);
});
