import test from "node:test";
import assert from "node:assert/strict";
import { captureFactoryBlueprint, validateFactoryBlueprint, planFactoryBlueprintPlacement, BLUEPRINT_MAX_BUILDINGS } from "./blueprint-runtime.js";

test("blueprint capture stores relative coordinates and machine configuration",()=>{
 const result=captureFactoryBlueprint({
  id:"BP-1",name:"Starter line",tick:44,floor:0,
  buildings:[
   {uid:"B-1",type:"smelter",x:20,y:30,floor:0,dir:2,recipeId:"iron-plate",autoFeed:false},
   {uid:"B-2",type:"belt",x:21,y:30,floor:0,dir:1,conveyorSpeed:2.5},
   {uid:"B-3",type:"warehouse",x:22,y:31,floor:0,dir:3}
  ]
 });
 assert.equal(result.ok,true);
 assert.equal(result.blueprint.width,3);
 assert.equal(result.blueprint.height,2);
 assert.deepEqual(result.blueprint.entries[0],{type:"smelter",x:0,y:0,settings:{dir:2,recipeId:"iron-plate",autoFeed:false}});
 assert.equal(validateFactoryBlueprint(result.blueprint).valid,true);
});

test("capture ignores other floors and rejects empty or over-sized layouts",()=>{
 const empty=captureFactoryBlueprint({id:"EMPTY",buildings:[{uid:"B",type:"smelter",x:1,y:1,floor:1}],floor:0});
 assert.equal(empty.reason,"NO_BUILDINGS_ON_SELECTED_FLOOR");
 const oversized=captureFactoryBlueprint({id:"BIG",floor:0,buildings:Array.from({length:BLUEPRINT_MAX_BUILDINGS+1},(_,i)=>({uid:"B"+i,type:"belt",x:i,y:0,floor:0}))});
 assert.equal(oversized.reason,"BLUEPRINT_TOO_LARGE");
});

test("placement plans are relative, bounded, and check every cell before any mutation",()=>{
 const blueprint=captureFactoryBlueprint({id:"BP-2",buildings:[
  {uid:"A",type:"smelter",x:10,y:10,floor:0},
  {uid:"B",type:"belt",x:11,y:10,floor:0}
 ]}).blueprint;
 const plan=planFactoryBlueprintPlacement({
  blueprint,originX:40,originY:50,floor:0,existingBuildings:[],
  bounds:{minX:0,minY:0,maxX:100,maxY:100},
  canPlaceCell:()=>true
 });
 assert.equal(plan.ok,true);
 assert.deepEqual(plan.placements.map(row=>[row.type,row.x,row.y]),[["smelter",40,50],["belt",41,50]]);
 const blocked=planFactoryBlueprintPlacement({
  blueprint,originX:40,originY:50,floor:0,existingBuildings:[{type:"storage",x:41,y:50,floor:0}],
  bounds:{minX:0,minY:0,maxX:100,maxY:100},canPlaceCell:()=>true
 });
 assert.equal(blocked.ok,false);
 assert.ok(blocked.errors.some(error=>error.startsWith("CELL_OCCUPIED")));
});

test("placement rejects an entire blueprint when one cell violates the estate rules",()=>{
 const blueprint=captureFactoryBlueprint({id:"BP-3",buildings:[
  {uid:"A",type:"smelter",x:0,y:0,floor:0},
  {uid:"B",type:"belt",x:1,y:0,floor:0}
 ]}).blueprint;
 const result=planFactoryBlueprintPlacement({
  blueprint,originX:4,originY:5,floor:0,bounds:{minX:0,minY:0,maxX:20,maxY:20},
  canPlaceCell:(entry,pos)=>entry.type!=="belt"
 });
 assert.equal(result.ok,false);
 assert.equal(result.placements,undefined);
 assert.deepEqual(result.errors,["CELL_NOT_BUILDABLE:belt:5:5"]);
});

test("unknown future blueprint schema remains untouched and fails closed",()=>{
 const blueprint={schemaVersion:2,id:"FUTURE",width:1,height:1,entries:[{type:"smelter",x:0,y:0}],future:{retain:true}};
 const before=structuredClone(blueprint);
 const result=validateFactoryBlueprint(blueprint);
 assert.equal(result.valid,false);
 assert.ok(result.errors.includes("BLUEPRINT_SCHEMA_NEWER_THAN_RUNTIME"));
 assert.deepEqual(blueprint,before);
});
