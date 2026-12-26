/* Transactional custody for the existing 15-variant Infinity Fusion recipe.
   The caller supplies the current game IDs; this module does not alias legacy IDs
   to the separate canonical v4.5.0 manifest. */
import {
  ensureItemStacks, reserveItemBatch, releaseItemReservation,
  commitItemReservations
} from "./simulation-core.js";

export const FUSION_INPUT_COUNT = 100;
export const FUSION_VARIANT_COUNT = 15;
export const FUSION_RESERVATION_OWNER = "infinity-fusion";

function validManifest(itemIDs) {
  return Array.isArray(itemIDs)
    && itemIDs.length === FUSION_VARIANT_COUNT
    && itemIDs.every(id => typeof id === "string" && id.length > 0)
    && new Set(itemIDs).size === FUSION_VARIANT_COUNT;
}

export function validateFusionReservations(state, itemIDs, reservationIDs) {
  if (!validManifest(itemIDs) || !Array.isArray(reservationIDs)
      || reservationIDs.length !== FUSION_VARIANT_COUNT
      || new Set(reservationIDs).size !== FUSION_VARIANT_COUNT) return false;

  const runtime = ensureItemStacks(state);
  const byStack = new Map(runtime.itemStacks.map(stack => [stack.runtimeID, stack]));
  const seenItems = new Set();

  for (const reservationID of reservationIDs) {
    const reservation = runtime.reservations?.[reservationID];
    if (!reservation || reservation.status !== "reserved"
        || reservation.ownerID !== FUSION_RESERVATION_OWNER
        || seenItems.has(reservation.itemID)
        || !itemIDs.includes(reservation.itemID)
        || reservation.quantity !== FUSION_INPUT_COUNT) return false;
    seenItems.add(reservation.itemID);

    let allocated = 0;
    for (const allocation of reservation.allocations || []) {
      const stack = byStack.get(allocation.stackID);
      const quantity = Number(allocation.quantity);
      if (!stack || stack.itemID !== reservation.itemID
          || !Number.isSafeInteger(quantity) || quantity <= 0
          || stack.quality < 90 || stack.purity < 90 || stack.synthetic) return false;
      allocated += quantity;
    }
    if (allocated !== FUSION_INPUT_COUNT) return false;
  }
  return seenItems.size === FUSION_VARIANT_COUNT
    && itemIDs.every(id => seenItems.has(id));
}

export function inspectFusionInputAvailability(state, itemIDs) {
  if (!validManifest(itemIDs)) return { validManifest: false, rows: [], ready: false };
  const runtime = ensureItemStacks(state);
  const reservedByStack = new Map();
  for (const reservation of Object.values(runtime.reservations || {})) {
    if (reservation?.status !== "reserved") continue;
    for (const allocation of reservation.allocations || []) {
      const id = String(allocation?.stackID || "");
      const qty = Number(allocation?.quantity) || 0;
      if (id && qty > 0) reservedByStack.set(id, (reservedByStack.get(id) || 0) + qty);
    }
  }
  const inventoryStacks = Array.isArray(runtime.itemStacks) ? runtime.itemStacks : [];
  const activeWarehouseIDs = new Set((Array.isArray(state?.buildings) ? state.buildings : [])
    .filter(building => building && ["storage","warehouse"].includes(building.type))
    .map(building => String(building.uid || building.type)));
  const allWarehouseRows = Object.entries(state?.warehouseStorage?.warehouses || {});
  const warehouseRows = Array.isArray(state?.buildings)
    ? allWarehouseRows.filter(([warehouseID]) => activeWarehouseIDs.has(warehouseID))
    : allWarehouseRows;
  const rows = itemIDs.map(itemID => {
    const row = {
      itemID, inventoryAvailable: 0, warehouseAvailable: 0, totalAvailable: 0,
      eligibleQuantity: 0, inventoryEligibleQuantity: 0, warehouseEligibleQuantity: 0,
      lowQualityQuantity: 0, lowPurityQuantity: 0,
      syntheticQuantity: 0, averageQuality: null, averagePurity: null,
      warehouseIDs: []
    };
    let qualityWeighted = 0, purityWeighted = 0, metadataQuantity = 0;
    const inspect = (qty, qualityValue, purityValue, synthetic, source) => {
      const amount = Math.max(0, Math.floor(Number(qty) || 0));
      if (!amount) return;
      const quality = Math.max(0, Math.min(100, Number.isFinite(Number(qualityValue)) ? Number(qualityValue) : 90));
      const purity = Math.max(0, Math.min(100, Number.isFinite(Number(purityValue)) ? Number(purityValue) : 90));
      const isSynthetic = synthetic === true;
      row.totalAvailable += amount;
      qualityWeighted += quality * amount;
      purityWeighted += purity * amount;
      metadataQuantity += amount;
      if (quality < 90) row.lowQualityQuantity += amount;
      if (purity < 90) row.lowPurityQuantity += amount;
      if (isSynthetic) row.syntheticQuantity += amount;
      if (quality >= 90 && purity >= 90 && !isSynthetic) {
        row.eligibleQuantity += amount;
        if (source?.kind === "inventory") row.inventoryEligibleQuantity += amount;
        if (source?.kind === "warehouse") row.warehouseEligibleQuantity += amount;
      }
      if (source?.kind === "inventory") row.inventoryAvailable += amount;
      if (source?.kind === "warehouse") {
        row.warehouseAvailable += amount;
        if (!row.warehouseIDs.includes(source.warehouseID)) row.warehouseIDs.push(source.warehouseID);
      }
    };
    for (const stack of inventoryStacks) {
      if (stack?.itemID !== itemID) continue;
      const quantity = Math.max(0, Math.floor(Number(stack.quantity) || 0));
      const reserved = Math.min(quantity, Math.max(0, Math.floor(reservedByStack.get(String(stack.runtimeID || "")) || 0)));
      inspect(quantity - reserved, stack.quality, stack.purity, stack.synthetic, { kind: "inventory" });
    }
    for (const [warehouseID, warehouse] of warehouseRows) {
      for (const stack of Array.isArray(warehouse?.stacks) ? warehouse.stacks : []) {
        if (stack?.itemID !== itemID) continue;
        inspect(stack.quantity, stack.quality, stack.purity, stack.synthetic, { kind: "warehouse", warehouseID });
      }
    }
    row.averageQuality = metadataQuantity ? qualityWeighted / metadataQuantity : null;
    row.averagePurity = metadataQuantity ? purityWeighted / metadataQuantity : null;
    row.warehouseIDs.sort();
    row.ready = row.eligibleQuantity >= FUSION_INPUT_COUNT;
    return row;
  });
  return {
    validManifest: true,
    rows,
    ready: rows.every(row => row.ready),
    requiredPerVariant: FUSION_INPUT_COUNT,
    totalRequired: FUSION_INPUT_COUNT * FUSION_VARIANT_COUNT,
    totalEligible: rows.reduce((sum, row) => sum + row.eligibleQuantity, 0)
  };
}

