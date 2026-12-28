import test from "node:test";
import assert from "node:assert/strict";
import {createRuntimeState, addItemStack, availableItemCount, stackTotals, validateRuntimeState} from "./simulation-core.js";
import {reserveFusionInputs, validateFusionReservations, releaseFusionInputs, commitFusionInputs, inspectFusionInputAvailability, FUSION_INPUT_COUNT} from "./fusion-runtime.js";
import {reserveItemBatch} from "./simulation-core.js";

const IDS = [
  "doronium_normal","doronium_blue","doronium_red","doronium_iron","doronium_orange",
  "doronium_thermal","doronium_cold","doronium_black","doronium_clear","doronium_special",
  "doronium_limited","doronium_crystal","doronium_resonant","doronium_prismatic","doronium_void"
];

function makeState() {
  const state = {runtime:createRuntimeState(),inventory:{},meta:{},tick:12};
  for (const id of IDS) addItemStack(state,id,105,{quality:96,purity:94,synthetic:false});
  return state;
}

test("fusion manifest rejects missing, duplicate and malformed variant IDs",()=>{
  const state=makeState();
  assert.equal(reserveFusionInputs(state,IDS.slice(0,14)).reason,"INVALID_INPUT_MANIFEST");
  assert.equal(reserveFusionInputs(state,[...IDS.slice(0,14),IDS[0]]).reason,"INVALID_INPUT_MANIFEST");
  assert.equal(Object.keys(state.runtime.reservations).length,0);
});

test("fusion preflight combines eligible inventory and warehouse stock while excluding reserved inventory",()=>{
  const state=makeState();
  const firstStack=state.runtime.itemStacks.find(stack=>stack.itemID===IDS[0]);
  const reservations=reserveItemBatch(state,{[IDS[0]]:50},"other-machine");
  assert.ok(reservations && reservations.length===1);
  state.buildings=[{uid:"WH-A",type:"storage"},{uid:"WH-B",type:"warehouse"}];
  state.warehouseStorage={
    schemaVersion:1,nextStackId:2,
    warehouses:{
      "WH-B":{warehouseID:"WH-B",buildingType:"warehouse",capacity:5000,stacks:[{
        stackID:"WH-B-1",itemID:IDS[0],quantity:50,quality:96,purity:94,synthetic:false,sourceStackIDs:["ORIGIN-WH-B"]
      }]},
      "WH-A":{warehouseID:"WH-A",buildingType:"storage",capacity:5000,stacks:[{
        stackID:"WH-A-1",itemID:IDS[0],quantity:10,quality:96,purity:94,synthetic:false,sourceStackIDs:["ORIGIN-WH-A"]
      }]}
    }
  };
  const audit=inspectFusionInputAvailability(state,IDS);
  assert.equal(audit.validManifest,true);
  assert.equal(audit.rows[0].inventoryAvailable,55);
  assert.equal(audit.rows[0].warehouseAvailable,60);
  assert.equal(audit.rows[0].eligibleQuantity,115);
  assert.equal(audit.rows[0].inventoryEligibleQuantity,55);
  assert.equal(audit.rows[0].warehouseEligibleQuantity,60);
  assert.equal(audit.rows[0].ready,true);
  assert.deepEqual(audit.rows[0].warehouseIDs,["WH-A","WH-B"]);
  assert.equal(audit.ready,true);
  assert.equal(state.runtime.reservations[reservations[0]].status,"reserved");
  assert.ok(firstStack.quantity===105,"Preflight must not mutate the source inventory stack");
});

test("fusion preflight rejects ineligible warehouse and inventory quantities with exact reasons",()=>{
  const state=makeState();
  const itemID=IDS[0];
  state.runtime.itemStacks=state.runtime.itemStacks.map(stack=>stack.itemID===itemID
    ? {...stack,quantity:90,quality:96,purity:95,synthetic:false}
    : stack);
  state.buildings=[{uid:"WH-LOW-Q",type:"storage"},{uid:"WH-SYN",type:"warehouse"}];
  state.warehouseStorage={
    schemaVersion:1,nextStackId:3,
    warehouses:{
      "WH-LOW-Q":{warehouseID:"WH-LOW-Q",buildingType:"storage",capacity:5000,stacks:[{
        stackID:"WH-LOW-Q-1",itemID,quantity:10,quality:89,purity:99,synthetic:false
      }]},
      "WH-SYN":{warehouseID:"WH-SYN",buildingType:"warehouse",capacity:5000,stacks:[{
        stackID:"WH-SYN-2",itemID,quantity:10,quality:99,purity:99,synthetic:true
      }]}
    }
  };
  const audit=inspectFusionInputAvailability(state,IDS);
  assert.equal(audit.rows[0].totalAvailable,110);
  assert.equal(audit.rows[0].eligibleQuantity,90);
  assert.equal(audit.rows[0].lowQualityQuantity,10);
  assert.equal(audit.rows[0].syntheticQuantity,10);
  assert.equal(audit.rows[0].ready,false);
  assert.equal(audit.ready,false);
});

