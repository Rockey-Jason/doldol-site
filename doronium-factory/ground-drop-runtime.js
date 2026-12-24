/* Persistent, deterministic ground-drop lifecycle for the meat tree. */
export const MEAT_TREE_DROP_INTERVAL_SECONDS = 60;
export const MEAT_TREE_DROP_RETRY_SECONDS = 5;
export const MAX_GROUND_DROPS = 8;
export const GROUND_DROP_ITEM_ID = "doriMeat";

const finite = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const integer = (value, fallback = 0) => Math.floor(finite(value, fallback));

export function normalizeGroundDrops(value, { worldWidth = 256, worldHeight = 256, maxDrops = MAX_GROUND_DROPS } = {}) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const output = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || entry.itemID !== GROUND_DROP_ITEM_ID) continue;
    const id = typeof entry.id === "string" ? entry.id.slice(0, 80) : "";
    const x = integer(entry.x, -1), z = integer(entry.z, -1);
    const qty = Math.max(1, Math.min(99, integer(entry.qty, 1)));
    if (!id || seen.has(id) || x < 0 || z < 0 || x >= worldWidth || z >= worldHeight) continue;
    seen.add(id);
    output.push({
      id, itemID: GROUND_DROP_ITEM_ID, qty, x, z,
      createdAt: Math.max(0, finite(entry.createdAt, 0)),
      quality: Math.max(0, Math.min(100, finite(entry.quality, 90))),
      purity: Math.max(0, Math.min(100, finite(entry.purity, 90))),
      synthetic: false
    });
    if (output.length >= maxDrops) break;
  }
  return output;
}

export function spawnTimedMeatDrops({ industrial, groundDrops, nowSeconds, findSpawnTile, maxDrops = MAX_GROUND_DROPS }) {
  const drops = Array.isArray(groundDrops) ? groundDrops : [];
  const producer = industrial?.producers?.meatTree;
  const now = Math.max(0, finite(nowSeconds, 0));
  if (!producer || typeof findSpawnTile !== "function") {
    return { drops, spawned: [], blocked: false, initialized: false };
  }

  let nextDropAt = Math.max(0, finite(producer.nextDropAt, 0));
  let pendingDropAt = Math.max(0, finite(producer.pendingDropAt, 0));
  if (nextDropAt <= 0) {
    producer.nextDropAt = now + MEAT_TREE_DROP_INTERVAL_SECONDS;
    producer.pendingDropAt = 0;
    return { drops, spawned: [], blocked: false, initialized: true, nextDropAt: producer.nextDropAt };
  }

  if (now + 1e-9 < nextDropAt || drops.length >= maxDrops) {
    return { drops, spawned: [], blocked: drops.length >= maxDrops && now >= nextDropAt, initialized: false, nextDropAt };
  }

  let sequence = Math.max(0, integer(producer.dropsSpawned, 0));
  const spawned = [];
  while (now + 1e-9 >= nextDropAt && drops.length < maxDrops) {
    const scheduledAt = pendingDropAt > 0 ? pendingDropAt : nextDropAt;
    const tile = findSpawnTile({ sequence, drops });
    if (!tile || !Number.isInteger(Number(tile.x)) || !Number.isInteger(Number(tile.z))) {
      producer.pendingDropAt = scheduledAt;
      producer.nextDropAt = now + MEAT_TREE_DROP_RETRY_SECONDS;
      return { drops, spawned, blocked: true, initialized: false, nextDropAt: producer.nextDropAt };
    }
    sequence += 1;
    const createdAt = scheduledAt;
    const drop = {
      id: "meat-" + sequence.toString(36) + "-" + Math.floor(createdAt).toString(36),
      itemID: GROUND_DROP_ITEM_ID,
      qty: 1,
      x: integer(tile.x),
      z: integer(tile.z),
      createdAt,
      quality: 90,
      purity: 90,
      synthetic: false
    };
    drops.push(drop);
    spawned.push(drop);
    pendingDropAt = 0;
    nextDropAt = scheduledAt + MEAT_TREE_DROP_INTERVAL_SECONDS;
  }
  producer.dropsSpawned = sequence;
  producer.pendingDropAt = pendingDropAt;
  producer.nextDropAt = nextDropAt;
  return { drops, spawned, blocked: false, initialized: false, nextDropAt };
}

export function collectGroundDrop(groundDrops, dropID) {
  if (!Array.isArray(groundDrops) || typeof dropID !== "string" || !dropID) {
    return { ok: false, reason: "INVALID_DROP", drops: Array.isArray(groundDrops) ? groundDrops : [], drop: null };
  }
  const index = groundDrops.findIndex(drop => drop?.id === dropID && drop?.itemID === GROUND_DROP_ITEM_ID);
  if (index < 0) return { ok: false, reason: "NOT_FOUND", drops: groundDrops, drop: null };
  const drop = groundDrops[index];
  return { ok: true, reason: "COLLECTED", drops: [...groundDrops.slice(0, index), ...groundDrops.slice(index + 1)], drop };
}
