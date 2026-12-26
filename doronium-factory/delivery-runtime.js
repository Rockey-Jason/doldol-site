export const DELIVERY_ROUTES = Object.freeze([
  Object.freeze({ id: "safe", title: "안전 운송", transitMultiplier: 1.4, riskChance: 0 }),
  Object.freeze({ id: "standard", title: "일반 운송", transitMultiplier: 1, riskChance: 0.05 }),
  Object.freeze({ id: "express", title: "급행 운송", transitMultiplier: 0.7, riskChance: 0.15 })
]);

export const DELIVERY_CONTRACTS = Object.freeze([
  Object.freeze({
    id: "coal-relay",
    title: "외곽 발전소 연료 보급",
    description: "석탄을 목재 크레이트에 포장해 외곽 발전소로 보냅니다.",
    requirements: Object.freeze({ coal: 12, wood: 2 }),
    cargo: Object.freeze({ coal: 12 }),
    cargoValue: 72,
    reward: 160,
    transitTicks: 100
  }),
  Object.freeze({
    id: "iron-works",
    title: "정련소 철판 주문",
    description: "정련 철판 8개를 포장해 공업 지구로 운송합니다.",
    requirements: Object.freeze({ ironPlate: 8, wood: 2 }),
    cargo: Object.freeze({ ironPlate: 8 }),
    cargoValue: 200,
    reward: 300,
    transitTicks: 180
  }),
  Object.freeze({
    id: "circuit-relay",
    title: "제어 회로 긴급 배송",
    description: "산업 회로 4개를 완충 포장해 ORBIT 관제실로 보냅니다.",
    requirements: Object.freeze({ circuit: 4, wood: 2 }),
    cargo: Object.freeze({ circuit: 4 }),
    cargoValue: 380,
    reward: 520,
    transitTicks: 260
  })
]);

const DELIVERY_BY_ID = new Map(DELIVERY_CONTRACTS.map(contract => [contract.id, contract]));
const ROUTE_BY_ID = new Map(DELIVERY_ROUTES.map(route => [route.id, route]));

function safeTick(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
}

function claimIdFor(state, contract) {
  const seed = Number(state?.seed);
  return "factory-delivery:" + (Number.isSafeInteger(seed) ? seed : "default") + ":" + contract.id;
}

export function deliveryRiskRoll(seed, contractId, routeId) {
  const input = String(Number(seed) >>> 0) + "|" + String(contractId) + "|" + String(routeId);
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index++) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) / 0x100000000;
}

export function deliveryInsurancePremium(contractId) {
  const contract = DELIVERY_BY_ID.get(String(contractId));
  return contract ? Math.ceil(contract.cargoValue * 0.15) : 0;
}

export function deliveryContractStatus(state, contractId, tick = 0) {
  const contract = DELIVERY_BY_ID.get(String(contractId));
  if (!contract || !state || typeof state !== "object") {
    return { status: "UNAVAILABLE", progress: 0, remainingTicks: 0, shipment: null };
  }

  const shipment = Array.isArray(state.deliveryLedger)
    ? state.deliveryLedger.find(entry => entry?.contractId === contract.id && entry?.claimId === claimIdFor(state, contract))
    : null;
  if (!shipment) {
    return { status: "AVAILABLE", progress: 0, remainingTicks: 0, shipment: null };
  }

  if (["DELIVERED", "LOST", "INSURED_LOSS"].includes(shipment.status)) {
    return { status: shipment.status, progress: 100, remainingTicks: 0, shipment };
  }

  const start = safeTick(shipment.departTick);
  const arrival = Math.max(start + 1, safeTick(shipment.arrivalTick));
  const current = safeTick(tick);
  if (current >= arrival) {
    return { status: "ARRIVAL_PENDING", progress: 99, remainingTicks: 0, shipment };
  }
  const duration = Math.max(1, arrival - start);
  return {
    status: "IN_TRANSIT",
    progress: Math.max(0, Math.min(99, Math.floor(((current - start) / duration) * 100))),
    remainingTicks: Math.max(0, arrival - current),
    shipment
  };
}

