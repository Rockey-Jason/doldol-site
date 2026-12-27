/* DORONIUM FACTORY — deterministic maintenance planning and job progress. */
export const MAINTENANCE_SCHEMA_VERSION = 1;

const LIGHT_TYPES = new Set(["wiremill","assembler","smelter","doriEnchanter","starterDoroniumPress","minerIron","minerCopper","minerCoal","pump","doriFarm"]);
const HEAVY_TYPES = new Set(["reactor","fusion","variantLab","catalog_doronium_fusion","catalog_transformer","catalog_control_computer","catalog_maglev_conveyor","catalog_resource_copier","catalog_item_copier"]);
const UTILITY_TYPES = new Set(["fluidPump","fluidTank","fluidValve","catalog_oil_drill","catalog_auto_miner","catalog_dori_harvester"]);

export function resolveMaintenancePlan(building) {
  const type = String(building?.type || "");
  if (HEAVY_TYPES.has(type)) return {
    tier:"heavy", durationSeconds:90,
    materials:{ steelPlate:4, motor:1, sensor:1, circuit:2 }
  };
  if (UTILITY_TYPES.has(type)) return {
    tier:"utility", durationSeconds:55,
    materials:{ steelPlate:2, bearing:2, wire:2 }
  };
  if (LIGHT_TYPES.has(type)) return {
    tier:"standard", durationSeconds:35,
    materials:{ ironPlate:2, bearing:1, wire:1 }
  };
  return {
    tier:"standard", durationSeconds:45,
    materials:{ ironPlate:2, bearing:1, wire:2 }
  };
}

export function createMaintenanceJob({ machineID, tick = 0, plan, materials } = {}) {
  const id = String(machineID || "");
  if (!id || !plan || !materials || typeof materials !== "object") return { ok:false, reason:"INVALID_MAINTENANCE_JOB" };
  const rows = Object.entries(materials).map(([itemID, row]) => ({
    itemID:String(itemID),
    quantity:Math.max(0,Math.floor(Number(row?.quantity)||0)),
    quality:Math.max(0,Math.min(100,Number(row?.quality)||0)),
    purity:Math.max(0,Math.min(100,Number(row?.purity)||0)),
    synthetic:!!row?.synthetic,
    sourceStackIDs:Array.isArray(row?.sourceStackIDs)?[...new Set(row.sourceStackIDs.filter(x=>typeof x==="string"&&x))].slice(0,64):[]
  })).filter(row=>row.quantity>0);
  const expected = Object.values(plan.materials||{}).reduce((sum,n)=>sum+Math.max(0,Math.floor(Number(n)||0)),0);
  if (!rows.length || rows.reduce((sum,row)=>sum+row.quantity,0)!==expected) return {ok:false,reason:"MAINTENANCE_MATERIAL_MISMATCH"};
  return {ok:true,job:{
    schemaVersion:MAINTENANCE_SCHEMA_VERSION,
    machineID:id,
    tier:String(plan.tier||"standard"),
    materials:rows,
    durationSeconds:Math.max(1,Number(plan.durationSeconds)||1),
    elapsedSeconds:0,
    startedTick:Math.max(0,Math.floor(Number(tick)||0)),
    status:"IN_PROGRESS"
  }};
}

export function advanceMaintenanceJob(job, deltaSeconds) {
  if (!job) return {completed:false,progress:0,remainingSeconds:0};
  if (Number(job.schemaVersion||MAINTENANCE_SCHEMA_VERSION)>MAINTENANCE_SCHEMA_VERSION) throw new Error("MAINTENANCE_SCHEMA_NEWER_THAN_RUNTIME");
  if (job.status==="READY_TO_COMMIT") return {completed:true,progress:1,remainingSeconds:0};
  if (job.status!=="IN_PROGRESS") return {completed:false,progress:0,remainingSeconds:0};
  const dt=Math.max(0,Number.isFinite(Number(deltaSeconds))?Number(deltaSeconds):0);
  job.elapsedSeconds=Math.min(job.durationSeconds,Math.max(0,Number(job.elapsedSeconds)||0)+dt);
  const progress=Math.max(0,Math.min(1,job.elapsedSeconds/Math.max(1,job.durationSeconds)));
  const completed=progress>=1;
  if(completed)job.status="READY_TO_COMMIT";
  return {completed,progress,remainingSeconds:Math.max(0,job.durationSeconds-job.elapsedSeconds)};
}

export function validateMaintenanceJob(job) {
  const errors=[];
  if(!job||typeof job!=="object")return {valid:false,errors:["INVALID_MAINTENANCE_JOB"]};
  if(!job.machineID)errors.push("MISSING_MAINTENANCE_MACHINE_ID");
  if(Number(job.schemaVersion||MAINTENANCE_SCHEMA_VERSION)>MAINTENANCE_SCHEMA_VERSION)errors.push("MAINTENANCE_SCHEMA_NEWER_THAN_RUNTIME");
  if(!Array.isArray(job.materials)||!job.materials.length)errors.push("MISSING_MAINTENANCE_MATERIALS");
  for(const row of job.materials||[])if(!row.itemID||!Number.isSafeInteger(row.quantity)||row.quantity<=0)errors.push("INVALID_MAINTENANCE_MATERIAL");
  if(!Number.isFinite(Number(job.durationSeconds))||Number(job.durationSeconds)<=0)errors.push("INVALID_MAINTENANCE_DURATION");
  if(!Number.isFinite(Number(job.elapsedSeconds))||Number(job.elapsedSeconds)<0||Number(job.elapsedSeconds)>Number(job.durationSeconds))errors.push("INVALID_MAINTENANCE_PROGRESS");
  return {valid:errors.length===0,errors,progress:Math.max(0,Math.min(1,(Number(job.elapsedSeconds)||0)/Math.max(1,Number(job.durationSeconds)||1)))};
}
