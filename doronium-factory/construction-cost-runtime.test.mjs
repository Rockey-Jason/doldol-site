import test from "node:test";
import assert from "node:assert/strict";
import {quoteConstructionMaterials} from "./construction-cost-runtime.js";

test("without Buffer Engineer, construction material counts and carry remain unchanged",()=>{
 const carry={wood:-.25,stone:-.5};
 const result=quoteConstructionMaterials({wood:6,stone:3},carry,1);
 assert.deepEqual(result.materials,{wood:6,stone:3});
 assert.deepEqual(result.nextCarry,carry);
});

test("Buffer Engineer applies an exact cumulative 5% discount to whole material stacks",()=>{
 let carry={},wood=0,stone=0;
 for(let index=0;index<20;index++){
  const result=quoteConstructionMaterials({wood:6,stone:3},carry,.95);
  carry=result.nextCarry;wood+=result.materials.wood;stone+=result.materials.stone;
 }
 assert.equal(wood,114);
 assert.equal(stone,57);
 assert.ok(Math.abs(carry.wood)<1e-8);
 assert.ok(Math.abs(carry.stone)<1e-8);
});

test("fractional discounts carry forward instead of granting excessive early reductions",()=>{
 let carry={};
 const first=quoteConstructionMaterials({wood:1},carry,.95);
 carry=first.nextCarry;
 assert.equal(first.materials.wood,1);
 assert.ok(Math.abs(carry.wood+.05)<1e-8);
 const second=quoteConstructionMaterials({wood:1},carry,.95);
 assert.equal(second.materials.wood,1);
 assert.ok(Math.abs(second.nextCarry.wood+.1)<1e-8);
});

test("warehouse and storage material categories can be quoted without changing currency costs",()=>{
 let carry={};let totalWood=0,totalIron=0;
 for(let index=0;index<20;index++){
  const quote=quoteConstructionMaterials({wood:12,ironPlate:5},carry,.95);
  carry=quote.nextCarry;totalWood+=quote.materials.wood;totalIron+=quote.materials.ironPlate;
 }
 assert.equal(totalWood,228);
 assert.equal(totalIron,95);
});

test("invalid fractional or negative base material definitions are rejected",()=>{
 assert.throws(()=>quoteConstructionMaterials({wood:1.5},{},.95),/safe integers/);
 assert.throws(()=>quoteConstructionMaterials({wood:-1},{},.95),/safe integers/);
});
