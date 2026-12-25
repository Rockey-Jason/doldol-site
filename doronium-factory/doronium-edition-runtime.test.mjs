import test from "node:test";
import assert from "node:assert/strict";
import {
  DORONIUM_EDITION_SUPPLY_CAP,
  checkDoroniumEditionProduction,
  createDoroniumEditionProductionMetadata,
  commitDoroniumEditionSerial,
  validateDoroniumEditionProductionState
} from "./doronium-edition-runtime.js";

const specialRecipe={id:"special_edition",output:"doronium_special_edition",qty:1};
const limitedRecipe={id:"limited_edition",output:"doronium_limited_edition",qty:1};
const readyState=()=>({
  research:["variant","fusion"],
  campaign:{
    specialEditionBatchUnlocked:true,
    limitedEditionLineRepaired:true,
    limitedEditionContractCompleted:true,
    editionSerialLedger:[],
    editionSerialCounters:{}
  },
  stats:{produced:{}}
});

test("special edition requires the batch research and security contract before inputs can be consumed",()=>{
  const state=readyState();
  state.campaign.specialEditionBatchUnlocked=false;
  assert.equal(checkDoroniumEditionProduction({recipe:specialRecipe,state}).reason,"EDITION_CONTRACT_REQUIRED");
  state.research=[];
  assert.equal(checkDoroniumEditionProduction({recipe:specialRecipe,state}).reason,"EDITION_RESEARCH_REQUIRED");
});

test("limited edition requires a repaired legacy line and a completed contract",()=>{
  const state=readyState();
  state.campaign.limitedEditionLineRepaired=false;
  assert.equal(checkDoroniumEditionProduction({recipe:limitedRecipe,state}).reason,"EDITION_LINE_NOT_REPAIRED");
  state.campaign.limitedEditionLineRepaired=true;
  state.campaign.limitedEditionContractCompleted=false;
  assert.equal(checkDoroniumEditionProduction({recipe:limitedRecipe,state}).reason,"EDITION_CONTRACT_REQUIRED");
});

test("one hundred edition units can be produced but the 101st cannot start",()=>{
  const state=readyState();
  state.stats.produced.doronium_special_edition=99;
  assert.equal(checkDoroniumEditionProduction({recipe:specialRecipe,state}).ok,true);
  state.stats.produced.doronium_special_edition=100;
  assert.equal(checkDoroniumEditionProduction({recipe:specialRecipe,state}).reason,"EDITION_SUPPLY_CAP");
  assert.equal(DORONIUM_EDITION_SUPPLY_CAP,100);
});

test("active edition jobs reserve remaining save supply before other machines start",()=>{
  const state=readyState();
  state.stats.produced.doronium_limited_edition=99;
  const building={uid:"legacy-line-1",activeMeta:{quality:98,purity:98,synthetic:false}};
  const recipeFor=()=>limitedRecipe;
  const blocked=checkDoroniumEditionProduction({recipe:limitedRecipe,state,buildings:[building],recipeFor,buildingUID:"legacy-line-2"});
  assert.equal(blocked.reason,"EDITION_SUPPLY_CAP");
  const own=checkDoroniumEditionProduction({recipe:limitedRecipe,state,buildings:[building],recipeFor,buildingUID:"legacy-line-1"});
  assert.equal(own.ok,true);
});

test("edition serials are assigned once and persist as a tamper-evident sequence",()=>{
  const state=readyState();
  const first=createDoroniumEditionProductionMetadata({itemID:"doronium_special_edition",ordinal:1,producerID:"shape-converter-1",recipeID:"special_edition",tick:100,gameSeconds:10});
  assert.equal(first.serialNumber,"SED-00001");
  assert.deepEqual(commitDoroniumEditionSerial(state,first),{ok:true,serialNumber:"SED-00001"});
  assert.equal(commitDoroniumEditionSerial(state,first).reason,"DUPLICATE_SERIAL");
  const second=createDoroniumEditionProductionMetadata({itemID:"doronium_limited_edition",ordinal:1,producerID:"legacy-line-1",recipeID:"limited_edition",tick:110,gameSeconds:11});
  assert.equal(commitDoroniumEditionSerial(state,second).ok,true);
  state.stats.produced.doronium_special_edition=1;
  state.stats.produced.doronium_limited_edition=1;
  assert.equal(validateDoroniumEditionProductionState(state).valid,true);
  state.campaign.editionSerialCounters.doronium_special_edition=0;
  assert.equal(validateDoroniumEditionProductionState(state).valid,false);
});
