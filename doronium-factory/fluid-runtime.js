/* Deterministic fluid-network simulation for Doronium Factory.
 * Volumes are litres, flow is litres/second, pressure is kPa, temperature is °C.
 * The runtime is renderer/DOM independent and mutates only persisted facility state
 * and finite world-source quantities supplied by the caller.
 */
export const FLUID_TYPES = Object.freeze([
  "water","coolant","steam","fuel","chemical_solution","liquid_doronium","special_coolant"
]);
export const FLUID_TYPE_INFO = Object.freeze({
  water:{name:"물",viscosity:1,temperatureC:18,sourceNode:"water",pressureLoss:.22},
  coolant:{name:"냉각수",viscosity:1.15,temperatureC:8,sourceNode:null,pressureLoss:.26},
  steam:{name:"증기",viscosity:.72,temperatureC:120,sourceNode:null,pressureLoss:.16},
  fuel:{name:"연료",viscosity:1.4,temperatureC:25,sourceNode:"oil",pressureLoss:.34},
  chemical_solution:{name:"화학 용액",viscosity:1.8,temperatureC:22,sourceNode:null,pressureLoss:.42},
  liquid_doronium:{name:"액체 도로늄",viscosity:2.2,temperatureC:35,sourceNode:null,pressureLoss:.5},
  special_coolant:{name:"특수 냉각 유체",viscosity:.85,temperatureC:-20,sourceNode:null,pressureLoss:.19}
});
export const FLUID_FACILITY_TYPES = Object.freeze([
  "fluidPipe","fluidPump","fluidValve","fluidTank","fluidFilter",
  "fluidCooler","fluidHeater","fluidDistributor","fluidBoiler","fluidCondenser"
]);
export const FLUID_CONVERTER_CONFIG = Object.freeze({
  fluidBoiler:Object.freeze({
    inputFluidType:"water",outputFluidType:"steam",
    inputFlowLps:12,processFlowLps:10,outputYield:1,
    inputPressureKPa:25,outputPressureKPa:220,
    initialTemperatureC:20,targetTemperatureC:100,temperatureRateCps:20,
    inputBufferCapacityL:300,outputBufferCapacityL:500
  }),
  fluidCondenser:Object.freeze({
    inputFluidType:"steam",outputFluidType:"water",
    inputFlowLps:10,processFlowLps:9,outputYield:.95,
    inputPressureKPa:15,outputPressureKPa:120,
    initialTemperatureC:120,targetTemperatureC:80,temperatureRateCps:12,
    inputBufferCapacityL:300,outputBufferCapacityL:500
  })
});
const FACILITY_SET = new Set(FLUID_FACILITY_TYPES);
const EPSILON = 1e-9;
const finite = (value,fallback=0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (value,min,max,fallback=min) => Math.max(min,Math.min(max,finite(value,fallback)));
const pointKey = (x,y) => String(Math.floor(finite(x))) + "," + String(Math.floor(finite(y)));
const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const uidOf = (value,index=0) => String(value?.uid ?? "facility-"+index);

export function createFluidState(){
  return {
    schemaVersion:4,
    tick:0,
    networks:[],
    delivered:{},
    totalRequestedL:0,
    totalDeliveredL:0,
    totalPumpedL:0,
    totalLeakedL:0,
    totalLeakedContaminantsMG:0,
    totalCapturedContaminantsMG:0,
    totalConvertedL:0,
    totalConversionLossL:0,
    incompatibleConnections:0,
    lastErrors:[]
  };
}

export function isFluidType(value){return FLUID_TYPES.includes(String(value||""))}

export function normalizeFluidFacility(building){
  if(!building||!FACILITY_SET.has(building.type))return null;
  const fluidType=isFluidType(building.fluidType)?building.fluidType:"water";
  building.fluidType=fluidType;
  if(building.type==="fluidValve"&&typeof building.valveOpen!=="boolean")building.valveOpen=true;
  if(building.type==="fluidTank"){
    building.fluidCapacityL=clamp(building.fluidCapacityL,100,100000,2000);
    building.fluidVolumeL=clamp(building.fluidVolumeL,0,building.fluidCapacityL,0);
    building.fluidVolumeL=Math.round(building.fluidVolumeL*1000)/1000;
    building.fluidContaminationPPM=clamp(building.fluidContaminationPPM,0,100000,0);
  }
  if(building.type==="fluidPipe"){
    building.maxPressureKPa=clamp(building.maxPressureKPa,50,10000,300);
    building.maxFlowLps=clamp(building.maxFlowLps,0,1000,120);
    building.condition=clamp(building.condition,0,100,100);
    building.leakLps=clamp(building.leakLps,0,100,0);
    building.actualLeakLps=clamp(building.actualLeakLps,0,100,0);
    building.pipeRuntimeSeconds=clamp(building.pipeRuntimeSeconds,0,1e12,0);
  }
  if(building.type==="fluidFilter"){
    building.filterMediaCapacityMG=clamp(building.filterMediaCapacityMG,1,10000000,50000);
    building.filterMediaLoadMG=clamp(building.filterMediaLoadMG,0,building.filterMediaCapacityMG,0);
    building.filterEfficiency=clamp(building.filterEfficiency,0,1,.9);
    building.filterMaxFlowLps=clamp(building.filterMaxFlowLps,0,1000,80);
    building.filterCaptureMGps=clamp(building.filterCaptureMGps,0,100000,500);
  }
  if(building.type==="fluidPump"){
    building.maxFlowLps=clamp(building.maxFlowLps,0,1000,24);
    building.headPressureKPa=clamp(building.headPressureKPa,0,5000,180);
    building.condition=clamp(building.condition,0,100,100);
    building.pumpRuntimeSeconds=clamp(building.pumpRuntimeSeconds,0,1e12,0);
    building.pumpFailureCount=clamp(building.pumpFailureCount,0,1e9,0);
  }
  if(building.type==="fluidHeater"||building.type==="fluidCooler"){
    building.thermalMaxFlowLps=clamp(building.thermalMaxFlowLps,0,1000,80);
    building.targetTemperatureC=clamp(building.targetTemperatureC,-100,500,building.type==="fluidHeater"?120:5);
    building.thermalProcessedL=clamp(building.thermalProcessedL,0,100000,0);
    building.condition=clamp(building.condition,0,100,100);
  }
  const converter=FLUID_CONVERTER_CONFIG[building.type];
  if(converter){
    building.fluidType=converter.inputFluidType;
    building.fluidInputFlowLps=clamp(building.fluidInputFlowLps,0,1000,converter.inputFlowLps);
    building.fluidProcessFlowLps=clamp(building.fluidProcessFlowLps,0,1000,converter.processFlowLps);
    building.fluidInputBufferCapacityL=clamp(building.fluidInputBufferCapacityL,10,10000,converter.inputBufferCapacityL);
    building.fluidInputBufferL=clamp(building.fluidInputBufferL,0,building.fluidInputBufferCapacityL,0);
    building.fluidInputContaminantMG=clamp(building.fluidInputContaminantMG,0,100000000,0);
    building.fluidOutputBufferCapacityL=clamp(building.fluidOutputBufferCapacityL,10,10000,converter.outputBufferCapacityL);
    building.fluidOutputBufferL=clamp(building.fluidOutputBufferL,0,building.fluidOutputBufferCapacityL,0);
    building.fluidOutputContaminantMG=clamp(building.fluidOutputContaminantMG,0,100000000,0);
    building.fluidOutputPressureKPa=clamp(building.fluidOutputPressureKPa,0,5000,converter.outputPressureKPa);
    building.processTemperatureC=clamp(building.processTemperatureC,-100,1000,converter.initialTemperatureC);
    building.targetTemperatureC=clamp(building.targetTemperatureC,-100,1000,converter.targetTemperatureC);
    building.fluidConversionLossL=clamp(building.fluidConversionLossL,0,100000000,0);
    building.fluidConvertedL=clamp(building.fluidConvertedL,0,100000000,0);
    building.condition=clamp(building.condition,0,100,100);
  }
  return building;
}

function sourceForPump(pump,worldNodes){
  const node=worldNodes?.[pointKey(pump.x,pump.y)];
  const expected=FLUID_TYPE_INFO[pump.fluidType]?.sourceNode;
  if(!expected||!node||node.type!==expected||finite(node.amount)<=0)return null;
  return node;
}

function machineFluidPorts(buildings,getRecipe,canRequestFluid,deltaSeconds=.1){
  const ports=[],dt=clamp(deltaSeconds,.001,10,.1);
  for(let index=0;index<buildings.length;index++){
    const building=buildings[index],converter=FLUID_CONVERTER_CONFIG[building.type];
    const recipe=converter
      ?{inputs:{},fluidInputs:{[converter.inputFluidType]:1},fluidMinPressureKPa:{[converter.inputFluidType]:converter.inputPressureKPa},time:1}
      :getRecipe?.(building);
    const inputs=converter
      ?{[converter.inputFluidType]:Math.min(
        clamp(building.fluidInputFlowLps,0,1000,converter.inputFlowLps)*dt,
        Math.max(0,clamp(building.fluidInputBufferCapacityL,10,10000,converter.inputBufferCapacityL)-finite(building.fluidInputBufferL)),
        Math.max(0,clamp(building.fluidOutputBufferCapacityL,10,10000,converter.outputBufferCapacityL)-finite(building.fluidOutputBufferL))/Math.max(.001,converter.outputYield)
      )}
      :recipe?.fluidInputs;
    if(!inputs||typeof inputs!=="object"||(!converter&&building.output))continue;
    if(typeof canRequestFluid==="function"&&!canRequestFluid(building,recipe))continue;
    for(const [fluidType,litres] of Object.entries(inputs)){
      if(!isFluidType(fluidType)||finite(litres)<=0)continue;
      ports.push({
        id:uidOf(building,index)+"#"+fluidType,
        uid:uidOf(building,index),
        x:Math.floor(finite(building.x)),
        y:Math.floor(finite(building.y)),
        fluidType,
        role:"consumer",
        building,
        rateLps:converter?finite(litres)/dt:finite(litres)/Math.max(.1,finite(recipe.time,1)),
        priority:finite(building.fluidPriority,converter?-1:10),
        minPressureKPa:Math.max(0,finite(recipe.fluidMinPressureKPa?.[fluidType],0)),
        viscosity:FLUID_TYPE_INFO[fluidType].viscosity
      });
    }
  }
  return ports;
}

function buildNodes(buildings,consumerPorts){
  const nodes=[];
  for(let index=0;index<buildings.length;index++){
    const building=normalizeFluidFacility(buildings[index]);
    if(!building)continue;
    if(building.type==="fluidValve"&&!building.valveOpen)continue;
    const converter=FLUID_CONVERTER_CONFIG[building.type];
    if(converter){
      nodes.push({
        id:uidOf(building,index)+"#output",
        uid:uidOf(building,index)+"#output",
        ownerUID:uidOf(building,index),
        x:Math.floor(finite(building.x)),
        y:Math.floor(finite(building.y)),
        fluidType:converter.outputFluidType,
        role:"facility",
        building,
        type:"fluidProcessOutput",
        viscosity:FLUID_TYPE_INFO[converter.outputFluidType].viscosity
      });
      continue;
    }
    nodes.push({
      id:uidOf(building,index),
      uid:uidOf(building,index),
      ownerUID:uidOf(building,index),
      x:Math.floor(finite(building.x)),
      y:Math.floor(finite(building.y)),
      fluidType:building.fluidType,
      role:"facility",
      building,
      type:building.type,
      viscosity:FLUID_TYPE_INFO[building.fluidType].viscosity
    });
  }
  nodes.push(...consumerPorts);
  return nodes;
}

function buildComponents(nodes){
  const at=new Map();
  nodes.forEach(node=>{
    const key=pointKey(node.x,node.y);
    const list=at.get(key)||[];
    list.push(node);at.set(key,list);
  });
  const adjacency=new Map(nodes.map(node=>[node.id,[]]));
  for(const node of nodes){
    for(const dx of [-1,0,1]){
      for(const dy of [-1,0,1]){
        if(Math.abs(dx)+Math.abs(dy)!==1)continue;
        const candidates=at.get(pointKey(node.x+dx,node.y+dy))||[];
        for(const other of candidates){
          if(other.id===node.id||other.fluidType!==node.fluidType)continue;
          adjacency.get(node.id).push(other.id);
        }
      }
    }
  }
  const byID=new Map(nodes.map(node=>[node.id,node]));
  const seen=new Set(),components=[];
  for(const start of nodes){
    if(seen.has(start.id))continue;
    const queue=[start.id],members=[];seen.add(start.id);
    for(let head=0;head<queue.length;head++){
      const id=queue[head];members.push(byID.get(id));
      for(const next of adjacency.get(id)||[])if(!seen.has(next)){seen.add(next);queue.push(next)}
    }
    components.push({nodes:members,adjacency,byID});
  }
  return components;
}

function pressureDistances(component,sourceNodes){
  const distances=new Map();
  const queue=[];
  for(const node of sourceNodes){distances.set(node.id,0);queue.push(node.id)}
  for(let head=0;head<queue.length;head++){
    const id=queue[head],nextDistance=distances.get(id)+1;
    for(const next of component.adjacency.get(id)||[]){
      if(!distances.has(next)){distances.set(next,nextDistance);queue.push(next)}
    }
  }
  return distances;
}

function allocateByPriority(consumers,availableL){
  const delivered=Object.fromEntries(consumers.map(item=>[item.id,0]));
  let remaining=Math.max(0,availableL);
  const priorities=[...new Set(consumers.map(item=>item.priority))].sort((a,b)=>a-b);
  for(const priority of priorities){
    const tier=consumers.filter(item=>item.priority===priority);
    const demand=tier.reduce((sum,item)=>sum+item.demandL,0);
    if(demand<=EPSILON||remaining<=EPSILON)continue;
    const fraction=Math.min(1,remaining/demand);
    for(const item of tier)delivered[item.id]=item.demandL*fraction;
    remaining=Math.max(0,remaining-demand*fraction);
  }
  return {delivered,remaining};
}

function applyThermalCondition(nodes,temperatureC,transferredL,dt,powerRatioForBuilding){
  let next=finite(temperatureC,20),processedL=0;
  const devices=nodes
    .filter(node=>node.building&&(node.type==="fluidHeater"||node.type==="fluidCooler"))
    .sort((a,b)=>a.uid.localeCompare(b.uid));
  for(const node of devices){
    const b=node.building,power=clamp(powerRatioForBuilding?.(b)??1,0,1);
    b.thermalProcessedL=0;
    if(power<.8){b.status="PAUSED_POWER";continue}
    const capacity=clamp(b.thermalMaxFlowLps,0,1000,80)*dt;
    const processed=Math.min(Math.max(0,transferredL),capacity);
    if(processed<=EPSILON){b.status="WAITING_FLOW";continue}
    const configuredTarget=clamp(b.targetTemperatureC,-100,500,b.type==="fluidHeater"?120:5);
    const target=b.type==="fluidHeater"?Math.max(next,configuredTarget):Math.min(next,configuredTarget);
    const rate=b.type==="fluidHeater"?8:10;
    const flowFraction=transferredL>EPSILON?processed/transferredL:0;
    const maxDelta=rate*dt*power*flowFraction;
    next+=Math.sign(target-next)*Math.min(Math.abs(target-next),maxDelta);
    b.thermalProcessedL=processed;
    b.fluidTempC=next;
    b.status="RUNNING";
    processedL+=processed;
  }
  return {temperatureC:next,processedL};
}

/**
 * Resolves a complete fluid tick. Each litre is accounted for exactly once:
 * finite source extraction + tank withdrawal = delivered volume + leakage,
 * with any pump surplus stored only up to tank capacity.
 */
export function resolveFluidNetworks({
  buildings=[],
  worldNodes={},
  deltaSeconds=.1,
  getRecipe=()=>null,
  canRequestFluid=()=>true,
  powerRatioForBuilding=()=>1,
  state=createFluidState()
}={}){
  const dt=clamp(deltaSeconds,0,10,.1),fluidState=state&&typeof state==="object"?state:createFluidState();
  const consumers=machineFluidPorts(buildings,getRecipe,canRequestFluid,dt);
  const nodes=buildNodes(buildings,consumers);
  const components=buildComponents(nodes);
  const deliveries={},networks=[];
  let totalRequestedL=0,totalDeliveredL=0,totalPumpedL=0,totalLeakedL=0,totalCapturedContaminantsMG=0,incompatibleConnections=0;
  const facilityNodes=nodes.filter(n=>n.role==="facility");
  for(const a of facilityNodes){
    for(const b of facilityNodes){
      if(a.uid>=b.uid||distance(a,b)!==1)continue;
      if(a.fluidType!==b.fluidType)incompatibleConnections++;
    }
  }
  for(const component of components){
    const fluidType=component.nodes[0]?.fluidType;
    if(!isFluidType(fluidType))continue;
    const facilities=component.nodes.filter(n=>n.role==="facility");
    const sinks=component.nodes.filter(n=>n.role==="consumer");
    if(!facilities.length)continue;
    const pumps=facilities.filter(n=>n.type==="fluidPump").map(n=>({node:n,source:sourceForPump(n.building,worldNodes)})).filter(x=>x.source);
    const tanks=facilities.filter(n=>n.type==="fluidTank");
    const pipeNodes=facilities.filter(n=>n.type==="fluidPipe");
    const filters=facilities.filter(n=>n.type==="fluidFilter").sort((a,b)=>a.uid.localeCompare(b.uid));
    const processOutputs=facilities.filter(n=>n.type==="fluidProcessOutput"&&finite(n.building.fluidOutputBufferL)>EPSILON);
    const sourceNodes=[
      ...pumps.map(x=>x.node),
      ...tanks.filter(x=>finite(x.building.fluidVolumeL)>0),
      ...processOutputs
    ];
    const distanceMap=pressureDistances(component,sourceNodes);
    const basePressure=Math.max(
      0,
      ...pumps.map(x=>finite(x.node.building.headPressureKPa,180)),
      ...tanks.filter(x=>finite(x.building.fluidVolumeL)>0).map(x=>finite(x.building.fluidPressureKPa,90)),
      ...processOutputs.map(x=>finite(x.building.fluidOutputPressureKPa,160))
    );
    const maxDistance=Math.max(0,...distanceMap.values());
    const pressureLoss=FLUID_TYPE_INFO[fluidType].pressureLoss;
    const pressureKPa=Math.max(0,basePressure-maxDistance*pressureLoss);
    const pipeRows=pipeNodes.map(node=>{
      const b=node.building,steps=distanceMap.get(node.id)??Infinity;
      const localPressure=Math.max(0,basePressure-(Number.isFinite(steps)?steps:100000)*pressureLoss);
      const pressureRating=clamp(b.maxPressureKPa,50,10000,300);
      const maxFlow=clamp(b.maxFlowLps,0,1000,120);
      const condition=clamp(b.condition,0,100,100);
      const damageFraction=1-condition/100;
      const pressureExcess=Math.max(0,localPressure-pressureRating);
      const damageLeak=condition<=EPSILON?maxFlow:maxFlow*damageFraction*damageFraction*.02;
      const requestedLeakLps=Math.min(maxFlow,clamp(b.leakLps,0,100,0)+damageLeak+pressureExcess*.002);
      return {node,building:b,localPressure,pressureRating,maxFlow,condition,pressureExcess,requestedLeakLps};
    });
    const pipeLimit=pipeRows.length?Math.min(...pipeRows.map(row=>row.pressureRating)):Infinity;
    const pipeFlowLimitLps=pipeRows.length?Math.min(...pipeRows.map(row=>row.maxFlow*row.condition/100)):Infinity;
    const pipeLeakLimitLps=pipeRows.length?Math.min(...pipeRows.map(row=>row.maxFlow)):Infinity;
    const pipeCapacityL=Number.isFinite(pipeFlowLimitLps)?pipeFlowLimitLps*dt:Infinity;
    const pipeLeakCapacityL=Number.isFinite(pipeLeakLimitLps)?pipeLeakLimitLps*dt:Infinity;
    const overPressure=pipeRows.some(row=>row.pressureExcess>EPSILON);
    let pumpAvailableL=0;
    const pumpRows=pumps.map(({node,source})=>{
      const b=node.building,power=clamp(powerRatioForBuilding(b),0,1);
      const sourceL=Math.max(0,finite(source.amount))*100;
      const condition=clamp(b.condition,0,100,100);
      const enabled=power>=.8&&condition>EPSILON;
      const available=enabled?Math.min(clamp(b.maxFlowLps,0,1000,24)*dt*power,sourceL):0;
      if(condition<=EPSILON){b.status="BROKEN";b.activeFailureReason="CONDITION_DEPLETED"}
      else if(power<.8)b.status="PAUSED_POWER";
      else if(sourceL<=EPSILON)b.status="WAITING_INPUT";
      pumpAvailableL+=available;
      return {node,source,available,used:0,power,condition};
    });
    const processRows=processOutputs.map(node=>{
      const b=node.building,available=Math.max(0,finite(b.fluidOutputBufferL));
      const concentration=available>EPSILON?clamp(finite(b.fluidOutputContaminantMG)/available,0,100000,0):0;
      return {node,building:b,available,used:0,contaminationPPM:concentration,
        temperatureC:finite(b.fluidOutputTemperatureC,FLUID_TYPE_INFO[fluidType].temperatureC)};
    });
    const processAvailableL=processRows.reduce((sum,row)=>sum+row.available,0);
    const tankStock=tanks.reduce((sum,n)=>sum+clamp(n.building.fluidVolumeL,0,n.building.fluidCapacityL,0),0);
    const availableL=pumpAvailableL+processAvailableL+tankStock;
    const demandRows=sinks.map(node=>{
      const steps=distanceMap.get(node.id)??Infinity;
      const localPressure=Math.max(0,basePressure-(Number.isFinite(steps)?steps:100000)*pressureLoss);
      const requested=node.rateLps*dt;
      const eligible=localPressure+EPSILON>=node.minPressureKPa;
      totalRequestedL+=requested;
      return {...node,requestedL:requested,demandL:eligible?requested:0,localPressure};
    }).sort((a,b)=>a.priority-b.priority||a.uid.localeCompare(b.uid));
    const requestedLeakL=pipeRows.reduce((sum,row)=>sum+row.requestedLeakLps*dt,0);
    const requestedDemandL=demandRows.reduce((sum,row)=>sum+row.demandL,0);
    const tankHeadroomL=tanks.reduce((sum,node)=>{
      const b=node.building;
      return sum+Math.max(0,clamp(b.fluidCapacityL,100,100000,2000)-clamp(b.fluidVolumeL,0,b.fluidCapacityL,0));
    },0);
    const potentialTankFillL=Math.min(pumpAvailableL+processAvailableL,tankHeadroomL);
    const requestedMovementL=requestedDemandL+requestedLeakL+potentialTankFillL;
    const flowCapacityLimited=Number.isFinite(pipeCapacityL)&&requestedMovementL>pipeCapacityL+EPSILON&&availableL>pipeCapacityL+EPSILON;
    const leakL=Math.min(availableL,requestedLeakL,pipeLeakCapacityL);
    const usableL=Math.max(0,availableL-leakL);
    const deliveryBudgetL=Number.isFinite(pipeCapacityL)?Math.max(0,pipeCapacityL-Math.min(pipeCapacityL,leakL)):Infinity;
    const allocation=allocateByPriority(
      demandRows.map(row=>({...row,id:row.id,demandL:row.demandL})),
      Math.min(usableL,deliveryBudgetL)
    );
    const deliveredRows=demandRows.map(row=>({
      uid:row.uid,fluidType,rowID:row.id,requestedL:row.requestedL,
      deliveredL:allocation.delivered[row.id]||0,
      pressureKPa:row.localPressure,
      contaminationPPM:0,
      building:row.building
    }));
    for(const row of deliveredRows){
      deliveries[row.uid]??={};
      deliveries[row.uid][fluidType]=(deliveries[row.uid][fluidType]||0)+row.deliveredL;
      totalDeliveredL+=row.deliveredL;
    }
    const deliveredL=deliveredRows.reduce((sum,row)=>sum+row.deliveredL,0);
    const consumerNeedL=deliveredL+leakL;
    let pumpRemaining=Math.max(0,consumerNeedL),pumpUsedForConsumers=0;
    for(const row of pumpRows){
      const draw=Math.min(row.available,pumpRemaining);
      row.used+=draw;pumpRemaining-=draw;pumpUsedForConsumers+=draw;
      if(pumpRemaining<=EPSILON)break;
    }
    let processRemaining=pumpRemaining,processUsedForConsumers=0;
    for(const row of processRows){
      const draw=Math.min(row.available,processRemaining);
      row.used+=draw;processRemaining-=draw;processUsedForConsumers+=draw;
      if(processRemaining<=EPSILON)break;
    }
    const tankDraw=Math.max(0,processRemaining);
    let remainingTankDraw=tankDraw,tankDrawContaminantMG=0,tankDrawTemperatureMass=0;
    for(const tank of tanks){
      const b=tank.building,volume=clamp(b.fluidVolumeL,0,b.fluidCapacityL,0);
      const contamination=clamp(b.fluidContaminationPPM,0,100000,0);
      const draw=Math.min(volume,remainingTankDraw);
      tankDrawContaminantMG+=draw*contamination;
      tankDrawTemperatureMass+=draw*finite(b.fluidTempC,FLUID_TYPE_INFO[fluidType].temperatureC);
      b.fluidVolumeL=Math.max(0,volume-draw);
      remainingTankDraw-=draw;
      if(remainingTankDraw<=EPSILON)break;
    }
    let remainingPipeCapacityL=Number.isFinite(pipeCapacityL)?Math.max(0,pipeCapacityL-leakL-deliveredL):Infinity;
    let pumpSurplus=Math.max(0,pumpAvailableL-pumpUsedForConsumers);
    let processSurplus=Math.max(0,processAvailableL-processUsedForConsumers);
    const tankFillRows=[];
    let pumpFillTotal=0,processFillTotal=0,tankFillTotal=0,pumpFillContaminantMG=0,processFillContaminantMG=0;
    for(const tank of tanks){
      if(remainingPipeCapacityL<=EPSILON)break;
      const b=tank.building,capacity=clamp(b.fluidCapacityL,100,100000,2000);
      const volume=clamp(b.fluidVolumeL,0,capacity,0),headroom=Math.max(0,capacity-volume);
      if(headroom<=EPSILON)continue;
      const pumpFill=Math.min(headroom,pumpSurplus,remainingPipeCapacityL);
      pumpSurplus-=pumpFill;remainingPipeCapacityL-=pumpFill;pumpFillTotal+=pumpFill;
      const processFill=Math.min(Math.max(0,headroom-pumpFill),processSurplus,remainingPipeCapacityL);
      processSurplus-=processFill;remainingPipeCapacityL-=processFill;processFillTotal+=processFill;
      const fill=pumpFill+processFill;
      if(fill<=EPSILON)continue;
      tankFillRows.push({building:b,oldVolume:volume,oldTemperatureC:finite(b.fluidTempC,FLUID_TYPE_INFO[fluidType].temperatureC),
        oldContaminationPPM:clamp(b.fluidContaminationPPM,0,100000,0),fill,pumpFill,processFill});
      b.fluidVolumeL=volume+fill;b.fluidType=fluidType;
      b.fluidTempC=finite(b.fluidTempC,FLUID_TYPE_INFO[fluidType].temperatureC);
      tankFillTotal+=fill;
    }
    /* Apply the actual per-source draw after consumers and tank fills have been allocated. */
    const pumpUseTarget=pumpUsedForConsumers+pumpFillTotal;
    let pumpUsed=0,pumpContaminantMG=0,pumpTemperatureMass=0;
    for(const row of pumpRows){
      const draw=Math.min(row.available,pumpUseTarget-pumpUsed);
      if(draw<=0)continue;
      const sourceContamination=clamp(row.source.contaminationPPM,0,100000,0);
      pumpContaminantMG+=draw*sourceContamination;
      pumpTemperatureMass+=draw*finite(row.source.temperatureC,FLUID_TYPE_INFO[fluidType].temperatureC);
      row.source.amount=Math.max(0,finite(row.source.amount)-draw/100);
      totalPumpedL+=draw;pumpUsed+=draw;
      const b=row.node.building,maxFlow=Math.max(EPSILON,clamp(b.maxFlowLps,0,1000,24)*dt);
      const loadRatio=clamp(draw/maxFlow,0,2,0);
      b.pumpRuntimeSeconds=Math.max(0,finite(b.pumpRuntimeSeconds))+dt;
      b.condition=clamp(finite(b.condition,100)-dt*(.0003+.0007*loadRatio),0,100,100);
      if(b.condition<=EPSILON){
        b.condition=0;b.status="BROKEN";b.activeFailureReason="CONDITION_DEPLETED";
        b.pumpFailureCount=Math.max(0,finite(b.pumpFailureCount))+1;
      }else b.status="RUNNING";
    }
    const processUseTarget=processUsedForConsumers+processFillTotal;
    let processUsed=0,processContaminantMG=0,processTemperatureMass=0;
    for(const row of processRows){
      const draw=Math.min(row.available,processUseTarget-processUsed);
      if(draw<=0)continue;
      processContaminantMG+=draw*row.contaminationPPM;
      processTemperatureMass+=draw*row.temperatureC;
      const b=row.building,oldVolume=Math.max(EPSILON,finite(b.fluidOutputBufferL));
      const oldMass=Math.max(0,finite(b.fluidOutputContaminantMG));
      const remaining=oldVolume-draw;
      const remainingMass=Math.max(0,oldMass-draw*row.contaminationPPM);
      b.fluidOutputBufferL=Math.max(0,remaining);
      b.fluidOutputContaminantMG=remaining>EPSILON?remainingMass:0;
      processUsed+=draw;
    }
    /* Attribute source contaminant mass to tank fill using the exact draw proportions. */
    const transferredL=deliveredL+leakL+tankFillTotal;
    const circulatingL=deliveredL+tankFillTotal;
    let transferredContaminantMG=pumpContaminantMG+processContaminantMG+tankDrawContaminantMG;
    const leakedContaminantsMG=transferredL>EPSILON?transferredContaminantMG*(leakL/transferredL):0;
    transferredContaminantMG=Math.max(0,transferredContaminantMG-leakedContaminantsMG);
    let capturedInNetworkMG=0,exhaustedFilterCount=0;
    if(circulatingL>EPSILON){
      for(const filter of filters){
        const b=filter.building,power=clamp(powerRatioForBuilding(b),0,1);
        const capacity=clamp(b.filterMediaCapacityMG,1,10000000,50000);
        const load=clamp(b.filterMediaLoadMG,0,capacity,0);
        const remainingMediaMG=Math.max(0,capacity-load);
        if(remainingMediaMG<=EPSILON){exhaustedFilterCount++;continue}
        if(power<.8)continue;
        const filterVolumeL=Math.min(circulatingL,clamp(b.filterMaxFlowLps,0,1000,80)*dt);
        const concentrationPPM=transferredContaminantMG/circulatingL;
        const efficiency=clamp(b.filterEfficiency,0,1,.9);
        const efficiencyLimitMG=concentrationPPM*filterVolumeL*efficiency;
        const rateLimitMG=clamp(b.filterCaptureMGps,0,100000,500)*dt;
        const capturedMG=Math.min(transferredContaminantMG,remainingMediaMG,efficiencyLimitMG,rateLimitMG);
        if(capturedMG>EPSILON){
          b.filterMediaLoadMG=load+capturedMG;
          transferredContaminantMG=Math.max(0,transferredContaminantMG-capturedMG);
          capturedInNetworkMG+=capturedMG;
          totalCapturedContaminantsMG+=capturedMG;
        }
        if(capacity-b.filterMediaLoadMG<=EPSILON)exhaustedFilterCount++;
      }
    }else{
      const storedVolume=tanks.reduce((sum,t)=>sum+Math.max(0,finite(t.building.fluidVolumeL)),0);
      const storedMass=tanks.reduce((sum,t)=>sum+
        Math.max(0,finite(t.building.fluidVolumeL))*clamp(t.building.fluidContaminationPPM,0,100000,0),0);
      transferredContaminantMG=storedVolume>EPSILON?storedMass/storedVolume:0;
    }
    const networkContaminationPPM=circulatingL>EPSILON?transferredContaminantMG/circulatingL:0;
    const sourceMovedL=pumpUsed+processUsed+tankDraw;
    const storedTemperatures=facilities.map(node=>Number(node.building.fluidTempC)).filter(Number.isFinite);
    const storedTemperatureC=storedTemperatures.length
      ?storedTemperatures.reduce((sum,value)=>sum+value,0)/storedTemperatures.length
      :FLUID_TYPE_INFO[fluidType].temperatureC;
    const incomingTemperatureC=sourceMovedL>EPSILON
      ?(pumpTemperatureMass+processTemperatureMass+tankDrawTemperatureMass)/sourceMovedL
      :storedTemperatureC;
    const thermal=applyThermalCondition(facilities,incomingTemperatureC,transferredL,dt,powerRatioForBuilding);
    const temperatureC=thermal.temperatureC;
    const leakAllocation=requestedLeakL>EPSILON?Math.min(1,leakL/requestedLeakL):0;
    for(const row of pipeRows){
      const b=row.building;
      const actualLeakLps=row.requestedLeakLps*leakAllocation;
      const loadRatio=dt>EPSILON?clamp(transferredL/(Math.max(EPSILON,row.maxFlow*dt)),0,2,0):0;
      const pressureWear=row.pressureExcess>EPSILON?dt*(.00005+row.pressureExcess*.00005):0;
      const flowWear=dt*loadRatio*.00008;
      b.pipeRuntimeSeconds=Math.max(0,finite(b.pipeRuntimeSeconds))+dt;
      b.actualLeakLps=actualLeakLps;
      b.condition=clamp(row.condition-pressureWear-flowWear,0,100,100);
      if(b.condition<=EPSILON){b.condition=0;b.status="BROKEN";b.activeFailureReason="PRESSURE_OR_WEAR"}
      else if(actualLeakLps>EPSILON)b.status="LEAKING";
      else if(transferredL>EPSILON)b.status="RUNNING";
      else b.status="IDLE";
    }
    for(const row of deliveredRows){
      row.contaminationPPM=networkContaminationPPM;
      if(FLUID_CONVERTER_CONFIG[row.building?.type]){
        row.building.lastFluidInputContaminationPPM=networkContaminationPPM;
        row.building.lastFluidInputNetworkID="FN-"+fluidType+"-"+facilities.map(x=>x.uid).sort()[0];
        row.building.fluidInputNetworkID=row.building.lastFluidInputNetworkID;
      }
    }
    for(const fill of tankFillRows){
      const totalVolume=fill.oldVolume+fill.fill;
      const oldMass=fill.oldVolume*fill.oldContaminationPPM;
      fill.building.fluidContaminationPPM=totalVolume>EPSILON
        ?(oldMass+fill.fill*networkContaminationPPM)/totalVolume
        :networkContaminationPPM;
      fill.building.fluidTempC=totalVolume>EPSILON
        ?(fill.oldVolume*fill.oldTemperatureC+fill.fill*temperatureC)/totalVolume
        :temperatureC;
    }
    for(const node of facilities)if(node.building){
      if(node.type==="fluidProcessOutput"){
        node.building.fluidOutputNetworkID="FN-"+fluidType+"-"+facilities.map(x=>x.uid).sort()[0];
      }else{
        node.building.fluidNetworkID="FN-"+fluidType+"-"+facilities.map(x=>x.uid).sort()[0];
      }
      node.building.fluidPressureKPa=pressureKPa;
      node.building.fluidFlowLps=dt>0?transferredL/dt:0;
      node.building.fluidTempC=temperatureC;
      node.building.lastFluidContaminationPPM=networkContaminationPPM;
    }
    const totalStoredL=tanks.reduce((sum,n)=>sum+Math.max(0,finite(n.building.fluidVolumeL)),0);
    const filterCount=filters.length;
    const network={
      id:"FN-"+fluidType+"-"+facilities.map(x=>x.uid).sort()[0],
      fluidType,name:FLUID_TYPE_INFO[fluidType].name,
      facilityCount:facilities.length,pipeCount:pipeNodes.length,pumpCount:pumps.length,
      distributorCount:facilities.filter(n=>n.type==="fluidDistributor").length,
      damagedPipeCount:pipeRows.filter(row=>row.building.condition<99.999).length,
      leakingPipeCount:pipeRows.filter(row=>finite(row.building.actualLeakLps)>EPSILON).length,
      brokenPipeCount:pipeRows.filter(row=>finite(row.building.condition,100)<=EPSILON).length,
      brokenPumpCount:pumps.filter(row=>finite(row.node.building.condition,100)<=EPSILON).length,
      thermalDeviceCount:facilities.filter(n=>n.type==="fluidHeater"||n.type==="fluidCooler").length,
      thermalProcessedL:thermal.processedL,
      maxPipePressureKPa:pipeRows.length?Math.max(...pipeRows.map(row=>row.localPressure)):pressureKPa,
      processOutputCount:processOutputs.length,
      tankCount:tanks.length,filterCount,exhaustedFilterCount,consumerCount:sinks.length,
      requestedL:demandRows.reduce((sum,row)=>sum+row.requestedL,0),
      deliveredL,flowLps:dt>0?deliveredL/dt:0,
      throughputLps:dt>0?transferredL/dt:0,
      pipeCapacityLps:Number.isFinite(pipeFlowLimitLps)?pipeFlowLimitLps:null,
      flowCapacityLimited,
      pressureKPa,temperatureC,contaminationPPM:networkContaminationPPM,
      capturedContaminantsMG:capturedInNetworkMG,
      leakedContaminantsMG,
      storedL:totalStoredL,
      capacityL:tanks.reduce((sum,n)=>sum+Math.max(0,finite(n.building.fluidCapacityL)),0),
      leakedL:leakL,
      overPressure,
      consumers:deliveredRows.map(row=>({
        uid:row.uid,requestedL:row.requestedL,deliveredL:row.deliveredL,
        pressureKPa:row.pressureKPa,contaminationPPM:row.contaminationPPM
      }))
    };
    networks.push(network);
    totalLeakedL+=leakL;
  }
  fluidState.schemaVersion=4;
  fluidState.tick=Math.max(0,Math.floor(finite(fluidState.tick))+1);
  fluidState.networks=networks;
  fluidState.delivered=deliveries;
  fluidState.totalRequestedL=totalRequestedL;
  fluidState.totalDeliveredL=totalDeliveredL;
  fluidState.totalPumpedL=totalPumpedL;
  fluidState.totalLeakedL=totalLeakedL;
  fluidState.totalLeakedContaminantsMG=Math.max(0,finite(fluidState.totalLeakedContaminantsMG,0))+
    networks.reduce((sum,network)=>sum+Math.max(0,finite(network.leakedContaminantsMG)),0);
  fluidState.totalCapturedContaminantsMG=Math.max(0,finite(fluidState.totalCapturedContaminantsMG,0))+totalCapturedContaminantsMG;
  fluidState.incompatibleConnections=incompatibleConnections;
  fluidState.lastErrors=[];
  return {state:fluidState,deliveries,networks,metrics:{
    totalRequestedL,totalDeliveredL,totalPumpedL,totalLeakedL,totalCapturedContaminantsMG,
    totalLeakedContaminantsMG:networks.reduce((sum,network)=>sum+Math.max(0,finite(network.leakedContaminantsMG)),0),
    incompatibleConnections,networkCount:networks.length
  }};
}

/** Advances powered fluid phase-change equipment after input networks resolve.
 * Volumes are game-equivalent litres; condenser recovery losses are explicitly counted.
 */
export function advanceFluidConverters({buildings=[],fluidState=createFluidState(),deltaSeconds=.1,powerRatioForBuilding=()=>1}={}){
  const dt=clamp(deltaSeconds,0,10,.1);
  let convertedL=0,conversionLossL=0,changed=false,waitingForTemperature=0,blockedByOutput=0;
  for(const building of buildings){
    const config=FLUID_CONVERTER_CONFIG[building?.type];
    if(!config)continue;
    normalizeFluidFacility(building);
    const power=clamp(powerRatioForBuilding(building),0,1);
    const delivered=Math.max(0,finite(fluidState.delivered?.[building.uid]?.[config.inputFluidType]));
    if(delivered>EPSILON){
      const inputCapacity=clamp(building.fluidInputBufferCapacityL,10,10000,config.inputBufferCapacityL);
      const accepted=Math.min(delivered,Math.max(0,inputCapacity-building.fluidInputBufferL));
      if(accepted>EPSILON){
        const incomingPPM=clamp(building.lastFluidInputContaminationPPM,0,100000,0);
        building.fluidInputBufferL+=accepted;
        building.fluidInputContaminantMG+=accepted*incomingPPM;
        changed=true;
      }
    }
    if(power<.8){
      building.status="PAUSED_POWER";
      continue;
    }
    const processTemp=finite(building.processTemperatureC,config.initialTemperatureC);
    const deltaTemp=config.targetTemperatureC-processTemp;
    const nextTemp=processTemp+Math.sign(deltaTemp)*Math.min(Math.abs(deltaTemp),config.temperatureRateCps*dt*power);
    if(Math.abs(nextTemp-processTemp)>EPSILON){building.processTemperatureC=nextTemp;changed=true}
    const ready=building.type==="fluidBoiler"?building.processTemperatureC+EPSILON>=config.targetTemperatureC:building.processTemperatureC<=config.targetTemperatureC+EPSILON;
    if(!ready){building.status="CONDITIONING";waitingForTemperature++;continue}
    const outputCapacity=clamp(building.fluidOutputBufferCapacityL,10,10000,config.outputBufferCapacityL);
    const outputVolume=clamp(building.fluidOutputBufferL,0,outputCapacity,0);
    const outputRoom=Math.max(0,outputCapacity-outputVolume);
    const yieldRatio=config.outputYield;
    const inputLimit=Math.min(
      clamp(building.fluidProcessFlowLps,0,1000,config.processFlowLps)*dt,
      Math.max(0,finite(building.fluidInputBufferL)),
      outputRoom/Math.max(EPSILON,yieldRatio)
    );
    if(inputLimit<=EPSILON){
      building.status=outputRoom<=EPSILON?"PAUSED_OUTPUT":"WAITING_INPUT";
      if(outputRoom<=EPSILON)blockedByOutput++;
      continue;
    }
    const inputVolume=Math.max(EPSILON,finite(building.fluidInputBufferL));
    const inputPPM=clamp(finite(building.fluidInputContaminantMG)/inputVolume,0,100000,0);
    const consumedMassMG=inputLimit*inputPPM;
    const outputL=inputLimit*yieldRatio;
    const oldOutputMass=Math.max(0,finite(building.fluidOutputContaminantMG));
    building.fluidInputBufferL=Math.max(0,inputVolume-inputLimit);
    building.fluidInputContaminantMG=Math.max(0,finite(building.fluidInputContaminantMG)-consumedMassMG);
    if(building.fluidInputBufferL<=EPSILON){building.fluidInputBufferL=0;building.fluidInputContaminantMG=0}
    building.fluidOutputBufferL=outputVolume+outputL;
    building.fluidOutputContaminantMG=oldOutputMass+consumedMassMG;
    building.fluidOutputTemperatureC=building.processTemperatureC;
    building.fluidConvertedL=Math.max(0,finite(building.fluidConvertedL))+inputLimit;
    const loss=Math.max(0,inputLimit-outputL);
    building.fluidConversionLossL=Math.max(0,finite(building.fluidConversionLossL))+loss;
    building.status="RUNNING";
    building.lastFluidConversionTick=Math.max(0,Math.floor(finite(building.lastFluidConversionTick)))+1;
    convertedL+=inputLimit;conversionLossL+=loss;changed=true;
  }
  fluidState.totalConvertedL=Math.max(0,finite(fluidState.totalConvertedL))+convertedL;
  fluidState.totalConversionLossL=Math.max(0,finite(fluidState.totalConversionLossL))+conversionLossL;
  return {convertedL,conversionLossL,changed,waitingForTemperature,blockedByOutput};
}

export function validateFluidState({buildings=[],worldNodes={},networks=[]}={}){
  const errors=[],ids=new Set();
  for(const b of buildings){
    if(!FACILITY_SET.has(b?.type))continue;
    if(ids.has(String(b.uid)))errors.push("duplicate-fluid-facility:"+b.uid);
    ids.add(String(b.uid));
    const expectedFluidType=FLUID_CONVERTER_CONFIG[b.type]?.inputFluidType||b.fluidType;
    if(!isFluidType(expectedFluidType))errors.push("invalid-fluid-type:"+b.uid);
    if(b.type==="fluidTank"){
      const volume=Number(b.fluidVolumeL),capacity=Number(b.fluidCapacityL),contamination=Number(b.fluidContaminationPPM??0);
      if(!Number.isFinite(volume)||!Number.isFinite(capacity)||capacity<=0||volume<0||volume>capacity+EPSILON)errors.push("invalid-tank-volume:"+b.uid);
      if(!Number.isFinite(contamination)||contamination<0||contamination>100000)errors.push("invalid-tank-contamination:"+b.uid);
    }
    if(FLUID_CONVERTER_CONFIG[b.type]){
      const input=Number(b.fluidInputBufferL??0),inputCapacity=Number(b.fluidInputBufferCapacityL??FLUID_CONVERTER_CONFIG[b.type].inputBufferCapacityL);
      const output=Number(b.fluidOutputBufferL??0),outputCapacity=Number(b.fluidOutputBufferCapacityL??FLUID_CONVERTER_CONFIG[b.type].outputBufferCapacityL);
      const inputMass=Number(b.fluidInputContaminantMG??0),outputMass=Number(b.fluidOutputContaminantMG??0);
      const processTemp=Number(b.processTemperatureC??FLUID_CONVERTER_CONFIG[b.type].initialTemperatureC);
      const converted=Number(b.fluidConvertedL??0),conversionLoss=Number(b.fluidConversionLossL??0);
      if(!Number.isFinite(input)||!Number.isFinite(inputCapacity)||inputCapacity<=0||input<0||input>inputCapacity+EPSILON)errors.push("invalid-converter-input-buffer:"+b.uid);
      if(!Number.isFinite(output)||!Number.isFinite(outputCapacity)||outputCapacity<=0||output<0||output>outputCapacity+EPSILON)errors.push("invalid-converter-output-buffer:"+b.uid);
      if(!Number.isFinite(inputMass)||inputMass<0||inputMass>input*100000+EPSILON)errors.push("invalid-converter-input-contamination:"+b.uid);
      if(!Number.isFinite(outputMass)||outputMass<0||outputMass>output*100000+EPSILON)errors.push("invalid-converter-output-contamination:"+b.uid);
      if(!Number.isFinite(processTemp)||processTemp< -100||processTemp>1000)errors.push("invalid-converter-temperature:"+b.uid);
      if(!Number.isFinite(converted)||converted<0||!Number.isFinite(conversionLoss)||conversionLoss<0)errors.push("invalid-converter-production-ledger:"+b.uid);
    }
    if(b.type==="fluidValve"&&typeof b.valveOpen!=="boolean")errors.push("invalid-valve-state:"+b.uid);
    if(b.type==="fluidPump"&&(
      !Number.isFinite(Number(b.condition??100))||Number(b.condition??100)<0||Number(b.condition??100)>100||
      !Number.isFinite(Number(b.maxFlowLps??24))||Number(b.maxFlowLps??24)<0||Number(b.maxFlowLps??24)>1000||
      !Number.isFinite(Number(b.headPressureKPa??180))||Number(b.headPressureKPa??180)<0||Number(b.headPressureKPa??180)>5000
    ))errors.push("invalid-pump-condition-or-rating:"+b.uid);
    if(b.type==="fluidPipe"&&(
      !Number.isFinite(Number(b.condition))||b.condition<0||b.condition>100||
      (b.maxFlowLps!==undefined&&(!Number.isFinite(Number(b.maxFlowLps))||Number(b.maxFlowLps)<0||Number(b.maxFlowLps)>1000))||
      (b.maxPressureKPa!==undefined&&(!Number.isFinite(Number(b.maxPressureKPa))||Number(b.maxPressureKPa)<50||Number(b.maxPressureKPa)>10000))||
      (b.leakLps!==undefined&&(!Number.isFinite(Number(b.leakLps))||Number(b.leakLps)<0||Number(b.leakLps)>100))||
      (b.actualLeakLps!==undefined&&(!Number.isFinite(Number(b.actualLeakLps))||Number(b.actualLeakLps)<0||Number(b.actualLeakLps)>100))
    ))errors.push("invalid-pipe-condition-or-flow:"+b.uid);
    if((b.type==="fluidHeater"||b.type==="fluidCooler")&&(
      !Number.isFinite(Number(b.targetTemperatureC??(b.type==="fluidHeater"?120:5)))||
      !Number.isFinite(Number(b.thermalMaxFlowLps??80))||Number(b.thermalMaxFlowLps??80)<0||Number(b.thermalMaxFlowLps??80)>1000
    ))errors.push("invalid-thermal-facility-rating:"+b.uid);
    if(b.type==="fluidFilter"){
      const capacity=Number(b.filterMediaCapacityMG??50000),load=Number(b.filterMediaLoadMG??0);
      const efficiency=Number(b.filterEfficiency??.9),flow=Number(b.filterMaxFlowLps??80),rate=Number(b.filterCaptureMGps??500);
      if(!Number.isFinite(capacity)||capacity<=0||!Number.isFinite(load)||load<0||load>capacity+EPSILON||
        !Number.isFinite(efficiency)||efficiency<0||efficiency>1||
        !Number.isFinite(flow)||flow<0||flow>1000||
        !Number.isFinite(rate)||rate<0||rate>100000)errors.push("invalid-filter-media-or-rating:"+b.uid);
    }
  }
  for(const [key,node] of Object.entries(worldNodes||{})){
    if(node?.type!=="water"&&node?.type!=="oil")continue;
    if(!Number.isFinite(Number(node.amount))||Number(node.amount)<-EPSILON||
      (node.contaminationPPM!==undefined&&(!Number.isFinite(Number(node.contaminationPPM))||Number(node.contaminationPPM)<0||Number(node.contaminationPPM)>100000)))errors.push("invalid-fluid-source:"+key);
  }
  for(const network of networks){
    if(!isFluidType(network.fluidType)||!Number.isFinite(Number(network.pressureKPa))||Number(network.pressureKPa)<0)errors.push("invalid-fluid-network:"+network.id);
    if(network.contaminationPPM!==undefined&&(!Number.isFinite(Number(network.contaminationPPM))||Number(network.contaminationPPM)<0||Number(network.contaminationPPM)>100000))errors.push("invalid-fluid-network-contamination:"+network.id);
    if(Number(network.deliveredL)>Number(network.requestedL)+EPSILON)errors.push("fluid-overdelivery:"+network.id);
    if(Number(network.leakedL)<-EPSILON||Number(network.leakedContaminantsMG)<-EPSILON)errors.push("invalid-fluid-network-loss:"+network.id);
  }
  return {valid:errors.length===0,errors,facilityCount:ids.size,networkCount:networks.length};
}

export function setFluidValve(building,open){
  if(building?.type!=="fluidValve")return false;
  building.valveOpen=!!open;return true;
}

export function replaceFluidFilterMedia(building){
  if(building?.type!=="fluidFilter")return false;
  const load=clamp(building.filterMediaLoadMG,0,10000000,0);
  if(load<=EPSILON)return false;
  building.filterMediaLoadMG=0;
  return true;
}

export function repairFluidFacility(building){
  if(!building||!["fluidPipe","fluidPump"].includes(building.type))return false;
  normalizeFluidFacility(building);
  if(finite(building.condition,100)>=100-EPSILON)return false;
  building.condition=100;
  building.status="IDLE";
  building.activeFailureReason=null;
  if(building.type==="fluidPipe"){
    building.leakLps=0;
    building.actualLeakLps=0;
    building.pipeRuntimeSeconds=0;
  }else{
    building.pumpRuntimeSeconds=0;
  }
  return true;
}

export function setFluidType(building,fluidType){
  if(!building||!FACILITY_SET.has(building.type)||!isFluidType(fluidType))return false;
  if(building.type==="fluidPump"&&!["water","fuel"].includes(fluidType))return false;
  if(FLUID_CONVERTER_CONFIG[building.type])return false;
  if(building.type==="fluidTank"&&finite(building.fluidVolumeL)>EPSILON&&building.fluidType!==fluidType)return false;
  building.fluidType=fluidType;return true;
}
