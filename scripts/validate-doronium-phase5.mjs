import assert from "node:assert/strict";
import {
  SAVE_SCHEMA_VERSION, createSaveEnvelope, decodeSave, readBestSave,
  restoreSaveCandidate, validateSaveEnvelope, writeSaveEnvelope
} from "../doronium-factory/save-store.js";
import {
  addItemStack, createImmutableSaveSnapshot, createRuntimeState,
  ensureItemStacks, reserveItemStacks, commitItemReservations,
  splitItemStack, validateRuntimeState, runCanonicalTick, TICK_STAGE_ORDER
} from "../doronium-factory/simulation-core.js";

class MemoryStorage {
  constructor(){this.values=new Map();this.failKeys=new Set()}
  getItem(key){return this.values.has(key)?this.values.get(key):null}
  setItem(key,value){if(this.failKeys.has(key))throw new Error("QuotaExceededError: simulated write failure");this.values.set(key,String(value))}
  removeItem(key){this.values.delete(key)}
}
const stored=(state,time)=>JSON.stringify(createSaveEnvelope(state,time));
const storage=new MemoryStorage();
const key="factory-save";

assert.equal(SAVE_SCHEMA_VERSION,5);
const original={inventory:{ironOre:4},tick:10};
storage.setItem(key,stored(original,"2026-11-29T01:00:00.000Z"));
assert.equal(decodeSave(storage.getItem(key)).valid,true,"a valid checksummed envelope should decode");
assert.deepEqual(readBestSave(storage,key).state,original,"the primary save should be selected");

const tampered=JSON.parse(storage.getItem(key));
tampered.state.inventory.ironOre=999;
assert.equal(validateSaveEnvelope(tampered).reason,"CHECKSUM_MISMATCH","modified save contents must fail checksum validation");

const legacyStorage=new MemoryStorage();
legacyStorage.setItem(key,JSON.stringify({inventory:{wood:3},player:{x:2,y:3}}));
assert.equal(decodeSave(legacyStorage.getItem(key)).valid,true,"legacy flat saves must remain readable");

const damagedStorage=new MemoryStorage();
damagedStorage.setItem(key,"{broken json");
damagedStorage.setItem(key+"_backup_1",stored({inventory:{copperOre:7}},"2026-11-29T01:02:00.000Z"));
const backup=readBestSave(damagedStorage,key);
assert.equal(backup.source,key+"_backup_1","a valid backup should recover a corrupt primary");
assert.equal(restoreSaveCandidate(damagedStorage,key,backup),true);
assert.deepEqual(decodeSave(damagedStorage.getItem(key)).state.inventory,{copperOre:7});

const futureStorage=new MemoryStorage();
futureStorage.setItem(key,stored({inventory:{wood:1}},"2026-11-29T01:00:00.000Z"));
const future=createSaveEnvelope({inventory:{wood:99}},"2026-11-29T01:03:00.000Z");
future.schemaVersion=SAVE_SCHEMA_VERSION+1;
futureStorage.setItem(key+"_backup_1",JSON.stringify(future));
const blocked=readBestSave(futureStorage,key);
assert.equal(blocked.reason,"UNSUPPORTED_FUTURE_SCHEMA","a newer future-schema backup must block a silent downgrade");
assert.equal(blocked.blocked,true);

const interruptedStorage=new MemoryStorage();
interruptedStorage.setItem(key,stored({inventory:{ore:1}},"2026-11-29T01:00:00.000Z"));
interruptedStorage.failKeys.add(key);
assert.throws(()=>writeSaveEnvelope(interruptedStorage,key,{inventory:{ore:2}},"2026-11-29T01:04:00.000Z"),/QuotaExceededError/);
interruptedStorage.failKeys.delete(key);
const staged=readBestSave(interruptedStorage,key);
assert.equal(staged.source,key+"_tmp","a verified temporary snapshot should survive an interrupted final commit");
assert.deepEqual(staged.state.inventory,{ore:2});
assert.equal(restoreSaveCandidate(interruptedStorage,key,staged),true);
assert.deepEqual(decodeSave(interruptedStorage.getItem(key)).state.inventory,{ore:2});

const state={runtime:createRuntimeState(),inventory:{},meta:{},tick:12};
const firstID=addItemStack(state,"doronium_blue",10,{
  quality:96,purity:94,synthetic:false,
  provenance:{source:"variant-lab",batchID:"BATCH-17",inputStackIDs:["IS-71","IS-72"]},
  certification:{inspector:"QC-01",approved:true}
});
ensureItemStacks(state);
let stack=state.runtime.itemStacks.find(item=>item.runtimeID===firstID);
assert.equal(stack.provenance.batchID,"BATCH-17","normalization must preserve forward-compatible provenance");
assert.equal(stack.certification.approved,true,"normalization must preserve unrecognized stack metadata");
const splitID=splitItemStack(state,firstID,3);
assert.ok(splitID,"an unreserved stack should split");
stack=state.runtime.itemStacks.find(item=>item.runtimeID===splitID);
assert.equal(stack.provenance.inputStackIDs.length,2,"split stacks must retain lineage metadata");
const reservation=reserveItemStacks(state,"doronium_blue",2,"phase5-test");
assert.ok(reservation,"available item stacks should be reservable");
const committed=commitItemReservations(state,[reservation]);
assert.ok(committed?.length,"reservation should commit");
assert.ok(committed.every(item=>item.provenance?.batchID==="BATCH-17"),"committed payloads must preserve provenance");
assert.equal(validateRuntimeState(state).valid,true);

const snapshot=createImmutableSaveSnapshot({runtime:createRuntimeState(),inventory:{wood:4},nested:{settings:{volume:0.5}}});
assert.equal(Object.isFrozen(snapshot),true);
assert.equal(Object.isFrozen(snapshot.nested.settings),true,"save snapshots must be recursively immutable");
assert.throws(()=>{snapshot.nested.settings.volume=0.9},TypeError);
assert.equal(snapshot.nested.settings.volume,0.5);

const large={runtime:createRuntimeState(),inventory:{}};
large.runtime.itemStacks=Array.from({length:25000},(_,i)=>({
  runtimeID:"IS-"+(i+1),itemID:"stone",quantity:1,quality:90,purity:90,synthetic:false,packaging:null,createdTick:0
}));
large.runtime.nextStackId=25001;
const largeAudit=validateRuntimeState(large);
assert.equal(largeAudit.valid,true,largeAudit.errors.join(","));
assert.equal(largeAudit.stackCount,25000,"large inventories must validate without argument-spread overflow");

function deterministicReplay(){
  const sim={runtime:createRuntimeState(),tick:0,productionSeconds:0};
  for(let tick=0;tick<1200;tick++){
    runCanonicalTick({state:sim,deltaSeconds:0.1},{
      PRODUCTION_PROGRESS:context=>{context.state.productionSeconds+=context.deltaSeconds}
    });
    sim.tick++;
  }
  return {tick:sim.tick,productionSeconds:sim.productionSeconds,lastTickStages:sim.runtime.lastTickStages};
}
assert.deepEqual(deterministicReplay(),deterministicReplay(),"identical fixed-tick input must produce identical runtime output");
assert.equal(TICK_STAGE_ORDER.includes("COMPLETION_BUFFER"),true);
console.log("PASS Doronium Factory Phase 5 persistence, provenance, determinism and stress regression");
