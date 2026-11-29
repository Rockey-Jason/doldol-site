/* Deterministic factory logistics primitives.
 * Payload metadata is copied at every queue boundary so quality, purity and
 * synthetic provenance survive sorting, merging and shipment.
 */
export const MAX_LOGISTICS_QUEUE_PACKETS = 24;
export const MAX_LOGISTICS_QUEUE_UNITS = 5000;

const clamp=(value,min,max,fallback=min)=>{
  const number=Number(value);
  return Math.max(min,Math.min(max,Number.isFinite(number)?number:fallback));
};
const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;

export function normalizeLogisticsPayload(payload){
  if(!payload||typeof payload!=="object")return null;
  const id=String(payload.id||"");
  const qty=Math.floor(finite(payload.qty,0));
  if(!id||qty<=0)return null;
  const meta=payload.meta&&typeof payload.meta==="object"?payload.meta:{};
  return {
    id,qty,
    meta:{
      quality:clamp(meta.quality,0,100,90),
      purity:clamp(meta.purity,0,100,90),
      synthetic:!!meta.synthetic
    },
    stackID:payload.stackID==null?null:String(payload.stackID)
  };
}

export function logisticsQueueUnits(building){
  return (Array.isArray(building?.logisticsQueue)?building.logisticsQueue:[])
    .reduce((sum,payload)=>sum+Math.max(0,Math.floor(finite(payload?.qty,0))),0);
}

export function canEnqueueLogisticsPayload(building,payload,limits={}){
  const normalized=normalizeLogisticsPayload(payload);
  if(!normalized)return false;
  const queue=Array.isArray(building?.logisticsQueue)?building.logisticsQueue:[];
  const maxPackets=clamp(limits.maxPackets,1,256,MAX_LOGISTICS_QUEUE_PACKETS);
  const maxUnits=clamp(limits.maxUnits,1,100000,MAX_LOGISTICS_QUEUE_UNITS);
  return queue.length<maxPackets&&logisticsQueueUnits(building)+normalized.qty<=maxUnits;
}

export function enqueueLogisticsPayload(building,payload,limits={}){
  const normalized=normalizeLogisticsPayload(payload);
  if(!normalized||!canEnqueueLogisticsPayload(building,normalized,limits))return false;
  building.logisticsQueue??=[];
  building.logisticsQueue.push(normalized);
  building.logisticsQueuedUnits=logisticsQueueUnits(building);
  return true;
}

export function dequeueLogisticsPayload(building){
  if(!Array.isArray(building?.logisticsQueue)||!building.logisticsQueue.length)return null;
  const payload=building.logisticsQueue.shift();
  building.logisticsQueuedUnits=logisticsQueueUnits(building);
  return normalizeLogisticsPayload(payload);
}

export function sorterMatchesPayload({mode="item",filterItemId=null,filterCategory=null,minQuality=90,minPurity=90}={},payload,resources={}){
  const item=normalizeLogisticsPayload(payload);
  if(!item)return false;
  const metadata=resources[item.id]||{};
  if(mode==="category")return !filterCategory||metadata.kind===filterCategory;
  if(mode==="min_quality")return item.meta.quality>=clamp(minQuality,0,100,90);
  if(mode==="min_purity")return item.meta.purity>=clamp(minPurity,0,100,90);
  return !filterItemId||item.id===filterItemId;
}

/** Pick the next available port in a stable round-robin order. */
export function chooseRoundRobinRoute({baseDirection=0,cursor=0,directions=[],canAccept=()=>false}={}){
  if(!Array.isArray(directions)||directions.length===0||typeof canAccept!=="function")return null;
  const count=directions.length;
  const start=((Math.floor(finite(cursor,0))%count)+count)%count;
  const base=((Math.floor(finite(baseDirection,0))%count)+count)%count;
  for(let offset=0;offset<count;offset++){
    const relative=(start+offset)%count;
    const direction=(base+relative)%count;
    if(canAccept(direction,directions[direction],relative)){
      return {direction,nextCursor:(relative+1)%count,relativeIndex:relative};
    }
  }
  return null;
}

export function shipmentQueueUnits(building){
  return (Array.isArray(building?.shipmentQueue)?building.shipmentQueue:[])
    .reduce((sum,payload)=>sum+Math.max(0,Math.floor(finite(payload?.qty,0))),0);
}

