import test from "node:test";
import assert from "node:assert/strict";
import { snapshotOwnershipByDomain, validateOwnershipSnapshot, reconcileWorldOwnership, transferOwnershipAtomically, runOwnershipBatchAtomically } from "./ownership-runtime.js";
import { recordCustodyTransfer } from "./custody-runtime.js";

test("snapshots every declared item ownership domain with item totals", () => {
  const state={
    runtime:{itemStacks:[{runtimeID:"IS-1",itemID:"ironOre",quantity:3,quality:95,purity:94,synthetic:false}]},
    nodes:{"4,5":{type:"meatTree",meatDrops:[{id:"meat:4,5:1",itemID:"doriMeat",qty:1,x:4,z:5,quality:90,purity:90}]}},
    buildings:[
      {uid:"m1",type:"smelter",input:{ironOre:2},inputMeta:{ironOre:{quality:92,purity:93}},inputStackIDs:{ironOre:["IS-2"]}},
      {uid:"m2",type:"smelter",output:{id:"ironPlate",qty:1,meta:{quality:91,purity:92}}},
      {uid:"b1",type:"belt",item:{id:"wire",qty:4,meta:{quality:89,purity:90}}},
      {uid:"merge",type:"catalog_merger",mergeQueue:[{payload:{id:"circuit",qty:2,meta:{quality:96,purity:95}}}]},
      {uid:"lift",type:"catalog_item_elevator",liftBuffer:{ironPlate:{quantity:5,quality:90,purity:90}}}
    ],
    deliveryLedger:[{claimId:"S-1",status:"IN_TRANSIT",cargo:{coal:12}}],
    warehouseStorage:{
      schemaVersion:1,nextStackId:2,
      warehouses:{
        "wh-a":{
          warehouseID:"wh-a",buildingType:"warehouse",capacity:100,
          stacks:[{
            stackID:"WH-wh-a-1",itemID:"ironPlate",quantity:4,
            quality:97,purity:96,synthetic:false,packaging:{stage:2},
            sourceStackIDs:["IS-WH-1"]
          }]
        }
      }
    }
  };
  state.runtime.physics={bodies:[
    {id:"CR-1",itemID:"ironPlate",quantity:1,payload:{id:"ironPlate",qty:1,meta:{quality:90,purity:90}},carried:true},
    {id:"CR-2",itemID:"wire",quantity:2,payload:{id:"wire",qty:2,meta:{quality:90,purity:90}},carried:false}
  ]};
  const snap=snapshotOwnershipByDomain(state);
  assert.equal(snap.domains.INVENTORY.length,1);
  assert.equal(snap.domains.GROUND_DROP.length,2);
  assert.equal(snap.domains.CARRIED.length,1);
  assert.equal(snap.domains.MACHINE_INPUT.length,2);
  assert.equal(snap.domains.MACHINE_OUTPUT.length,1);
  assert.equal(snap.domains.CONVEYOR.length,1);
  assert.equal(snap.domains.ELEVATOR_BUFFER.length,1);
  assert.equal(snap.domains.WAREHOUSE_STORAGE.length,1);
  assert.equal(snap.domains.WAREHOUSE_STORAGE[0].quality,97);
  assert.equal(snap.domains.WAREHOUSE_STORAGE[0].purity,96);
  assert.equal(snap.domains.WAREHOUSE_STORAGE[0].packageStage,2);
  assert.deepEqual(snap.domains.WAREHOUSE_STORAGE[0].sourceStackIDs,["IS-WH-1"]);
  assert.equal(snap.domains.IN_TRANSIT.length,1);
  assert.equal(snap.quantityByItem.ironOre,5);
  assert.equal(snap.quantityByItem.ironPlate,11);
  assert.equal(validateOwnershipSnapshot(snap).valid,true);
});

test("empty state produces complete empty domain arrays", () => {
  const snap=snapshotOwnershipByDomain({runtime:{},buildings:[],nodes:{}});
  assert.equal(validateOwnershipSnapshot(snap).valid,true);
  assert.equal(snap.entryCount,0);
  assert.deepEqual(Object.values(snap.domains).map(rows=>rows.length),Array(12).fill(0));
});

