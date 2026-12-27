import test from "node:test";
import assert from "node:assert/strict";
import { ensurePalletRecord, canLoadPalletStack, pushPalletStack, popPalletTopStack, validatePalletRecord, PALLET_MAX_STACKS, PALLET_MAX_UNITS } from "./pallet-runtime.js";

test("pallet creation is persistent and idempotent per building", () => {
 const state={tick:4,buildings:[]},building={uid:"PALLET-B1",palletContents:[]};
 const a=ensurePalletRecord(state,building),b=ensurePalletRecord(state,building);
 assert.equal(a.id,"PAL-PALLET-B1");
 assert.equal(a,b);
 assert.equal(state.pallets.length,1);
});

test("pallet accepts physical cargo stacks and preserves item lineage and package stage", () => {
 const pallet={id:"PAL-1",buildingID:"B1",stacks:[]};
 const result=pushPalletStack(pallet,{stackID:"CRATE-STACK-1",itemID:"pack2_doronium_blue",quantity:10,quality:96,purity:95,synthetic:false,packaging:{stage:2,barcode:"DF-1"},sourceStackIDs:["ORIGIN-1"]},12);
 assert.equal(result.ok,true);
 assert.equal(result.stack.packageStage,2);
 assert.deepEqual(result.stack.sourceStackIDs,["ORIGIN-1"]);
 assert.equal(validatePalletRecord(pallet).valid,true);
});

test("pallet enforces stack and total capacity without partial writes", () => {
 const pallet={id:"PAL-2",buildingID:"B2",stacks:Array.from({length:PALLET_MAX_STACKS},(_,i)=>({stackID:"S"+i,itemID:"ironPlate",quantity:1}))};
 const before=structuredClone(pallet);
 assert.equal(canLoadPalletStack(pallet,{stackID:"EXTRA",itemID:"wire",quantity:1}).reason,"PALLET_STACK_LIMIT");
 assert.deepEqual(pallet,before);
 const full={id:"PAL-3",buildingID:"B3",stacks:[{stackID:"FULL",itemID:"ironPlate",quantity:PALLET_MAX_UNITS}]};
 assert.equal(pushPalletStack(full,{stackID:"OVER",itemID:"wire",quantity:1}).reason,"PALLET_CAPACITY");
 assert.equal(full.stacks[0].quantity,PALLET_MAX_UNITS);
});

test("pallet unload is LIFO and returns complete stack metadata", () => {
 const pallet={id:"PAL-4",buildingID:"B4",stacks:[]};
 pushPalletStack(pallet,{stackID:"FIRST",itemID:"ironPlate",quantity:3,quality:90,purity:91,synthetic:false});
 pushPalletStack(pallet,{stackID:"SECOND",itemID:"wire",quantity:5,quality:95,purity:94,synthetic:true});
 const top=popPalletTopStack(pallet);
 assert.equal(top.stack.stackID,"SECOND");
 assert.equal(top.stack.synthetic,true);
 assert.equal(pallet.stacks.length,1);
 assert.equal(validatePalletRecord(pallet).valid,true);
});

test("future pallet save schema is rejected without overwriting its contents", () => {
 const state={pallets:[{id:"PAL-FUTURE",buildingID:"B5",schemaVersion:2,stacks:[{stackID:"FUTURE-1",itemID:"ironPlate",quantity:2}],future:{keep:true}}]};
 const before=structuredClone(state);
 assert.throws(()=>ensurePalletRecord(state,{uid:"B5"}),/PALLET_SCHEMA_NEWER_THAN_RUNTIME/);
 assert.deepEqual(state,before);
});