export function canAcceptShipmentPayload(building,payload){
  const item=normalizeLogisticsPayload(payload);
  if(!item||!building)return false;
  if(!building.contractItemId||item.id!==building.contractItemId)return false;
  const queue=Array.isArray(building.shipmentQueue)?building.shipmentQueue:[];
  return queue.length<MAX_LOGISTICS_QUEUE_PACKETS&&shipmentQueueUnits(building)+item.qty<=MAX_LOGISTICS_QUEUE_UNITS;
}

export function acceptShipmentPayload(building,payload){
  const item=normalizeLogisticsPayload(payload);
  if(!item||!canAcceptShipmentPayload(building,item))return false;
  building.shipmentQueue??=[];
  building.shipmentQueue.push(item);
  building.shipmentQueueUnits=shipmentQueueUnits(building);
  building.status=building.shipmentInTransit?"IN_TRANSIT":"CONTRACT_LOADING";
  return true;
}

/**
 * Loads a bounded FIFO of matching products into the next contract batch.
 * Oversized packets are split without discarding their remainder or metadata.
 */
export function loadShipmentQueue(building){
  if(!building||building.shipmentInTransit)return {loaded:0,started:false};
  building.shipmentQueue??=[];
  const target=clamp(building.contractBatchSize,1,5000,20);
  let progress=clamp(building.shipmentProgress,0,target,0);
  let quality=clamp(building.shipmentQuality,0,100,90);
  let purity=clamp(building.shipmentPurity,0,100,90);
  let synthetic=!!building.shipmentSynthetic,loaded=0,lastStackID=null;
  while(progress<target-1e-9&&building.shipmentQueue.length){
    const packet=normalizeLogisticsPayload(building.shipmentQueue[0]);
    if(!packet||packet.id!==building.contractItemId)break;
    const take=Math.min(packet.qty,target-progress);
    const total=progress+take;
    quality=(quality*progress+packet.meta.quality*take)/total;
    purity=(purity*progress+packet.meta.purity*take)/total;
    synthetic=synthetic||packet.meta.synthetic;
    loaded+=take;progress=total;lastStackID=packet.stackID;
    building.shipmentQueue[0].qty-=take;
    if(building.shipmentQueue[0].qty<=0)building.shipmentQueue.shift();
  }
  building.shipmentProgress=progress;
  building.shipmentQuality=quality;
  building.shipmentPurity=purity;
  building.shipmentSynthetic=synthetic;
  building.shipmentQueueUnits=shipmentQueueUnits(building);
  if(progress>=target-1e-9){
    building.shipmentInTransit={
      itemID:building.contractItemId,
      quantity:target,
      quality,
      purity,
      synthetic,
      remainingSeconds:clamp(8+target*.35,8,90,15),
      stackID:lastStackID
    };
    building.shipmentProgress=0;
    building.shipmentQuality=90;
    building.shipmentPurity=90;
    building.shipmentSynthetic=false;
    building.status="IN_TRANSIT";
    return {loaded,started:true};
  }
  building.status=loaded>0||building.shipmentQueue.length?"CONTRACT_LOADING":"CONTRACT_READY";
  return {loaded,started:false};
}

export function advanceShipment(building,deltaSeconds,unitPrice=0){
  const transit=building?.shipmentInTransit;
  if(!transit||typeof transit!=="object")return null;
  transit.remainingSeconds=Math.max(0,finite(transit.remainingSeconds)-clamp(deltaSeconds,0,3600,0));
  if(transit.remainingSeconds>1e-9)return null;
  const quality=clamp(transit.quality,0,100,90);
  const purity=clamp(transit.purity,0,100,90);
  const provenanceFactor=transit.synthetic?.75:1;
  const qualityFactor=.9+.1*(quality/100);
  const purityFactor=.9+.1*(purity/100);
  const payout=Math.max(0,Math.floor(
    Math.max(0,finite(unitPrice))*Math.max(0,finite(transit.quantity))*
    1.05*qualityFactor*purityFactor*provenanceFactor
  ));
  const completed={...transit,payout};
  building.shipmentInTransit=null;
  building.shipped=Math.max(0,finite(building.shipped))+completed.quantity;
  building.lastShipment=completed.itemID;
  building.lastShipmentPayout=payout;
  building.shipmentCompleted=(Math.max(0,Math.floor(finite(building.shipmentCompleted)))+1);
  building.status="SHIPPED";
  return completed;
}

