import assert from "node:assert/strict";
import {
  DELIVERY_CONTRACTS,
  DELIVERY_ROUTES,
  advanceDeliveryShipments,
  deliveryContractStatus,
  deliveryInsurancePremium,
  deliveryRiskRoll,
  startDeliveryShipment
} from "./delivery-runtime.js";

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

assert.deepEqual(DELIVERY_ROUTES.map(route => route.id), ["safe", "standard", "express"]);
const state = {
  seed: 827142, tick: 0, money: 100,
  stats: { delivered: 0, deliveryRevenue: 0 },
  deliveryClaims: [], deliveryLedger: []
};
const stock = inventoryHarness({ coal: 20, wood: 5 });
const contract = DELIVERY_CONTRACTS.find(row => row.id === "coal-relay");
assert.ok(contract, "the starter delivery contract is defined");
assert.equal(deliveryContractStatus(state, contract.id).status, "AVAILABLE");

const dispatched = startDeliveryShipment(state, contract.id, { ...stock, tick: 50, routeId: "safe" });
assert.equal(dispatched.ok, true, "a stocked safe-route contract can be packed and dispatched");
assert.equal(dispatched.shipment.status, "IN_TRANSIT");
assert.equal(dispatched.shipment.arrivalTick, 190, "the safe route trades time for zero accident risk");
assert.equal(dispatched.shipment.riskChance, 0);
assert.equal(stock.inventory.coal, 8, "cargo is atomically removed at dispatch");
assert.equal(stock.inventory.wood, 3, "packing material is charged at dispatch");
assert.equal(state.money, 100, "uninsured safe shipping has no premium");
assert.equal(deliveryContractStatus(state, contract.id, 100).status, "IN_TRANSIT");

const duplicate = startDeliveryShipment(state, contract.id, { ...stock, tick: 100 });
assert.equal(duplicate.reason, "ALREADY_DISPATCHED", "a stable claim ID prevents duplicate dispatch");
assert.equal(stock.inventory.coal, 8, "a duplicate dispatch does not consume more inventory");
assert.deepEqual(advanceDeliveryShipments(state, 189), [], "the shipment stays in transit before arrival");
assert.equal(deliveryContractStatus(state, contract.id, 190).status, "ARRIVAL_PENDING");
const arrived = advanceDeliveryShipments(state, 190);
assert.equal(arrived.length, 1, "the shipment completes at its saved arrival tick");
assert.equal(state.deliveryLedger[0].status, "DELIVERED");
assert.equal(state.money, 260, "the reward is paid once on delivery");
assert.equal(state.stats.delivered, 12, "delivered cargo increments the production record");
assert.equal(deliveryContractStatus(state, contract.id, 190).progress, 100);
assert.deepEqual(advanceDeliveryShipments(state, 500), [], "a delivered shipment cannot pay twice");
assert.equal(state.money, 260);

assert.equal(deliveryInsurancePremium("iron-works"), 30);
const riskySeed = Array.from({ length: 10000 }, (_, index) => index + 1)
  .find(seed => deliveryRiskRoll(seed, "iron-works", "express") < 0.15);
assert.ok(riskySeed, "the deterministic test seed covers an express-route accident");
const insuredState = {
  seed: riskySeed, money: 100, stats: {},
  deliveryClaims: [], deliveryLedger: []
};
const insuredStock = inventoryHarness({ ironPlate: 8, wood: 2 });
const insuredDispatch = startDeliveryShipment(insuredState, "iron-works", {
  ...insuredStock, routeId: "express", insured: true, tick: 10
});
assert.equal(insuredDispatch.ok, true);
assert.equal(insuredDispatch.shipment.arrivalTick, 136);
assert.equal(insuredDispatch.shipment.insured, true);
assert.equal(insuredState.money, 70, "insurance premium is paid at dispatch");
assert.equal(insuredState.stats.deliveryInsuranceSpend, 30);
assert.equal(insuredStock.inventory.ironPlate, 0);
assert.equal(insuredState.money, 70, "the premium does not pay the contract reward early");
assert.deepEqual(advanceDeliveryShipments(insuredState, 135), []);
const insuredArrival = advanceDeliveryShipments(insuredState, 136);
assert.equal(insuredArrival.length, 1);
assert.equal(insuredState.deliveryLedger[0].status, "INSURED_LOSS");
assert.equal(insuredState.deliveryLedger[0].reward, 0, "a lost shipment does not pay its contract reward");
assert.equal(insuredState.deliveryLedger[0].insurancePayout, 200);
assert.equal(insuredState.money, 270, "insurance reimburses the declared cargo value once");
assert.equal(insuredState.stats.deliveryInsuranceClaims, 1);
assert.equal(insuredState.stats.deliveryCompensation, 200);
assert.equal(insuredState.stats.deliveryLosses, 8);
assert.deepEqual(advanceDeliveryShipments(insuredState, 500), [], "insurance cannot pay twice");
assert.equal(insuredState.money, 270);

