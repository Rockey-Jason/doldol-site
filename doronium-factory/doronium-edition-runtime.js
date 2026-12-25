export const DORONIUM_EDITION_SUPPLY_CAP = 100;

export const DORONIUM_EDITION_POLICIES = Object.freeze({
  doronium_special_edition:Object.freeze({
    editionType:"special",
    itemID:"doronium_special_edition",
    serialPrefix:"SED",
    unlockFlag:"specialEditionBatchUnlocked",
    requiredResearchID:"variant",
    cap:DORONIUM_EDITION_SUPPLY_CAP
  }),
  doronium_limited_edition:Object.freeze({
    editionType:"limited",
    itemID:"doronium_limited_edition",
    serialPrefix:"LED",
    unlockFlag:"limitedEditionContractCompleted",
    lineRepairFlag:"limitedEditionLineRepaired",
    requiredResearchID:"fusion",
    cap:DORONIUM_EDITION_SUPPLY_CAP
  })
});

function positiveInteger(value){
  const number=Number(value);
  return Number.isSafeInteger(number)&&number>0?number:0;
}
function nonNegativeInteger(value){
  const number=Number(value);
  return Number.isSafeInteger(number)&&number>=0?number:0;
}
function policyForRecipe(recipe){
  if(!recipe||typeof recipe!=="object")return null;
  const output=String(recipe.output||"");
  return DORONIUM_EDITION_POLICIES[output]||null;
}

export function normalizeDoroniumEditionProductionState(campaign={},stats={}){
  const target=campaign&&typeof campaign==="object"?campaign:{};
  target.specialEditionBatchUnlocked=target.specialEditionBatchUnlocked===true;
  target.limitedEditionLineRepaired=target.limitedEditionLineRepaired===true;
  target.limitedEditionContractCompleted=target.limitedEditionContractCompleted===true;
  target.editionSerialLedger=Array.isArray(target.editionSerialLedger)?target.editionSerialLedger:[];
  if(target.editionSerialLedger.length>300)target.editionSerialLedger=target.editionSerialLedger.slice(-300);
  target.editionSerialCounters=target.editionSerialCounters&&typeof target.editionSerialCounters==="object"?target.editionSerialCounters:{};
  for(const policy of Object.values(DORONIUM_EDITION_POLICIES)){
    const ledgerMax=target.editionSerialLedger
      .filter(entry=>entry?.itemID===policy.itemID&&entry?.editionType===policy.editionType)
      .reduce((max,entry)=>Math.max(max,nonNegativeInteger(entry.ordinal)),0);
    target.editionSerialCounters[policy.itemID]=Math.max(
      nonNegativeInteger(target.editionSerialCounters[policy.itemID]),
      nonNegativeInteger(stats?.produced?.[policy.itemID]),
      ledgerMax
    );
  }
  return target;
}

export function isDoroniumEditionSerialAvailable(state,metadata){
  if(!state||typeof state!=="object"||!metadata||typeof metadata!=="object")return false;
  const policy=DORONIUM_EDITION_POLICIES[metadata.itemID];
  if(!policy||metadata.editionType!==policy.editionType)return false;
  const campaign=normalizeDoroniumEditionProductionState(state.campaign,state.stats);
  const previous=nonNegativeInteger(campaign.editionSerialCounters[policy.itemID]);
  return metadata.ordinal===previous+1&&metadata.ordinal<=policy.cap&&
    !campaign.editionSerialLedger.some(entry=>entry?.serialNumber===metadata.serialNumber);
}

/** Return whether a new edition job may reserve inputs and start processing. */
export function checkDoroniumEditionProduction({
  recipe,
  state,
  buildings=[],
  recipeFor=()=>null,
  buildingUID=null
}={}){
  const policy=policyForRecipe(recipe);
  if(!policy)return {ok:true,editionType:null};
  const campaign=state?.campaign&&typeof state.campaign==="object"?state.campaign:{};
  const research=Array.isArray(state?.research)?state.research:[];
  if(!research.includes(policy.requiredResearchID)){
    return {ok:false,reason:"EDITION_RESEARCH_REQUIRED",policy};
  }
  if(policy.lineRepairFlag&&!campaign[policy.lineRepairFlag]){
    return {ok:false,reason:"EDITION_LINE_NOT_REPAIRED",policy};
  }
  if(campaign[policy.unlockFlag]!==true){
    return {ok:false,reason:"EDITION_CONTRACT_REQUIRED",policy};
  }
  const produced=nonNegativeInteger(state?.stats?.produced?.[policy.itemID]);
  const activeJobs=(Array.isArray(buildings)?buildings:[]).filter(building=>{
    if(!building||building.activeMeta==null||String(building.uid||building.type)===String(buildingUID||""))return false;
    const activeRecipe=recipeFor(building);
    return activeRecipe?.output===policy.itemID;
  }).length;
  const quantity=positiveInteger(recipe.qty??1);
  if(!quantity||produced+activeJobs+quantity>policy.cap){
    return {ok:false,reason:"EDITION_SUPPLY_CAP",policy,produced,activeJobs,quantity,remaining:Math.max(0,policy.cap-produced-activeJobs)};
  }
  return {ok:true,policy,produced,activeJobs,quantity,remaining:policy.cap-produced-activeJobs};
}