export function validateLogisticsState({buildings=[],resources=null}={}){
  const errors=[];
  for(const building of buildings||[]){
    if(!building||typeof building!=="object")continue;
    if(building.type==="catalog_sorter"){
      if(building.sortMode&&!["item","category","min_quality","min_purity"].includes(building.sortMode))errors.push("invalid-sort-mode:"+building.uid);
      if(building.filterItemId&&resources&&!resources[building.filterItemId])errors.push("invalid-sort-item:"+building.uid);
    }
    if(building.type==="catalog_merger"){
      if(!Array.isArray(building.logisticsQueue)&&building.logisticsQueue!==undefined)errors.push("invalid-merger-queue:"+building.uid);
      const queue=Array.isArray(building.logisticsQueue)?building.logisticsQueue:[];
      if(queue.length>MAX_LOGISTICS_QUEUE_PACKETS)errors.push("merger-packet-capacity:"+building.uid);
      if(logisticsQueueUnits(building)>MAX_LOGISTICS_QUEUE_UNITS)errors.push("merger-unit-capacity:"+building.uid);
      for(const payload of queue)if(!normalizeLogisticsPayload(payload))errors.push("invalid-merger-payload:"+building.uid);
    }
    if(building.type==="catalog_distributor"){
      if(building.distributionCursor!==undefined&&(!Number.isInteger(Number(building.distributionCursor))||Number(building.distributionCursor)<0||Number(building.distributionCursor)>3))errors.push("invalid-distributor-cursor:"+building.uid);
    }
    if(building.type==="catalog_shipping_center"){
      if(building.contractItemId&&resources&&!resources[building.contractItemId])errors.push("invalid-shipping-contract-item:"+building.uid);
      const rawProgress=Number(building.shipmentProgress??0),progress=finite(building.shipmentProgress,0);
      const batchSize=clamp(building.contractBatchSize,1,5000,20);
      if(!Number.isFinite(rawProgress)||progress<0||progress>batchSize||progress>MAX_LOGISTICS_QUEUE_UNITS)errors.push("invalid-shipment-progress:"+building.uid);
      if(!Array.isArray(building.shipmentQueue)&&building.shipmentQueue!==undefined)errors.push("invalid-shipment-queue:"+building.uid);
      const shipmentQueue=Array.isArray(building.shipmentQueue)?building.shipmentQueue:[];
      if(shipmentQueue.length>MAX_LOGISTICS_QUEUE_PACKETS)errors.push("shipment-packet-capacity:"+building.uid);
      if(shipmentQueueUnits(building)>MAX_LOGISTICS_QUEUE_UNITS)errors.push("shipment-unit-capacity:"+building.uid);
      if((progress>0||shipmentQueue.length>0||building.shipmentInTransit)&&!building.contractItemId)errors.push("missing-shipping-contract-item:"+building.uid);
      for(const payload of shipmentQueue){
        if(!normalizeLogisticsPayload(payload))errors.push("invalid-shipment-queue-payload:"+building.uid);
        else if(payload.id!==building.contractItemId)errors.push("shipment-queue-product-mismatch:"+building.uid);
      }
      const transit=building.shipmentInTransit;
      if(transit!==undefined&&transit!==null){
        if(!transit||typeof transit!=="object"||!String(transit.itemID||"")||!Number.isFinite(Number(transit.quantity))||Number(transit.quantity)!==batchSize||!Number.isFinite(Number(transit.remainingSeconds))||Number(transit.remainingSeconds)<0)errors.push("invalid-shipment-transit:"+building.uid);
        else if(transit.itemID!==building.contractItemId)errors.push("shipment-transit-contract-mismatch:"+building.uid);
        else if(resources&&!resources[transit.itemID])errors.push("invalid-shipment-transit-item:"+building.uid);
      }
    }
    if(building.feedMode&&!["warehouse","belt_only"].includes(building.feedMode))errors.push("invalid-machine-feed-mode:"+building.uid);
  }
  return {valid:errors.length===0,errors};
}
