export const MEAT_TREE_DROP_INTERVAL_SECONDS = 60;
export const MEAT_TREE_INITIAL_DROP_DELAY_SECONDS = 45;
export const MEAT_TREE_DROP_CAPACITY = 8;
export const MEAT_TREE_PICKUP_RADIUS = 1.8;

const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const treeEntryCache = new WeakMap();

export function invalidateMeatTreeIndex(nodes) {
  if (nodes && typeof nodes === "object") treeEntryCache.delete(nodes);
}

function treeEntries(nodes) {
  if (!nodes || typeof nodes !== "object") return [];
  const cached = treeEntryCache.get(nodes);
  if (cached) {
    const valid = cached.filter(([key, node]) => nodes[key] === node && node?.type === "meatTree");
    if (valid.length !== cached.length) treeEntryCache.set(nodes, valid);
    return valid;
  }
  const indexed = Object.entries(nodes).filter(([, node]) => node && node.type === "meatTree");
  treeEntryCache.set(nodes, indexed);
  return indexed;
}

function normalizedDrop(drop, treeKey, index) {
  if (!drop || typeof drop !== "object") return null;
  const id = typeof drop.id === "string" && drop.id.length ? drop.id : `meat:${treeKey}:${index}`;
  return {
    id,
    itemID: "doriMeat",
    qty: clamp(Math.floor(finite(drop.qty, 1)), 1, 1),
    x: finite(drop.x),
    z: finite(drop.z),
    createdAt: Math.max(0, finite(drop.createdAt)),
    quality: clamp(finite(drop.quality, 90), 0, 100),
    purity: clamp(finite(drop.purity, 90), 0, 100),
    synthetic: false
  };
}

/**
 * Adds fields introduced by the ground-drop system without replacing older
 * producer cooldowns, seed values, or already-persisted drops.
 */
export function ensureMeatTreeProductionState(nodes, nowSeconds = 0) {
  const now = Math.max(0, finite(nowSeconds));
  let changed = false;
  for (const [treeKey, node] of treeEntries(nodes)) {
    if (!Array.isArray(node.meatDrops)) {
      node.meatDrops = [];
      changed = true;
    }
    const clean = node.meatDrops
      .slice(0, MEAT_TREE_DROP_CAPACITY)
      .map((drop, index) => normalizedDrop(drop, treeKey, index))
      .filter(Boolean);
    if (clean.length !== node.meatDrops.length || clean.some((drop, index) => drop.id !== node.meatDrops[index]?.id)) {
      node.meatDrops = clean;
      changed = true;
    }
    const counter = Math.max(
      0,
      Math.floor(finite(node.meatDropCounter, clean.length))
    );
    if (node.meatDropCounter !== counter) {
      node.meatDropCounter = counter;
      changed = true;
    }
    if (!Number.isFinite(Number(node.nextMeatDropAt)) || Number(node.nextMeatDropAt) <= 0) {
      node.nextMeatDropAt = now + (clean.length ? MEAT_TREE_DROP_INTERVAL_SECONDS : MEAT_TREE_INITIAL_DROP_DELAY_SECONDS);
      changed = true;
    }
  }
  return { nodes, changed };
}

/**
 * Runs from the canonical fixed-step simulation. Time advances only while
 * the factory simulation is running, and each tree has a bounded ground pile.
 */
export function advanceMeatTreeProduction(nodes, nowSeconds = 0) {
  const now = Math.max(0, finite(nowSeconds));
  const spawned = [];
  ensureMeatTreeProductionState(nodes, now);
  for (const [treeKey, node] of treeEntries(nodes)) {
    let nextAt = Math.max(0, finite(node.nextMeatDropAt, now + MEAT_TREE_DROP_INTERVAL_SECONDS));
    let counter = Math.max(0, Math.floor(finite(node.meatDropCounter)));
    const drops = node.meatDrops;
    let created = 0;
    while (nextAt <= now && drops.length < MEAT_TREE_DROP_CAPACITY && created < MEAT_TREE_DROP_CAPACITY) {
      counter += 1;
      const angle = counter * 2.399963229728653 + (finite(node.seed) % 997) * 0.001;
      const radius = 0.24 + (counter % 3) * 0.11;
      const drop = {
        id: `meat:${treeKey}:${counter}`,
        itemID: "doriMeat",
        qty: 1,
        x: finite(treeKey.split(",")[0]) + Math.cos(angle) * radius,
        z: finite(treeKey.split(",")[1]) + Math.sin(angle) * radius,
        createdAt: now,
        quality: 90,
        purity: 90,
        synthetic: false
      };
      drops.push(drop);
      spawned.push({ treeKey, drop });
      created += 1;
      nextAt += MEAT_TREE_DROP_INTERVAL_SECONDS;
    }
    if (drops.length >= MEAT_TREE_DROP_CAPACITY && nextAt <= now) {
      nextAt = now + MEAT_TREE_DROP_INTERVAL_SECONDS;
    }
    if (created || nextAt !== Number(node.nextMeatDropAt)) {
      node.meatDropCounter = counter;
      node.nextMeatDropAt = nextAt;
    }
  }
  return { spawned, count: spawned.length };
}

export function findMeatDropById(nodes, dropId) {
  if (typeof dropId !== "string" || !dropId) return null;
  for (const [treeKey, node] of treeEntries(nodes)) {
    const index = (node.meatDrops || []).findIndex(drop => drop?.id === dropId);
    if (index >= 0) return { treeKey, node, drop: node.meatDrops[index], index };
  }
  return null;
}

export function findNearestMeatDrop(nodes, x, z, maxDistance = MEAT_TREE_PICKUP_RADIUS) {
  const px = finite(x, NaN), pz = finite(z, NaN);
  if (!Number.isFinite(px) || !Number.isFinite(pz)) return null;
  const limit = Math.max(0, finite(maxDistance, MEAT_TREE_PICKUP_RADIUS));
  let nearest = null;
  for (const [treeKey, node] of treeEntries(nodes)) {
    (node.meatDrops || []).forEach((drop, index) => {
      if (!drop || typeof drop.id !== "string") return;
      const dx = finite(drop.x) - px, dz = finite(drop.z) - pz;
      const distance = Math.hypot(dx, dz);
      if (distance <= limit && (!nearest || distance < nearest.distance)) {
        nearest = { treeKey, node, drop, index, distance };
      }
    });
  }
  return nearest;
}

export function removeMeatDrop(nodes, dropId) {
  const found = findMeatDropById(nodes, dropId);
  if (!found) return null;
  const [removed] = found.node.meatDrops.splice(found.index, 1);
  return removed || null;
}
