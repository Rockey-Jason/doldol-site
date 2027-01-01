/* Deterministic rules for the two physical Doronium Factory sales intakes. */
export const PHYSICAL_SALES_INTAKE_RADIUS = 27;
export const PHYSICAL_SALES_INTAKE_HEIGHT = 28;
const integer = value => Number.isSafeInteger(Number(value)) ? Number(value) : 0;
const priceOf = item => Math.max(0, Math.floor(Number(item?.price) || 0));

export function resolvePhysicalSale(itemID, quantity, station, { resources = {}, catalog = {} } = {}) {
  const id = String(itemID || "");
  const qty = integer(quantity);
  if (!id || qty <= 0) return { ok: false, reason: "INVALID_QUANTITY" };
  if (station !== "salesShop" && station !== "harbor") return { ok: false, reason: "UNKNOWN_STATION" };
  const item = resources[id] || catalog[id];
  if (!item) return { ok: false, reason: "UNKNOWN_ITEM" };
  const packageMatch = /^pack([123])_/.exec(id);
  const isPackaged = !!packageMatch || item.kind === "packaged";
  if (station === "salesShop" && isPackaged) return { ok: false, reason: "PACKAGED_REQUIRES_HARBOR" };
  if (station === "salesShop" && ["machine", "equipment", "armor", "ammo", "tool"].includes(item.kind)) {
    return { ok: false, reason: "ITEM_NOT_MARKETABLE" };
  }
  if (station === "harbor" && !packageMatch) return { ok: false, reason: "HARBOR_REQUIRES_PACKAGED" };
  const unitPrice = priceOf(item);
  if (unitPrice <= 0) return { ok: false, reason: "NO_MARKET_PRICE" };
  const revenue = unitPrice * qty;
  if (!Number.isSafeInteger(revenue) || revenue <= 0) return { ok: false, reason: "REVENUE_OVERFLOW" };
  return { ok: true, station, itemID: id, quantity: qty, packageStage: packageMatch ? Number(packageMatch[1]) : null, unitPrice, revenue };
}

export function isInsideSalesIntake(body, position, radius = PHYSICAL_SALES_INTAKE_RADIUS) {
  if (!body || body.carried || !position) return false;
  const x = Number(body.x), y = Number(body.y), z = Number(body.z);
  const targetX = Number(position.x), targetZ = Number(position.z);
  if (![x, y, z, targetX, targetZ].every(Number.isFinite)) return false;
  // The sales intake is above the factory ground plane; below-ground crates must never be accepted.
  if (y < 0 || y > PHYSICAL_SALES_INTAKE_HEIGHT) return false;
  return Math.hypot(x - targetX, z - targetZ) <= Math.max(1, Number(radius) || PHYSICAL_SALES_INTAKE_RADIUS);
}
