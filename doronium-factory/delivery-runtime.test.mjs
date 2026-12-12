import assert from "node:assert/strict";
import { DELIVERY_CONTRACTS, advanceDeliveryShipments, deliveryContractStatus, startDeliveryShipment } from "./delivery-runtime.js";

function inventoryHarness(initial) {
  const inventory = { ...initial };
  const hasItems = requirements => Object.entries(requirements).every(([id, quantity]) => (inventory[id] || 0) >= quantity);
  const takeItems = requirements => {
    if (!hasItems(requirements)) return false;
    for (const [id, quantity] of Object.entries(requirements)) inventory[id] -= quantity;
    return true;
  };
  return { inventory, hasItems, takeItems };
}
const state = { seed: 827142, tick: 0, money: 100, stats: { delivered: 0, deliveryRevenue: 0 }, deliveryClaims: [], deliveryLedger: [] };
const stock = inventoryHarness({ coal: 20, wood: 5 });
const contract = DELIVERY_CONTRACTS.find(row => row.id === "coal-relay");
assert.ok(contract, "the starter delivery contract is defined");
assert.equal(deliveryContractStatus(state, contract.id).status, "AVAILABLE");
const dispatched = startDeliveryShipment(state, contract.id, { ...stock, tick: 50 });
assert.equal(dispatched.ok, true, "a stocked contract can be packed and dispatched");
assert.equal(dispatched.shipment.status, "IN_TRANSIT");
assert.equal(dispatched.shipment.arrivalTick, 150);
assert.equal(stock.inventory.coal, 8, "cargo is atomically removed at dispatch");
assert.equal(stock.inventory.wood, 3, "packing material is charged at dispatch");
assert.equal(state.money, 100, "the delivery reward is not paid early");
assert.equal(deliveryContractStatus(state, contract.id, 100).status, "IN_TRANSIT");

const duplicate = startDeliveryShipment(state, contract.id, { ...stock, tick: 100 });
assert.equal(duplicate.reason, "ALREADY_DISPATCHED", "a stable claim ID prevents duplicate dispatch");
assert.equal(stock.inventory.coal, 8, "a duplicate dispatch does not consume more inventory");
assert.deepEqual(advanceDeliveryShipments(state, 149), [], "the shipment stays in transit before arrival");
const arrived = advanceDeliveryShipments(state, 150);
assert.equal(arrived.length, 1, "the shipment completes at its saved arrival tick");
assert.equal(state.deliveryLedger[0].status, "DELIVERED");
assert.equal(state.money, 260, "the reward is paid once on delivery");
assert.equal(state.stats.delivered, 12, "delivered cargo increments the production record");
assert.equal(deliveryContractStatus(state, contract.id, 150).progress, 100);
assert.deepEqual(advanceDeliveryShipments(state, 500), [], "a delivered shipment cannot pay twice");
assert.equal(state.money, 260);

const shortState = { seed: 4, money: 50, stats: {}, deliveryClaims: [], deliveryLedger: [] };
const shortStock = inventoryHarness({ coal: 11, wood: 2 });
const refused = startDeliveryShipment(shortState, "coal-relay", { ...shortStock, tick: 0 });
assert.equal(refused.reason, "INSUFFICIENT_ITEMS");
assert.equal(shortStock.inventory.coal, 11, "a rejected order leaves cargo untouched");
assert.equal(shortStock.inventory.wood, 2, "a rejected order leaves packing material untouched");
assert.equal(shortState.money, 50);
assert.equal(shortState.deliveryLedger.length, 0);

const transactionState = { seed: 9, money: 30, stats: {}, deliveryClaims: [], deliveryLedger: [] };
const transactionFailed = startDeliveryShipment(transactionState, "coal-relay", {
  hasItems: () => true, takeItems: () => false, tick: 0
});
assert.equal(transactionFailed.reason, "TRANSACTION_FAILED");
assert.equal(transactionState.deliveryLedger.length, 0, "a failed stack transaction cannot create a shipment");
assert.equal(transactionState.money, 30, "a failed stack transaction cannot grant a reward");

console.log("PASS: Factory delivery contract dispatch, transit, arrival and idempotent reward");
