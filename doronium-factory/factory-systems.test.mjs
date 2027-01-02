import test from "node:test";
import assert from "node:assert/strict";
import {migrateDoroniumSave,findUnmappedDoroniumSaveIDs,findArchiveOnlyDoroniumSaveIDs,transferConveyorItems} from "./factory-systems.js";

test("legacy Doronium aliases migrate through inventories, runtime, machine buffers and elevator stores",()=>{
 const state={
  runtime:{itemStacks:[{runtimeID:"IS-1",itemID:"doronium_thermal",quantity:2}],reservations:{r:{itemID:"doronium_cold"}}},
  inventory:{doronium_thermal:3,doronium_thermal_crystal:2},
  meta:{doronium_clear:{quality:88},doronium_translucent:{quality:95}},
  stats:{produced:{doronium_special:4,doronium_special_edition:1},gathered:{doronium_limited:2}},
  buildings:[{
   variant:"doronium_clear",copyItemId:"doronium_special",filterItemId:"doronium_limited",
   lastShipment:"doronium_cold",input:{doronium_thermal:2,doronium_thermal_crystal:4},
   inputMeta:{doronium_clear:{quality:88},doronium_translucent:{quality:96}},
   inputStackIDs:{doronium_special:["IS-2"],doronium_special_edition:["IS-3"]},
   output:{id:"doronium_limited",qty:1},fluidType:"doronium_thermal"
  }],
  mineElevatorBuffers:{"1":{doronium_thermal:{quantity:2,quality:80,purity:82},doronium_thermal_crystal:{quantity:5,quality:96,purity:98}}}
 };
 const result=migrateDoroniumSave(state);
 assert.equal(result.migrated,true);
 assert.equal(state.inventory.doronium_thermal_crystal,5);
 assert.equal("doronium_thermal" in state.inventory,false);
 assert.equal(state.runtime.itemStacks[0].itemID,"doronium_thermal_crystal");
 assert.equal(state.runtime.reservations.r.itemID,"doronium_cold_crystal");
 assert.equal(state.stats.produced.doronium_special_edition,5);
 assert.equal(state.stats.gathered.doronium_limited_edition,2);
 const b=state.buildings[0];
 assert.equal(b.variant,"doronium_translucent");
 assert.equal(b.copyItemId,"doronium_special_edition");
 assert.equal(b.filterItemId,"doronium_limited_edition");
 assert.equal(b.lastShipment,"doronium_cold_crystal");
 assert.equal(b.input.doronium_thermal_crystal,6);
 assert.ok(b.inputMeta.doronium_translucent);
 assert.deepEqual(b.inputStackIDs.doronium_special_edition,["IS-3","IS-2"]);
 assert.equal(b.output.id,"doronium_limited_edition");
 assert.equal(b.fluidType,"doronium_thermal_crystal");
 assert.equal(state.mineElevatorBuffers["1"].doronium_thermal_crystal.quantity,7);
 assert.equal(migrateDoroniumSave(state).migrated,false);
});

test("conveyor belt hops expose only committed single-segment custody transfers",()=>{
 const beltA={uid:"belt-a",type:"belt",x:0,y:0,dir:1,item:{id:"ironPlate",qty:2,meta:{sourceStackIDs:["IS-8"]}},moveTimer:0};
 const beltB={uid:"belt-b",type:"belt",x:1,y:0,dir:1,item:null,moveTimer:0};
 const map=new Map([["0,0",beltA],["1,0",beltB]]);
 const result=transferConveyorItems({buildings:[beltA,beltB],getBuildingAt:(x,y)=>map.get(x+","+y),isBelt:t=>t==="belt",directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],deltaSeconds:.75,acceptItem:()=>false});
 assert.equal(result.beltMoves,1);
 assert.deepEqual(result.transfers,[{itemID:"ironPlate",quantity:2,fromOwner:"BELT:belt-a",toOwner:"BELT:belt-b",reason:"CONVEYOR_TRANSFER",meta:{sourceStackIDs:["IS-8"]},sourceStackIDs:["IS-8"]}]);
 assert.equal(beltA.item,null);
 assert.equal(beltB.item.id,"ironPlate");
});

