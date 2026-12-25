import { DORONIUM_CANONICAL_IDS, DORONIUM_RUNTIME_IDS, DORONIUM_SPEC_CANONICAL_IDS, DORONIUM_SAVE_ALIASES, LEGACY_DORONIUM_ARCHIVE_IDS, getCanonicalDoroniumID, normalizeDoroniumRuntimeID, toStorageItemID } from "./doronium-manifest.js?v=3";
/* Deterministic factory runtime helpers. All power is kW; battery charge is kJ. */
export const POWER_NETWORK_RANGE_M = 14;
export const POWER_DIRECT_RANGE_M = 9;
export const CONVEYOR_STEP_SECONDS = 0.75;
export const MIN_POWER_RATIO = 0.8;

export const CANONICAL_DORONIUM_IDS = DORONIUM_CANONICAL_IDS;
export const CANONICAL_RUNTIME_DORONIUM_IDS = DORONIUM_RUNTIME_IDS;
export { DORONIUM_SPEC_CANONICAL_IDS, DORONIUM_SAVE_ALIASES, LEGACY_DORONIUM_ARCHIVE_IDS };
const CANONICAL_DORONIUM_ID_SET=new Set(CANONICAL_DORONIUM_IDS);
const LEGACY_DORONIUM_ALIAS_SET=new Set(Object.keys(DORONIUM_SAVE_ALIASES));

function collectDoroniumSaveIDs(state){
  const ids=new Set();
  const check=id=>{if(typeof id==="string"&&(/^(?:doronium_[a-z0-9_-]+|ITEM_DORONUM_[A-Z0-9_]+)$/).test(id))ids.add(id)};
  const checkKeys=map=>{if(map&&typeof map==="object"&&!Array.isArray(map))for(const id of Object.keys(map))check(id)};
  if(!state||typeof state!=="object")return ids;
  for(const stack of state.runtime?.itemStacks||[])check(stack?.itemID);
  for(const reservation of Object.values(state.runtime?.reservations||{}))check(reservation?.itemID);
  for(const map of [state.inventory,state.meta,state.stats?.produced,state.stats?.gathered])checkKeys(map);
  for(const building of state.buildings||[]){
    if(!building||typeof building!=="object")continue;
    for(const field of ["variant","copyItemId","filterItemId","lastShipment","fluidType"])check(building[field]);
    for(const field of ["input","inputMeta","inputStackIDs"])checkKeys(building[field]);
    check(building.output?.id);
    for(const output of Array.isArray(building.outputQueue)?building.outputQueue:[])check(output?.id);
  }
  for(const buffer of Object.values(state.mineElevatorBuffers||{}))checkKeys(buffer);
  return ids;
}
export function findUnmappedDoroniumSaveIDs(state){
  const known=new Set([...CANONICAL_DORONIUM_IDS,...DORONIUM_RUNTIME_IDS,...DORONIUM_SPEC_CANONICAL_IDS,...Object.keys(DORONIUM_SAVE_ALIASES),...LEGACY_DORONIUM_ARCHIVE_IDS]);
  return [...collectDoroniumSaveIDs(state)].filter(id=>!known.has(id)).sort();
}
export function findPreservedLegacyDoroniumSaveIDs(state){
  const archive=new Set(LEGACY_DORONIUM_ARCHIVE_IDS);
  return [...collectDoroniumSaveIDs(state)].filter(id=>archive.has(id)).sort();
}
export function findCanonicalDoroniumIDsPendingMigration(state){
  const pending=new Set();
  for(const stack of state?.runtime?.itemStacks||[]){
    const id=String(stack?.itemID||"");
    if(getCanonicalDoroniumID(id)&&!DORONIUM_SPEC_CANONICAL_IDS.includes(id))pending.add(id);
  }
  for(const reservation of Object.values(state?.runtime?.reservations||{})){
    const id=String(reservation?.itemID||"");
    if(getCanonicalDoroniumID(id)&&!DORONIUM_SPEC_CANONICAL_IDS.includes(id))pending.add(id);
  }
  return [...pending].sort();
}

