/* Deterministic pipe-network simulation. Fluid quantities are litres; flow rates are L/s. */
export const FLUID_PIPE_FLOW_LPS = 12;
export const FLUID_MIN_POWER_RATIO = 0.8;
export const FLUID_DEFAULT_PUMP_PRESSURE_KPA = 300;
export const FLUID_DEFAULT_TANK_PRESSURE_KPA = 150;
export const FLUID_DEFAULT_PIPE_PRESSURE_DROP_KPA = 4;
export const FLUID_DEFAULT_MIN_CONSUMER_PRESSURE_KPA = 40;
export const FLUID_CONNECTOR_TYPES = Object.freeze(["fluidPipe","fluidTank","fluidValve","fluidPump"]);
const FLUID_ITEMS = new Set(["water","crudeOil","oil","waterBucket","lavaBucket"]);
const DIRECTIONS = Object.freeze([{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}]);
const finite = (value,fallback=0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const nonNegative = value => Math.max(0,finite(value));
const keyOf = (x,y) => Math.round(finite(x))+","+Math.round(finite(y));
const isConnector = building => FLUID_CONNECTOR_TYPES.includes(building?.type);
const compareUID = (a,b) => String(a?.uid??"").localeCompare(String(b?.uid??""));
function findFluidPath(adjacency,startUID,targetUID){
  const start=String(startUID||""),target=String(targetUID||"");
  if(!start||!target)return [];
  if(start===target)return [start];
  const queue=[start],previous=new Map([[start,null]]);
  for(let cursor=0;cursor<queue.length;cursor++){
    const current=queue[cursor];
    const neighbours=[...(adjacency.get(current)||[])].map(node=>String(node.uid)).sort();
    for(const next of neighbours){
      if(previous.has(next))continue;
      previous.set(next,current);
      if(next===target){
        const path=[target];let step=current;
        while(step!==null){path.push(step);step=previous.get(step)}
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return [];
}


export function isFluidResource(itemID,item=null){
  return FLUID_ITEMS.has(String(itemID)) || String(itemID).startsWith("molten") || item?.kind==="fluid";
}

/**
 * Resolve pipe-connected fluid islands and move real fluid into machine input buffers.
 * Tank state is stored directly on each building: fluidType, fluidAmount, fluidCapacityL.
 * The callbacks deliberately keep the game inventory and world-resource stores authoritative.
 */
export function resolveFluidNetworks({
  buildings=[],
  directions=DIRECTIONS,
  deltaSeconds=0,
  getFluidSource=()=>null,
  getFluidDemand=()=>[],
  getFluidBuffered=()=>0,
  getPowerRatio=()=>1,
  onSourceWithdraw=()=>{},
  onDeliver=()=>{}
}={}){
  if(!Array.isArray(buildings)||!Array.isArray(directions)||directions.length!==4)throw new TypeError("Fluid network buildings and four directions are required");
  const dt=nonNegative(deltaSeconds),connectors=buildings.filter(isConnector).sort((a,b)=>finite(a.y)-finite(b.y)||finite(a.x)-finite(b.x)||compareUID(a,b));
  const openConnectors=connectors.filter(b=>b.type!=="fluidValve"||b.valveOpen!==false);
  const atCell=new Map(openConnectors.map(b=>[keyOf(b.x,b.y),b]));
  const indexByUID=new Map(openConnectors.map((b,i)=>[String(b.uid),i]));
  const parent=openConnectors.map((_,i)=>i);
  const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
  const union=(a,b)=>{const x=find(a),y=find(b);if(x!==y)parent[y]=x};
  const adjacencyByUID=new Map(openConnectors.map(building=>[String(building.uid),[]]));
  for(let i=0;i<openConnectors.length;i++){
    const building=openConnectors[i];
    for(const direction of directions){
      const neighbour=atCell.get(keyOf(finite(building.x)+direction.x,finite(building.y)+direction.y));
      if(!neighbour)continue;
      const j=indexByUID.get(String(neighbour.uid));
      if(j!==undefined){
        union(i,j);
        adjacencyByUID.get(String(building.uid))?.push(neighbour);
      }
    }
  }
  const grouped=new Map();
  openConnectors.forEach((building,index)=>{
    const root=find(index);
    if(!grouped.has(root))grouped.set(root,[]);
    grouped.get(root).push(building);
  });
  const components=[...grouped.values()].map(nodes=>nodes.sort(compareUID)).sort((a,b)=>compareUID(a[0],b[0]));
  const networkByCell=new Map(),connectorNetworks={},consumerNetworks={};
  const networks=components.map((nodes,index)=>{
    const id="fluid-"+String(nodes[0].uid??(nodes[0].x+","+nodes[0].y));
    const nodeUIDs=new Set(nodes.map(node=>String(node.uid)));
    const adjacency=new Map(nodes.map(node=>[String(node.uid),(adjacencyByUID.get(String(node.uid))||[]).filter(next=>nodeUIDs.has(String(next.uid)))]));
    const network={id,nodes,adjacency,pipeCount:nodes.filter(b=>b.type==="fluidPipe").length,tanks:nodes.filter(b=>b.type==="fluidTank"),pumps:nodes.filter(b=>b.type==="fluidPump"),valves:connectors.filter(b=>b.type==="fluidValve"&&nodes.some(n=>Math.abs(finite(n.x)-finite(b.x))+Math.abs(finite(n.y)-finite(b.y))===1))};
    for(const node of nodes){networkByCell.set(keyOf(node.x,node.y),network);connectorNetworks[String(node.uid)]=id}
    return network;
  });
  const consumers=buildings.filter(b=>!isConnector(b)&&!["belt","beltAdaptive","catalog_maglev_conveyor"].includes(b.type)).sort(compareUID);
  const consumerConnections=new Map();
  for(const consumer of consumers){
    const adjacent=new Map();
    for(const direction of directions){
      const key=keyOf(finite(consumer.x)+direction.x,finite(consumer.y)+direction.y);
      const connector=atCell.get(key),network=networkByCell.get(key);
      if(connector&&network)adjacent.set(network.id,{network,connectorUID:String(connector.uid)});
    }
    if(adjacent.size){
      consumerConnections.set(consumer,[...adjacent.values()].sort((a,b)=>a.network.id.localeCompare(b.network.id)));
      consumerNetworks[String(consumer.uid)]=[...adjacent.keys()].sort();
    }
  }
  const summaries=[],deliveries=[],sourceDraws=[];
  let totalProducedLiters=0,totalDeliveredLiters=0,totalStoredLiters=0,totalOverflowLiters=0;
  for(const network of networks){
    const {id,nodes,pumps,tanks,pipeCount}=network;
    const storedByTank=tanks.map(tank=>{
      const capacity=nonNegative(tank.fluidCapacityL??1000);
      const amount=Math.min(capacity,nonNegative(tank.fluidAmount));
      tank.fluidCapacityL=capacity;tank.fluidAmount=amount;
      return {tank,capacity,amount,fluidID:amount>0?String(tank.fluidType||""):"",pressureKPa:nonNegative(tank.fluidPressureKPa??tank.pressureKPa??FLUID_DEFAULT_TANK_PRESSURE_KPA)};
    });
    const unknownTankFluid=storedByTank.some(x=>x.amount>1e-9&&!x.fluidID);
    const tankTypes=[...new Set(storedByTank.filter(x=>x.amount>1e-9).map(x=>x.fluidID).filter(Boolean))];
    const pumpSources=pumps.map(pump=>{
      const source=getFluidSource(pump);
      const ratio=nonNegative(getPowerRatio(pump));
      return {pump,source:source&&typeof source==="object"?source:null,ratio,
        fluidID:source?.fluidID?String(source.fluidID):"",
        available:nonNegative(source?.available),
        rateLps:nonNegative(source?.rateLps??pump.fluidRateLps??6),
        pressureKPa:nonNegative(source?.pressureKPa??pump.pressureKPa??pump.maxPressureKPa??FLUID_DEFAULT_PUMP_PRESSURE_KPA),
        drawnLiters:0};
    }).filter(row=>row.source&&row.fluidID&&row.available>0);
    const activeSources=pumpSources.filter(row=>row.ratio>=FLUID_MIN_POWER_RATIO&&row.rateLps>0);
    const fluidTypes=[...new Set([...tankTypes,...activeSources.map(row=>row.fluidID)])];
    const consumersForNetwork=[];
    for(const [consumer,adjacent] of consumerConnections){
      const connection=adjacent.find(candidate=>candidate.network.id===id);
      if(connection){
        const demands=getFluidDemand(consumer)||[];
        if(Array.isArray(demands))for(const demand of demands){
          if(!demand?.fluidID||!isFluidResource(demand.fluidID))continue;
          if(nonNegative(demand.required)>nonNegative(getFluidBuffered(consumer,String(demand.fluidID))))consumersForNetwork.push({consumer,connectorUID:connection.connectorUID,fluidID:String(demand.fluidID),required:nonNegative(demand.required),priority:finite(consumer.fluidPriority,1)});
        }
      }
    }
    consumersForNetwork.sort((a,b)=>a.priority-b.priority||compareUID(a.consumer,b.consumer)||a.fluidID.localeCompare(b.fluidID));
    const baseSummary={id,pipeCount,tankCount:tanks.length,pumpCount:pumps.length,valveCount:network.valves.length,consumerCount:new Set(consumersForNetwork.map(x=>x.consumer.uid)).size,fluidID:fluidTypes.length===1?fluidTypes[0]:null,producedLiters:0,deliveredLiters:0,storedLiters:storedByTank.reduce((sum,x)=>sum+x.amount,0),overflowLiters:0,flowCapacityLps:pipeCount>0?FLUID_PIPE_FLOW_LPS:0,aggregatePipeCapacityLps:pipeCount*FLUID_PIPE_FLOW_LPS,minimumPressureKPa:null,maximumPressureKPa:null,status:"IDLE"};
    if(pipeCount===0){baseSummary.status="PIPE_REQUIRED";summaries.push(baseSummary);continue}
    if(unknownTankFluid){baseSummary.status="UNKNOWN_TANK_FLUID";summaries.push(baseSummary);continue}
    if(fluidTypes.length>1){baseSummary.status="MIXED_FLUID";summaries.push(baseSummary);continue}
    const fluidID=fluidTypes[0]||"";
    if(!fluidID){baseSummary.status=pumps.length&&pumpSources.length===0?"NO_SOURCE":"IDLE";summaries.push(baseSummary);continue}
    const tankStock=storedByTank.filter(x=>x.fluidID===fluidID).reduce((sum,x)=>sum+x.amount,0);
    const tankRoom=storedByTank.reduce((sum,x)=>sum+Math.max(0,x.capacity-x.amount),0);
    const demandRows=consumersForNetwork.filter(row=>row.fluidID===fluidID).map(row=>({...row,need:Math.max(0,row.required-nonNegative(getFluidBuffered(row.consumer,row.fluidID)))})).filter(row=>row.need>1e-9);
    const demandTotal=demandRows.reduce((sum,row)=>sum+row.need,0);
    const potentialPumpOutput=activeSources.reduce((sum,row)=>sum+Math.min(row.available,row.rateLps*dt),0);
    const desiredPumpOutput=Math.min(potentialPumpOutput,Math.max(0,demandTotal+tankRoom-tankStock));
    let pumpRemaining=desiredPumpOutput,produced=0;
    for(const row of activeSources.sort((a,b)=>compareUID(a.pump,b.pump))){
      if(pumpRemaining<=1e-9)break;
      const amount=Math.min(pumpRemaining,row.available,row.rateLps*dt);
      if(amount<=1e-9)continue;
      onSourceWithdraw(row.pump,amount,fluidID);
      sourceDraws.push({networkID:id,pumpUID:String(row.pump.uid),fluidID,quantity:amount});
      row.pump.fluidStatus="RUNNING";row.drawnLiters+=amount;pumpRemaining-=amount;produced+=amount;
    }
    for(const row of pumpSources)if(row.ratio<FLUID_MIN_POWER_RATIO)row.pump.fluidStatus="PAUSED_POWER";
    let stock=tankStock+produced,delivered=0,minimumPressure=Infinity,maximumPressure=0;
    const pipeRemaining=new Map(nodes.filter(node=>node.type==="fluidPipe").map(node=>[String(node.uid),FLUID_PIPE_FLOW_LPS*dt]));
    const sourceCandidates=[
      ...activeSources.filter(row=>row.drawnLiters>1e-9).map(row=>({uid:String(row.pump.uid),pressureKPa:row.pressureKPa,kind:"PUMP"})),
      ...storedByTank.filter(row=>row.fluidID===fluidID&&row.amount>1e-9).map(row=>({uid:String(row.tank.uid),pressureKPa:row.pressureKPa,kind:"TANK"}))
    ];
    for(const row of demandRows){
      if(dt<=0)break;
      const routeCandidates=sourceCandidates.map(source=>({source,path:findFluidPath(network.adjacency,source.uid,row.connectorUID)}))
        .filter(route=>route.path.length>1)
        .sort((a,b)=>a.path.length-b.path.length||b.source.pressureKPa-a.source.pressureKPa||a.source.uid.localeCompare(b.source.uid));
      if(!routeCandidates.length){row.consumer.fluidStatus="NO_PRESSURE_PATH";continue}
      const route=routeCandidates[0],pathPipes=route.path.map(uid=>nodes.find(node=>String(node.uid)===uid)).filter(node=>node?.type==="fluidPipe");
      const flowRateLps=Math.min(FLUID_PIPE_FLOW_LPS,row.need/dt);
      const pressureLoss=pathPipes.reduce((sum,pipeNode)=>sum+nonNegative(pipeNode.pressureDropKPa??FLUID_DEFAULT_PIPE_PRESSURE_DROP_KPA)*(1+0.5*Math.pow(flowRateLps/FLUID_PIPE_FLOW_LPS,2)),0);
      const pressureKPa=Math.max(0,route.source.pressureKPa-pressureLoss);
      const minimumRequired=nonNegative(row.consumer.minFluidPressureKPa??FLUID_DEFAULT_MIN_CONSUMER_PRESSURE_KPA);
      row.consumer.fluidPressureKPa=pressureKPa;minimumPressure=Math.min(minimumPressure,pressureKPa);maximumPressure=Math.max(maximumPressure,pressureKPa);
      if(pressureKPa+1e-9<minimumRequired){row.consumer.fluidStatus="LOW_PRESSURE";continue}
      if(stock<=1e-9){row.consumer.fluidStatus="NO_FLUID";continue}
      const branchCapacity=pathPipes.length?Math.min(...pathPipes.map(pipeNode=>pipeRemaining.get(String(pipeNode.uid))??0)):0;
      const currentNeed=Math.max(0,row.required-nonNegative(getFluidBuffered(row.consumer,row.fluidID)));
      const amount=Math.min(currentNeed,stock,branchCapacity);
      if(amount<=1e-9){row.consumer.fluidStatus="FLOW_BLOCKED";continue}
      onDeliver(row.consumer,row.fluidID,amount,id);
      deliveries.push({networkID:id,consumerUID:String(row.consumer.uid),fluidID,quantity:amount,pressureKPa,sourceUID:route.source.uid,path:route.path});
      for(const pipeNode of pathPipes)pipeRemaining.set(String(pipeNode.uid),Math.max(0,(pipeRemaining.get(String(pipeNode.uid))??0)-amount));
      row.consumer.fluidStatus="RUNNING";stock-=amount;delivered+=amount;
    }
    for(const row of storedByTank)row.tank.fluidAmount=0;
    let toStore=Math.min(stock,storedByTank.reduce((sum,row)=>sum+row.capacity,0));
    for(const row of storedByTank){
      if(toStore<=1e-9)break;
      const amount=Math.min(toStore,row.capacity);
      if(amount<=1e-9)continue;
      row.tank.fluidType=fluidID;row.tank.fluidAmount=amount;
      toStore-=amount;stock-=amount;
    }
    const stored=tanks.reduce((sum,tank)=>sum+nonNegative(tank.fluidAmount),0);
    const overflow=Math.max(0,stock);
    for(const pump of pumps)if(!pump.fluidStatus||pump.fluidStatus==="NO_SOURCE")pump.fluidStatus=produced>0?"RUNNING":"IDLE";
    baseSummary.fluidID=fluidID;baseSummary.producedLiters=produced;baseSummary.deliveredLiters=delivered;baseSummary.storedLiters=stored;baseSummary.overflowLiters=overflow;baseSummary.minimumPressureKPa=minimumPressure===Infinity?null:minimumPressure;baseSummary.maximumPressureKPa=maximumPressure;baseSummary.status=delivered>0?"RUNNING":demandRows.some(row=>row.consumer.fluidStatus==="LOW_PRESSURE")?"LOW_PRESSURE":stored>0?"STORED":produced>0?"FLOWING":"IDLE";
    summaries.push(baseSummary);
    totalProducedLiters+=produced;totalDeliveredLiters+=delivered;totalStoredLiters+=stored;totalOverflowLiters+=overflow;
  }
  return {networks:summaries,deliveries,sourceDraws,connectorNetworks,consumerNetworks,totals:{producedLiters:totalProducedLiters,deliveredLiters:totalDeliveredLiters,storedLiters:totalStoredLiters,overflowLiters:totalOverflowLiters}};
}