test("machine output routed into an input records the actual output-to-input owner edge",()=>{
 const machine={uid:"smelter-1",type:"machine",x:0,y:0,dir:1,output:{id:"ironPlate",qty:1,meta:{sourceStackIDs:["IS-9"]}}};
 const receiver={uid:"assembler-1",type:"machine",x:1,y:0,dir:1};
 const map=new Map([["0,0",machine],["1,0",receiver]]);
 const result=transferConveyorItems({buildings:[machine,receiver],getBuildingAt:(x,y)=>map.get(x+","+y),isBelt:()=>false,directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],deltaSeconds:.1,acceptItem:()=>true});
 assert.equal(result.outputMoves,1);
 assert.equal(result.transfers[0].fromOwner,"MACHINE_OUTPUT:smelter-1");
 assert.equal(result.transfers[0].toOwner,"MACHINE_INPUT:assembler-1");
 assert.equal(machine.output,null);
});

test("distributor retries a different open exit when its selected belt is blocked",()=>{
 const distributor={
  uid:"distributor-1",type:"catalog_distributor",x:1,y:1,dir:1,
  output:{id:"ironPlate",qty:3,meta:{quality:96,purity:94,sourceStackIDs:["IS-DIST-1"]}},
  distributionCursor:0
 };
 const blocked={uid:"blocked-belt",type:"belt",x:2,y:1,dir:1,item:{id:"coal",qty:1,meta:{}},moveTimer:0};
 const open={uid:"open-belt",type:"belt",x:1,y:2,dir:1,item:null,moveTimer:0};
 const map=new Map([["1,1",distributor],["2,1",blocked],["1,2",open]]);
 const directions=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}];
 const choices=[1,2];
 let attempts=0;
 const options={
  buildings:[distributor,blocked,open],
  getBuildingAt:(x,y)=>map.get(x+","+y),
  isBelt:type=>type==="belt",
  directions,deltaSeconds:.1,acceptItem:()=>false,
  getOutputDirection:()=>choices[Math.min(attempts++,choices.length-1)]
 };
 const first=transferConveyorItems(options);
 assert.equal(first.outputMoves,0,"A blocked chosen output must keep the crate in the distributor buffer");
 assert.equal(distributor.output.qty,3);
 assert.equal(blocked.item.id,"coal","A full output lane must not be overwritten");
 assert.equal(open.item,null);
 const second=transferConveyorItems(options);
 assert.equal(second.outputMoves,1,"The next valid distributor exit must be retried on the following tick");
 assert.equal(distributor.output,null);
 assert.equal(open.item.id,"ironPlate");
 assert.equal(open.item.qty,3);
 assert.equal(open.item.meta.quality,96);
 assert.deepEqual(open.item.meta.sourceStackIDs,["IS-DIST-1"]);
 assert.equal(second.transfers[0].toOwner,"BELT:open-belt");
});
test("unknown Doronium save IDs are reported and preserved without guessed remapping",()=>{
 const state={
  inventory:{doronium_crystal:7,doronium_void:2},
  runtime:{itemStacks:[{runtimeID:"legacy-resonant",itemID:"doronium_resonant"}]},
  buildings:[{variant:"doronium_prismatic",output:{id:"doronium_void"}}]
 };
 const before=JSON.stringify(state);
 const result=migrateDoroniumSave(state);
 assert.deepEqual(result.unmappedIDs,["doronium_crystal","doronium_prismatic","doronium_resonant","doronium_void"]);
 assert.equal(JSON.stringify(state),before,"diagnostic must not mutate the save");
});