export const FUSION_STAGES = Object.freeze([
  {id:"material-analysis",name:"물질·공명 분석",temp:500,pressure:100,power:500,time:20},
  {id:"energy-separation",name:"에너지 분리",temp:1200,pressure:500,power:1000,time:25},
  {id:"equilibrium",name:"분자 평형",temp:1800,pressure:1000,power:1500,time:30},
  {id:"high-pressure-compression",name:"초고압 압축",temp:2500,pressure:5000,power:2500,time:35},
  {id:"fusion",name:"결정 융합",temp:3500,pressure:10000,power:3500,time:40},
  {id:"nucleus-formation",name:"결정 핵 형성",temp:4500,pressure:15000,power:4500,time:50},
  {id:"infinite-crystallization",name:"인피니티 결정화",temp:5000,pressure:20000,power:5000,time:60}
].map(Object.freeze));

const clamp=(n,min,max)=>Math.max(min,Math.min(max,Number.isFinite(Number(n))?Number(n):0));
const distance=(a,b)=>Math.hypot((Number(a.x)||0)-(Number(b.x)||0),(Number(a.y)||0)-(Number(b.y)||0));

function mergeLegacyDoroniumMapKeys(map,mode="sum"){
  if(!map||typeof map!=="object"||Array.isArray(map))return false;
  let changed=false;
  for(const [oldID,oldValue] of Object.entries({...map})){
    const normalized=normalizeDoroniumRuntimeID(oldID);
    if(normalized===oldID)continue;
    const newValue=map[normalized];
    if(mode==="sum")map[normalized]=(Number(newValue)||0)+(Number(oldValue)||0);
    else if(mode==="arrays")map[normalized]=[...(Array.isArray(newValue)?newValue:[]),...(Array.isArray(oldValue)?oldValue:[])];
    else if(!(normalized in map))map[normalized]=oldValue;
    delete map[oldID];changed=true;
  }
  return changed;
}
function mergeElevatorDoroniumBuffer(buffer){
  if(!buffer||typeof buffer!=="object")return false;
  let changed=false;
  for(const [oldID,oldValue] of Object.entries({...buffer})){
    const normalized=normalizeDoroniumRuntimeID(oldID);
    if(normalized===oldID||!oldValue||typeof oldValue!=="object")continue;
    const current=buffer[normalized];
    if(current&&typeof current==="object"){
      const oldQty=Math.max(0,Number(oldValue.quantity)||0),newQty=Math.max(0,Number(current.quantity)||0),total=oldQty+newQty;
      current.quality=total?(Number(current.quality??90)*newQty+Number(oldValue.quality??90)*oldQty)/total:90;
      current.purity=total?(Number(current.purity??90)*newQty+Number(oldValue.purity??90)*oldQty)/total:90;
      current.quantity=total;current.synthetic=!!(current.synthetic||oldValue.synthetic);
    }else buffer[normalized]=oldValue;
    delete buffer[oldID];changed=true;
  }
  return changed;
}
export function migrateDoroniumSave(state){
  if(!state||typeof state!=="object")return {migrated:false,unmappedIDs:[],preservedLegacyIDs:[],canonicalIDsPendingMigration:[]};
  let migrated=false;
  const runtime=state.runtime;
  // ItemStack and reservation records are authoritative: migrate them to the
  // exact B9 ITEM_DORONUM_* IDs, never merely to a display/runtime alias.
  for(const stack of runtime?.itemStacks||[]){
    const id=toStorageItemID(stack?.itemID);
    if(id!==stack?.itemID){stack.itemID=id;migrated=true}
  }
  for(const reservation of Object.values(runtime?.reservations||{})){
    if(!reservation||typeof reservation!=="object")continue;
    const id=toStorageItemID(reservation.itemID);
    if(id!==reservation.itemID){reservation.itemID=id;migrated=true}
  }
  // UI/catalog maps intentionally keep the lowercase runtime IDs. This
  // preserves all existing recipes and legacy UI projections while the
  // physical item stacks carry the exact canonical identity.
  for(const map of [state.inventory,state.meta,state.stats?.produced,state.stats?.gathered]){
    const mode=map===state.meta?"first":"sum";
    if(mergeLegacyDoroniumMapKeys(map,mode))migrated=true;
  }
  for(const building of state.buildings||[]){
    if(!building||typeof building!=="object")continue;
    for(const field of ["variant","copyItemId","filterItemId","lastShipment","fluidType"]){
      if(typeof building[field]!=="string")continue;
      const normalized=normalizeDoroniumRuntimeID(building[field]);
      if(normalized!==building[field]){building[field]=normalized;migrated=true}
    }
    for(const [field,mode] of [["input","sum"],["inputMeta","first"],["inputStackIDs","arrays"]]){
      if(mergeLegacyDoroniumMapKeys(building[field],mode))migrated=true;
    }
    if(building.output&&typeof building.output==="object"&&typeof building.output.id==="string"){
      const normalized=normalizeDoroniumRuntimeID(building.output.id);
      if(normalized!==building.output.id){building.output.id=normalized;migrated=true}
    }
    for(const output of Array.isArray(building.outputQueue)?building.outputQueue:[]){
      if(!output||typeof output!=="object"||typeof output.id!=="string")continue;
      const normalized=normalizeDoroniumRuntimeID(output.id);
      if(normalized!==output.id){output.id=normalized;migrated=true}
    }
  }
  for(const buffer of Object.values(state.mineElevatorBuffers||{})){
    if(mergeElevatorDoroniumBuffer(buffer))migrated=true;
  }
  // Historic custody events are normalized too, but quantities, owners,
  // lineage and event order remain untouched.
  for(const event of runtime?.custodyLedger?.events||[]){
    if(typeof event?.itemID!=="string")continue;
    const id=toStorageItemID(event.itemID);
    if(id!==event.itemID){event.itemID=id;migrated=true}
  }
  return {
    migrated,
    unmappedIDs:findUnmappedDoroniumSaveIDs(state),
    preservedLegacyIDs:findPreservedLegacyDoroniumSaveIDs(state),
    canonicalIDsPendingMigration:findCanonicalDoroniumIDsPendingMigration(state)
  };
}
export function allocatePowerConsumers(generationKW,batterySupplyKW,consumers=[]){
  const supply=Math.max(0,Number(generationKW)||0)+Math.max(0,Number(batterySupplyKW)||0);
  const rows=consumers.map((item,index)=>({...item,uid:String(item.uid??index),loadKW:Math.max(0,Number(item.loadKW)||0),priority:Number(item.priority)||0}));
  const allocation=Object.fromEntries(rows.map(row=>[row.uid,0]));
  let remaining=supply;
  for(const priority of [...new Set(rows.filter(r=>r.loadKW>0).map(r=>r.priority))].sort((a,b)=>a-b)){
    const tier=rows.filter(r=>r.priority===priority&&r.loadKW>0),demand=tier.reduce((sum,r)=>sum+r.loadKW,0);
    if(remaining<=0||demand<=0)continue;
    const fraction=Math.min(1,remaining/demand);
    for(const row of tier)allocation[row.uid]=row.loadKW*fraction;
    remaining=Math.max(0,remaining-demand*fraction);
    if(fraction<1)break;
  }
  const requiredKW=rows.reduce((sum,r)=>sum+r.loadKW,0);
  const allocatedKW=Object.values(allocation).reduce((sum,n)=>sum+n,0);
  return {allocation,ratios:Object.fromEntries(rows.map(r=>[r.uid,r.loadKW?clamp(allocation[r.uid]/r.loadKW,0,1):1])),requiredKW,allocatedKW,unusedKW:Math.max(0,supply-allocatedKW)};
}

