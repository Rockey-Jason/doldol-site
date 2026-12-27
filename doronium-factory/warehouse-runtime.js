/* DORONIUM FACTORY — authoritative per-building warehouse storage.
 * Warehouse stacks are a distinct item owner; deposits never silently return
 * cargo to the player's inventory. All quantity mutations are preflighted.
 */
export const WAREHOUSE_STORAGE_SCHEMA_VERSION = 1;
export const WAREHOUSE_ITEM_STACK_LIMIT = 5000;
export const WAREHOUSE_CAPACITY_BY_TYPE = Object.freeze({ storage: 5000, warehouse: 50000 });

const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const quantity = value => Number.isSafeInteger(Number(value)) ? Math.max(0, Number(value)) : 0;
const clone = value => typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value));

export function createWarehouseStorageState() {
  return { schemaVersion: WAREHOUSE_STORAGE_SCHEMA_VERSION, nextStackId: 1, warehouses: {} };
}

export function ensureWarehouseStorageState(state) {
  if (!state || typeof state !== "object") throw new TypeError("Game state is required");
  if (!state.warehouseStorage || typeof state.warehouseStorage !== "object" || Array.isArray(state.warehouseStorage)) state.warehouseStorage = createWarehouseStorageState();
  const root = state.warehouseStorage;
  const declaredSchemaVersion = root.schemaVersion;
  if (declaredSchemaVersion !== undefined && declaredSchemaVersion !== null &&
      Number.isFinite(Number(declaredSchemaVersion)) &&
      Number(declaredSchemaVersion) > WAREHOUSE_STORAGE_SCHEMA_VERSION) {
    throw new Error("WAREHOUSE_SCHEMA_NEWER_THAN_RUNTIME");
  }
  root.schemaVersion = WAREHOUSE_STORAGE_SCHEMA_VERSION;
  root.nextStackId = Math.max(1, Math.floor(finite(root.nextStackId, 1)));
  const previousWarehouses = root.warehouses && typeof root.warehouses === "object" && !Array.isArray(root.warehouses)
    ? Object.entries(root.warehouses)
    : Object.entries(root).filter(([key]) => !["schemaVersion","nextStackId","warehouses"].includes(key));
  const normalizedWarehouses = {};
  for (const [warehouseID, previous] of previousWarehouses) {
    if (!previous || typeof previous !== "object" || Array.isArray(previous)) continue;
    if (Array.isArray(previous.stacks)) {
      normalizedWarehouses[warehouseID] = previous;
      normalizedWarehouses[warehouseID].warehouseID = warehouseID;
      normalizedWarehouses[warehouseID].buildingType = String(previous.buildingType || "storage");
      normalizedWarehouses[warehouseID].capacity = Math.max(1, Math.floor(finite(previous.capacity, defaultCapacity(previous.buildingType))));
      continue;
    }
    // Migrate early experimental maps, including both object-valued stack
    // records and simple itemID -> quantity maps, without dropping stock.
    const sourceMap = previous.items && typeof previous.items === "object" ? previous.items : previous;
    const sourceEntries = Object.entries(sourceMap).filter(([key]) =>
      !["warehouseID","buildingType","capacity","createdTick","items"].includes(key)
    );
    const stacks = [];
    for (const [itemID, value] of sourceEntries) {
      const record = value && typeof value === "object" ? value : { quantity: value };
      const amount = quantity(record.quantity ?? record.qty);
      if (!itemID || amount <= 0) continue;
      const stackID = String(record.stackID || ("WH-" + warehouseID + "-" + root.nextStackId++));
      stacks.push({
        stackID,itemID,quantity:amount,
        quality:Math.max(0,Math.min(100,finite(record.quality,90))),
        purity:Math.max(0,Math.min(100,finite(record.purity,90))),
        synthetic:!!record.synthetic,
        packaging:record.packaging && typeof record.packaging === "object" ? clone(record.packaging) : null,
        sourceStackIDs:Array.isArray(record.sourceStackIDs)?[...record.sourceStackIDs]:[],
        createdTick:Math.max(0,Math.floor(finite(record.createdTick,previous.createdTick??state.tick))),
        lastMovedTick:Math.max(0,Math.floor(finite(record.lastMovedTick,previous.createdTick??state.tick)))
      });
    }
    normalizedWarehouses[warehouseID] = {
      warehouseID,
      buildingType:String(previous.buildingType||"storage"),
      capacity:Math.max(1,Math.floor(finite(previous.capacity,defaultCapacity(previous.buildingType)))),
      stacks,
      createdTick:Math.max(0,Math.floor(finite(previous.createdTick,state.tick)))
    };
  }
  root.warehouses = normalizedWarehouses;
  return root;
}

function defaultCapacity(buildingType) {
  return WAREHOUSE_CAPACITY_BY_TYPE[buildingType] || WAREHOUSE_CAPACITY_BY_TYPE.storage;
}

