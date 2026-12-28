/* Bounded, deterministic item-custody event journal.
 * It records ownership transfers without replacing the authoritative item stacks. */
export const CUSTODY_EVENT_LIMIT = 512;

export function createCustodyLedger(){
  return {schemaVersion:1,nextEventID:1,totalEventCount:0,events:[]};
}

export function ensureCustodyLedger(runtime){
  if(!runtime || typeof runtime !== "object") throw new TypeError("Runtime state is required");
  if(!runtime.custodyLedger || typeof runtime.custodyLedger !== "object") runtime.custodyLedger=createCustodyLedger();
  const ledger=runtime.custodyLedger;
  const declaredSchemaVersion=ledger.schemaVersion;
  if(declaredSchemaVersion!==undefined&&declaredSchemaVersion!==null&&
     Number.isFinite(Number(declaredSchemaVersion))&&Number(declaredSchemaVersion)>1){
    throw new Error("CUSTODY_SCHEMA_NEWER_THAN_RUNTIME");
  }
  ledger.schemaVersion=1;
  if(!Array.isArray(ledger.events)) ledger.events=[];
  ledger.nextEventID=Math.max(1,Math.floor(Number(ledger.nextEventID)||1));
  ledger.totalEventCount=Math.max(ledger.events.length,Math.floor(Number(ledger.totalEventCount)||0));
  return ledger;
}

export function canRecordCustodyTransfer(runtime,{
  itemID,quantity,fromOwner,toOwner,journalKnownValid=false
}={}){
  if(!runtime||typeof runtime!=="object")return false;
  const ledger=ensureCustodyLedger(runtime);
  const qty=Number(quantity),id=String(itemID||""),from=String(fromOwner||""),to=String(toOwner||"");
  if(!id||!Number.isSafeInteger(qty)||qty<=0||!from||!to||from===to)return false;
  if(!Number.isSafeInteger(ledger.nextEventID)||ledger.nextEventID<1||ledger.nextEventID>=Number.MAX_SAFE_INTEGER)return false;
  if(!Number.isSafeInteger(ledger.totalEventCount)||ledger.totalEventCount<0)return false;
  if(!Array.isArray(ledger.events)||ledger.events.length>CUSTODY_EVENT_LIMIT)return false;
  // Hot simulation loops validate the journal once at their boundary, then
  // may use this constant-time structural check for each preflighted transfer.
  return journalKnownValid===true||validateCustodyLedger(runtime).valid;
}

export function recordCustodyTransfer(runtime,{
  itemID,quantity,fromOwner,toOwner,reason="TRANSFER",tick=0,
  sourceStackIDs=[],quality=null,purity=null,synthetic=false,journalKnownValid=false
}={}){
  const ledger=ensureCustodyLedger(runtime);
  if(journalKnownValid!==true&&!validateCustodyLedger(runtime).valid)return null;
  const qty=Number(quantity),id=String(itemID||""),from=String(fromOwner||""),to=String(toOwner||"");
  if(!id||!Number.isSafeInteger(qty)||qty<=0||!from||!to||from===to)return null;
  const sequence=ledger.nextEventID;
  if(!Number.isSafeInteger(sequence)||sequence<1||sequence>=Number.MAX_SAFE_INTEGER)return null;
  const event={
    eventID:"MOVE-"+sequence,tick:Math.max(0,Math.floor(Number(tick)||0)),
    itemID:id,quantity:qty,fromOwner:from,toOwner:to,
    reason:String(reason||"TRANSFER").slice(0,64),
    sourceStackIDs:Array.isArray(sourceStackIDs)?[...new Set(sourceStackIDs.filter(x=>typeof x==="string"&&x.length<=96))].slice(0,32):[],
    quality:Number.isFinite(Number(quality))?Math.max(0,Math.min(100,Number(quality))):null,
    purity:Number.isFinite(Number(purity))?Math.max(0,Math.min(100,Number(purity))):null,
    synthetic:!!synthetic
  };
  ledger.nextEventID=sequence+1;
  ledger.totalEventCount=Math.min(Number.MAX_SAFE_INTEGER,ledger.totalEventCount+1);
  ledger.events.push(event);
  if(ledger.events.length>CUSTODY_EVENT_LIMIT)ledger.events.splice(0,ledger.events.length-CUSTODY_EVENT_LIMIT);
  return event;
}

export function validateCustodyLedger(runtime){
  const ledger=ensureCustodyLedger(runtime),errors=[],ids=new Set();
  if(ledger.schemaVersion!==1)errors.push("unsupported-custody-schema");
  if(!Number.isSafeInteger(ledger.nextEventID)||ledger.nextEventID<1)errors.push("invalid-next-event-id");
  if(!Number.isSafeInteger(ledger.totalEventCount)||ledger.totalEventCount<ledger.events.length)errors.push("invalid-total-event-count");
  if(ledger.events.length>CUSTODY_EVENT_LIMIT)errors.push("custody-history-over-limit");
  let maximum=0;
  for(const event of ledger.events){
    const match=/^MOVE-(\d+)$/.exec(String(event?.eventID||""));
    if(!match){errors.push("invalid-event-id");continue}
    const sequence=Number(match[1]);maximum=Math.max(maximum,sequence);
    if(ids.has(event.eventID))errors.push("duplicate-event-id:"+event.eventID);
    ids.add(event.eventID);
    if(!Number.isSafeInteger(Number(event.tick))||Number(event.tick)<0)errors.push("invalid-event-tick:"+event.eventID);
    if(!event.itemID||!Number.isSafeInteger(Number(event.quantity))||Number(event.quantity)<=0)errors.push("invalid-event-item:"+event.eventID);
    if(!event.fromOwner||!event.toOwner||event.fromOwner===event.toOwner)errors.push("invalid-event-owners:"+event.eventID);
    if(!Array.isArray(event.sourceStackIDs))errors.push("invalid-event-lineage:"+event.eventID);
  }
  if(ledger.nextEventID<=maximum)errors.push("custody-event-counter-not-advanced");
  return {valid:errors.length===0,errors,retainedEvents:ledger.events.length,totalEvents:ledger.totalEventCount,nextEventID:ledger.nextEventID};
}