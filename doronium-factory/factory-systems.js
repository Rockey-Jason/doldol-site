/* Deterministic factory runtime helpers. All power is kW; battery charge is kJ. */
export const POWER_NETWORK_RANGE_M = 14;
export const POWER_DIRECT_RANGE_M = 9;
export const CONVEYOR_STEP_SECONDS = 0.75;
export const MIN_POWER_RATIO = 0.8;

export const CANONICAL_DORONIUM_IDS = Object.freeze([
  "doronium_normal","doronium_yellow","doronium_ultra","doronium_blue","doronium_red",
  "doronium_iron","doronium_orange","doronium_slightly_rusted","doronium_rusted",
  "doronium_translucent","doronium_thermal_crystal","doronium_cold_crystal",
  "doronium_black","doronium_special_edition","doronium_limited_edition"
]);
export const DORONIUM_SAVE_ALIASES = Object.freeze({
  doronium_thermal:"doronium_thermal_crystal", doronium_cold:"doronium_cold_crystal",
  doronium_clear:"doronium_translucent", doronium_special:"doronium_special_edition",
  doronium_limited:"doronium_limited_edition",
  specialDoronium:"doronium_special_edition",
  limitedDoronium:"doronium_limited_edition"
});
/** Historical IDs with no approved canonical equivalent. They remain intact,
 * visible in diagnostics, and excluded from the canonical 15-input Fusion. */
export const DORONIUM_SAVE_ARCHIVE_ONLY_IDS = Object.freeze([
  "doronium_crystal","doronium_resonant","doronium_prismatic","doronium_void"
]);
const CANONICAL_DORONIUM_ID_SET=new Set(CANONICAL_DORONIUM_IDS);
const LEGACY_DORONIUM_ALIAS_SET=new Set(Object.keys(DORONIUM_SAVE_ALIASES));
const DORONIUM_ARCHIVE_ONLY_SET=new Set(DORONIUM_SAVE_ARCHIVE_ONLY_IDS);

