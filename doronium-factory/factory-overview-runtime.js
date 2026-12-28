export const MERGER_QUEUE_CAPACITY = 8;

const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (value, min, max) => Math.max(min, Math.min(max, finite(value, min)));

function copyPayload(value) {
  const item = value?.payload ?? value;
  const id = String(item?.id ?? item?.itemID ?? "");
  const qty = Number(item?.qty ?? item?.quantity);
  if (!id || !Number.isSafeInteger(qty) || qty <= 0) return null;
  const meta = item.meta && typeof item.meta === "object" ? { ...item.meta } : {};
  if (Array.isArray(meta.sourceStackIDs)) meta.sourceStackIDs = [...meta.sourceStackIDs];
  return { id, qty, meta, stackID: item.stackID == null ? null : String(item.stackID) };
}

export function normalizeSorterRule(rule = {}) {
  return {
    itemID: String(rule.itemID ?? rule.filterItemId ?? "").trim(),
    category: String(rule.category ?? "all").trim() || "all",
    minimumQuality: clamp(rule.minimumQuality ?? rule.minQuality, 0, 100),
    minimumPurity: clamp(rule.minimumPurity ?? rule.minPurity, 0, 100),
    syntheticMode: ["any", "natural", "synthetic"].includes(rule.syntheticMode) ? rule.syntheticMode : "any",
    packagingMode: ["any", "packaged", "unpackaged"].includes(rule.packagingMode) ? rule.packagingMode : "any",
    materialGrade: String(rule.materialGrade ?? "").trim()
  };
}

export function matchesSorterRule(payload, rule = {}, itemDefinition = null) {
  const item = copyPayload(payload);
  if (!item) return false;
  const normalized = normalizeSorterRule(rule);
  if (normalized.itemID && normalized.itemID !== item.id) return false;
  const category = String(itemDefinition?.kind ?? itemDefinition?.category ?? "");
  if (normalized.category !== "all" && normalized.category !== category) return false;
  const quality = clamp(item.meta.quality ?? 90, 0, 100);
  const purity = clamp(item.meta.purity ?? 90, 0, 100);
  if (quality < normalized.minimumQuality || purity < normalized.minimumPurity) return false;
  const synthetic = item.meta.synthetic === true;
  if (normalized.syntheticMode === "synthetic" && !synthetic) return false;
  if (normalized.syntheticMode === "natural" && synthetic) return false;
  const packaging = item.meta.packaging ?? item.meta.packagingStage ?? null;
  if (normalized.packagingMode === "packaged" && !packaging) return false;
  if (normalized.packagingMode === "unpackaged" && packaging) return false;
  if (normalized.materialGrade) {
    const grade = String(item.meta.materialGrade ?? item.meta.grade ?? "");
    if (grade !== normalized.materialGrade) return false;
  }
  return true;
}

export function enqueueMergerPayload(queue, payload, sourceOwner = "UNKNOWN", capacity = MERGER_QUEUE_CAPACITY) {
  const current = Array.isArray(queue) ? queue : [];
  const safeCapacity = Math.max(1, Math.floor(finite(capacity, MERGER_QUEUE_CAPACITY)));
  const copied = copyPayload(payload);
  if (!copied) return { accepted: false, reason: "INVALID_PAYLOAD", queue: current };
  if (current.length >= safeCapacity) return { accepted: false, reason: "QUEUE_FULL", queue: current };
  const sequence = current.reduce((max, row) => Math.max(max, Math.floor(finite(row?.sequence, 0))), 0) + 1;
  const entry = { payload: copied, sourceOwner: String(sourceOwner || "UNKNOWN"), sequence };
  return { accepted: true, reason: null, entry, queue: [...current, entry] };
}

export function dequeueMergerPayload(queue) {
  const current = Array.isArray(queue) ? queue : [];
  if (!current.length) return { entry: null, queue: current };
  const [entry, ...rest] = current;
  return { entry: { ...entry, payload: copyPayload(entry.payload) }, queue: rest };
}

