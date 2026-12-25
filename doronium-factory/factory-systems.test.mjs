import test from "node:test";
import assert from "node:assert/strict";
import {migrateDoroniumSave,transferConveyorItems} from "./factory-systems.js";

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
 assert.equal(state.runtime.itemStacks[0].itemID,"ITEM_DORONUM_THERMAL_CRYSTAL");
 assert.equal(state.runtime.reservations.r.itemID,"ITEM_DORONUM_COLD_CRYSTAL");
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
 assert.deepEqual(result.transfers,[{itemID:"ironPlate",quantity:2,fromOwner:"BELT:belt-a",toOwner:"BELT:belt-b",reason:"CONVEYOR_TRANSFER",sourceStackIDs:["IS-8"]}]);
 assert.equal(beltA.item,null);
 assert.equal(beltB.item.id,"ironPlate");
});

test("machine output routed into an input records the actual output-to-input owner edge",()=>{
 const machine={uid:"smelter-1",type:"machine",x:0,y:0,dir:1,output:{id:"ironPlate",qty:1,meta:{sourceStackIDs:["IS-9"]}}};
 const receiver={uid:"assembler-1",type:"machine",x:1,y:0,dir:1};
 const map=new Map([["0,0",machine],["1,0",receiver]]);
 const result=transferConveyorItems({buildings:[machine,receiver],getBuildingAt:(x,y)=>map.get(x+","+y),isBelt:()=>false,directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],deltaSeconds:.1,acceptItem:()=>true});
 assert.equal(result.outputMoves,1);
 assert.equal(result.transfers[0].fromOwner,"BUILDING_OUTPUT:smelter-1");
 assert.equal(result.transfers[0].toOwner,"BUILDING_INPUT:assembler-1");
 assert.equal(machine.output,null);
});

test("legacy Doronium archive IDs are classified and preserved; unknown future IDs remain warnings",()=>{
 const state={
  inventory:{doronium_crystal:7,doronium_void:2,doronium_future_variant:3},
  runtime:{itemStacks:[{runtimeID:"legacy-resonant",itemID:"doronium_resonant"}]},
  buildings:[{variant:"doronium_prismatic",output:{id:"doronium_void"}}]
 };
 const before=JSON.stringify(state);
 const result=migrateDoroniumSave(state);
 assert.deepEqual(result.preservedLegacyIDs,["doronium_crystal","doronium_prismatic","doronium_resonant","doronium_void"]);
 assert.deepEqual(result.unmappedIDs,["doronium_future_variant"]);
 assert.equal(JSON.stringify(state),before,"classification must not mutate legacy saves");
});

test("B9 identities migrate into canonical stack IDs and runtime-compatible building/inventory aliases",()=>{
 const state={
  inventory:{ITEM_DORONUM_NORMAL:100,ITEM_DORONUM_SPECIAL_EDITION:5},
  runtime:{itemStacks:[{runtimeID:"canonical-normal-1",itemID:"doronium_normal",quantity:100}],reservations:{r:{reservationID:"r",ownerID:"fusion",itemID:"doronium_special_edition",quantity:1,allocations:[{stackID:"canonical-normal-1",quantity:1}],status:"reserved"}}},
  buildings:[{variant:"ITEM_DORONUM_LIMITED_EDITION",output:{id:"ITEM_DORONUM_BLACK",qty:1},input:{ITEM_DORONUM_NORMAL:2}}],
  stats:{produced:{ITEM_DORONUM_NORMAL:7}}
 };
 const result=migrateDoroniumSave(state);
 assert.equal(result.migrated,true);
 assert.deepEqual(result.unmappedIDs,[]);
 assert.deepEqual(result.canonicalIDsPendingMigration,[]);
 assert.equal(state.runtime.itemStacks[0].itemID,"ITEM_DORONUM_NORMAL");
 assert.equal(state.runtime.reservations.r.itemID,"ITEM_DORONUM_SPECIAL_EDITION");
 assert.deepEqual(state.inventory,{doronium_normal:100,doronium_special_edition:5});
 assert.equal(state.buildings[0].variant,"doronium_limited_edition");
 assert.equal(state.buildings[0].output.id,"doronium_black");
 assert.equal(state.buildings[0].input.doronium_normal,2);
 assert.equal(state.stats.produced.doronium_normal,7);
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