export function reserveFusionInputs(state, itemIDs) {
  if (!validManifest(itemIDs)) {
    return { ok: false, reason: "INVALID_INPUT_MANIFEST", reservationIDs: [] };
  }

  const requirements = Object.fromEntries(itemIDs.map(id => [id, FUSION_INPUT_COUNT]));
  const runtime = ensureItemStacks(state);
  const originalOrder = [...runtime.itemStacks];
  const manifest = new Set(itemIDs);
  // Reserve eligible natural stacks first. A low-grade stack earlier in the
  // inventory must not cause rejection when sufficient eligible stock exists.
  runtime.itemStacks = [...originalOrder].sort((a, b) => {
    const eligible = stack => manifest.has(stack?.itemID) && Number(stack?.quality) >= 90
      && Number(stack?.purity) >= 90 && stack?.synthetic !== true ? 0 : 1;
    return eligible(a) - eligible(b);
  });
  let reservationIDs;
  try {
    reservationIDs = reserveItemBatch(state, requirements, FUSION_RESERVATION_OWNER);
  } finally {
    runtime.itemStacks = originalOrder;
  }
  if (!reservationIDs || reservationIDs.length !== FUSION_VARIANT_COUNT) {
    return { ok: false, reason: "INSUFFICIENT_OR_RESERVED_INPUTS", reservationIDs: [] };
  }

  if (!validateFusionReservations(state, itemIDs, reservationIDs)) {
    releaseFusionInputs(state, reservationIDs);
    return { ok: false, reason: "INPUT_QUALITY_OR_PROVENANCE_REJECTED", reservationIDs: [] };
  }
  return { ok: true, reason: null, reservationIDs: [...reservationIDs] };
}

export function releaseFusionInputs(state, reservationIDs) {
  if (!Array.isArray(reservationIDs)) return 0;
  let released = 0;
  for (const reservationID of reservationIDs) {
    if (releaseItemReservation(state, reservationID)) released++;
  }
  return released;
}

export function commitFusionInputs(state, itemIDs, reservationIDs) {
  if (!validateFusionReservations(state, itemIDs, reservationIDs)) {
    return { ok: false, reason: "FUSION_RESERVATION_INVALID", consumed: [] };
  }
  const consumed = commitItemReservations(state, reservationIDs);
  if (!consumed) {
    return { ok: false, reason: "FUSION_COMMIT_REJECTED", consumed: [] };
  }
  const total = consumed.reduce((sum, stack) => sum + stack.quantity, 0);
  if (total !== FUSION_VARIANT_COUNT * FUSION_INPUT_COUNT) {
    return { ok: false, reason: "FUSION_CONSUMPTION_MISMATCH", consumed };
  }
  return { ok: true, reason: null, consumed, total };
}