export function createDoroniumEditionProductionMetadata({
  itemID,
  ordinal,
  producerID,
  recipeID,
  tick,
  gameSeconds
}={}){
  const policy=DORONIUM_EDITION_POLICIES[String(itemID||"")];
  const index=positiveInteger(ordinal);
  if(!policy||!index||index>policy.cap)return null;
  const serialNumber=policy.serialPrefix+"-"+String(index).padStart(5,"0");
  return Object.freeze({
    schemaVersion:1,
    editionType:policy.editionType,
    itemID:policy.itemID,
    serialNumber,
    ordinal:index,
    producerID:String(producerID||"unknown"),
    recipeID:String(recipeID||"unknown"),
    producedTick:nonNegativeInteger(tick),
    producedGameSeconds:Math.max(0,Number(gameSeconds)||0),
    contractID:policy.editionType==="special"?"special-edition-security":"limited-edition-batch"
  });
}

/** Commit a serial only after the output buffer accepts the product. */
export function commitDoroniumEditionSerial(state,metadata){
  if(!state||typeof state!=="object"||!metadata||typeof metadata!=="object")return {ok:false,reason:"INVALID_METADATA"};
  const policy=DORONIUM_EDITION_POLICIES[metadata.itemID];
  if(!policy||metadata.editionType!==policy.editionType||metadata.ordinal<1||metadata.ordinal>policy.cap||
    String(metadata.serialNumber)!==policy.serialPrefix+"-"+String(metadata.ordinal).padStart(5,"0"))return {ok:false,reason:"INVALID_SERIAL"};
  state.campaign=state.campaign&&typeof state.campaign==="object"?state.campaign:{};
  state.campaign.editionSerialLedger=Array.isArray(state.campaign.editionSerialLedger)?state.campaign.editionSerialLedger:[];
  state.campaign.editionSerialCounters=state.campaign.editionSerialCounters&&typeof state.campaign.editionSerialCounters==="object"?state.campaign.editionSerialCounters:{};
  if(state.campaign.editionSerialLedger.some(entry=>entry?.serialNumber===metadata.serialNumber))return {ok:false,reason:"DUPLICATE_SERIAL"};
  const previous=nonNegativeInteger(state.campaign.editionSerialCounters[policy.itemID]);
  if(metadata.ordinal!==previous+1)return {ok:false,reason:"SERIAL_SEQUENCE_MISMATCH",expected:previous+1,actual:metadata.ordinal};
  state.campaign.editionSerialLedger.push({...metadata});
  if(state.campaign.editionSerialLedger.length>300)state.campaign.editionSerialLedger=state.campaign.editionSerialLedger.slice(-300);
  state.campaign.editionSerialCounters[policy.itemID]=metadata.ordinal;
  return {ok:true,serialNumber:metadata.serialNumber};
}

export function validateDoroniumEditionProductionState(state){
  const errors=[];
  const campaign=state?.campaign&&typeof state.campaign==="object"?state.campaign:{};
  const ledger=Array.isArray(campaign.editionSerialLedger)?campaign.editionSerialLedger:[];
  const serials=new Set();
  const counts=new Map();
  for(const entry of ledger){
    const policy=DORONIUM_EDITION_POLICIES[entry?.itemID];
    if(!policy){errors.push("unknown-edition-item:"+String(entry?.itemID));continue}
    if(entry.editionType!==policy.editionType)errors.push("edition-type-mismatch:"+entry.itemID);
    if(typeof entry.serialNumber!=="string"||!entry.serialNumber.startsWith(policy.serialPrefix+"-"))errors.push("invalid-edition-serial:"+entry.itemID);
    if(serials.has(entry.serialNumber))errors.push("duplicate-edition-serial:"+entry.serialNumber);
    serials.add(entry.serialNumber);
    counts.set(entry.itemID,(counts.get(entry.itemID)||0)+1);
  }
  for(const policy of Object.values(DORONIUM_EDITION_POLICIES)){
    const counter=nonNegativeInteger(campaign.editionSerialCounters?.[policy.itemID]);
    const count=counts.get(policy.itemID)||0;
    const produced=nonNegativeInteger(state?.stats?.produced?.[policy.itemID]);
    if(counter<count)errors.push("edition-counter-behind-ledger:"+policy.itemID);
    if(counter>policy.cap)errors.push("edition-counter-over-cap:"+policy.itemID);
    if(produced>policy.cap)errors.push("edition-produced-over-cap:"+policy.itemID);
  }
  return {valid:errors.length===0,errors,serialCount:ledger.length,uniqueSerialCount:serials.size};
}