export function sanitizeMergerQueue(queue, capacity = MERGER_QUEUE_CAPACITY) {
  const safeCapacity = Math.max(1, Math.floor(finite(capacity, MERGER_QUEUE_CAPACITY)));
  if (!Array.isArray(queue)) return [];
  const result = [];
  for (const entry of queue) {
    const payload = copyPayload(entry?.payload ?? entry);
    if (!payload) continue;
    result.push({
      payload,
      sourceOwner: String(entry?.sourceOwner || "UNKNOWN"),
      sequence: Math.max(0, Math.floor(finite(entry?.sequence, result.length + 1)))
    });
    if (result.length >= safeCapacity) break;
  }
  return result;
}

const PROCESS_KINDS = new Set(["machine", "reactor", "variant", "miner", "doriFarm"]);
const RUNNING = new Set(["RUNNING", "BROWNOUT_RUNNING"]);
const FAULTED = new Set(["BROKEN", "PAUSED_FAILURE", "ERROR"]);
const STARVED = new Set(["WAITING_INPUT", "NO_INPUT", "DEPLETED", "CONFIG_REQUIRED", "DISCONNECTED"]);

function statusGroup(status) {
  if (FAULTED.has(status)) return "fault";
  if (status === "PAUSED_OUTPUT" || status === "PAUSED_INPUT") return "blocked";
  if (status === "PAUSED_POWER") return "power";
  if (STARVED.has(status)) return "starved";
  if (RUNNING.has(status)) return "running";
  if (status === "COOLING" || status === "MAINTENANCE") return "warning";
  return "idle";
}

function statusLabel(status) {
  const labels = {
    RUNNING: "가동 중", BROWNOUT_RUNNING: "저전력 가동", IDLE: "대기",
    PAUSED_POWER: "전력 부족", PAUSED_OUTPUT: "출력 정체", PAUSED_INPUT: "입력 큐 가득 참",
    PAUSED_FAILURE: "고장 · 정비 필요", BROKEN: "고장", ERROR: "공정 오류",
    WAITING_INPUT: "원료 대기", NO_INPUT: "원료 부족", DEPLETED: "자원 고갈",
    COOLING: "온도·압력 조정", CONFIG_REQUIRED: "설정 필요",
    SORTING: "분류 중", DISTRIBUTING: "분배 중", MERGING: "합류 중",
    ELEVATING: "수직 이송", SHIPPED: "출하 완료", QUALITY_PASS: "품질 통과",
    QUALITY_REJECTED: "품질 반려", DISCONNECTED: "연결 끊김"
  };
  return labels[status] || "대기";
}