test("reconciliation reports domain counts and tracked quantity without mutating state", () => {
  const state={runtime:{itemStacks:[{runtimeID:"IS-4",itemID:"quartz",quantity:7}]},buildings:[]};
  const before=JSON.stringify(state);
  const report=reconcileWorldOwnership(state);
  assert.equal(report.valid,true);
  assert.equal(report.totalTrackedQuantity,7);
  assert.equal(report.snapshot.quantityByItem.quartz,7);
  assert.equal(JSON.stringify(state),before);
});

test("validator rejects duplicate owner references and malformed quantities", () => {
  const snap=snapshotOwnershipByDomain({
    runtime:{itemStacks:[{runtimeID:"IS-1",itemID:"wood",quantity:2}]},
    buildings:[{uid:"dup",input:{wood:1},inputMeta:{}}]
  });
  snap.domains.INVENTORY.push({...snap.domains.INVENTORY[0]});
  snap.entryCount++;
  snap.domains.MACHINE_INPUT[0].quantity=0;
  const result=validateOwnershipSnapshot(snap);
  assert.equal(result.valid,false);
  assert.ok(result.errors.some(error=>error.startsWith("duplicate-ownership-ref:")));
  assert.ok(result.errors.some(error=>error.startsWith("invalid-ownership-quantity:")));
});

test("validator rejects a cached quantity total that differs from domain entries", () => {
  const snap=snapshotOwnershipByDomain({
    runtime:{itemStacks:[{runtimeID:"IS-1",itemID:"ironPlate",quantity:3}]},
    buildings:[]
  });
  snap.quantityByItem.ironPlate=4;
  const result=validateOwnershipSnapshot(snap);
  assert.equal(result.valid,false);
  assert.ok(result.errors.includes("ownership-item-total-mismatch:ironPlate"));
});

test("completed and lost delivery shipments are not counted as in transit", () => {
  const snap=snapshotOwnershipByDomain({
    runtime:{},buildings:[],
    deliveryLedger:[
      {claimId:"A",status:"DELIVERED",cargo:{coal:12}},
      {claimId:"B",status:"LOST",cargo:{wire:2}},
      {claimId:"C",status:"IN_TRANSIT",cargo:{ironPlate:3},cargoMeta:{ironPlate:{quality:98,purity:97,synthetic:false,sourceStackIDs:["IS-44"]}}}
    ]
  });
  assert.equal(snap.domains.IN_TRANSIT.length,1);
  assert.equal(snap.quantityByItem.ironPlate,3);
  assert.equal(snap.quantityByItem.coal,undefined);
});


test("snapshots palletized cargo as its own ownership domain", () => {
  const snap = snapshotOwnershipByDomain({
    runtime: { pallets: [{
      id: "PAL-1",
      stacks: [{
        stackID: "PAL-STACK-1", itemID: "ironPlate", quantity: 8,
        quality: 97, purity: 96, synthetic: false,
        packaging: { stage: 2 }, sourceStackIDs: ["IS-ORIGIN-1"]
      }]
    }] },
    buildings: []
  });
  assert.equal(snap.domains.PALLET.length, 1);
  assert.equal(snap.domains.PALLET[0].ownerID, "PALLET:PAL-1");
  assert.equal(snap.domains.PALLET[0].packageStage, 2);
  assert.deepEqual(snap.domains.PALLET[0].sourceStackIDs, ["IS-ORIGIN-1"]);
  assert.equal(snap.quantityByItem.ironPlate, 8);
  assert.equal(validateOwnershipSnapshot(snap).valid, true);
});

test("atomic ownership transfer commits all source stacks and custody events together", () => {
  const runtime = { custodyLedger: { schemaVersion: 1, nextEventID: 1, totalEventCount: 0, events: [] } };
  let state = { source: 5, destination: 0 };
  const result = transferOwnershipAtomically({
    runtime, itemID: "ironPlate", quantity: 5,
    fromOwner: "WAREHOUSE:W-1", toOwner: "INVENTORY", reason: "WAREHOUSE_WITHDRAWAL", tick: 10,
    snapshot: () => structuredClone(state),
    restore: before => { state = before; },
    withdraw: () => {
      const stacks = [
        { stackID: "W-1-A", itemID: "ironPlate", quantity: 2, quality: 96, purity: 95, synthetic: false },
        { stackID: "W-1-B", itemID: "ironPlate", quantity: 3, quality: 92, purity: 91, synthetic: false }
      ];
      state.source -= 5;
      return { ok: true, stacks };
    },
    deposit: stack => { state.destination += stack.quantity; return true; }
  });
  assert.equal(result.ok, true);
  assert.equal(result.transferred, 5);
  assert.deepEqual(state, { source: 0, destination: 5 });
  assert.equal(runtime.custodyLedger.events.length, 2);
  assert.equal(runtime.custodyLedger.events.reduce((sum, event) => sum + event.quantity, 0), 5);
  assert.ok(runtime.custodyLedger.events.every(event => event.reason === "WAREHOUSE_WITHDRAWAL"));
});