export function startDeliveryShipment(state, contractId, {
  hasItems,
  takeItems,
  tick = 0,
  routeId = "standard",
  insured = false
} = {}) {
  const contract = DELIVERY_BY_ID.get(String(contractId));
  const route = ROUTE_BY_ID.get(String(routeId));
  if (!contract || !state || typeof state !== "object") {
    return { ok: false, reason: "UNKNOWN_CONTRACT" };
  }
  if (!route) return { ok: false, reason: "UNKNOWN_ROUTE" };

  state.deliveryClaims = Array.isArray(state.deliveryClaims) ? state.deliveryClaims : [];
  state.deliveryLedger = Array.isArray(state.deliveryLedger) ? state.deliveryLedger : [];
  const claimId = claimIdFor(state, contract);
  if (state.deliveryClaims.includes(claimId) || state.deliveryLedger.some(entry => entry?.claimId === claimId)) {
    return { ok: false, reason: "ALREADY_DISPATCHED", claimId };
  }

  const premium = insured && route.riskChance > 0 ? deliveryInsurancePremium(contract.id) : 0;
  const money = Math.max(0, Math.floor(Number(state.money) || 0));
  if (money < premium) return { ok: false, reason: "INSUFFICIENT_FUNDS", claimId, premium };
  if (typeof hasItems !== "function" || !hasItems(contract.requirements)) {
    return { ok: false, reason: "INSUFFICIENT_ITEMS", claimId };
  }
  if (typeof takeItems !== "function") return { ok: false, reason: "TRANSACTION_FAILED", claimId };
  const taken = takeItems(contract.requirements, claimId);
  if (!taken) return { ok: false, reason: "TRANSACTION_FAILED", claimId };
  const cargoMeta = {};
  if (taken && typeof taken === "object") {
    for (const itemID of Object.keys(contract.cargo)) {
      const row = taken[itemID];
      if (!row || !Number.isSafeInteger(Number(row.quantity)) || Number(row.quantity) < safeTick(contract.cargo[itemID])) {
        return { ok: false, reason: "CARGO_PROVENANCE_MISSING", claimId };
      }
      cargoMeta[itemID] = {
        quality: Number(row.quality ?? 90), purity: Number(row.purity ?? 90),
        synthetic: !!row.synthetic,
        sourceStackIDs: Array.isArray(row.sourceStackIDs) ? [...new Set(row.sourceStackIDs.filter(id => typeof id === "string"))] : []
      };
    }
  }

  const departTick = safeTick(tick);
  const shipment = {
    claimId,
    contractId: contract.id,
    status: "IN_TRANSIT",
    routeId: route.id,
    riskChance: route.riskChance,
    riskRoll: deliveryRiskRoll(state.seed, contract.id, route.id),
    insured: premium > 0,
    insurancePremium: premium,
    insuranceCoverage: premium > 0 ? contract.cargoValue : 0,
    departTick,
    arrivalTick: departTick + Math.max(1, Math.ceil(contract.transitTicks * route.transitMultiplier)),
    requirements: { ...contract.requirements },
    cargo: { ...contract.cargo },
    cargoMeta,
    reward: contract.reward
  };

  state.money = money - premium;
  state.stats = state.stats && typeof state.stats === "object" ? state.stats : {};
  state.stats.deliveryInsuranceSpend = Math.max(0, Math.floor(Number(state.stats.deliveryInsuranceSpend) || 0)) + premium;
  state.deliveryClaims.push(claimId);
  state.deliveryLedger.push(shipment);
  return { ok: true, shipment };
}

export function advanceDeliveryShipments(state, tick = 0) {
  if (!state || typeof state !== "object" || !Array.isArray(state.deliveryLedger)) return [];
  const current = safeTick(tick), completed = [];
  state.stats = state.stats && typeof state.stats === "object" ? state.stats : {};

  for (const shipment of state.deliveryLedger) {
    if (!shipment || shipment.status !== "IN_TRANSIT" || current < safeTick(shipment.arrivalTick)) continue;
    const contract = DELIVERY_BY_ID.get(String(shipment.contractId));
    const route = ROUTE_BY_ID.get(String(shipment.routeId));
    if (!contract || !route || shipment.claimId !== claimIdFor(state, contract)) continue;

    shipment.deliveredTick = current;
    const riskChance = Math.max(0, Math.min(1, Number(shipment.riskChance ?? route.riskChance) || 0));
    const riskRoll = Math.max(0, Math.min(0.999999999, Number(shipment.riskRoll) || 0));
    const lost = riskRoll < riskChance;
    const quantity = Object.values(contract.cargo).reduce((sum, value) => sum + safeTick(value), 0);

    if (lost) {
      state.stats.deliveryLosses = Math.max(0, Math.floor(Number(state.stats.deliveryLosses) || 0)) + quantity;
      if (shipment.insured === true) {
        shipment.status = "INSURED_LOSS";
        shipment.reward = 0;
        shipment.insurancePayout = contract.cargoValue;
        state.money = Math.max(0, Math.floor(Number(state.money) || 0)) + contract.cargoValue;
        state.stats.deliveryInsuranceClaims = Math.max(0, Math.floor(Number(state.stats.deliveryInsuranceClaims) || 0)) + 1;
        state.stats.deliveryCompensation = Math.max(0, Math.floor(Number(state.stats.deliveryCompensation) || 0)) + contract.cargoValue;
      } else {
        shipment.status = "LOST";
        shipment.reward = 0;
        shipment.insurancePayout = 0;
      }
    } else {
      shipment.status = "DELIVERED";
      shipment.reward = contract.reward;
      shipment.insurancePayout = 0;
      state.money = Math.max(0, Math.floor(Number(state.money) || 0)) + contract.reward;
      state.stats.delivered = Math.max(0, Math.floor(Number(state.stats.delivered) || 0)) + quantity;
      state.stats.deliveryRevenue = Math.max(0, Math.floor(Number(state.stats.deliveryRevenue) || 0)) + contract.reward;
    }

    completed.push({ ...shipment, cargo: { ...contract.cargo } });
  }
  return completed;
}