test("fast conveyor speed multipliers are applied by the actual transfer loop",()=>{
 const make=(uid,speed)=>({uid,type:"belt",x:0,y:0,dir:1,item:{id:"ironPlate",qty:1,meta:{}},moveTimer:0,speed});
 const normal=make("normal",1),fast=make("fast",3);
 const run=belt=>{
  const target={uid:"target-"+belt.uid,type:"belt",x:1,y:0,item:null,dir:1,moveTimer:0};
  const map=new Map([[belt.x+","+belt.y,belt],["1,0",target]]);
  const result=transferConveyorItems({buildings:[belt,target],getBuildingAt:(x,y)=>map.get(x+","+y),isBelt:t=>t==="belt",directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],deltaSeconds:.3,getBeltSpeed:b=>b.speed,acceptItem:()=>false});
  return {moves:result.beltMoves,target:target.item};
 };
 assert.equal(run(normal).moves,0,"Standard belt must respect the baseline transfer interval");
 assert.equal(run(fast).moves,1,"A 3× belt must move within one faster simulation interval");
});

test("conveyor receiver may declare an explicit owner and mark an already-recorded transfer",()=>{
 const belt={uid:"belt-storage-source",type:"belt",x:0,y:0,dir:1,item:{id:"ironPlate",qty:2,meta:{sourceStackIDs:["IS-20"]}},moveTimer:0};
 const storage={uid:"warehouse-9",type:"warehouse",x:1,y:0};
 const map=new Map([["0,0",belt],["1,0",storage]]);
 const result=transferConveyorItems({
  buildings:[belt,storage],getBuildingAt:(x,y)=>map.get(x+","+y),
  isBelt:type=>type==="belt",
  directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],
  deltaSeconds:.75,
  acceptItem:()=>({toOwner:"WAREHOUSE:warehouse-9",custodyRecorded:true})
 });
 assert.equal(result.beltMoves,1);
 assert.deepEqual(result.transfers,[{
  itemID:"ironPlate",quantity:2,fromOwner:"BELT:belt-storage-source",
  toOwner:"WAREHOUSE:warehouse-9",reason:"CONVEYOR_TRANSFER",
  meta:{sourceStackIDs:["IS-20"]},sourceStackIDs:["IS-20"],custodyRecorded:true
 }]);
 assert.equal(belt.item,null);
});

test("conveyor ownership transfer preserves full quality, purity, synthetic and packaging metadata",()=>{
 const belt={uid:"belt-quality",type:"belt",x:0,y:0,dir:1,item:{id:"pack1_doronium_normal",qty:2,meta:{quality:97,purity:96,synthetic:false,packaging:{stage:1,barcode:"DF-001"},sourceStackIDs:["IS-31"]}},moveTimer:0};
 const receiver={uid:"storage-quality",type:"storage",x:1,y:0};
 const map=new Map([["0,0",belt],["1,0",receiver]]);
 const result=transferConveyorItems({
  buildings:[belt,receiver],getBuildingAt:(x,y)=>map.get(x+","+y),isBelt:type=>type==="belt",
  directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],deltaSeconds:.75,
  acceptItem:()=>({toOwner:"WAREHOUSE:storage-quality",custodyRecorded:true})
 });
 assert.equal(result.transfers.length,1);
 assert.deepEqual(result.transfers[0].meta,{quality:97,purity:96,synthetic:false,packaging:{stage:1,barcode:"DF-001"},sourceStackIDs:["IS-31"]});
 assert.equal(result.transfers[0].toOwner,"WAREHOUSE:storage-quality");
});