test("atomic ownership transfer rolls back source, destination and journal when destination rejects", () => {
  const runtime = { custodyLedger: { schemaVersion: 1, nextEventID: 1, totalEventCount: 0, events: [] } };
  let state = { source: 4, destination: 0 };
  const result = transferOwnershipAtomically({
    runtime, itemID: "wire", quantity: 4,
    fromOwner: "CONVEYOR:B-1", toOwner: "WAREHOUSE:W-1",
    snapshot: () => structuredClone(state),
    restore: before => { state = before; },
    withdraw: () => { state.source -= 4; return { ok: true, stacks: [{ itemID: "wire", quantity: 4 }] }; },
    deposit: () => false
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "DESTINATION_REJECTED");
  assert.deepEqual(state, { source: 4, destination: 0 });
  assert.equal(runtime.custodyLedger.events.length, 0);
  assert.equal(runtime.custodyLedger.nextEventID, 1);
});

test("atomic ownership transfer rolls back if source quantity does not match", () => {
  const runtime = { custodyLedger: { schemaVersion: 1, nextEventID: 1, totalEventCount: 0, events: [] } };
  let state = { source: 5, destination: 0 };
  const result = transferOwnershipAtomically({
    runtime, itemID: "circuit", quantity: 5,
    fromOwner: "MACHINE_OUTPUT:M-1", toOwner: "CARRIED:CR-1",
    snapshot: () => structuredClone(state),
    restore: before => { state = before; },
    withdraw: () => { state.source -= 4; return { ok: true, stacks: [{ itemID: "circuit", quantity: 4 }] }; },
    deposit: stack => { state.destination += stack.quantity; return true; }
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "SOURCE_QUANTITY_MISMATCH");
  assert.deepEqual(state, { source: 5, destination: 0 });
  assert.equal(runtime.custodyLedger.events.length, 0);
});


test("ownership snapshots reconcile exact item quantities independently in each owner domain", () => {
  const snap = snapshotOwnershipByDomain({
    runtime: {
      itemStacks: [
        { runtimeID: "INV-IRON-1", itemID: "ironPlate", quantity: 2, quality: 96, purity: 95 },
        { runtimeID: "INV-WIRE-1", itemID: "wire", quantity: 5, quality: 90, purity: 90 }
      ]
    },
    warehouseStorage: {
      schemaVersion: 1,
      warehouses: {
        "W-1": {
          warehouseID: "W-1",
          stacks: [{ stackID: "WH-IRON-1", itemID: "ironPlate", quantity: 1, quality: 96, purity: 95 }]
        }
      }
    },
    buildings: []
  });
  const result = validateOwnershipSnapshot(snap);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.equal(result.quantityByDomainAndItem.INVENTORY.ironPlate, 2);
  assert.equal(result.quantityByDomainAndItem.INVENTORY.wire, 5);
  assert.equal(result.quantityByDomainAndItem.WAREHOUSE_STORAGE.ironPlate, 1);
  assert.equal(result.quantityByDomainAndItem.WAREHOUSE_STORAGE.wire || 0, 0);
});

test("ownership validator detects per-domain item total tampering", () => {
  const snap = snapshotOwnershipByDomain({
    runtime: { itemStacks: [{ runtimeID: "INV-IRON-2", itemID: "ironPlate", quantity: 2 }] },
    buildings: []
  });
  snap.quantityByDomainAndItem.INVENTORY.ironPlate = 3;
  const result = validateOwnershipSnapshot(snap);
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("ownership-domain-item-total-mismatch:INVENTORY:ironPlate"));
});


test("package stage is inferred from canonical packaged IDs when legacy stack metadata is absent", () => {
  const snap = snapshotOwnershipByDomain({
    runtime: {
      itemStacks: [
        { runtimeID: "PACK-1", itemID: "pack1_coal", quantity: 2, quality: 94, purity: 93 },
        { runtimeID: "PACK-3", itemID: "pack3_ironPlate", quantity: 1, quality: 97, purity: 96 }
      ]
    },
    warehouseStorage: {
      schemaVersion: 1,
      warehouses: {
        "W-PACK": {
          warehouseID: "W-PACK",
          stacks: [{ stackID: "WH-PACK-2", itemID: "pack2_circuit", quantity: 4, quality: 91, purity: 90 }]
        }
      }
    },
    buildings: [{ uid: "PACKAGING-OUTPUT", output: { id: "pack3_coal", qty: 1, meta: { quality: 98, purity: 97 } } }]
  });
  assert.deepEqual(snap.domains.INVENTORY.map(row => row.packageStage), [1, 3]);
  assert.equal(snap.domains.WAREHOUSE_STORAGE[0].packageStage, 2);
  assert.equal(snap.domains.PACKAGING[0].packageStage, 3);
  assert.equal(validateOwnershipSnapshot(snap).valid, true);
});


test("maintenance spare parts are audited in an independent owner domain",()=>{
 const snap=snapshotOwnershipByDomain({
  runtime:{itemStacks:[]},
  buildings:[{
   uid:"M-REPAIR-1",type:"smelter",status:"MAINTENANCE",
   maintenanceJob:{materials:[
    {itemID:"ironPlate",quantity:2,quality:97,purity:96,synthetic:false,sourceStackIDs:["IS-A"]},
    {itemID:"bearing",quantity:1,quality:94,purity:93,synthetic:false,sourceStackIDs:["IS-B"]}
   ]}
  }]
 });
 assert.equal(snap.domains.MAINTENANCE_BUFFER.length,2);
 assert.equal(snap.quantityByDomainAndItem.MAINTENANCE_BUFFER.ironPlate,2);
 assert.equal(snap.quantityByDomainAndItem.MAINTENANCE_BUFFER.bearing,1);
 assert.equal(validateOwnershipSnapshot(snap).valid,true);
});


test("logistics batch rolls back every prior move and custody event when a later commit fails",()=>{
  const runtime={custodyLedger:{schemaVersion:1,nextEventID:1,totalEventCount:0,events:[]}};
  let state={beltA:"ironPlate",beltB:null,marketRevenue:0,logs:[]};
  const result=runOwnershipBatchAtomically({
    snapshot:()=>({state:structuredClone(state),runtime:structuredClone(runtime)}),
    restore:before=>{state=before.state;Object.assign(runtime,before.runtime)},
    execute:()=>{
      state.beltA=null;state.beltB="ironPlate";state.marketRevenue+=50;
      recordCustodyTransfer(runtime,{itemID:"ironPlate",quantity:1,fromOwner:"BELT:A",toOwner:"BELT:B",tick:2});
      state.beltB=null;state.marketRevenue+=75;
      return {ok:false,reason:"SECOND_TRANSFER_CUSTODY_FAILED"};
    }
  });
  assert.equal(result.ok,false);
  assert.equal(result.rolledBack,true);
  assert.equal(result.reason,"SECOND_TRANSFER_CUSTODY_FAILED");
  assert.deepEqual(state,{beltA:"ironPlate",beltB:null,marketRevenue:0,logs:[]});
  assert.equal(runtime.custodyLedger.events.length,0);
  assert.equal(runtime.custodyLedger.nextEventID,1);
});

test("logistics batch restores state when a transfer callback throws",()=>{
  let state={source:3,destination:0};
  const result=runOwnershipBatchAtomically({
    snapshot:()=>structuredClone(state),
    restore:before=>{state=before},
    execute:()=>{state.source=0;throw new Error("receiver crashed")}
  });
  assert.equal(result.ok,false);
  assert.equal(result.rolledBack,true);
  assert.equal(result.reason,"BATCH_EXECUTION_FAILED");
  assert.match(result.error,/receiver crashed/);
  assert.deepEqual(state,{source:3,destination:0});
});
