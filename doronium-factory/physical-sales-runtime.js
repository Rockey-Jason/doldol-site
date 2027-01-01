/* Doronium Factory — physical counter settlement rules.
 * This module is renderer-independent. Inventory ownership is transferred by
 * the caller; this module only validates and atomically books the sale receipt.
 */
const PACKAGED_ITEM = /^pack([123])_/;
const FORBIDDEN_SALES_KINDS = new Set(["machine","equipment","armor","ammo","tool"]);
const finiteInt = value => Number.isSafeInteger(Number(value)) ? Number(value) : null;

export function classifyPhysicalSale({ destination, itemID, itemKind = "raw", quantity, unitPrice, bayStage = null } = {}) {
  const id = String(itemID || "");
  const qty = finiteInt(quantity);
  const price = finiteInt(unitPrice);
  if (!id || qty === null || qty <= 0) return { ok: false, reason: "INVALID_QUANTITY" };
  if (price === null || price <= 0 || !Number.isSafeInteger(qty * price)) return { ok: false, reason: "INVALID_PRICE" };
  const match = PACKAGED_ITEM.exec(id);
  if (destination === "salesShop") {
    if (id === "infinity" || FORBIDDEN_SALES_KINDS.has(String(itemKind))) {
      return { ok: false, reason: "ITEM_NOT_ACCEPTED" };
    }
    if (match || itemKind === "packaged") return { ok: false, reason: "PACKAGED_ITEMS_REQUIRE_HARBOR" };
    return { ok: true, destination, itemID: id, quantity: qty, unitPrice: price, revenue: qty * price, packageStage: null };
  }
  if (destination === "harbor") {
    if (!match || itemKind !== "packaged") return { ok: false, reason: "HARBOR_REQUIRES_PACKAGED_ITEM" };
    if (bayStage !== null && Number(bayStage) !== Number(match[1])) return { ok: false, reason: "WRONG_PACKAGE_BAY" };
    return { ok: true, destination, itemID: id, quantity: qty, unitPrice: price, revenue: qty * price, packageStage: Number(match[1]) };
  }
  return { ok: false, reason: "UNKNOWN_DESTINATION" };
}

export function settlePhysicalSale(state, sale = {}) {
  if (!state || typeof state !== "object") return { ok: false, reason: "INVALID_STATE" };
  const saleID = String(sale.saleID || "");
  if (!saleID) return { ok: false, reason: "INVALID_SALE_ID" };
  state.physicalSalesLedger = Array.isArray(state.physicalSalesLedger) ? state.physicalSalesLedger : [];
  if (state.physicalSalesLedger.some(row => row?.saleID === saleID)) {
    return { ok: false, reason: "DUPLICATE_SALE", saleID };
  }
  const classified = classifyPhysicalSale(sale);
  if (!classified.ok) return classified;
  const receipt = {
    saleID,
    destination: classified.destination,
    itemID: classified.itemID,
    quantity: classified.quantity,
    unitPrice: classified.unitPrice,
    revenue: classified.revenue,
    packageStage: classified.packageStage,
    tick: Math.max(0, Math.floor(Number(sale.tick) || 0)),
    quality: Number.isFinite(Number(sale.quality)) ? Number(sale.quality) : 90,
    purity: Number.isFinite(Number(sale.purity)) ? Number(sale.purity) : 90,
    synthetic: !!sale.synthetic,
    sourceStackIDs: Array.isArray(sale.sourceStackIDs) ? [...new Set(sale.sourceStackIDs.filter(value => typeof value === "string"))] : []
  };
  const money = Math.max(0, Math.floor(Number(state.money) || 0));
  const nextMoney = money + receipt.revenue;
  if (!Number.isSafeInteger(nextMoney)) return { ok: false, reason: "MONEY_OVERFLOW" };
  state.money = nextMoney;
  state.stats = state.stats && typeof state.stats === "object" ? state.stats : {};
  state.stats.sold = Math.max(0, Math.floor(Number(state.stats.sold) || 0)) + receipt.quantity;
  if (receipt.destination === "harbor") {
    state.stats.deliveryRevenue = Math.max(0, Math.floor(Number(state.stats.deliveryRevenue) || 0)) + receipt.revenue;
  } else {
    state.stats.marketRevenue = Math.max(0, Math.floor(Number(state.stats.marketRevenue) || 0)) + receipt.revenue;
  }
  state.physicalSalesLedger.push(receipt);
  if (state.physicalSalesLedger.length > 512) state.physicalSalesLedger.splice(0, state.physicalSalesLedger.length - 512);
  return { ok: true, receipt };
}
