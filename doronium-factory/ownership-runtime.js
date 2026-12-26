/* DORONIUM FACTORY — active item ownership inventory across live runtime domains.
 * This module audits active locations; custody event history remains the immutable
 * transfer journal. It never changes item quantities or silently repairs state.
 */
export const OWNERSHIP_DOMAIN_ORDER = Object.freeze([
  "INVENTORY","GROUND_DROP","CARRIED","MACHINE_INPUT","MACHINE_OUTPUT",
  "CONVEYOR","ELEVATOR_BUFFER","WAREHOUSE_STORAGE","PACKAGING","IN_TRANSIT"
]);

const finiteQty = value => Number.isSafeInteger(Number(value)) ? Math.max(0, Number(value)) : 0;
const own = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);
const entries = value => value && typeof value === "object" ? Object.entries(value) : [];

function createDomains() {
  return Object.fromEntries(OWNERSHIP_DOMAIN_ORDER.map(domain => [domain, []]));
}

function add(domains, domain, entry) {
  if (!domains[domain] || !entry?.itemID || !Number.isSafeInteger(entry.quantity) || entry.quantity <= 0) return;
  domains[domain].push({
    domain, ownerID: String(entry.ownerID || domain), refID: String(entry.refID || ""),
    itemID: String(entry.itemID), quantity: entry.quantity,
    quality: Number.isFinite(Number(entry.quality)) ? Number(entry.quality) : null,
    purity: Number.isFinite(Number(entry.purity)) ? Number(entry.purity) : null,
    synthetic: !!entry.synthetic,
    packageStage: Number.isSafeInteger(Number(entry.packageStage)) ? Number(entry.packageStage) : null,
    sourceStackIDs: Array.isArray(entry.sourceStackIDs) ? [...new Set(entry.sourceStackIDs.filter(id => typeof id === "string"))].slice(0, 32) : []
  });
}

function payloadFields(payload) {
  if (!payload || typeof payload !== "object") return null;
  const itemID = String(payload.id || payload.itemID || payload.payload?.id || "");
  const quantity = finiteQty(payload.qty ?? payload.quantity ?? payload.payload?.qty);
  if (!itemID || quantity <= 0) return null;
  const meta = payload.meta || payload.payload?.meta || {};
  return {
    itemID, quantity, quality: meta.quality, purity: meta.purity, synthetic: meta.synthetic,
    packageStage: payload.packaging?.stage ?? meta.packaging?.stage,
    sourceStackIDs: meta.sourceStackIDs || payload.sourceStackIDs || []
  };
}

function addPayload(domains, domain, ownerID, payload, refID = "") {
  const value = payloadFields(payload);
  if (!value) return;
  add(domains, domain, { ...value, ownerID, refID });
}