export function ensureWarehouse(state, warehouseID, buildingType = "storage", capacity = null) {
  const id = String(warehouseID || "");
  if (!id) throw new TypeError("Warehouse ID is required");
  const root = ensureWarehouseStorageState(state);
  const resolvedCapacity = Math.max(1, Math.floor(capacity === null || capacity === undefined ? defaultCapacity(buildingType) : finite(capacity, defaultCapacity(buildingType))));
  let warehouse = root.warehouses[id];
  if (!warehouse || typeof warehouse !== "object") {
    warehouse = root.warehouses[id] = {
      warehouseID: id,
      buildingType: String(buildingType || "storage"),
      capacity: resolvedCapacity,
      stacks: [],
      createdTick: Math.max(0, Math.floor(finite(state.tick)))
    };
  }
  warehouse.warehouseID = id;
  warehouse.buildingType = String(buildingType || warehouse.buildingType || "storage");
  warehouse.capacity = Math.max(1, Math.floor(finite(warehouse.capacity, resolvedCapacity)));
  if (capacity !== null && capacity !== undefined) warehouse.capacity = resolvedCapacity;
  if (!Array.isArray(warehouse.stacks)) warehouse.stacks = [];
  return warehouse;
}

export function warehouseUsedCapacity(warehouse) {
  return (Array.isArray(warehouse?.stacks) ? warehouse.stacks : [])
    .reduce((sum, stack) => sum + quantity(stack?.quantity), 0);
}

export function warehouseItemCount(state, warehouseID, itemID) {
  const root = ensureWarehouseStorageState(state);
  const warehouse = root.warehouses[String(warehouseID || "")];
  return (Array.isArray(warehouse?.stacks) ? warehouse.stacks : []).filter(stack => stack.itemID === String(itemID || ""))
    .reduce((sum, stack) => sum + quantity(stack.quantity), 0);
}

export function warehouseTotals(state, warehouseID = null) {
  const root = ensureWarehouseStorageState(state);
  const selected = warehouseID === null
    ? Object.entries(root.warehouses)
    : [[String(warehouseID), root.warehouses[String(warehouseID)]]];
  const totals = {};
  for (const [, warehouse] of selected) for (const stack of Array.isArray(warehouse?.stacks) ? warehouse.stacks : []) {
    if (!stack?.itemID) continue;
    totals[stack.itemID] = (totals[stack.itemID] || 0) + quantity(stack.quantity);
  }
  return totals;
}

function normalizedMeta(meta = {}) {
  return {
    quality: Math.max(0, Math.min(100, finite(meta.quality, 90))),
    purity: Math.max(0, Math.min(100, finite(meta.purity, 90))),
    synthetic: !!meta.synthetic,
    packaging: meta.packaging && typeof meta.packaging === "object" ? clone(meta.packaging) : null,
    sourceStackIDs: Array.isArray(meta.sourceStackIDs)
      ? [...new Set(meta.sourceStackIDs.filter(id => typeof id === "string" && id.length > 0))].slice(0, 64)
      : []
  };
}

export function depositWarehousePayload(state, warehouseID, payload, options = {}) {
  const itemID = String(payload?.id || payload?.itemID || "");
  const qty = quantity(payload?.qty ?? payload?.quantity);
  if (!itemID || qty <= 0) return { ok: false, reason: "INVALID_PAYLOAD", accepted: 0 };
  const warehouse = ensureWarehouse(state, warehouseID, options.buildingType || "storage", options.capacity);
  const used = warehouseUsedCapacity(warehouse);
  const remainingCapacity = Math.max(0, warehouse.capacity - used);
  if (qty > remainingCapacity) return { ok: false, reason: "WAREHOUSE_FULL", accepted: 0, used, capacity: warehouse.capacity, requested: qty };

  const meta = normalizedMeta(payload?.meta || {});
  const sourceStackID = typeof payload?.stackID === "string" ? payload.stackID : null;
  if (sourceStackID && !meta.sourceStackIDs.includes(sourceStackID)) meta.sourceStackIDs.push(sourceStackID);
  const created = [];
  let remaining = qty;
  while (remaining > 0) {
    const take = Math.min(WAREHOUSE_ITEM_STACK_LIMIT, remaining);
    const stackID = "WH-" + warehouseID + "-" + state.warehouseStorage.nextStackId++;
    const stack = {
      stackID, itemID, quantity: take,
      quality: meta.quality, purity: meta.purity, synthetic: meta.synthetic,
      packaging: meta.packaging ? clone(meta.packaging) : null,
      sourceStackIDs: [...meta.sourceStackIDs],
      createdTick: Math.max(0, Math.floor(finite(state.tick))),
      lastMovedTick: Math.max(0, Math.floor(finite(state.tick)))
    };
    warehouse.stacks.push(stack);
    created.push(clone(stack));
    remaining -= take;
  }
  return { ok: true, accepted: qty, used: used + qty, capacity: warehouse.capacity, stacks: created };
}

