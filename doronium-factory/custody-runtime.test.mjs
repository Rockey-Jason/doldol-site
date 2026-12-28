import test from "node:test";
import assert from "node:assert/strict";
import {createCustodyLedger,ensureCustodyLedger,canRecordCustodyTransfer,recordCustodyTransfer,validateCustodyLedger,CUSTODY_EVENT_LIMIT} from "./custody-runtime.js";

test("custody transfers preserve item identity, owner movement and source lineage",()=>{
 const runtime={custodyLedger:createCustodyLedger()};
 const event=recordCustodyTransfer(runtime,{itemID:"doronium_normal",quantity:3,fromOwner:"INVENTORY",toOwner:"BUILDING_INPUT:B1",reason:"MACHINE_SUPPLY",tick:25,sourceStackIDs:["IS-1","IS-2"],quality:94,purity:98});
 assert.equal(event.eventID,"MOVE-1");
 assert.equal(event.quantity,3);
 assert.deepEqual(event.sourceStackIDs,["IS-1","IS-2"]);
 assert.equal(event.fromOwner,"INVENTORY");
 assert.equal(event.toOwner,"BUILDING_INPUT:B1");
 assert.equal(validateCustodyLedger(runtime).valid,true);
});

test("legacy runtime automatically receives an empty custody journal",()=>{
 const runtime={schemaVersion:4};
 const ledger=ensureCustodyLedger(runtime);
 assert.equal(ledger.schemaVersion,1);
 assert.equal(ledger.events.length,0);
 assert.equal(validateCustodyLedger(runtime).valid,true);
});

test("custody history is bounded while lifetime event count and IDs remain monotonic",()=>{
 const runtime={custodyLedger:createCustodyLedger()};
 for(let i=0;i<CUSTODY_EVENT_LIMIT+7;i++){
  assert.ok(recordCustodyTransfer(runtime,{itemID:"ironOre",quantity:1,fromOwner:"WORLD",toOwner:"INVENTORY",tick:i}));
 }
 const audit=validateCustodyLedger(runtime);
 assert.equal(audit.retainedEvents,CUSTODY_EVENT_LIMIT);
 assert.equal(audit.totalEvents,CUSTODY_EVENT_LIMIT+7);
 assert.equal(audit.nextEventID,CUSTODY_EVENT_LIMIT+8);
 assert.equal(runtime.custodyLedger.events[0].eventID,"MOVE-8");
 assert.equal(audit.valid,true);
});

test("invalid quantities and self-transfers are rejected without changing the journal",()=>{
 const runtime={custodyLedger:createCustodyLedger()};
 assert.equal(recordCustodyTransfer(runtime,{itemID:"ironOre",quantity:0,fromOwner:"A",toOwner:"B"}),null);
 assert.equal(recordCustodyTransfer(runtime,{itemID:"ironOre",quantity:1,fromOwner:"A",toOwner:"A"}),null);
 assert.equal(runtime.custodyLedger.totalEventCount,0);
 assert.equal(validateCustodyLedger(runtime).valid,true);
});

test("audit detects tampered ownership and event sequence counters",()=>{
 const runtime={custodyLedger:createCustodyLedger()};
 recordCustodyTransfer(runtime,{itemID:"stone",quantity:1,fromOwner:"WORLD",toOwner:"INVENTORY"});
 runtime.custodyLedger.events[0].toOwner="";
 runtime.custodyLedger.nextEventID=1;
 const audit=validateCustodyLedger(runtime);
 assert.equal(audit.valid,false);
 assert.ok(audit.errors.some(x=>x.startsWith("invalid-event-owners:")));
 assert.ok(audit.errors.includes("custody-event-counter-not-advanced"));
});
test("custody transfer preflight rejects invalid or corrupt journal state without adding events",()=>{
 const runtime={custodyLedger:createCustodyLedger()};
 assert.equal(canRecordCustodyTransfer(runtime,{itemID:"ironOre",quantity:2,fromOwner:"INVENTORY",toOwner:"WAREHOUSE:W1"}),true);
 assert.equal(canRecordCustodyTransfer(runtime,{itemID:"ironOre",quantity:0,fromOwner:"INVENTORY",toOwner:"WAREHOUSE:W1"}),false);
 assert.equal(canRecordCustodyTransfer(runtime,{itemID:"ironOre",quantity:2,fromOwner:"INVENTORY",toOwner:"INVENTORY"}),false);
 runtime.custodyLedger.events.push({eventID:"MOVE-9",itemID:"stone",quantity:1,fromOwner:"WORLD",toOwner:"INVENTORY",tick:0,sourceStackIDs:[]});
 assert.equal(canRecordCustodyTransfer(runtime,{itemID:"ironOre",quantity:2,fromOwner:"INVENTORY",toOwner:"WAREHOUSE:W1"}),false);
 assert.equal(runtime.custodyLedger.events.length,1);
});


test("future custody journal schema is rejected without changing event history", () => {
 const runtime={custodyLedger:{
  schemaVersion:2,nextEventID:15,totalEventCount:14,
  events:[{eventID:"MOVE-14",itemID:"ironPlate",quantity:3,fromOwner:"A",toOwner:"B",tick:14,sourceStackIDs:["S-1"]}],
  futureIndex:{opaque:"preserve"}
 }};
 const before=structuredClone(runtime);
 assert.throws(()=>ensureCustodyLedger(runtime),/CUSTODY_SCHEMA_NEWER_THAN_RUNTIME/);
 assert.deepEqual(runtime,before);
});


test("custody writer rejects a corrupt journal instead of appending another event",()=>{
 const runtime={custodyLedger:createCustodyLedger()};
 recordCustodyTransfer(runtime,{itemID:"stone",quantity:1,fromOwner:"WORLD",toOwner:"INVENTORY"});
 runtime.custodyLedger.events[0].toOwner="";
 runtime.custodyLedger.nextEventID=1;
 const before=structuredClone(runtime.custodyLedger);
 assert.equal(recordCustodyTransfer(runtime,{itemID:"coal",quantity:5,fromOwner:"SHIPMENT:C1",toOwner:"DELIVERY_DELIVERED"}),null);
 assert.deepEqual(runtime.custodyLedger,before);
 assert.equal(validateCustodyLedger(runtime).valid,false);
});