function priorityOf(building,definition){
  if(Number.isFinite(Number(building.powerPriority)))return Number(building.powerPriority);
  if(Number.isFinite(Number(definition.powerPriority)))return Number(definition.powerPriority);
  return ["cooling","catalog_rapid_cooler","catalog_control_computer","catalog_fan","catalog_air_conditioner","catalog_heater"].includes(building.type)?0:1;
}

/** Resolves connected local power islands, then allocates each island by priority.
 * commitBattery must only be true in the single POWER_RESOLVE simulation stage. */
export function resolveFactoryPower({buildings=[],getDefinition=()=>null,seconds=0,weather="Clear",deltaSeconds=0,commitBattery=false,fusionStagePowerKW=null}={}){
  const dt=Math.max(0,Number(deltaSeconds)||0),day=((Number(seconds)||0)%86400)/86400,sun=day>.25&&day<.78?1:.22;
  const hubs=[],consumers=[];let totalGenerationKW=0;
  for(const building of buildings){
    const d=getDefinition(building.type);if(!d)continue;
    const generation=d.generation||({solar:"solar",wind:"wind",coalgen:"coal"}[building.type]);
    if(["solar","wind","coal","doronium"].includes(generation)){
      const gen=generation==="solar"?(Number(d.gen)||8)*sun*(weather==="Storm"?.45:weather==="Rain"?.72:1)
        :generation==="wind"?(Number(d.gen)||8)*(weather==="Storm"?1.4:weather==="Clear"?.9:1.05)
        :(building.fuelTimer>0?Math.max(0,Number(d.gen)||0):0);
      hubs.push({kind:"generator",building,outputKW:gen});totalGenerationKW+=gen;continue;
    }
    if(d.batteryStorage){
      const c=d.batteryStorage,capacityKJ=Math.max(0,Number(c.capacityKJ)||0);
      if(!Number.isFinite(Number(building.storedEnergyKJ)))building.storedEnergyKJ=0;
      building.storedEnergyKJ=clamp(building.storedEnergyKJ,0,capacityKJ);
      hubs.push({kind:"battery",building,capacityKJ,maxInputKW:Math.max(0,Number(c.maxInputKW)||0),maxOutputKW:Math.max(0,Number(c.maxOutputKW)||0)});
      continue;
    }
    if(building.type==="catalog_transformer"||d.isTransformer){hubs.push({kind:"transformer",building});continue}
    let loadKW=Math.max(0,Number(d.power)||0);
    if(building.type==="fusion"&&fusionStagePowerKW!==null)loadKW=Math.max(0,Number(fusionStagePowerKW)||0);
    if(loadKW>0)consumers.push({building,uid:String(building.uid),loadKW,priority:priorityOf(building,d)});
  }

  const parent=hubs.map((_,i)=>i);
  const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
  const union=(a,b)=>{const x=find(a),y=find(b);if(x!==y)parent[y]=x};
  for(let i=0;i<hubs.length;i++)for(let j=i+1;j<hubs.length;j++)if(distance(hubs[i].building,hubs[j].building)<=POWER_NETWORK_RANGE_M)union(i,j);
  const components=new Map();
  hubs.forEach((hub,i)=>{const root=find(i);if(!components.has(root))components.set(root,{id:"power-"+root,hubs:[],consumers:[]});components.get(root).hubs.push(hub)});
  const localRatios={},allocatedPowerKW={},consumerNetworks={};
  let connectedRequiredKW=0,connectedAllocatedKW=0,disconnectedRequiredKW=0,batteryOutputKW=0,batteryInputKW=0,batteryStoredKJ=0;
  for(const consumer of consumers){
    let selected=null,bestDistance=Infinity;
    hubs.forEach((hub,i)=>{const range=hub.kind==="transformer"?POWER_NETWORK_RANGE_M:POWER_DIRECT_RANGE_M,d=distance(hub.building,consumer.building);if(d<=range&&d<bestDistance){selected=find(i);bestDistance=d}});
    if(selected===null){localRatios[consumer.uid]=0;allocatedPowerKW[consumer.uid]=0;consumerNetworks[consumer.uid]=null;disconnectedRequiredKW+=consumer.loadKW}
    else{const component=components.get(selected);consumer.networkID=component.id;component.consumers.push(consumer);consumerNetworks[consumer.uid]=component.id}
  }
  const networks=[];
  for(const component of components.values()){
    const generators=component.hubs.filter(h=>h.kind==="generator"),batteries=component.hubs.filter(h=>h.kind==="battery");
    const generationKW=generators.reduce((s,h)=>s+h.outputKW,0);
    const availableBatteryKW=batteries.reduce((s,h)=>s+Math.min(h.maxOutputKW,dt>0?h.building.storedEnergyKJ*.95/dt:(h.building.storedEnergyKJ>0?h.maxOutputKW:0)),0);
    const result=allocatePowerConsumers(generationKW,availableBatteryKW,component.consumers);
    let remainingDraw=Math.max(0,result.allocatedKW-generationKW);
    for(const battery of batteries){
      const available=Math.min(battery.maxOutputKW,dt>0?battery.building.storedEnergyKJ*.95/dt:(battery.building.storedEnergyKJ>0?battery.maxOutputKW:0));
      const draw=Math.min(available,remainingDraw);remainingDraw-=draw;batteryOutputKW+=draw;
      if(commitBattery&&dt>0&&draw>0)battery.building.storedEnergyKJ=Math.max(0,battery.building.storedEnergyKJ-draw*dt/.95);
    }
    let surplus=Math.max(0,generationKW-result.allocatedKW);
    for(const battery of batteries){
      const room=Math.max(0,battery.capacityKJ-battery.building.storedEnergyKJ);
      const charge=Math.min(battery.maxInputKW,dt>0?room/(dt*.92):0,surplus);
      if(commitBattery&&dt>0&&charge>0)battery.building.storedEnergyKJ=Math.min(battery.capacityKJ,battery.building.storedEnergyKJ+charge*dt*.92);
      surplus-=charge;batteryInputKW+=charge;
    }
    const stored=batteries.reduce((s,b)=>s+b.building.storedEnergyKJ,0);batteryStoredKJ+=stored;
    for(const consumer of component.consumers){localRatios[consumer.uid]=result.ratios[consumer.uid]??0;allocatedPowerKW[consumer.uid]=result.allocation[consumer.uid]??0}
    connectedRequiredKW+=result.requiredKW;connectedAllocatedKW+=result.allocatedKW;
    networks.push({id:component.id,generationKW,batteryAvailableKW:availableBatteryKW,availableKW:generationKW+availableBatteryKW,requiredKW:result.requiredKW,allocatedKW:result.allocatedKW,surplusKW:Math.max(0,generationKW-result.allocatedKW),batteryCount:batteries.length,storedEnergyKJ:stored,maxBatteryOutputKW:batteries.reduce((s,b)=>s+b.maxOutputKW,0),transformerCount:component.hubs.filter(h=>h.kind==="transformer").length,consumers:component.consumers.length});
  }
  const totalUsed=consumers.reduce((s,c)=>s+c.loadKW,0),connectedCount=consumers.filter(c=>c.networkID!==undefined).length;
  return {gen:totalGenerationKW,used:connectedAllocatedKW,totalUsed,connectedRequiredKW,disconnectedRequiredKW,unconnectedUsed:disconnectedRequiredKW,ratio:totalUsed?clamp(connectedAllocatedKW/totalUsed,0,1):1,raw:totalGenerationKW-totalUsed,localRatios,allocatedPowerKW,consumerNetworks,networks,battery:{outputKW:batteryOutputKW,inputKW:batteryInputKW,storedEnergyKJ:batteryStoredKJ},network:{active:hubs.some(h=>h.kind==="transformer"),transformers:hubs.filter(h=>h.kind==="transformer").length,connectedTransformers:hubs.filter(h=>h.kind==="transformer").length,connectedConsumers:connectedCount,disconnectedConsumers:consumers.length-connectedCount,range:POWER_NETWORK_RANGE_M}};
}