export function withdrawWarehouseItems(state, warehouseID, itemID, requestedQuantity, options = {}) {
  const id = String(warehouseID || ""), targetItemID = String(itemID || "");
  const requested = quantity(requestedQuantity);
  if (!id || !targetItemID || requested <= 0) return { ok: false, reason: "INVALID_REQUEST", withdrawn: 0, stacks: [] };
  const root = ensureWarehouseStorageState(state);
  const warehouse = root.warehouses[id];
  if (!warehouse) return { ok: false, reason: "WAREHOUSE_NOT_FOUND", withdrawn: 0, stacks: [] };
  const allowStack = typeof options?.allowStack === "function" ? options.allowStack : () => true;
  const available = (Array.isArray(warehouse.stacks) ? warehouse.stacks : [])
    .filter(stack => stack.itemID === targetItemID && allowStack(stack))
    .reduce((sum, stack) => sum + quantity(stack.quantity), 0);
  if (available < requested) return { ok: false, reason: "INSUFFICIENT_STOCK", withdrawn: 0, available, requested, stacks: [] };

  let remaining = requested;
  const plan = [];
  // Build the entire withdrawal plan before mutating stock. A damaged ledger
  // fails closed; no partial quantity movement is committed.
  for (const stack of warehouse.stacks) {
    if (stack.itemID !== targetItemID || !allowStack(stack) || remaining <= 0) continue;
    const take = Math.min(quantity(stack.quantity), remaining);
    if (take > 0) { plan.push({ stack, take }); remaining -= take; }
  }
  if (remaining !== 0) return { ok: false, reason: "WAREHOUSE_LEDGER_INCONSISTENT", withdrawn: 0, stacks: [] };
  const removed = plan.map(({stack,take}) => ({ ...clone(stack), quantity: take }));
  for (const {stack,take} of plan) stack.quantity -= take;
  warehouse.stacks = warehouse.stacks.filter(stack => quantity(stack.quantity) > 0);
  for (const stack of removed) stack.withdrawnTick = Math.max(0, Math.floor(finite(state.tick)));
  return { ok: true, withdrawn: requested, stacks: removed, remaining: warehouseItemCount(state, id, targetItemID) };
}

export function listWarehouseStacks(state, warehouseID) {
  const root = ensureWarehouseStorageState(state);
  const warehouse = root.warehouses[String(warehouseID || "")];
  if (!warehouse) return [];
  return (Array.isArray(warehouse.stacks) ? warehouse.stacks : []).map(stack => clone(stack)).sort((a, b) =>
    a.itemID.localeCompare(b.itemID) || a.stackID.localeCompare(b.stackID)
  );
}

export function validateWarehouseStorage(state) {
  const root = ensureWarehouseStorageState(state), errors = [], ids = new Set();
  if (root.schemaVersion !== WAREHOUSE_STORAGE_SCHEMA_VERSION) errors.push("unsupported-warehouse-schema");
  if (!Number.isSafeInteger(root.nextStackId) || root.nextStackId < 1) errors.push("invalid-warehouse-stack-counter");
  for (const [warehouseID, warehouse] of Object.entries(root.warehouses)) {
    if (!warehouse || typeof warehouse !== "object" || warehouse.warehouseID !== warehouseID) {
      errors.push("invalid-warehouse:" + warehouseID);
      continue;
    }
    if (!Number.isSafeInteger(warehouse.capacity) || warehouse.capacity <= 0) errors.push("invalid-warehouse-capacity:" + warehouseID);
    if (!Array.isArray(warehouse.stacks)) { errors.push("invalid-warehouse-stacks:" + warehouseID); continue; }
    let used = 0;
    for (const stack of warehouse.stacks) {
      if (!stack?.stackID || ids.has(stack.stackID)) errors.push("duplicate-or-missing-warehouse-stack-id:" + String(stack?.stackID || ""));
      ids.add(stack?.stackID);
      if (!stack?.itemID || !Number.isSafeInteger(stack.quantity) || stack.quantity <= 0 || stack.quantity > WAREHOUSE_ITEM_STACK_LIMIT) {
        errors.push("invalid-warehouse-stack:" + String(stack?.stackID || ""));
      } else used += stack.quantity;
      for (const field of ["quality", "purity"]) if (!Number.isFinite(Number(stack?.[field])) || Number(stack[field]) < 0 || Number(stack[field]) > 100) {
        errors.push("invalid-warehouse-" + field + ":" + String(stack?.stackID || ""));
      }
    }
    if (used > warehouse.capacity) errors.push("warehouse-capacity-exceeded:" + warehouseID);
  }
  const maxID = [...ids].reduce((max, id) => {
    const match = /-(\d+)$/.exec(id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  if (root.nextStackId <= maxID) errors.push("warehouse-stack-counter-not-advanced");
  return {
    valid: errors.length === 0, errors,
    warehouseCount: Object.keys(root.warehouses).length,
    stackCount: Object.values(root.warehouses).reduce((sum, row) => sum + (Array.isArray(row?.stacks) ? row.stacks.length : 0), 0),
    totalQuantity: Object.values(warehouseTotals(state)).reduce((sum, amount) => sum + amount, 0)
  };
}