export function snapshotOwnershipByDomain(state) {
  const domains = createDomains();
  if (!state || typeof state !== "object") return { domains, quantityByItem: {}, entryCount: 0, supportedDomains: [], unsupportedLocations: ["NO_STATE"] };

  const runtime = state.runtime || {};
  for (const stack of Array.isArray(runtime.itemStacks) ? runtime.itemStacks : []) {
    if (!stack || typeof stack !== "object") continue;
    const quantity = finiteQty(stack.quantity);
    add(domains, "INVENTORY", {
      ownerID: "INVENTORY", refID: stack.runtimeID,
      itemID: stack.itemID, quantity, quality: stack.quality, purity: stack.purity,
      synthetic: stack.synthetic, packageStage: stack.packaging?.stage,
      sourceStackIDs: stack.sourceStackIDs
    });
  }

  for (const [treeKey, node] of entries(state.nodes)) {
    if (node?.type !== "meatTree" || !Array.isArray(node.meatDrops)) continue;
    for (const drop of node.meatDrops) {
      addPayload(domains, "GROUND_DROP", "MEAT_TREE:" + treeKey, {
        id: drop?.itemID || "doriMeat", qty: drop?.qty || 1, meta: drop
      }, drop?.id || "");
    }
  }

  for (const body of Array.isArray(runtime.physics?.bodies) ? runtime.physics.bodies : []) {
    const targetDomain = body?.carried ? "CARRIED" : "GROUND_DROP";
    addPayload(domains, targetDomain, (body?.carried ? "CARRIED:" : "CRATE:") + String(body?.id || ""), {
      id: body?.payload?.id || body?.itemID, qty: body?.payload?.qty || body?.quantity,
      meta: body?.payload?.meta || {}, stackID: body?.payload?.stackID
    }, body?.id || "");
  }

  for (const building of Array.isArray(state.buildings) ? state.buildings : []) {
    if (!building || typeof building !== "object") continue;
    const uid = String(building.uid || building.type || "unknown");
    for (const [itemID, quantityValue] of entries(building.input)) {
      const quantity = finiteQty(quantityValue);
      if (!quantity) continue;
      const meta = building.inputMeta?.[itemID] || {};
      add(domains, "MACHINE_INPUT", {
        ownerID: "MACHINE_INPUT:" + uid, refID: uid + ":" + itemID,
        itemID, quantity, quality: meta.quality, purity: meta.purity, synthetic: meta.synthetic,
        sourceStackIDs: building.inputStackIDs?.[itemID]
      });
    }
    if (building.output) {
      const outputDomain = String(building.output.id || "").startsWith("pack") ? "PACKAGING" : "MACHINE_OUTPUT";
      addPayload(domains, outputDomain, "MACHINE_OUTPUT:" + uid, building.output, uid);
    }
    if (Array.isArray(building.mergeQueue)) {
      building.mergeQueue.forEach((row, index) => addPayload(domains, "MACHINE_INPUT", "MERGER_QUEUE:" + uid, row?.payload || row, uid + ":queue:" + index));
    }
    if (building.item) addPayload(domains, "CONVEYOR", "BELT:" + uid, building.item, uid);
    if (building.liftBuffer && typeof building.liftBuffer === "object") {
      for (const [itemID, stored] of entries(building.liftBuffer)) {
        add(domains, "ELEVATOR_BUFFER", {
          ownerID: "ELEVATOR:" + uid, refID: uid + ":" + itemID,
          itemID, quantity: finiteQty(stored?.quantity), quality: stored?.quality,
          purity: stored?.purity, synthetic: stored?.synthetic,
          packageStage: stored?.packaging?.stage, sourceStackIDs: stored?.sourceStackIDs
        });
      }
    }
  }

  for (const [level, buffer] of entries(state.mineElevatorBuffers || state.mineElevatorStorage)) {
    for (const [itemID, stored] of entries(buffer)) {
      add(domains, "ELEVATOR_BUFFER", {
        ownerID: "MINE_ELEVATOR:" + level, refID: level + ":" + itemID,
        itemID, quantity: finiteQty(stored?.quantity), quality: stored?.quality,
        purity: stored?.purity, synthetic: stored?.synthetic,
        packageStage: stored?.packaging?.stage, sourceStackIDs: stored?.sourceStackIDs
      });
    }
  }

  const warehouseRoot = state.warehouseStorage && typeof state.warehouseStorage === "object" ? state.warehouseStorage : {};
  const warehouseRecords = warehouseRoot.warehouses && typeof warehouseRoot.warehouses === "object"
    ? entries(warehouseRoot.warehouses)
    : entries(warehouseRoot);
  for (const [warehouseID, warehouse] of warehouseRecords) {
    if (Array.isArray(warehouse?.stacks)) {
      for (const stack of warehouse.stacks) {
        add(domains, "WAREHOUSE_STORAGE", {
          ownerID: "WAREHOUSE:" + warehouseID,
          refID: String(stack?.stackID || warehouseID + ":" + stack?.itemID),
          itemID: stack?.itemID, quantity: finiteQty(stack?.quantity),
          quality: stack?.quality, purity: stack?.purity, synthetic: stack?.synthetic,
          packageStage: stack?.packaging?.stage, sourceStackIDs: stack?.sourceStackIDs
        });
      }
      continue;
    }
    // Read-only compatibility for early experimental warehouse map saves.
    for (const [itemID, stored] of entries(warehouse?.items || warehouse)) {
      if (["warehouseID", "buildingType", "capacity", "createdTick"].includes(itemID)) continue;
      add(domains, "WAREHOUSE_STORAGE", {
        ownerID: "WAREHOUSE:" + warehouseID, refID: String(warehouseID) + ":" + itemID,
        itemID, quantity: finiteQty(stored?.quantity ?? stored), quality: stored?.quality,
        purity: stored?.purity, synthetic: stored?.synthetic
      });
    }
  }

  for (const shipment of Array.isArray(state.deliveryLedger) ? state.deliveryLedger : []) {
    if (!shipment || shipment.status !== "IN_TRANSIT") continue;
    for (const [itemID, quantityValue] of entries(shipment.cargo)) {
      const meta = shipment.cargoMeta?.[itemID] || {};
      add(domains, "IN_TRANSIT", {
        ownerID: "SHIPMENT:" + String(shipment.claimId || shipment.contractId || "unknown"),
        refID: String(shipment.claimId || shipment.contractId || ""),
        itemID, quantity: finiteQty(quantityValue), quality: meta.quality, purity: meta.purity,
        synthetic: meta.synthetic, sourceStackIDs: meta.sourceStackIDs
      });
    }
  }

  const quantityByItem = {};
  let entryCount = 0;
  for (const domain of OWNERSHIP_DOMAIN_ORDER) {
    for (const entry of domains[domain]) {
      quantityByItem[entry.itemID] = (quantityByItem[entry.itemID] || 0) + entry.quantity;
      entryCount++;
    }
  }
  return {
    domains, quantityByItem, entryCount,
    supportedDomains: [...OWNERSHIP_DOMAIN_ORDER],
    unsupportedLocations: []
  };
}