export function analyzeFactoryOverview({
  buildings = [],
  getDefinition = () => null,
  getRecipe = () => null,
  isBeltType = () => false,
  directions = [],
  powerSnapshot = null,
  fluidSnapshot = null,
  seconds = 0,
  inventory = {},
  mergerQueueCapacity = MERGER_QUEUE_CAPACITY
} = {}) {
  const rows = Array.isArray(buildings) ? buildings : [];
  const byCoordinate = new Map();
  const byUid = new Map();
  for (const building of rows) {
    if (!building || !Number.isFinite(Number(building.x)) || !Number.isFinite(Number(building.y))) continue;
    byCoordinate.set(String(Math.floor(building.x)) + "," + String(Math.floor(building.y)), building);
    byUid.set(String(building.uid ?? building.type), building);
  }

  const productionEvents = [];
  const nodes = rows.map(building => {
    const uid = String(building.uid ?? building.type);
    const definition = getDefinition(building.type) || {};
    const recipe = getRecipe(building) || null;
    const status = String(building.status || "IDLE");
    const group = statusGroup(status);
    const isBelt = !!isBeltType(building.type);
    const isMachine = PROCESS_KINDS.has(definition.kind) ||
      (!!definition.catalogStation && !["sorter", "merger", "distributor", "elevator", "shipping", "quality"].includes(definition.station));
    const loadKW = Math.max(0, finite(definition.power, 0));
    const powerRatio = loadKW > 0
      ? clamp(powerSnapshot?.localRatios?.[uid] ?? powerSnapshot?.ratio ?? 0, 0, 1)
      : 1;
    const history = Array.isArray(building.productionHistory) ? building.productionHistory : [];
    let producedLastMinute = 0;
    let qualityWeighted = 0;
    let purityWeighted = 0;
    let qualityQuantity = 0;
    for (const event of history) {
      const eventSeconds = finite(event?.seconds, -Infinity);
      const qty = Math.max(0, Math.floor(finite(event?.quantity, 0)));
      if (!qty) continue;
      if (Number(seconds) - eventSeconds <= 60 && eventSeconds <= Number(seconds) + 1e-6) producedLastMinute += qty;
      if (Number.isFinite(Number(event?.quality))) {
        qualityWeighted += Number(event.quality) * qty;
        purityWeighted += finite(event.purity, 90) * qty;
        qualityQuantity += qty;
        productionEvents.push({ quantity: qty, quality: Number(event.quality), purity: finite(event.purity, 90) });
      }
    }
    const queue = Array.isArray(building.mergeQueue) ? building.mergeQueue.length : 0;
    const outputQty = Math.max(0, Math.floor(finite(building.output?.qty ?? building.item?.qty, 0)));
    const progress = recipe?.time > 0 ? clamp((finite(building.progress, 0) / Number(recipe.time)) * 100, 0, 100) : 0;
    return {
      uid, type: String(building.type), name: String(definition.name || building.type),
      icon: String(definition.icon || (isBelt ? "➜" : "⚙")),
      category: String(definition.cat || (isBelt ? "logistics" : "process")),
      x: Math.floor(Number(building.x)), y: Math.floor(Number(building.y)),
      direction: ((Math.floor(finite(building.outputDir ?? building.dir, 1)) % 4) + 4) % 4,
      status, statusLabel: statusLabel(status), group, isBelt, isMachine,
      progress, condition: clamp(building.condition ?? building.durability ?? 100, 0, 100),
      powerRatio, loadKW, allocatedKW: Math.max(0, finite(powerSnapshot?.allocatedPowerKW?.[uid], 0)),
      outputQty, mergeQueueCount: queue, producedLastMinute,
      averageQuality: qualityQuantity ? qualityWeighted / qualityQuantity : null,
      averagePurity: qualityQuantity ? purityWeighted / qualityQuantity : null,
      recipeName: recipe?.name || building.activeRecipe || null,
      itemID: building.output?.id || building.item?.id || null
    };
  });

  const edges = [];
  const bottlenecks = [];
  const addIssue = (node, severity, code, reason) => {
    if (node) bottlenecks.push({ uid: node.uid, name: node.name, severity, code, reason, x: node.x, y: node.y });
  };

  for (const node of nodes) {
    const building = byUid.get(node.uid);
    const dir = directions[node.direction];
    if (!building || !dir) continue;
    const target = byCoordinate.get(String(node.x + dir.x) + "," + String(node.y + dir.y));
    if (!target) {
      if (building.output || (node.isBelt && building.item)) addIssue(node, 54, "NO_ROUTE", "출력 방향에 연결된 시설이 없습니다.");
      continue;
    }
    const targetUid = String(target.uid ?? target.type);
    const targetNode = nodes.find(candidate => candidate.uid === targetUid);
    if (!targetNode) continue;
    const payload = node.isBelt ? building.item : building.output;
    const targetIsBelt = !!isBeltType(target.type);
    const targetIsQueueDevice = target.type === "catalog_merger";
    const queueLength = Array.isArray(target.mergeQueue) ? target.mergeQueue.length : 0;
    const targetBlocked = targetIsBelt ? !!target.item
      : targetIsQueueDevice ? queueLength >= mergerQueueCapacity
      : ["catalog_sorter", "catalog_distributor", "catalog_magnetic_inserter", "catalog_quality_checker", "catalog_auto_quality_checker"].includes(target.type) && !!target.output;
    const blocked = !!payload && targetBlocked;
    edges.push({
      from: node.uid, to: targetUid, itemID: payload?.id || null,
      quantity: Math.max(0, Math.floor(finite(payload?.qty, 0))),
      state: blocked ? "blocked" : payload ? "flowing" : "connected",
      blocked
    });
    if (blocked) addIssue(node, 88, "BACKPRESSURE", targetNode.name + " 출력/입력 공간이 가득 차서 이송을 기다립니다.");
  }

  for (const node of nodes) {
    if (node.group === "fault") addIssue(node, 100, "MACHINE_FAULT", node.statusLabel + " · 설비 상태를 확인하세요.");
    else if (node.status === "PAUSED_INPUT") addIssue(node, 94, "INPUT_QUEUE_FULL", "합류기 입력 큐가 가득 찼습니다. 하류를 비우면 자동으로 이송을 재개합니다.");
    else if (node.group === "blocked") addIssue(node, 92, "OUTPUT_BLOCKED", "완성품 출력 버퍼가 가득 찼습니다.");
    else if (node.group === "power") addIssue(node, 82, "POWER_SHORTAGE", "필요 전력 " + node.loadKW.toFixed(1) + " kW · 공급률 " + Math.round(node.powerRatio * 100) + "%.");
    else if (node.group === "starved") addIssue(node, 65, "INPUT_STARVED", "투입 원료 또는 연결 자원이 부족합니다.");
  }

  bottlenecks.sort((a, b) => b.severity - a.severity || a.uid.localeCompare(b.uid));
  const uniqueBottlenecks = [...new Map(bottlenecks.map(issue => [issue.uid + ":" + issue.code, issue])).values()];
  const productionNodes = nodes.filter(node => node.isMachine);
  const runningProduction = productionNodes.filter(node => RUNNING.has(node.status)).length;
  const totalProduction = productionNodes.length;
  const totalProducedLastMinute = nodes.reduce((sum, node) => sum + node.producedLastMinute, 0);
  const qualityQty = productionEvents.reduce((sum, event) => sum + event.quantity, 0);
  const avgQuality = qualityQty ? productionEvents.reduce((sum, event) => sum + event.quality * event.quantity, 0) / qualityQty : null;
  const avgPurity = qualityQty ? productionEvents.reduce((sum, event) => sum + event.purity * event.quantity, 0) / qualityQty : null;
  const fluidNetworks = Array.isArray(fluidSnapshot?.networks) ? fluidSnapshot.networks : [];
  const inventoryRows = Object.entries(inventory || {}).filter(([, quantity]) => finite(quantity, 0) > 0);
  const summary = {
    buildingCount: nodes.length, machineCount: totalProduction, runningMachineCount: runningProduction,
    activeMachinePercent: totalProduction ? (runningProduction / totalProduction) * 100 : 0,
    totalGenerationKW: Math.max(0, finite(powerSnapshot?.gen, 0)),
    totalConsumptionKW: Math.max(0, finite(powerSnapshot?.totalUsed ?? powerSnapshot?.used, 0)),
    reservePowerKW: finite(powerSnapshot?.gen, 0) - finite(powerSnapshot?.totalUsed ?? powerSnapshot?.used, 0),
    connectedPowerNetworks: Array.isArray(powerSnapshot?.networks) ? powerSnapshot.networks.length : 0,
    connectedFactoryLinks: edges.length, blockedLinks: edges.filter(edge => edge.blocked).length,
    bottleneckCount: uniqueBottlenecks.length, producedLastMinute: totalProducedLastMinute,
    averageQuality: avgQuality, averagePurity: avgPurity,
    pollutionPenalty: nodes.reduce((sum, node) => sum + Math.max(0, finite(byUid.get(node.uid)?.pollutionPenalty, 0)), 0),
    fluidNetworkCount: fluidNetworks.length,
    fluidDeliveredLiters: Math.max(0, finite(fluidSnapshot?.totals?.deliveredLiters, 0)),
    warehouseItemTypes: inventoryRows.length,
    warehouseItemCount: inventoryRows.reduce((sum, [, quantity]) => sum + Math.max(0, finite(quantity, 0)), 0)
  };
  return { summary, nodes, edges, bottlenecks: uniqueBottlenecks.slice(0, 12) };
}


