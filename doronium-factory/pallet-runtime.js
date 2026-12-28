/* DORONIUM FACTORY — persistent, capacity-limited physical pallet inventory. */
export const PALLET_MAX_STACKS = 8;
export const PALLET_MAX_UNITS = 5000;
export const PALLET_SCHEMA_VERSION = 1;

const positiveInt = value => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : 0;
const clone = value => typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value));

export function ensurePalletRecord(state, building) {
  if (!state || typeof state !== "object") throw new TypeError("Game state is required");
  if (!building || typeof building.uid !== "string" || !building.uid) throw new TypeError("Pallet building UID is required");
  if (!Array.isArray(state.pallets)) state.pallets = [];
  let pallet = state.pallets.find(row => row && row.buildingID === building.uid);
  if (!pallet) {
    pallet = { id: "PAL-" + building.uid, buildingID: building.uid, schemaVersion: PALLET_SCHEMA_VERSION, stacks: [], createdTick: Math.max(0, Math.floor(Number(state.tick) || 0)) };
    state.pallets.push(pallet);
  }
  if (Number(pallet.schemaVersion || PALLET_SCHEMA_VERSION) > PALLET_SCHEMA_VERSION) {
    throw new Error("PALLET_SCHEMA_NEWER_THAN_RUNTIME");
  }
  pallet.schemaVersion = PALLET_SCHEMA_VERSION;
  if (!Array.isArray(pallet.stacks)) pallet.stacks = [];
  building.palletContents = pallet.stacks.map(row => ({ itemID: row.itemID, quantity: row.quantity, quality: row.quality, purity: row.purity, synthetic: !!row.synthetic, packageStage: row.packageStage ?? row.packaging?.stage ?? null }));
  return pallet;
}

export function palletUsedUnits(pallet) {
  return (Array.isArray(pallet?.stacks) ? pallet.stacks : []).reduce((sum, row) => sum + positiveInt(row?.quantity), 0);
}

export function canLoadPalletStack(pallet, stack) {
  const itemID = String(stack?.itemID || "");
  const quantity = positiveInt(stack?.quantity);
  if (!pallet || !itemID || !quantity) return { ok: false, reason: "INVALID_STACK" };
  if ((pallet.stacks || []).length >= PALLET_MAX_STACKS) return { ok: false, reason: "PALLET_STACK_LIMIT", stackLimit: PALLET_MAX_STACKS };
  const used = palletUsedUnits(pallet);
  if (used + quantity > PALLET_MAX_UNITS) return { ok: false, reason: "PALLET_CAPACITY", used, capacity: PALLET_MAX_UNITS, requested: quantity };
  if ((pallet.stacks || []).some(row => row?.stackID && row.stackID === stack.stackID)) return { ok: false, reason: "DUPLICATE_STACK_ID" };
  return { ok: true, used, remaining: PALLET_MAX_UNITS - used };
}

export function pushPalletStack(pallet, stack, tick = 0) {
  const check = canLoadPalletStack(pallet, stack);
  if (!check.ok) return check;
  const itemID = String(stack.itemID);
  const quantity = positiveInt(stack.quantity);
  const packaging = stack.packaging && typeof stack.packaging === "object" ? clone(stack.packaging) : null;
  const row = {
    stackID: String(stack.stackID || ("PAL-STACK-" + (pallet.stacks.length + 1))),
    itemID, quantity,
    quality: Math.max(0, Math.min(100, Number.isFinite(Number(stack.quality)) ? Number(stack.quality) : 90)),
    purity: Math.max(0, Math.min(100, Number.isFinite(Number(stack.purity)) ? Number(stack.purity) : 90)),
    synthetic: !!stack.synthetic,
    packaging,
    packageStage: Number.isInteger(Number(stack.packageStage ?? packaging?.stage)) ? Number(stack.packageStage ?? packaging?.stage) : null,
    sourceStackIDs: Array.isArray(stack.sourceStackIDs) ? [...new Set(stack.sourceStackIDs.filter(id => typeof id === "string" && id))].slice(0, 64) : [],
    createdTick: Math.max(0, Math.floor(Number(tick) || 0))
  };
  pallet.stacks.push(row);
  return { ok: true, stack: clone(row), used: palletUsedUnits(pallet), count: pallet.stacks.length };
}

export function popPalletTopStack(pallet) {
  if (!pallet || !Array.isArray(pallet.stacks) || !pallet.stacks.length) return { ok: false, reason: "PALLET_EMPTY" };
  const stack = pallet.stacks.pop();
  return { ok: true, stack: clone(stack), used: palletUsedUnits(pallet), count: pallet.stacks.length };
}

export function validatePalletRecord(pallet) {
  const errors = [];
  if (!pallet || typeof pallet !== "object" || !pallet.id || !pallet.buildingID) return { valid: false, errors: ["INVALID_PALLET"] };
  if (Number(pallet.schemaVersion || PALLET_SCHEMA_VERSION) > PALLET_SCHEMA_VERSION) errors.push("PALLET_SCHEMA_NEWER_THAN_RUNTIME");
  if (!Array.isArray(pallet.stacks)) errors.push("INVALID_PALLET_STACKS");
  const ids = new Set();
  for (const row of pallet.stacks || []) {
    if (!row?.stackID || ids.has(row.stackID)) errors.push("DUPLICATE_OR_MISSING_PALLET_STACK_ID");
    ids.add(row?.stackID);
    if (!row?.itemID || positiveInt(row.quantity) !== row.quantity) errors.push("INVALID_PALLET_STACK");
  }
  if ((pallet.stacks || []).length > PALLET_MAX_STACKS) errors.push("PALLET_STACK_LIMIT");
  if (palletUsedUnits(pallet) > PALLET_MAX_UNITS) errors.push("PALLET_CAPACITY_EXCEEDED");
  return { valid: errors.length === 0, errors, stackCount: pallet.stacks?.length || 0, used: palletUsedUnits(pallet), capacity: PALLET_MAX_UNITS };
}