export function validateOwnershipSnapshot(snapshot) {
  const errors = [];
  if (!snapshot || typeof snapshot !== "object" || !snapshot.domains || typeof snapshot.domains !== "object") {
    return { valid: false, errors: ["invalid-ownership-snapshot"], entryCount: 0 };
  }
  const refs = new Set();
  const calculatedTotals = {};
  let entryCount = 0;
  for (const domain of OWNERSHIP_DOMAIN_ORDER) {
    const rows = snapshot.domains[domain];
    if (!Array.isArray(rows)) { errors.push("missing-ownership-domain:" + domain); continue; }
    for (const row of rows) {
      entryCount++;
      if (row.domain !== domain || !row.ownerID || !row.itemID || !row.refID) errors.push("invalid-ownership-entry:" + domain);
      if (!Number.isSafeInteger(row.quantity) || row.quantity <= 0) errors.push("invalid-ownership-quantity:" + domain + ":" + row.refID);
      else calculatedTotals[row.itemID] = (calculatedTotals[row.itemID] || 0) + row.quantity;
      const identity = domain + "|" + row.ownerID + "|" + row.refID + "|" + row.itemID;
      if (refs.has(identity)) errors.push("duplicate-ownership-ref:" + identity);
      refs.add(identity);
      if (row.quality !== null && (!Number.isFinite(row.quality) || row.quality < 0 || row.quality > 100)) errors.push("invalid-ownership-quality:" + identity);
      if (row.purity !== null && (!Number.isFinite(row.purity) || row.purity < 0 || row.purity > 100)) errors.push("invalid-ownership-purity:" + identity);
    }
  }
  if (entryCount !== snapshot.entryCount) errors.push("ownership-entry-count-mismatch");
  const reportedTotals = snapshot.quantityByItem && typeof snapshot.quantityByItem === "object" ? snapshot.quantityByItem : {};
  if (!snapshot.quantityByItem || typeof snapshot.quantityByItem !== "object") errors.push("missing-ownership-item-totals");
  for (const [itemID, quantity] of entries(reportedTotals)) {
    if (!itemID || !Number.isSafeInteger(quantity) || quantity <= 0) errors.push("invalid-ownership-item-total:" + itemID);
  }
  for (const itemID of new Set([...Object.keys(calculatedTotals), ...Object.keys(reportedTotals)])) {
    if (Number(calculatedTotals[itemID] || 0) !== Number(reportedTotals[itemID] || 0)) errors.push("ownership-item-total-mismatch:" + itemID);
  }
  return { valid: errors.length === 0, errors, entryCount, domainCounts: Object.fromEntries(OWNERSHIP_DOMAIN_ORDER.map(domain => [domain, snapshot.domains[domain]?.length || 0])) };
}

export function reconcileWorldOwnership(state) {
  const snapshot = snapshotOwnershipByDomain(state);
  const validation = validateOwnershipSnapshot(snapshot);
  return {
    ...validation,
    snapshot,
    totalTrackedQuantity: Object.values(snapshot.quantityByItem).reduce((sum, quantity) => sum + quantity, 0),
    hasIndependentWarehouseStore: !!(state?.warehouseStorage && typeof state.warehouseStorage === "object"),
    note: "Inventory, drops, carried crates, machine buffers, conveyor items, elevator buffers, packaging outputs and in-transit shipments are sampled. A separate warehouse ledger is only reported when the runtime exposes one."
  };
}