/**
 * Finds fully occupied directed conveyor loops. A loop is safely rotatable:
 * every destination is owned by another segment in the same closed cycle.
 */
export function detectConveyorDeadlockCycles({buildings=[],getBuildingAt,isBelt,directions=[]}={}){
  if(!Array.isArray(buildings)||typeof getBuildingAt!=="function"||typeof isBelt!=="function"||!Array.isArray(directions)||!directions.length)return [];
  const occupied=new Map(buildings.filter(row=>row&&isBelt(row.type)&&row.item).map(row=>[String(row.uid),row]));
  const nextByUID=new Map();
  for(const belt of occupied.values()){
    const index=((Math.floor(finite(belt.dir))%directions.length)+directions.length)%directions.length;
    const direction=directions[index],target=getBuildingAt(finite(belt.x)+finite(direction.x),finite(belt.y)+finite(direction.y),Math.max(0,Math.floor(finite(belt.floor))));
    if(target&&isBelt(target.type)&&target.item&&occupied.has(String(target.uid)))nextByUID.set(String(belt.uid),String(target.uid));
  }
  const visited=new Set(),cycles=[],cycleKeys=new Set();
  for(const start of [...nextByUID.keys()].sort()){
    if(visited.has(start))continue;
    const path=[],positions=new Map();let current=start;
    while(nextByUID.has(current)&&!visited.has(current)){
      if(positions.has(current)){
        const cycle=path.slice(positions.get(current));
        if(cycle.length>1&&cycle.every(uid=>occupied.has(uid)&&nextByUID.has(uid))){
          const key=[...cycle].sort().join("|");
          if(!cycleKeys.has(key)){
            cycleKeys.add(key);
            cycles.push({
              id:"BELT-LOOP-"+cycle.map(uid=>uid.replace(/[^a-zA-Z0-9_-]/g,"_")).sort().join("-"),
              beltUIDs:cycle,
              nextByUID:Object.fromEntries(cycle.map(uid=>[uid,nextByUID.get(uid)]))
            });
          }
        }
        break;
      }
      positions.set(current,path.length);path.push(current);current=nextByUID.get(current);
    }
    for(const uid of path)visited.add(uid);
  }
  return cycles.sort((a,b)=>a.id.localeCompare(b.id));
}