test("fusion preflight ignores orphaned warehouse records with no storage building",()=>{
  const state=makeState();
  state.buildings=[];
  state.warehouseStorage={
    schemaVersion:1,nextStackId:2,
    warehouses:{
      "orphaned-wh":{warehouseID:"orphaned-wh",buildingType:"warehouse",capacity:5000,stacks:[{
        stackID:"WH-orphaned-1",itemID:IDS[0],quantity:100,quality:99,purity:99,synthetic:false
      }]}
    }
  };
  const audit=inspectFusionInputAvailability(state,IDS);
  assert.equal(audit.rows[0].warehouseAvailable,0);
  assert.equal(audit.rows[0].eligibleQuantity,105);
  assert.equal(audit.rows[0].ready,true);
});

test("fusion preflight returns a safe unavailable report for a malformed manifest",()=>{
  const state=makeState();
  const audit=inspectFusionInputAvailability(state,IDS.slice(0,14));
  assert.equal(audit.validManifest,false);
  assert.equal(audit.ready,false);
  assert.deepEqual(audit.rows,[]);
});

test("fusion reserves exactly 100 of each variant without consuming or double-spending it",()=>{
  const state=makeState(),result=reserveFusionInputs(state,IDS);
  assert.equal(result.ok,true);
  assert.equal(result.reservationIDs.length,15);
  for(const id of IDS){
    assert.equal(availableItemCount(state,id),5);
    assert.equal(stackTotals(state)[id],105);
  }
  assert.equal(validateFusionReservations(state,IDS,result.reservationIDs),true);
  assert.equal(validateRuntimeState(state).valid,true);
  assert.equal(reserveFusionInputs(state,IDS).reason,"INSUFFICIENT_OR_RESERVED_INPUTS");
});

test("cancel or recover a fusion releases every ingredient reservation intact",()=>{
  const state=makeState(),result=reserveFusionInputs(state,IDS);
  assert.equal(result.ok,true);
  assert.equal(releaseFusionInputs(state,result.reservationIDs),15);
  assert.equal(releaseFusionInputs(state,result.reservationIDs),0);
  for(const id of IDS)assert.equal(availableItemCount(state,id),105);
  assert.equal(Object.keys(state.runtime.reservations).length,0);
  assert.equal(validateRuntimeState(state).valid,true);
});

test("successful fusion commits all 1,500 ingredients exactly once",()=>{
  const state=makeState(),result=reserveFusionInputs(state,IDS);
  assert.equal(result.ok,true);
  const committed=commitFusionInputs(state,IDS,result.reservationIDs);
  assert.equal(committed.ok,true);
  assert.equal(committed.total,15*FUSION_INPUT_COUNT);
  for(const id of IDS){
    assert.equal(availableItemCount(state,id),5);
    assert.equal(stackTotals(state)[id],5);
  }
  assert.equal(commitFusionInputs(state,IDS,result.reservationIDs).ok,false);
  assert.equal(validateRuntimeState(state).valid,true);
});

test("fusion reserves eligible natural stacks before earlier ineligible stacks",()=>{
  const state=makeState(),itemID=IDS[0];
  addItemStack(state,itemID,10,{quality:89,purity:96,synthetic:false});
  const eligible=state.runtime.itemStacks.find(stack=>stack.itemID===itemID&&stack.quality===96);
  const ineligible=state.runtime.itemStacks.find(stack=>stack.itemID===itemID&&stack.quality===89);
  state.runtime.itemStacks=[ineligible,...state.runtime.itemStacks.filter(stack=>stack!==ineligible)];
  const result=reserveFusionInputs(state,IDS);
  assert.equal(result.ok,true);
  assert.equal(validateFusionReservations(state,IDS,result.reservationIDs),true);
  const reservation=Object.values(state.runtime.reservations).find(row=>row.itemID===itemID);
  assert.ok(reservation.allocations.every(row=>row.stackID===eligible.runtimeID),
    "The reservation must allocate only from qualifying quality/purity/provenance stacks");
  assert.equal(availableItemCount(state,itemID),15);
});

test("a low-quality, low-purity or synthetic stack is rejected and reservations roll back",()=>{
  for(const badMeta of [{quality:89,purity:99},{quality:99,purity:89},{quality:99,purity:99,synthetic:true}]){
    const state=makeState();
    state.runtime.itemStacks=state.runtime.itemStacks.filter(stack=>stack.itemID!=="doronium_void");
    addItemStack(state,"doronium_void",105,{quality:96,purity:95,synthetic:false});
    const target=state.runtime.itemStacks.find(stack=>stack.itemID==="doronium_void");
    Object.assign(target,badMeta);
    const result=reserveFusionInputs(state,IDS);
    assert.equal(result.reason,"INPUT_QUALITY_OR_PROVENANCE_REJECTED");
    assert.equal(Object.keys(state.runtime.reservations).length,0);
    assert.equal(availableItemCount(state,"doronium_void"),105);
  }
});

test("tampered reservation cannot partially consume the fusion manifest",()=>{
  const state=makeState(),result=reserveFusionInputs(state,IDS);
  assert.equal(result.ok,true);
  const record=state.runtime.reservations[result.reservationIDs[14]];
  record.quantity=99;
  const committed=commitFusionInputs(state,IDS,result.reservationIDs);
  assert.equal(committed.ok,false);
  for(const id of IDS)assert.equal(stackTotals(state)[id],105);
  assert.equal(validateRuntimeState(state).valid,false);
});
