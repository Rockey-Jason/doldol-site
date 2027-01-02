/* DORONIUM FACTORY — active item ownership inventory across live runtime domains.
 * This module audits active locations; custody event history remains the immutable
 * transfer journal. It never changes item quantities or silently repairs state.
 */
import { canRecordCustodyTransfer, recordCustodyTransfer } from "./custody-runtime.js";
import { isFluidResource } from "./fluid-runtime.js";

export const OWNERSHIP_DOMAIN_ORDER = Object.freeze([
  "INVENTORY","GROUND_DROP","CARRIED","MACHINE_INPUT","MACHINE_OUTPUT","MERGER_QUEUE",
  "CONVEYOR","ELEVATOR_BUFFER","WAREHOUSE_STORAGE","PACKAGING","PALLET","MAINTENANCE_BUFFER","IN_TRANSIT"
]);

const finiteQty = value => Number.isSafeInteger(Number(value)) ? Math.max(0, Number(value)) : 0;
const own = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);
const entries = value => value && typeof value === "object" ? Object.entries(value) : [];
const packageStageFor = (itemID, explicit = null) => {
  if (explicit !== undefined && explicit !== null && Number.isInteger(Number(explicit)) && Number(explicit) >= 1 && Number(explicit) <= 3) {
    return Number(explicit);
  }
  const match = /^pack([123])_/.exec(String(itemID || ""));
  return match ? Number(match[1]) : null;
};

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
    packageStage: packageStageFor(entry.itemID, entry.packageStage),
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
      synthetic: stack.synthetic, packageStage: packageStageFor(stack.itemID, stack.packaging?.stage),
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
        packageStage: packageStageFor(itemID, meta.packaging?.stage), sourceStackIDs: building.inputStackIDs?.[itemID]
      });
    }
    if (building.output) {
      const outputDomain = String(building.output.id || "").startsWith("pack") ? "PACKAGING" : "MACHINE_OUTPUT";
      addPayload(domains, outputDomain, "MACHINE_OUTPUT:" + uid, building.output, uid);
    }
    if (building.maintenanceJob && Array.isArray(building.maintenanceJob.materials)) {
      for (const row of building.maintenanceJob.materials) {
        add(domains, "MAINTENANCE_BUFFER", {
          ownerID:"MAINTENANCE_BUFFER:"+uid,
          refID:uid+":"+String(row?.itemID||""),
          itemID:row?.itemID,
          quantity:finiteQty(row?.quantity),
          quality:row?.quality,
          purity:row?.purity,
          synthetic:row?.synthetic,
          sourceStackIDs:row?.sourceStackIDs
        });
      }
    }
    if (Array.isArray(building.mergeQueue)) {
      building.mergeQueue.forEach((row, index) => addPayload(domains, "MERGER_QUEUE", "MERGER_QUEUE:" + uid, row?.payload || row, uid + ":queue:" + index));
    }
    if (building.item) addPayload(domains, "CONVEYOR", "BELT:" + uid, building.item, uid);
    if (building.liftBuffer && typeof building.liftBuffer === "object") {
      for (const [itemID, stored] of entries(building.liftBuffer)) {
        add(domains, "ELEVATOR_BUFFER", {
          ownerID: "ELEVATOR:" + uid, refID: uid + ":" + itemID,
          itemID, quantity: finiteQty(stored?.quantity), quality: stored?.quality,
          purity: stored?.purity, synthetic: stored?.synthetic
        });
      }
    }
  }

  for (const [level, buffer] of entries(state.mineElevatorBuffers || state.mineElevatorStorage)) {
    for (const [itemID, stored] of entries(buffer)) {
      add(domains, "ELEVATOR_BUFFER", {
        ownerID: "MINE_ELEVATOR:" + level, refID: level + ":" + itemID,
        itemID, quantity: finiteQty(stored?.quantity), quality: stored?.quality,
        purity: stored?.purity, synthetic: stored?.synthetic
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
          packageStage: packageStageFor(stack?.itemID, stack?.packaging?.stage), sourceStackIDs: stack?.sourceStackIDs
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


  // Pallets are a separate owner: cargo stacked on a pallet is no longer
  // counted as loose floor cargo or warehouse stock.
  const pallets = Array.isArray(runtime.pallets) ? runtime.pallets
    : (Array.isArray(state.pallets) ? state.pallets : []);
  for (const pallet of pallets) {
    if (!pallet || typeof pallet !== "object") continue;
    const palletID = String(pallet.id || pallet.palletID || "");
    if (!palletID) continue;
    const rows = Array.isArray(pallet.stacks) ? pallet.stacks
      : (Array.isArray(pallet.cargo) ? pallet.cargo : []);
    rows.forEach((stack, index) => {
      const meta = stack?.meta || {};
      add(domains, "PALLET", {
        ownerID: "PALLET:" + palletID,
        refID: String(stack?.stackID || stack?.id || palletID + ":" + index),
        itemID: stack?.itemID || stack?.id,
        quantity: finiteQty(stack?.quantity ?? stack?.qty),
        quality: stack?.quality ?? meta.quality,
        purity: stack?.purity ?? meta.purity,
        synthetic: stack?.synthetic ?? meta.synthetic,
        packageStage: packageStageFor(stack?.itemID || stack?.id, stack?.packaging?.stage ?? meta.packaging?.stage),
        sourceStackIDs: stack?.sourceStackIDs || meta.sourceStackIDs
      });
    });
  }

  for (const shipment of Array.isArray(state.deliveryLedger) ? state.deliveryLedger : []) {
    if (!shipment || shipment.status !== "IN_TRANSIT") continue;
    for (const [itemID, quantityValue] of entries(shipment.cargo)) {
      const meta = shipment.cargoMeta?.[itemID] || {};
      add(domains, "IN_TRANSIT", {
        ownerID: "SHIPMENT:" + String(shipment.claimId || shipment.contractId || "unknown"),
        refID: String(shipment.claimId || shipment.contractId || ""),
        itemID, quantity: finiteQty(quantityValue), quality: meta.quality, purity: meta.purity,
        synthetic: meta.synthetic, packageStage: packageStageFor(itemID, meta.packaging?.stage), sourceStackIDs: meta.sourceStackIDs
      });
    }
  }

  const quantityByItem = {};
  const quantityByDomainAndItem = Object.fromEntries(OWNERSHIP_DOMAIN_ORDER.map(domain => [domain, {}]));
  let entryCount = 0;
  for (const domain of OWNERSHIP_DOMAIN_ORDER) {
    for (const entry of domains[domain]) {
      quantityByItem[entry.itemID] = (quantityByItem[entry.itemID] || 0) + entry.quantity;
      quantityByDomainAndItem[domain][entry.itemID] = (quantityByDomainAndItem[domain][entry.itemID] || 0) + entry.quantity;
      entryCount++;
    }
  }
  return {
    domains, quantityByItem, quantityByDomainAndItem, entryCount,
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
  const calculatedDomainTotals = Object.fromEntries(OWNERSHIP_DOMAIN_ORDER.map(domain => [domain, {}]));
  let entryCount = 0;
  for (const domain of OWNERSHIP_DOMAIN_ORDER) {
    const rows = snapshot.domains[domain];
    if (!Array.isArray(rows)) { errors.push("missing-ownership-domain:" + domain); continue; }
    for (const row of rows) {
      entryCount++;
      if (row.domain !== domain || !row.ownerID || !row.itemID || !row.refID) errors.push("invalid-ownership-entry:" + domain);
      if (!Number.isSafeInteger(row.quantity) || row.quantity <= 0) errors.push("invalid-ownership-quantity:" + domain + ":" + row.refID);
      else {
        calculatedTotals[row.itemID] = (calculatedTotals[row.itemID] || 0) + row.quantity;
        calculatedDomainTotals[domain][row.itemID] = (calculatedDomainTotals[domain][row.itemID] || 0) + row.quantity;
      }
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
  const reportedDomainTotals = snapshot.quantityByDomainAndItem && typeof snapshot.quantityByDomainAndItem === "object"
    ? snapshot.quantityByDomainAndItem : null;
  if (!reportedDomainTotals) errors.push("missing-ownership-domain-item-totals");
  for (const domain of OWNERSHIP_DOMAIN_ORDER) {
    const reported = reportedDomainTotals?.[domain];
    if (!reported || typeof reported !== "object") {
      errors.push("missing-ownership-domain-item-total:" + domain);
      continue;
    }
    for (const itemID of new Set([...Object.keys(calculatedDomainTotals[domain]), ...Object.keys(reported)])) {
      const value = Number(reported[itemID] || 0);
      if (!Number.isSafeInteger(value) || value < 0 ||
          value !== Number(calculatedDomainTotals[domain][itemID] || 0)) {
        errors.push("ownership-domain-item-total-mismatch:" + domain + ":" + itemID);
      }
    }
  }
  return {
    valid: errors.length === 0, errors, entryCount,
    domainCounts: Object.fromEntries(OWNERSHIP_DOMAIN_ORDER.map(domain => [domain, snapshot.domains[domain]?.length || 0])),
    quantityByDomainAndItem: calculatedDomainTotals
  };
}

export function reconcileWorldOwnership(state) {
  const snapshot = snapshotOwnershipByDomain(state);
  const validation = validateOwnershipSnapshot(snapshot);
  return {
    ...validation,
    snapshot,
    totalTrackedQuantity: Object.values(snapshot.quantityByItem).reduce((sum, quantity) => sum + quantity, 0),
    hasIndependentWarehouseStore: !!(state?.warehouseStorage && typeof state.warehouseStorage === "object"),
    note: "ItemStack ownership is sampled across declared item domains. Fluid quantity is audited separately because litres are not integer ItemStack counts.",
    fluidAudit: reconcileWorldFluidOwnership(state)
  };
}


/**
 * Runs a cross-owner item move as one rollback boundary. The caller supplies
 * the authoritative source withdrawal, destination deposit, and state snapshot
 * functions so no renderer-side mirror can become an item owner.
 *
 * withdraw() must return { ok:true, stacks:[{itemID, quantity, ...metadata}] }.
 * deposit(stack) must return true or {ok:true}; every source stack is retained.
 */
export function transferOwnershipAtomically({
  runtime, itemID, quantity, fromOwner, toOwner, reason = "OWNERSHIP_TRANSFER",
  tick = 0, snapshot, restore, withdraw, deposit
} = {}) {
  const id = String(itemID || ""), qty = finiteQty(quantity);
  const from = String(fromOwner || ""), to = String(toOwner || "");
  if (!runtime || !id || qty <= 0 || !from || !to || from === to) {
    return { ok: false, reason: "INVALID_TRANSFER" };
  }
  if (typeof snapshot !== "function" || typeof restore !== "function" ||
      typeof withdraw !== "function" || typeof deposit !== "function") {
    return { ok: false, reason: "TRANSFER_CALLBACKS_REQUIRED" };
  }
  if (!canRecordCustodyTransfer(runtime, {
    itemID: id, quantity: qty, fromOwner: from, toOwner: to
  })) return { ok: false, reason: "CUSTODY_PREFLIGHT_FAILED" };

  let before;
  let restoreAttempted = false;
  const rollback = reasonCode => {
    if (before !== undefined && !restoreAttempted) {
      restoreAttempted = true;
      try {
        restore(before);
      } catch (rollbackError) {
        return {
          ok: false, reason: "ROLLBACK_FAILED", failureReason: reasonCode,
          rollbackError: String(rollbackError?.message || rollbackError)
        };
      }
    }
    return { ok: false, reason: reasonCode };
  };
  try {
    before = snapshot();
    const source = withdraw({ itemID: id, quantity: qty, fromOwner: from, toOwner: to });
    if (!source?.ok || !Array.isArray(source.stacks)) {
      return rollback(source?.reason || "SOURCE_WITHDRAW_FAILED");
    }
    const stacks = source.stacks;
    const total = stacks.reduce((sum, stack) => {
      if (stack?.itemID !== id || !Number.isSafeInteger(stack.quantity) || stack.quantity <= 0) return NaN;
      return sum + stack.quantity;
    }, 0);
    if (total !== qty) return rollback("SOURCE_QUANTITY_MISMATCH");

    for (const stack of stacks) {
      const accepted = deposit(stack, { itemID: id, quantity: stack.quantity, fromOwner: from, toOwner: to });
      if (accepted !== true && accepted?.ok !== true) return rollback("DESTINATION_REJECTED");
    }
    for (const stack of stacks) {
      const sourceStackIDs = [
        ...(Array.isArray(stack.sourceStackIDs) ? stack.sourceStackIDs : []),
        ...(typeof stack.stackID === "string" ? [stack.stackID] : [])
      ];
      const event = recordCustodyTransfer(runtime, {
        itemID: id, quantity: stack.quantity, fromOwner: from, toOwner: to,
        reason, tick,
        quality: stack.quality ?? stack.meta?.quality,
        purity: stack.purity ?? stack.meta?.purity,
        synthetic: stack.synthetic ?? stack.meta?.synthetic,
        sourceStackIDs
      });
      if (!event) return rollback("CUSTODY_COMMIT_FAILED");
    }
    return { ok: true, transferred: qty, stacks: stacks.map(stack => ({ ...stack })), source };
  } catch (error) {
    const rolledBack = rollback("TRANSFER_EXCEPTION");
    if (rolledBack.reason === "ROLLBACK_FAILED") {
      return { ...rolledBack, error: String(error?.message || error) };
    }
    return { ok: false, reason: "TRANSFER_EXCEPTION", error: String(error?.message || error) };
  }
}


/**
 * Verifies item quantity conservation between two ownership snapshots.
 * Recipe transformations must declare consumed inputs and created outputs;
 * ordinary ownership transfers should pass empty created/consumed maps.
 * This is an audit only: it never repairs or mutates either snapshot.
 */
export function validateItemConservation({ before, after, created = {}, consumed = {} } = {}) {
  const errors = [];
  const readTotals = (value, label) => {
    const source = value?.quantityByItem && typeof value.quantityByItem === "object"
      ? value.quantityByItem : value;
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      errors.push("invalid-conservation-totals:" + label);
      return {};
    }
    const totals = {};
    for (const [itemID, quantity] of Object.entries(source)) {
      if (!itemID || !Number.isSafeInteger(quantity) || quantity < 0) {
        errors.push("invalid-conservation-quantity:" + label + ":" + itemID);
        continue;
      }
      if (quantity > 0) totals[itemID] = quantity;
    }
    return totals;
  };
  const beforeTotals = readTotals(before, "before");
  const afterTotals = readTotals(after, "after");
  const createdTotals = readTotals(created, "created");
  const consumedTotals = readTotals(consumed, "consumed");
  const itemIDs = [...new Set([
    ...Object.keys(beforeTotals), ...Object.keys(afterTotals),
    ...Object.keys(createdTotals), ...Object.keys(consumedTotals)
  ])].sort();
  const expectedTotals = {};
  const actualTotals = {};
  const deltas = {};
  for (const itemID of itemIDs) {
    const start = beforeTotals[itemID] || 0;
    const added = createdTotals[itemID] || 0;
    const removed = consumedTotals[itemID] || 0;
    const expected = start + added - removed;
    const actual = afterTotals[itemID] || 0;
    if (!Number.isSafeInteger(expected) || expected < 0) {
      errors.push("invalid-conservation-balance:" + itemID);
      continue;
    }
    if (expected > 0) expectedTotals[itemID] = expected;
    if (actual > 0) actualTotals[itemID] = actual;
    deltas[itemID] = actual - expected;
    if (actual !== expected) errors.push("item-conservation-mismatch:" + itemID);
  }
  return { valid: errors.length === 0, errors, expectedTotals, actualTotals, deltas };
}


/* Fluid volume has its own litre-based ownership ledger. It must never be
 * merged into integer ItemStack totals: machine whole-litre inputs and their
 * fractional carry are one logical fluid buffer, while tanks and world
 * deposits remain independent owners. This report is read-only. */
const isStoredFluidID = fluidID => {
  const id = String(fluidID || "");
  return !!id && !/Bucket$/i.test(id) && isFluidResource(id);
};
const numericVolume = value => value === undefined || value === null ? 0 : Number(value);

export function snapshotFluidOwnershipByLocation(state) {
  const fluidEntries = [];
  const sourceTypes = { water: "water", oil: "crudeOil", crudeOil: "crudeOil" };
  if (!state || typeof state !== "object") {
    return { entries: fluidEntries, litersByFluid: {}, entryCount: 0,
      supportedLocations: [], unsupportedLocations: ["NO_STATE"] };
  }
  for (const [sourceKey, node] of entries(state.nodes)) {
    const fluidID = sourceTypes[String(node?.type || "")];
    if (!fluidID) continue;
    fluidEntries.push({
      location: "WORLD_SOURCE",
      ownerID: "WORLD_SOURCE:" + sourceKey,
      locationID: String(sourceKey),
      fluidID,
      volumeL: numericVolume(node?.amount),
      capacityL: node?.max === undefined ? null : numericVolume(node.max)
    });
  }

  for (const building of Array.isArray(state.buildings) ? state.buildings : []) {
    if (!building || typeof building !== "object") continue;
    const uid = String(building.uid || building.type || "unknown");
    if (building.type === "fluidTank") {
      const volumeL = numericVolume(building.fluidAmount);
      if (volumeL !== 0 || !Number.isFinite(volumeL) || wholeLiters !== 0 || fractionalLiters !== 0 || !Number.isFinite(wholeLiters) || !Number.isFinite(fractionalLiters)) {
        fluidEntries.push({
          location: "TANK_STORAGE",
          ownerID: "FLUID_TANK:" + uid,
          locationID: uid,
          fluidID: String(building.fluidType || ""),
          volumeL,
          capacityL: numericVolume(building.fluidCapacityL ?? 1000)
        });
      }
    }

    const fluidIDs = new Set([
      ...Object.keys(building.input || {}),
      ...Object.keys(building.fluidRemainders || {})
    ].filter(isStoredFluidID));
    for (const fluidID of fluidIDs) {
      const wholeLiters = numericVolume(building.input?.[fluidID]);
      const fractionalLiters = numericVolume(building.fluidRemainders?.[fluidID]);
      const volumeL = wholeLiters + fractionalLiters;
      if (volumeL !== 0 || !Number.isFinite(volumeL) || wholeLiters !== 0 || fractionalLiters !== 0 || !Number.isFinite(wholeLiters) || !Number.isFinite(fractionalLiters)) {
        fluidEntries.push({
          location: "MACHINE_BUFFER",
          ownerID: "MACHINE_FLUID_BUFFER:" + uid,
          locationID: uid + ":" + fluidID,
          fluidID,
          volumeL,
          componentsL: { wholeInput: wholeLiters, fractionalRemainder: fractionalLiters },
          capacityL: null
        });
      }
    }
  }

  const litersByFluid = {};
  for (const row of fluidEntries) {
    if (row.fluidID && Number.isFinite(row.volumeL) && row.volumeL > 0) {
      litersByFluid[row.fluidID] = (litersByFluid[row.fluidID] || 0) + row.volumeL;
    }
  }
  const hasPipeNetwork = (Array.isArray(state.buildings) ? state.buildings : [])
    .some(building => ["fluidPipe", "fluidTank", "fluidValve", "fluidPump"].includes(building?.type));
  return {
    entries: fluidEntries,
    litersByFluid,
    entryCount: fluidEntries.length,
    supportedLocations: ["WORLD_SOURCE", "TANK_STORAGE", "MACHINE_BUFFER"],
    // The current graph treats pipes as connectors, not as persistent fluid
    // stores. Do not claim node/edge pressure-volume custody until implemented.
    unsupportedLocations: hasPipeNetwork ? ["PIPE_SEGMENT_VOLUME_AND_STATE"] : []
  };
}

export function validateFluidOwnershipSnapshot(snapshot, tolerance = 1e-8) {
  const errors = [];
  if (!snapshot || typeof snapshot !== "object" || !Array.isArray(snapshot.entries)) {
    return { valid: false, complete: false, errors: ["invalid-fluid-ownership-snapshot"], entryCount: 0 };
  }
  const seen = new Set();
  const calculated = {};
  let entryCount = 0;
  for (const row of snapshot.entries) {
    entryCount++;
    if (!row || !row.location || !row.ownerID || !row.locationID) {
      errors.push("invalid-fluid-ownership-entry");
      continue;
    }
    const key = row.location + "|" + row.ownerID + "|" + row.locationID + "|" + String(row.fluidID || "");
    if (seen.has(key)) errors.push("duplicate-fluid-owner:" + key);
    seen.add(key);
    const validVolume = Number.isFinite(row.volumeL) && row.volumeL >= 0;
    if (!validVolume) errors.push("invalid-fluid-volume:" + key);
    if (row.componentsL && typeof row.componentsL === "object") {
      let componentTotal = 0;
      let componentsValid = true;
      for (const [componentID, componentVolume] of entries(row.componentsL)) {
        if (!Number.isFinite(componentVolume) || componentVolume < 0) {
          errors.push("invalid-fluid-component-volume:" + key + ":" + componentID);
          componentsValid = false;
        } else componentTotal += componentVolume;
      }
      if (componentsValid && Math.abs(componentTotal - row.volumeL) > tolerance) {
        errors.push("fluid-component-total-mismatch:" + key);
      }
    }
    if (!row.fluidID && validVolume && row.volumeL > tolerance) errors.push("missing-fluid-type:" + key);
    else if (row.fluidID && !isFluidResource(row.fluidID)) errors.push("unknown-fluid-type:" + key);
    if (row.capacityL !== null && row.capacityL !== undefined) {
      if (!Number.isFinite(row.capacityL) || row.capacityL < 0) errors.push("invalid-fluid-capacity:" + key);
      else if (validVolume && row.volumeL > row.capacityL + tolerance) errors.push("fluid-capacity-exceeded:" + key);
    }
    if (row.fluidID && validVolume) calculated[row.fluidID] = (calculated[row.fluidID] || 0) + row.volumeL;
  }
  if (entryCount !== snapshot.entryCount) errors.push("fluid-owner-entry-count-mismatch");
  const reported = snapshot.litersByFluid && typeof snapshot.litersByFluid === "object" ? snapshot.litersByFluid : {};
  if (!snapshot.litersByFluid || typeof snapshot.litersByFluid !== "object") errors.push("missing-fluid-total-ledger");
  for (const fluidID of new Set([...Object.keys(calculated), ...Object.keys(reported)])) {
    const value = Number(reported[fluidID] || 0);
    if (!Number.isFinite(value) || value < 0 || Math.abs((calculated[fluidID] || 0) - value) > tolerance) {
      errors.push("fluid-total-mismatch:" + fluidID);
    }
  }
  const unsupportedLocations = Array.isArray(snapshot.unsupportedLocations) ? [...snapshot.unsupportedLocations] : ["UNKNOWN_FLUID_LOCATIONS"];
  return {
    valid: errors.length === 0,
    complete: errors.length === 0 && unsupportedLocations.length === 0,
    errors,
    entryCount,
    litersByFluid: calculated,
    unsupportedLocations
  };
}

export function reconcileWorldFluidOwnership(state) {
  const snapshot = snapshotFluidOwnershipByLocation(state);
  const validation = validateFluidOwnershipSnapshot(snapshot);
  return {
    ...validation,
    snapshot,
    totalTrackedLiters: Object.values(snapshot.litersByFluid).reduce((sum, amount) => sum + amount, 0),
    note: "Audits world water/oil deposits, fluid tanks, and machine whole/fractional input buffers. Persistent per-pipe segment volume/state is not currently represented by the runtime."
  };
}

function fluidTotals(value) {
  if (value && typeof value === "object" && value.litersByFluid && typeof value.litersByFluid === "object") return value.litersByFluid;
  return value && typeof value === "object" ? value : {};
}

/** Checks litre conservation separately from integer ItemStack accounting. */
export function validateFluidConservation({ before, after, created = {}, consumed = {}, tolerance = 1e-8 } = {}) {
  const beforeTotals = fluidTotals(before);
  const afterTotals = fluidTotals(after);
  const createdTotals = fluidTotals(created);
  const consumedTotals = fluidTotals(consumed);
  const errors = [];
  const expectedTotals = {};
  const actualTotals = {};
  const validMap = (label, map) => {
    for (const [fluidID, volume] of entries(map)) {
      if (!fluidID || !Number.isFinite(Number(volume)) || Number(volume) < 0) {
        errors.push("invalid-fluid-conservation-volume:" + label + ":" + fluidID);
      }
      if (fluidID && !isFluidResource(fluidID)) errors.push("unknown-fluid-conservation-type:" + label + ":" + fluidID);
    }
  };
  validMap("before", beforeTotals);
  validMap("after", afterTotals);
  validMap("created", createdTotals);
  validMap("consumed", consumedTotals);
  for (const fluidID of new Set([
    ...Object.keys(beforeTotals), ...Object.keys(afterTotals),
    ...Object.keys(createdTotals), ...Object.keys(consumedTotals)
  ])) {
    const initial = Number(beforeTotals[fluidID] || 0);
    const produced = Number(createdTotals[fluidID] || 0);
    const used = Number(consumedTotals[fluidID] || 0);
    const actual = Number(afterTotals[fluidID] || 0);
    const expected = initial + produced - used;
    expectedTotals[fluidID] = expected;
    actualTotals[fluidID] = actual;
    if (!Number.isFinite(expected) || expected < -tolerance ||
        !Number.isFinite(actual) || Math.abs(expected - actual) > tolerance) {
      errors.push("fluid-conservation-mismatch:" + fluidID);
    }
  }
  return { valid: errors.length === 0, errors, expectedTotals, actualTotals, tolerance };
}