/**
 * Plan a deterministic shortest route from a distributor through directed
 * conveyor belts to a real downstream sink. Cycles and dead ends are ignored.
 */
export function findConveyorSinkRoute({
  source,
  directions = [],
  getBuildingAt,
  isBelt = () => false,
  isSink = () => false,
  cursor = 0
} = {}) {
  if (!source || !Array.isArray(directions) || !directions.length ||
      typeof getBuildingAt !== "function" || typeof isBelt !== "function" ||
      typeof isSink !== "function") return null;
  const count = directions.length;
  const start = ((Math.floor(finite(cursor)) % count) + count) % count;
  const order = Array.from({ length: count }, (_, offset) => (start + offset) % count);
  const candidates = [];
  for (let priority = 0; priority < order.length; priority++) {
    const firstDirection = order[priority];
    const vector = directions[firstDirection];
    const first = getBuildingAt(
      Math.floor(finite(source.x)) + finite(vector.x),
      Math.floor(finite(source.y)) + finite(vector.y),
      Math.max(0, Math.floor(finite(source.floor)))
    );
    if (!first) continue;
    if (isSink(first)) {
      candidates.push({ direction: firstDirection, sinkUID: String(first.uid ?? first.type), pathUIDs: [String(source.uid ?? source.type), String(first.uid ?? first.type)], distance: 1, priority });
      continue;
    }
    if (!isBelt(first.type)) continue;
    const queue = [{ belt: first, path: [String(source.uid ?? source.type), String(first.uid ?? first.type)] }];
    const visited = new Set([String(first.uid ?? first.type)]);
    for (let cursorIndex = 0; cursorIndex < queue.length; cursorIndex++) {
      const current = queue[cursorIndex];
      const belt = current.belt;
      const index = ((Math.floor(finite(belt.dir)) % count) + count) % count;
      const nextDirection = directions[index];
      const next = getBuildingAt(
        Math.floor(finite(belt.x)) + finite(nextDirection.x),
        Math.floor(finite(belt.y)) + finite(nextDirection.y),
        Math.max(0, Math.floor(finite(belt.floor)))
      );
      if (!next) continue;
      const nextUID = String(next.uid ?? next.type);
      const nextPath = [...current.path, nextUID];
      if (isSink(next)) {
        candidates.push({ direction: firstDirection, sinkUID: nextUID, pathUIDs: nextPath, distance: nextPath.length - 1, priority });
        break;
      }
      if (!isBelt(next.type) || visited.has(nextUID)) continue;
      visited.add(nextUID);
      queue.push({ belt: next, path: nextPath });
    }
  }
  candidates.sort((a, b) => a.distance - b.distance || a.priority - b.priority || a.sinkUID.localeCompare(b.sinkUID));
  if (!candidates.length) return null;
  const { priority, ...route } = candidates[0];
  return route;
}