test("Doronium migration covers warehouse, physical cargo, pallet, shipment and custody stores while preserving archive-only IDs",()=>{
 const state={
  runtime:{
   itemStacks:[
    {runtimeID:"IS-CLEAR",itemID:"doronium_clear",quantity:2,quality:95,purity:96,synthetic:false},
    {runtimeID:"IS-OLD",itemID:"doronium_resonant",quantity:1,quality:91,purity:90,synthetic:false}
   ],
   reservations:{r:{itemID:"doronium_thermal"}},
   physics:{bodies:[{id:"CR-1",itemID:"doronium_special",payload:{id:"doronium_special",qty:1,meta:{quality:93,purity:94}}}]},
   custodyLedger:{events:[{eventID:"MOVE-1",itemID:"doronium_limited",quantity:1}]}
  },
  warehouseStorage:{schemaVersion:1,warehouses:{
   "WH-1":{warehouseID:"WH-1",stacks:[{stackID:"WH-S1",itemID:"doronium_limited",quantity:3,quality:92,purity:93}]}
  }},
  pallets:[{id:"PAL-1",stacks:[{stackID:"PAL-S1",itemID:"doronium_special",quantity:2,quality:91,purity:92}]}],
  deliveryLedger:[{claimId:"SHIP-1",status:"IN_TRANSIT",requirements:{doronium_thermal:1},cargo:{doronium_thermal:1},cargoMeta:{doronium_thermal:{quality:96,purity:95}}}],
  buildings:[{
   uid:"B-1",type:"catalog_merger",
   item:{id:"doronium_clear",qty:1,meta:{}},
   mergeQueue:[{payload:{id:"doronium_cold",qty:1,meta:{}}}],
   productionHistory:[{itemID:"doronium_special",quantity:1}]
  }],
  nodes:{},
  inventory:{specialDoronium:2,limitedDoronium:1}
 };
 const result=migrateDoroniumSave(state);
 assert.equal(result.migrated,true);
 assert.deepEqual(result.unmappedIDs,["doronium_resonant"],"Archive-only IDs remain flagged as unresolved, not silently accepted");
 assert.deepEqual(result.archiveOnlyIDs,["doronium_resonant"]);
 assert.equal(state.runtime.itemStacks[0].itemID,"doronium_translucent");
 assert.equal(state.runtime.reservations.r.itemID,"doronium_thermal_crystal");
 assert.equal(state.runtime.physics.bodies[0].itemID,"doronium_special_edition");
 assert.equal(state.runtime.physics.bodies[0].payload.id,"doronium_special_edition");
 assert.equal(state.runtime.custodyLedger.events[0].itemID,"doronium_limited_edition");
 assert.equal(state.warehouseStorage.warehouses["WH-1"].stacks[0].itemID,"doronium_limited_edition");
 assert.equal(state.pallets[0].stacks[0].itemID,"doronium_special_edition");
 assert.equal(state.deliveryLedger[0].cargo.doronium_thermal_crystal,1);
 assert.equal(state.deliveryLedger[0].cargoMeta.doronium_thermal_crystal.quality,96);
 assert.equal(state.buildings[0].item.id,"doronium_translucent");
 assert.equal(state.buildings[0].mergeQueue[0].payload.id,"doronium_cold_crystal");
 assert.equal(state.buildings[0].productionHistory[0].itemID,"doronium_special_edition");
 assert.equal(state.inventory.doronium_special_edition,2);
 assert.equal(state.inventory.doronium_limited_edition,1);
 assert.equal(state.runtime.itemStacks[1].itemID,"doronium_resonant","Ambiguous legacy IDs must remain byte-for-byte preserved");
 assert.deepEqual(findArchiveOnlyDoroniumSaveIDs(state),["doronium_resonant"]);
 assert.deepEqual(findUnmappedDoroniumSaveIDs(state),["doronium_resonant"]);
 const afterFirst=structuredClone(state);
 const second=migrateDoroniumSave(state);
 assert.equal(second.migrated,false,"The migration must be idempotent");
 assert.deepEqual(state,afterFirst);
});

