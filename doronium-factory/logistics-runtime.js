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

export function canAcceptShipmentPayload(building,payload){
  const item=normalizeLogisticsPayload(payload);
  if(!item||!building||building.shipmentInTransit)return false;
  if(!building.contractItemId||item.id!==building.contractItemId)return false;
  return true;
}

export function acceptShipmentPayload(building,payload){
  const item=normalizeLogisticsPayload(payload);
  if(!canAcceptShipmentPayload(building,item))return false;
  const previous=Math.max(0,finite(building.shipmentProgress,0));
  const next=previous+item.qty;
  const oldQuality=finite(building.shipmentQuality,90);
  const oldPurity=finite(building.shipmentPurity,90);
  const qualityWeight=previous+item.qty;
  building.shipmentProgress=next;
  building.shipmentQuality=(oldQuality*previous+item.meta.quality*item.qty)/qualityWeight;
  building.shipmentPurity=(oldPurity*previous+item.meta.purity*item.qty)/qualityWeight;
  building.shipmentSynthetic=!!building.shipmentSynthetic||item.meta.synthetic;
  building.shipmentLastStackID=item.stackID;
  const target=clamp(building.contractBatchSize,1,5000,20);
  if(next>=target){
    const quantity=next;
    building.shipmentInTransit={
      itemID:building.contractItemId,
      quantity,
      quality:building.shipmentQuality,
      purity:building.shipmentPurity,
      synthetic:!!building.shipmentSynthetic,
      remainingSeconds:clamp(8+quantity*.35,8,90,15),
      stackID:item.stackID
    };
    building.shipmentProgress=0;
    building.shipmentQuality=90;
    building.shipmentPurity=90;
    building.shipmentSynthetic=false;
    building.status="IN_TRANSIT";
  }else{
    building.status="CONTRACT_LOADING";
  }
  return true;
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