/** Transfers a conveyor payload at most one segment per tick. Occupancy is read
 * before any moves, so update order cannot cause multi-hop movement or cloning. */
export function transferConveyorItems({buildings=[],getBuildingAt,isBelt,directions,deltaSeconds=0,acceptItem,getBeltSpeed}={}){
  if(typeof getBuildingAt!=="function"||typeof isBelt!=="function"||!Array.isArray(directions))throw new TypeError("Conveyor routing callbacks are required");
  const belts=buildings.filter(b=>isBelt(b.type)).sort((a,b)=>String(a.uid).localeCompare(String(b.uid)));
  const occupied=new Set(belts.filter(b=>!!b.item).map(b=>String(b.uid))),reserved=new Set(),moves=[];
  const dt=Math.max(0,Number(deltaSeconds)||0);
  for(const belt of belts){
    if(!belt.item)continue;
    const speed=typeof getBeltSpeed==="function"?Math.max(.1,Number(getBeltSpeed(belt))||1):1;
    belt.moveTimer=Math.max(0,Number(belt.moveTimer)||0)+dt*speed;
    if(belt.moveTimer+1e-9<CONVEYOR_STEP_SECONDS)continue;
    const index=((Number(belt.dir)||0)%directions.length+directions.length)%directions.length,dir=directions[index];
    const target=getBuildingAt(belt.x+dir.x,belt.y+dir.y,Math.max(0,Math.floor(Number(belt.floor)||0)));
    if(!target){belt.moveTimer=Math.min(belt.moveTimer,CONVEYOR_STEP_SECONDS);continue}
    if(isBelt(target.type)){
      const id=String(target.uid);if(occupied.has(id)||reserved.has(id)){belt.moveTimer=Math.min(belt.moveTimer,CONVEYOR_STEP_SECONDS);continue}
      reserved.add(id);moves.push({from:belt,to:target,item:belt.item,belt:true});continue;
    }
    if(typeof acceptItem==="function"&&acceptItem(target,belt.item,belt))moves.push({from:belt,to:target,item:belt.item,belt:false});
    else belt.moveTimer=Math.min(belt.moveTimer,CONVEYOR_STEP_SECONDS);
  }
  const completedMoves=[];
  for(const move of moves){if(move.from.item!==move.item)continue;if(move.belt)move.to.item=move.item;move.from.item=null;move.from.moveTimer=0;completedMoves.push(move)}

  const outputs=[];
  for(const source of buildings){
    if(isBelt(source.type)||!source.output)continue;
    const index=((Number.isInteger(source.outputDir)?source.outputDir:(Number(source.dir)||0))%directions.length+directions.length)%directions.length,dir=directions[index];
    const target=getBuildingAt(source.x+dir.x,source.y+dir.y,Math.max(0,Math.floor(Number(source.floor)||0)));if(!target)continue;
    if(isBelt(target.type)){
      const id=String(target.uid);if(target.item||reserved.has(id))continue;
      reserved.add(id);outputs.push({source,target,item:source.output,belt:true});
    }else if(typeof acceptItem==="function"&&acceptItem(target,source.output,source))outputs.push({source,target,item:source.output,belt:false});
  }
  const completedOutputs=[];
  for(const move of outputs){
    if(move.source.output!==move.item)continue;
    if(move.belt)move.target.item=move.item;
    move.source.output=null;move.source.completionBuffer=null;move.source.status="IDLE";move.source.outputDir=null;
    completedOutputs.push(move);
  }
  const custodyTransfer=(item,fromOwner,toOwner,reason)=>({itemID:String(item?.id||""),quantity:Number(item?.qty)||0,fromOwner,toOwner,reason,sourceStackIDs:Array.isArray(item?.meta?.sourceStackIDs)?item.meta.sourceStackIDs:[]});
  const transfers=[
    ...completedMoves.map(move=>custodyTransfer(move.item,"BELT:"+String(move.from.uid),move.belt?"BELT:"+String(move.to.uid):"BUILDING_INPUT:"+String(move.to.uid),"CONVEYOR_TRANSFER")),
    ...completedOutputs.map(move=>custodyTransfer(move.item,"BUILDING_OUTPUT:"+String(move.source.uid),move.belt?"BELT:"+String(move.target.uid):"BUILDING_INPUT:"+String(move.target.uid),"CONVEYOR_OUTPUT_TRANSFER"))
  ].filter(event=>event.itemID&&Number.isSafeInteger(event.quantity)&&event.quantity>0);
  return {beltMoves:completedMoves.length,outputMoves:completedOutputs.length,transfers};
}