export function findUnmappedDoroniumSaveIDs(state){
  const ids=new Set();
  const check=id=>{
    if(typeof id!=="string")return;
    if(!/^doronium_[a-z0-9_-]+$/i.test(id))return;
    if(!CANONICAL_DORONIUM_ID_SET.has(id)&&!LEGACY_DORONIUM_ALIAS_SET.has(id))ids.add(id);
  };
  const checkMap=map=>{if(map&&typeof map==="object"&&!Array.isArray(map))for(const id of Object.keys(map))check(id)};
  const checkPayload=payload=>{
    if(!payload||typeof payload!=="object")return;
    check(payload.itemID);check(payload.id);check(payload.payload?.itemID);check(payload.payload?.id);
  };
  if(!state||typeof state!=="object")return [];
  const runtime=state.runtime||{};
  for(const stack of runtime.itemStacks||[])check(stack?.itemID);
  for(const reservation of Object.values(runtime.reservations||{}))check(reservation?.itemID);
  for(const body of runtime.physics?.bodies||[]){check(body?.itemID);checkPayload(body?.payload)}
  for(const event of runtime.custodyLedger?.events||[])check(event?.itemID);
  for(const map of [state.inventory,state.meta,state.stats?.produced,state.stats?.gathered])checkMap(map);
  for(const building of state.buildings||[]){
    if(!building||typeof building!=="object")continue;
    for(const field of ["variant","copyItemId","filterItemId","lastShipment","fluidType"])check(building[field]);
    for(const field of ["input","inputMeta","inputStackIDs","fluidRemainders","liftBuffer"])checkMap(building[field]);
    checkPayload(building.output);checkPayload(building.item);
    for(const output of Array.isArray(building.outputQueue)?building.outputQueue:[])checkPayload(output);
    for(const row of Array.isArray(building.mergeQueue)?building.mergeQueue:[])checkPayload(row?.payload||row);
    for(const row of Array.isArray(building.productionHistory)?building.productionHistory:[])check(row?.itemID);
    for(const row of Array.isArray(building.maintenanceJob?.materials)?building.maintenanceJob.materials:[])check(row?.itemID);
  }
  for(const root of [state.mineElevatorBuffers,state.mineElevatorStorage]){
    for(const buffer of Object.values(root||{}))checkMap(buffer);
  }
  for(const root of [state.warehouseStorage?.warehouses,state.warehouseStorage]){
    for(const warehouse of Object.values(root||{})){
      for(const stack of Array.isArray(warehouse?.stacks)?warehouse.stacks:[])check(stack?.itemID);
      checkMap(warehouse?.items);
    }
  }
  const checkPallets=pallets=>{
    for(const pallet of Array.isArray(pallets)?pallets:[]){
      for(const stack of Array.isArray(pallet?.stacks)?pallet.stacks:Array.isArray(pallet?.cargo)?pallet.cargo:[])checkPayload(stack);
    }
  };
  checkPallets(state.pallets);checkPallets(state.palletStorage?.pallets);checkPallets(runtime.pallets);
  for(const shipment of state.deliveryLedger||[]){
    for(const field of ["cargo","cargoMeta","requirements"])checkMap(shipment?.[field]);
  }
  for(const node of Object.values(state.nodes||{})){
    for(const drop of Array.isArray(node?.drops)?node.drops:Array.isArray(node?.meatDrops)?node.meatDrops:[])checkPayload(drop);
  }
  return [...ids].sort();
}
export function findArchiveOnlyDoroniumSaveIDs(state){
  const found=new Set();
  const check=id=>{if(typeof id==="string"&&DORONIUM_ARCHIVE_ONLY_SET.has(id))found.add(id)};
  const checkMap=map=>{if(map&&typeof map==="object"&&!Array.isArray(map))for(const id of Object.keys(map))check(id)};
  const checkPayload=payload=>{check(payload?.id);check(payload?.itemID);check(payload?.payload?.id);check(payload?.payload?.itemID)};
  if(!state||typeof state!=="object")return [];
  const runtime=state.runtime||{};
  for(const stack of runtime.itemStacks||[])check(stack?.itemID);
  for(const reservation of Object.values(runtime.reservations||{}))check(reservation?.itemID);
  for(const body of runtime.physics?.bodies||[]){check(body?.itemID);checkPayload(body?.payload)}
  for(const event of runtime.custodyLedger?.events||[])check(event?.itemID);
  for(const map of [state.inventory,state.meta,state.stats?.produced,state.stats?.gathered])checkMap(map);
  for(const building of state.buildings||[]){
    for(const field of ["variant","copyItemId","filterItemId","lastShipment","fluidType"])check(building?.[field]);
    for(const field of ["input","inputMeta","inputStackIDs","fluidRemainders","liftBuffer"])checkMap(building?.[field]);
    checkPayload(building?.output);checkPayload(building?.item);
    for(const row of Array.isArray(building?.outputQueue)?building.outputQueue:[])checkPayload(row);
    for(const row of Array.isArray(building?.mergeQueue)?building.mergeQueue:[])checkPayload(row?.payload||row);
  }
  for(const root of [state.mineElevatorBuffers,state.mineElevatorStorage,state.warehouseStorage?.warehouses,state.warehouseStorage]){
    for(const record of Object.values(root||{})){
      checkMap(record);
      for(const stack of Array.isArray(record?.stacks)?record.stacks:[])check(stack?.itemID);
      for(const stack of Array.isArray(record?.items)?record.items:[])checkPayload(stack);
    }
  }
  for(const pallets of [state.pallets,state.palletStorage?.pallets,runtime.pallets]){
    for(const pallet of Array.isArray(pallets)?pallets:[]){
      for(const stack of Array.isArray(pallet?.stacks)?pallet.stacks:Array.isArray(pallet?.cargo)?pallet.cargo:[])checkPayload(stack);
    }
  }
  for(const shipment of state.deliveryLedger||[])for(const field of ["cargo","cargoMeta","requirements"])checkMap(shipment?.[field]);
  return [...found].sort();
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

export function migrateDoroniumSave(state){
  if(!state||typeof state!=="object")return {migrated:false,unmappedIDs:[],archiveOnlyIDs:[]};
  const remap=id=>typeof id==="string"?(DORONIUM_SAVE_ALIASES[id]||id):id;
  let migrated=false;
  const remapMap=(map,mode="first")=>{
    if(!map||typeof map!=="object"||Array.isArray(map))return;
    for(const [oldID,newID] of Object.entries(DORONIUM_SAVE_ALIASES)){
      if(!(oldID in map))continue;
      const oldValue=map[oldID],newValue=map[newID];
      if(mode==="sum")map[newID]=(Number(newValue)||0)+(Number(oldValue)||0);
      else if(mode==="arrays")map[newID]=[...(Array.isArray(newValue)?newValue:[]),...(Array.isArray(oldValue)?oldValue:[])];
      else if(!(newID in map))map[newID]=oldValue;
      delete map[oldID];migrated=true;
    }
  };
  const remapPayload=payload=>{
    if(!payload||typeof payload!=="object")return;
    if(typeof payload.id==="string"){const id=remap(payload.id);if(id!==payload.id){payload.id=id;migrated=true}}
    if(typeof payload.itemID==="string"){const id=remap(payload.itemID);if(id!==payload.itemID){payload.itemID=id;migrated=true}}
    if(payload.payload&&typeof payload.payload==="object")remapPayload(payload.payload);
  };
  const remapStack=stack=>{
    if(!stack||typeof stack!=="object")return;
    const id=remap(stack.itemID);if(id!==stack.itemID){stack.itemID=id;migrated=true}
    remapPayload(stack);
  };
  const remapStackArray=rows=>{for(const row of Array.isArray(rows)?rows:[])remapStack(row)};
  const remapPayloadArray=rows=>{for(const row of Array.isArray(rows)?rows:[])remapPayload(row)};
  const runtime=state.runtime||{};
  remapStackArray(runtime.itemStacks);
  for(const reservation of Object.values(runtime.reservations||{})){
    if(!reservation||typeof reservation!=="object")continue;
    const id=remap(reservation.itemID);if(id!==reservation.itemID){reservation.itemID=id;migrated=true}
  }
  for(const map of [state.inventory])remapMap(map,"sum");
  remapMap(state.meta,"first");
  for(const field of ["produced","gathered"])remapMap(state.stats?.[field],"sum");

  for(const building of state.buildings||[]){
    if(!building||typeof building!=="object")continue;
    for(const field of ["variant","copyItemId","filterItemId","lastShipment","fluidType"]){
      const id=remap(building[field]);if(id!==building[field]){building[field]=id;migrated=true}
    }
    for(const field of ["input","inputMeta","inputStackIDs","fluidRemainders","liftBuffer"])
      remapMap(building[field],field==="input"?"sum":field==="inputStackIDs"?"arrays":"first");
    remapPayload(building.output);remapPayload(building.item);
    remapPayloadArray(building.outputQueue);
    for(const row of Array.isArray(building.mergeQueue)?building.mergeQueue:[])remapPayload(row?.payload||row);
    for(const row of Array.isArray(building.productionHistory)?building.productionHistory:[]){
      if(typeof row?.itemID==="string"){const id=remap(row.itemID);if(id!==row.itemID){row.itemID=id;migrated=true}}
    }
    if(building.maintenanceJob&&typeof building.maintenanceJob==="object")
      remapMap(building.maintenanceJob.materials,"sum");
  }

  const remapElevatorBuffer=buffer=>{
    if(!buffer||typeof buffer!=="object")return;
    for(const [oldID,newID] of Object.entries(DORONIUM_SAVE_ALIASES)){
      if(!(oldID in buffer))continue;
      const oldStack=buffer[oldID],newStack=buffer[newID];
      if(newStack&&oldStack&&typeof newStack==="object"&&typeof oldStack==="object"){
        const oldQty=Math.max(0,Number(oldStack.quantity)||0),newQty=Math.max(0,Number(newStack.quantity)||0),total=oldQty+newQty;
        newStack.quality=total?(Number(newStack.quality??90)*newQty+Number(oldStack.quality??90)*oldQty)/total:90;
        newStack.purity=total?(Number(newStack.purity??90)*newQty+Number(oldStack.purity??90)*oldQty)/total:90;
        newStack.quantity=total;newStack.synthetic=!!(newStack.synthetic||oldStack.synthetic);
        newStack.sourceStackIDs=[...new Set([...(newStack.sourceStackIDs||[]),...(oldStack.sourceStackIDs||[])])];
      }else if(!(newID in buffer))buffer[newID]=oldStack;
      delete buffer[oldID];migrated=true;
    }
  };
  for(const root of [state.mineElevatorBuffers,state.mineElevatorStorage]){
    for(const buffer of Object.values(root||{}))remapElevatorBuffer(buffer);
  }
  const warehouseRoots=[state.warehouseStorage?.warehouses,state.warehouseStorage];
  for(const root of warehouseRoots){
    for(const warehouse of Object.values(root||{})){
      if(!warehouse||typeof warehouse!=="object")continue;
      remapStackArray(warehouse.stacks);
      remapMap(warehouse.items,"sum");
    }
  }
  const remapPallets=pallets=>{
    for(const pallet of Array.isArray(pallets)?pallets:[]){
      remapStackArray(pallet?.stacks);remapStackArray(pallet?.cargo);
      remapPayload(pallet?.item);
    }
  };
  remapPallets(state.pallets);remapPallets(state.palletStorage?.pallets);remapPallets(runtime.pallets);

  for(const body of runtime.physics?.bodies||[]){
    const id=remap(body?.itemID);if(body&&id!==body.itemID){body.itemID=id;migrated=true}
    remapPayload(body?.payload);
  }
  for(const event of runtime.custodyLedger?.events||[]){
    if(typeof event?.itemID==="string"){const id=remap(event.itemID);if(id!==event.itemID){event.itemID=id;migrated=true}}
  }
  for(const shipment of state.deliveryLedger||[]){
    for(const field of ["requirements","cargo","cargoMeta"])remapMap(shipment?.[field],field==="cargo"||field==="requirements"?"sum":"first");
    for(const payload of Array.isArray(shipment?.items)?shipment.items:[])remapPayload(payload);
  }
  for(const node of Object.values(state.nodes||{})){
    for(const row of Array.isArray(node?.drops)?node.drops:Array.isArray(node?.meatDrops)?node.meatDrops:[])remapPayload(row);
  }
  const unmappedIDs=findUnmappedDoroniumSaveIDs(state);
  const archiveOnlyIDs=findArchiveOnlyDoroniumSaveIDs(state);
  return {migrated,unmappedIDs,archiveOnlyIDs};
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
export function transferConveyorItems({buildings=[],getBuildingAt,isBelt,directions,deltaSeconds=0,acceptItem,getBeltSpeed,canTransfer,getOutputDirection}={}){
  if(typeof getBuildingAt!=="function"||typeof isBelt!=="function"||!Array.isArray(directions))throw new TypeError("Conveyor routing callbacks are required");
  const belts=buildings.filter(b=>isBelt(b.type)).sort((a,b)=>String(a.uid).localeCompare(String(b.uid)));
  const occupied=new Set(belts.filter(b=>!!b.item).map(b=>String(b.uid))),reserved=new Set(),moves=[];
  const dt=Math.max(0,Number(deltaSeconds)||0);
  const completedMoves=[],cycleMovedUids=new Set();
  let resolvedDeadlockCycles=0;

  // A completely occupied directed belt ring is otherwise a permanent
  // one-slot deadlock. Preflight every edge first, then rotate only a closed
  // one-in/one-out cycle as one atomic state change. Partial or conflicted
  // cycles remain untouched and use the ordinary backpressure path below.
  const edgeBySource=new Map(),incomingByTarget=new Map();
  for(const belt of belts){
    if(!belt.item)continue;
    const speed=typeof getBeltSpeed==="function"?Math.max(.1,Number(getBeltSpeed(belt))||1):1;
    const eligibleTimer=Math.max(0,Number(belt.moveTimer)||0)+dt*speed;
    if(eligibleTimer+1e-9<CONVEYOR_STEP_SECONDS)continue;
    const index=((Number(belt.dir)||0)%directions.length+directions.length)%directions.length,dir=directions[index];
    const target=getBuildingAt(belt.x+dir.x,belt.y+dir.y,Math.max(0,Math.floor(Number(belt.floor)||0)));
    if(!target||!isBelt(target.type)||!target.item)continue;
    if(typeof canTransfer==="function"&&!canTransfer({from:belt,to:target,item:belt.item,belt:true,fromOwner:"BELT:"+String(belt.uid),toOwner:"BELT:"+String(target.uid)}))continue;
    const fromID=String(belt.uid),toID=String(target.uid);
    edgeBySource.set(fromID,{from:belt,to:target,item:belt.item,belt:true});
    incomingByTarget.set(toID,(incomingByTarget.get(toID)||0)+1);
  }
  const visitedSources=new Set();
  for(const belt of belts){
    const start=String(belt.uid);
    if(visitedSources.has(start))continue;
    const path=[],pathIndex=new Map();
    let cursor=start;
    while(edgeBySource.has(cursor)&&!visitedSources.has(cursor)&&!pathIndex.has(cursor)){
      pathIndex.set(cursor,path.length);
      path.push(cursor);
      cursor=String(edgeBySource.get(cursor).to.uid);
    }
    if(pathIndex.has(cursor)){
      const cycleIDs=path.slice(pathIndex.get(cursor));
      if(cycleIDs.length>=2){
        const cycleSet=new Set(cycleIDs);
        const cycleEdges=cycleIDs.map(id=>edgeBySource.get(id));
        const valid=cycleEdges.every(edge=>{
          const fromID=String(edge?.from?.uid),toID=String(edge?.to?.uid);
          return !!edge&&cycleSet.has(toID)&&edge.from.item===edge.item&&!!edge.to.item&&
            incomingByTarget.get(toID)===1&&!cycleMovedUids.has(fromID)&&!reserved.has(toID);
        });
        if(valid){
          const payloads=cycleEdges.map(edge=>edge.item);
          for(const edge of cycleEdges){
            edge.from.item=null;
            edge.from.moveTimer=0;
            cycleMovedUids.add(String(edge.from.uid));
            reserved.add(String(edge.to.uid));
          }
          for(let i=0;i<cycleEdges.length;i++){
            const edge=cycleEdges[i];
            edge.to.item=payloads[i];
            completedMoves.push({...edge,deadlockCycle:true});
          }
          resolvedDeadlockCycles++;
        }
      }
    }
    for(const id of path)visitedSources.add(id);
  }

  for(const belt of belts){
    if(cycleMovedUids.has(String(belt.uid)))continue;
    if(!belt.item)continue;
    const speed=typeof getBeltSpeed==="function"?Math.max(.1,Number(getBeltSpeed(belt))||1):1;
    belt.moveTimer=Math.max(0,Number(belt.moveTimer)||0)+dt*speed;
    if(belt.moveTimer+1e-9<CONVEYOR_STEP_SECONDS)continue;
    const index=((Number(belt.dir)||0)%directions.length+directions.length)%directions.length,dir=directions[index];
    const target=getBuildingAt(belt.x+dir.x,belt.y+dir.y,Math.max(0,Math.floor(Number(belt.floor)||0)));
    if(!target){belt.moveTimer=Math.min(belt.moveTimer,CONVEYOR_STEP_SECONDS);continue}
    if(isBelt(target.type)){
      const id=String(target.uid);if(occupied.has(id)||reserved.has(id)){belt.moveTimer=Math.min(belt.moveTimer,CONVEYOR_STEP_SECONDS);continue}
      if(typeof canTransfer==="function"&&!canTransfer({from:belt,to:target,item:belt.item,belt:true,fromOwner:"BELT:"+String(belt.uid),toOwner:"BELT:"+String(target.uid)})){belt.moveTimer=Math.min(belt.moveTimer,CONVEYOR_STEP_SECONDS);continue}
      reserved.add(id);moves.push({from:belt,to:target,item:belt.item,belt:true});continue;
    }
    const accepted=typeof acceptItem==="function"?acceptItem(target,belt.item,belt):false;
    if(accepted)moves.push({from:belt,to:target,item:belt.item,belt:false,acceptance:accepted===true?null:accepted});
    else belt.moveTimer=Math.min(belt.moveTimer,CONVEYOR_STEP_SECONDS);
  }
  for(const move of moves){if(move.from.item!==move.item)continue;if(move.belt)move.to.item=move.item;move.from.item=null;move.from.moveTimer=0;completedMoves.push(move)}

  const outputs=[];
  for(const source of buildings){
    if(isBelt(source.type)||!source.output)continue;
    const requestedDirection=typeof getOutputDirection==="function"?getOutputDirection(source,source.output):undefined;
    const configuredDirection=Number.isInteger(source.outputDir)?source.outputDir:(Number(source.dir)||0);
    const selectedDirection=Number.isInteger(requestedDirection)?requestedDirection:configuredDirection;
    const index=((selectedDirection%directions.length)+directions.length)%directions.length,dir=directions[index];
    const target=getBuildingAt(source.x+dir.x,source.y+dir.y,Math.max(0,Math.floor(Number(source.floor)||0)));if(!target)continue;
    if(isBelt(target.type)){
      const id=String(target.uid);if(target.item||reserved.has(id))continue;
      if(typeof canTransfer==="function"&&!canTransfer({from:source,to:target,item:source.output,belt:true,fromOwner:"MACHINE_OUTPUT:"+String(source.uid),toOwner:"BELT:"+String(target.uid)}))continue;
      reserved.add(id);outputs.push({source,target,item:source.output,belt:true});
    }else if(typeof acceptItem==="function"){
      const accepted=acceptItem(target,source.output,source);
      if(accepted)outputs.push({source,target,item:source.output,belt:false,acceptance:accepted===true?null:accepted});
    }
  }
  const completedOutputs=[];
  for(const move of outputs){
    if(move.source.output!==move.item)continue;
    if(move.belt)move.target.item=move.item;
    move.source.output=null;move.source.completionBuffer=null;move.source.status="IDLE";move.source.outputDir=null;
    completedOutputs.push(move);
  }
  const custodyTransfer=(item,fromOwner,toOwner,reason,acceptance=null)=>{
    const meta=item?.meta&&typeof item.meta==="object"?{...item.meta}:{};
    if(Array.isArray(meta.sourceStackIDs))meta.sourceStackIDs=[...meta.sourceStackIDs];
    return {
      itemID:String(item?.id||""),quantity:Number(item?.qty)||0,
      fromOwner:String(acceptance?.fromOwner||fromOwner),
      toOwner:String(acceptance?.toOwner||toOwner),reason,meta,
      sourceStackIDs:Array.isArray(meta.sourceStackIDs)?meta.sourceStackIDs:[],
      ...(acceptance?.custodyRecorded===true?{custodyRecorded:true}:{})
    };
  };
  const transfers=[
    ...completedMoves.map(move=>custodyTransfer(move.item,"BELT:"+String(move.from.uid),move.belt?"BELT:"+String(move.to.uid):"MACHINE_INPUT:"+String(move.to.uid),"CONVEYOR_TRANSFER",move.acceptance)),
    ...completedOutputs.map(move=>custodyTransfer(move.item,"MACHINE_OUTPUT:"+String(move.source.uid),move.belt?"BELT:"+String(move.target.uid):"MACHINE_INPUT:"+String(move.target.uid),"CONVEYOR_OUTPUT_TRANSFER",move.acceptance))
  ].filter(event=>event.itemID&&Number.isSafeInteger(event.quantity)&&event.quantity>0);
  return {beltMoves:completedMoves.length,outputMoves:completedOutputs.length,resolvedDeadlockCycles,transfers};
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