const uninsuredLossSeed = Array.from({ length: 10000 }, (_, index) => index + 1)
  .find(seed => deliveryRiskRoll(seed, "coal-relay", "express") < 0.15);
const uninsuredState = {
  seed: uninsuredLossSeed, money: 100, stats: {},
  deliveryClaims: [], deliveryLedger: []
};
const uninsuredStock = inventoryHarness({ coal: 20, wood: 5 });
const uninsuredDispatch = startDeliveryShipment(uninsuredState, "coal-relay", {
  ...uninsuredStock, routeId: "express", tick: 0
});
assert.equal(uninsuredDispatch.ok, true);
assert.equal(uninsuredDispatch.shipment.arrivalTick, 70);
assert.equal(uninsuredDispatch.shipment.insured, false);
assert.equal(uninsuredState.money, 100);
assert.equal(advanceDeliveryShipments(uninsuredState, 70)[0].status, "LOST");
assert.equal(uninsuredState.money, 100, "an uninsured loss pays neither the cargo value nor contract reward");
assert.equal(uninsuredState.deliveryLedger[0].status, "LOST");
assert.equal(uninsuredState.stats.deliveryLosses, 12);

const poorState = { seed: 99, money: 10, stats: {}, deliveryClaims: [], deliveryLedger: [] };
const poorStock = inventoryHarness({ coal: 20, wood: 4 });
const poorDispatch = startDeliveryShipment(poorState, "coal-relay", {
  ...poorStock, routeId: "express", insured: true
});
assert.equal(poorDispatch.reason, "INSUFFICIENT_FUNDS");
assert.equal(poorStock.inventory.coal, 20, "insufficient insurance funds leave cargo untouched");
assert.equal(poorStock.inventory.wood, 4, "insufficient insurance funds leave packaging untouched");
assert.equal(poorState.deliveryLedger.length, 0);
assert.equal(poorState.money, 10);

const transactionState = { seed: 9, money: 30, stats: {}, deliveryClaims: [], deliveryLedger: [] };
const transactionFailed = startDeliveryShipment(transactionState, "coal-relay", {
  hasItems: () => true, takeItems: () => false, routeId: "express", insured: true, tick: 0
});
assert.equal(transactionFailed.reason, "TRANSACTION_FAILED");
assert.equal(transactionState.deliveryLedger.length, 0);
assert.equal(transactionState.money, 30, "a failed stack transaction cannot charge insurance");

const provenanceState = { seed: 18, money: 0, stats: {}, deliveryClaims: [], deliveryLedger: [] };
const provenanceStock = inventoryHarness({ coal: 12, wood: 2 });
const provenanceDispatch = startDeliveryShipment(provenanceState, "coal-relay", {
  ...provenanceStock,
  takeItems: () => ({
    coal: { quantity: 12, quality: 97, purity: 96, synthetic: false, sourceStackIDs: ["IS-101"] },
    wood: { quantity: 2, quality: 90, purity: 92, synthetic: false, sourceStackIDs: ["IS-102"] }
  }),
  routeId: "safe", tick: 5
});
assert.equal(provenanceDispatch.ok, true, "provenance-carrying dispatch can create a shipment");
assert.deepEqual(provenanceDispatch.shipment.cargoMeta.coal, {
  quality: 97, purity: 96, synthetic: false, sourceStackIDs: ["IS-101"]
}, "actual cargo quality, purity and lineage must remain attached to the shipment");
assert.equal(provenanceDispatch.shipment.cargoMeta.wood, undefined, "packaging material is not part of delivered cargo provenance");
const provenanceArrival = advanceDeliveryShipments(provenanceState, provenanceDispatch.shipment.arrivalTick);
assert.deepEqual(provenanceArrival[0].cargoMeta.coal.sourceStackIDs, ["IS-101"], "settlement result must retain cargo lineage");

console.log("PASS: Factory delivery routes, risk, insurance, transit, provenance and idempotent settlement");