export function evaluateFusionReadiness({power,fusion,cooling,transformer,controlComputer,batteries=[]}={}){
  const failures=[];
  if(!fusion)failures.push("인피니티 퓨전 설비가 없습니다.");
  if(!cooling)failures.push("초전도 냉각탑이 필요합니다.");
  if(!transformer)failures.push("전용 전력망 변압기가 필요합니다.");
  if(!controlComputer)failures.push("안전 인터록용 통제 컴퓨터가 필요합니다.");
  const networkID=fusion&&power?.consumerNetworks?.[fusion.uid],network=(power?.networks||[]).find(n=>n.id===networkID);
  const requiredAvailableKW=network?Math.max(5000,(Number(network.requiredKW)||0)-50+5000):5000;
  if(!network||network.availableKW<requiredAvailableKW)failures.push("퓨전 전용 전력망에 기존 부하를 제외하고 5,000 kW의 여유 전력이 필요합니다.");
  if(network&&Number(network.transformerCount||0)<1)failures.push("퓨전 전력망에 변압기가 연결되어 있지 않습니다.");
  const batteryOutput=Math.max(0,Number(network?.maxBatteryOutputKW)||0),batteryCharge=Math.max(0,Number(network?.storedEnergyKJ)||0);
  if(batteryOutput<5000)failures.push("비상 배터리 출력 합계가 5,000 kW에 미달합니다.");
  if(batteryCharge<50000)failures.push("비상 배터리 저장량이 50,000 kJ에 미달합니다.");
  const powerStable=!!network&&network.availableKW>=requiredAvailableKW&&batteryOutput>=5000&&batteryCharge>=50000;
  const sensorOK=!!fusion&&Number(fusion.condition??100)>=90&&Math.abs(Number(fusion.pressureSensorOffset)||0)<=10&&Math.abs(Number(fusion.temperatureSensorOffset)||0)<=10;
  if(!sensorOK)failures.push("압력·온도 센서 교정 기준을 통과하지 못했습니다.");
  const coolingAndControlConnected=!!network&&!!cooling&&!!controlComputer&&power?.consumerNetworks?.[cooling.uid]===networkID&&power?.consumerNetworks?.[controlComputer.uid]===networkID;
  const coolingOK=coolingAndControlConnected&&Number(cooling.condition??100)>=50&&(power?.localRatios?.[cooling.uid]??0)>=.8&&(power?.localRatios?.[controlComputer.uid]??0)>=.8;
  if(!coolingAndControlConnected)failures.push("냉각 설비와 통제 컴퓨터를 퓨전 전용 전력망에 연결해야 합니다.");
  else if(!coolingOK)failures.push("비상 냉각 또는 자동 차단 회로의 전력 공급이 불안정합니다.");
  return {passed:failures.length===0,failures,tests:[
    {id:"power-stability",name:"전력 안정성",passed:powerStable,detail:network?"공급 여유 "+Math.floor(network.availableKW-Math.max(0,(Number(network.requiredKW)||0)-50))+" / 5,000 kW · 배터리 "+Math.floor(batteryCharge)+" kJ":"전용 전력망 미연결"},
    {id:"pressure-calibration",name:"압력 센서 교정",passed:sensorOK,detail:fusion?"설비 상태 "+Math.round(Number(fusion.condition??100))+"% · 센서 편차 확인":"퓨전 설비 없음"},
    {id:"emergency-cooling",name:"비상 냉각·차단",passed:coolingOK,detail:coolingOK?"냉각·통제 회로 전력 확인":"냉각탑·통제 컴퓨터 연결 확인 필요"}
  ]};
}
