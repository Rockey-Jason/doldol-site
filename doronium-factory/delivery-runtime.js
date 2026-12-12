export const DELIVERY_CONTRACTS = Object.freeze([
  Object.freeze({
    id: "coal-relay",
    title: "외곽 발전소 연료 보급",
    description: "석탄을 목재 크레이트에 포장해 외곽 발전소로 보냅니다.",
    requirements: Object.freeze({ coal: 12, wood: 2 }),
    cargo: Object.freeze({ coal: 12 }),
    reward: 160,
    transitTicks: 100
  }),
  Object.freeze({
    id: "iron-works",
    title: "정련소 철판 주문",
    description: "정련 철판 8개를 포장해 공업 지구로 운송합니다.",
    requirements: Object.freeze({ ironPlate: 8, wood: 2 }),
    cargo: Object.freeze({ ironPlate: 8 }),
    reward: 300,
    transitTicks: 180
  }),
  Object.freeze({
    id: "circuit-relay",
    title: "제어 회로 긴급 배송",
    description: "산업 회로 4개를 완충 포장해 ORBIT 관제실로 보냅니다.",
    requirements: Object.freeze({ circuit: 4, wood: 2 }),
    cargo: Object.freeze({ circuit: 4 }),
    reward: 520,
    transitTicks: 260
  })
]);
const DELIVERY_BY_ID = new Map(DELIVERY_CONTRACTS.map(contract => [contract.id, contract]));
function safeTick(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
}
function claimIdFor(state, contract) {
  const seed = Number(state?.seed);
  return "factory-delivery:" + (Number.isSafeInteger(seed) ? seed : "default") + ":" + contract.id;
}
export function deliveryContractStatus(state, contractId, tick = 0) {
  const contract = DELIVERY_BY_ID.get(String(contractId));
  if (!contract || !state || typeof state !== "object") return { status: "UNAVAILABLE", progress: 0, remainingTicks: 0, shipment: null };
  const shipment = Array.isArray(state.deliveryLedger)
    ? state.deliveryLedger.find(entry => entry?.contractId === contract.id && entry?.claimId === claimIdFor(state, contract))
    : null;
  if (!shipment) return { status: "AVAILABLE", progress: 0, remainingTicks: 0, shipment: null };
  const start = safeTick(shipment.departTick);
  const arrival = Math.max(start, safeTick(shipment.arrivalTick));
  const current = safeTick(tick);
  if (shipment.status === "DELIVERED" || current >= arrival) {
    return { status: "DELIVERED", progress: 100, remainingTicks: 0, shipment };
  }
  const duration = Math.max(1, arrival - start);
  return {
    status: "IN_TRANSIT",
    progress: Math.max(0, Math.min(99, Math.floor(((current - start) / duration) * 100))),
    remainingTicks: Math.max(0, arrival - current),
    shipment
  };
}
export function startDeliveryShipment(state, contractId, { hasItems, takeItems, tick = 0 } = {}) {
  const contract = DELIVERY_BY_ID.get(String(contractId));
  if (!contract || !state || typeof state !== "object") return { ok: false, reason: "UNKNOWN_CONTRACT" };
  state.deliveryClaims = Array.isArray(state.deliveryClaims) ? state.deliveryClaims : [];
  state.deliveryLedger = Array.isArray(state.deliveryLedger) ? state.deliveryLedger : [];
  const claimId = claimIdFor(state, contract);
  if (state.deliveryClaims.includes(claimId) || state.deliveryLedger.some(entry => entry?.claimId === claimId)) {
    return { ok: false, reason: "ALREADY_DISPATCHED", claimId };
  }
  if (typeof hasItems !== "function" || !hasItems(contract.requirements)) {
    return { ok: false, reason: "INSUFFICIENT_ITEMS", claimId };
  }
  if (typeof takeItems !== "function" || !takeItems(contract.requirements, claimId)) {
    return { ok: false, reason: "TRANSACTION_FAILED", claimId };
  }
  const departTick = safeTick(tick);
  const shipment = {
    claimId,
    contractId: contract.id,
    status: "IN_TRANSIT",
    departTick,
    arrivalTick: departTick + contract.transitTicks,
    requirements: { ...contract.requirements },
    cargo: { ...contract.cargo },
    reward: contract.reward
  };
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
    if (!contract || shipment.claimId !== claimIdFor(state, contract)) continue;
    shipment.status = "DELIVERED";
    shipment.deliveredTick = current;
    shipment.reward = contract.reward;
    const quantity = Object.values(contract.cargo).reduce((sum, value) => sum + safeTick(value), 0);
    state.money = Math.max(0, Math.floor(Number(state.money) || 0)) + contract.reward;
    state.stats.delivered = Math.max(0, Math.floor(Number(state.stats.delivered) || 0)) + quantity;
    state.stats.deliveryRevenue = Math.max(0, Math.floor(Number(state.stats.deliveryRevenue) || 0)) + contract.reward;
    completed.push({ ...shipment, cargo: { ...contract.cargo } });
  }
  return completed;
}