test("truly unknown Doronium IDs remain visible as unmapped and are never remapped",()=>{
 const state={runtime:{itemStacks:[{runtimeID:"UNKNOWN-1",itemID:"doronium_unknown_variant",quantity:4}]},buildings:[]};
 const before=structuredClone(state);
 const result=migrateDoroniumSave(state);
 assert.deepEqual(result.unmappedIDs,["doronium_unknown_variant"]);
 assert.deepEqual(state,before);
});


test("a fully occupied conveyor loop rotates atomically instead of remaining deadlocked",()=>{
 const dirs=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}];
 const belts=[
  {uid:"ring-a",type:"belt",x:0,y:0,dir:1,item:{id:"ironPlate",qty:2,meta:{sourceStackIDs:["IS-A"]}},moveTimer:0},
  {uid:"ring-b",type:"belt",x:1,y:0,dir:2,item:{id:"copperWire",qty:3,meta:{sourceStackIDs:["IS-B"]}},moveTimer:0},
  {uid:"ring-c",type:"belt",x:1,y:1,dir:3,item:{id:"steelPlate",qty:4,meta:{sourceStackIDs:["IS-C"]}},moveTimer:0},
  {uid:"ring-d",type:"belt",x:0,y:1,dir:0,item:{id:"glass",qty:5,meta:{sourceStackIDs:["IS-D"]}},moveTimer:0}
 ];
 const map=new Map(belts.map(row=>[row.x+","+row.y,row]));
 const before=belts.reduce((sum,row)=>sum+row.item.qty,0);
 const result=transferConveyorItems({
  buildings:belts,getBuildingAt:(x,y)=>map.get(x+","+y),isBelt:type=>type==="belt",
  directions:dirs,deltaSeconds:.75
 });
 assert.equal(result.resolvedDeadlockCycles,1);
 assert.equal(result.beltMoves,4);
 assert.equal(result.transfers.length,4);
 assert.deepEqual(belts.map(row=>row.item.id),["glass","ironPlate","copperWire","steelPlate"]);
 assert.equal(belts.reduce((sum,row)=>sum+row.item.qty,0),before);
 assert.equal(new Set(belts.map(row=>row.item.meta.sourceStackIDs[0])).size,4);
 assert.ok(belts.every(row=>row.moveTimer===0));
 assert.deepEqual(result.transfers.map(row=>[row.fromOwner,row.toOwner]),[
  ["BELT:ring-a","BELT:ring-b"],["BELT:ring-b","BELT:ring-c"],
  ["BELT:ring-c","BELT:ring-d"],["BELT:ring-d","BELT:ring-a"]
 ]);
});

test("a conveyor ring with one denied custody edge stays untouched",()=>{
 const dirs=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}];
 const belts=[
  {uid:"blocked-a",type:"belt",x:0,y:0,dir:1,item:{id:"ironPlate",qty:2,meta:{}},moveTimer:0},
  {uid:"blocked-b",type:"belt",x:1,y:0,dir:2,item:{id:"copperWire",qty:3,meta:{}},moveTimer:0},
  {uid:"blocked-c",type:"belt",x:1,y:1,dir:3,item:{id:"steelPlate",qty:4,meta:{}},moveTimer:0},
  {uid:"blocked-d",type:"belt",x:0,y:1,dir:0,item:{id:"glass",qty:5,meta:{}},moveTimer:0}
 ];
 const original=belts.map(row=>row.item);
 const map=new Map(belts.map(row=>[row.x+","+row.y,row]));
 const result=transferConveyorItems({
  buildings:belts,getBuildingAt:(x,y)=>map.get(x+","+y),isBelt:type=>type==="belt",
  directions:dirs,deltaSeconds:.75,
  canTransfer:({from})=>from.uid!=="blocked-c"
 });
 assert.equal(result.resolvedDeadlockCycles,0);
 assert.equal(result.beltMoves,0);
 assert.deepEqual(belts.map(row=>row.item),original);
 assert.ok(belts.every(row=>row.moveTimer<=.75));
});
