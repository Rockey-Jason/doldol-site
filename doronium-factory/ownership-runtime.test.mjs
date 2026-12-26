import test from "node:test";
import assert from "node:assert/strict";
import { snapshotOwnershipByDomain, validateOwnershipSnapshot, reconcileWorldOwnership } from "./ownership-runtime.js";

test("snapshots every declared item ownership domain with item totals", () => {
  const state={
    runtime:{itemStacks:[{runtimeID:"IS-1",itemID:"ironOre",quantity:3,quality:95,purity:94,synthetic:false}]},
    nodes:{"4,5":{type:"meatTree",meatDrops:[{id:"meat:4,5:1",itemID:"doriMeat",qty:1,x:4,z:5,quality:90,purity:90}]}},
    buildings:[
      {uid:"m1",type:"smelter",input:{ironOre:2},inputMeta:{ironOre:{quality:92,purity:93}},inputStackIDs:{ironOre:["IS-2"]}},
      {uid:"m2",type:"smelter",output:{id:"ironPlate",qty:1,meta:{quality:91,purity:92}}},
      {uid:"b1",type:"belt",item:{id:"wire",qty:4,meta:{quality:89,purity:90}}},
      {uid:"merge",type:"catalog_merger",mergeQueue:[{payload:{id:"circuit",qty:2,meta:{quality:96,purity:95}}}]},
      {uid:"lift",type:"catalog_item_elevator",liftBuffer:{ironPlate:{quantity:5,quality:90,purity:90,packaging:{stage:2},sourceStackIDs:["IS-LIFT-2"]}}}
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
  const liftEntry=snap.domains.ELEVATOR_BUFFER.find(row=>row.refID==="lift:ironPlate");
  assert.equal(liftEntry.packageStage,2);
  assert.deepEqual(liftEntry.sourceStackIDs,["IS-LIFT-2"]);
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

test("mine elevator storage records package and source lineage metadata",()=>{
  const snapshot=snapshotOwnershipByDomain({
    runtime:{},buildings:[],
    mineElevatorBuffers:{
      "2":{
        ironPlate:{quantity:3,quality:97,purity:96,synthetic:false,packaging:{stage:2},sourceStackIDs:["IS-MINE-1"]}
      }
    }
  });
  const row=snapshot.domains.ELEVATOR_BUFFER[0];
  assert.equal(row.ownerID,"MINE_ELEVATOR:2");
  assert.equal(row.packageStage,2);
  assert.deepEqual(row.sourceStackIDs,["IS-MINE-1"]);
  assert.equal(validateOwnershipSnapshot(snapshot).valid,true);
});

test("empty state produces complete empty domain arrays", () => {
  const snap=snapshotOwnershipByDomain({runtime:{},buildings:[],nodes:{}});
  assert.equal(validateOwnershipSnapshot(snap).valid,true);
  assert.equal(snap.entryCount,0);
  assert.deepEqual(Object.values(snap.domains).map(rows=>rows.length),Array(10).fill(0));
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
