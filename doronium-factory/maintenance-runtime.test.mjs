import test from "node:test";
import assert from "node:assert/strict";
import { resolveMaintenancePlan, createMaintenanceJob, advanceMaintenanceJob, validateMaintenanceJob, MAINTENANCE_SCHEMA_VERSION } from "./maintenance-runtime.js";

test("maintenance plans scale with facility class and use real catalogue part IDs",()=>{
 const standard=resolveMaintenancePlan({type:"smelter"});
 const heavy=resolveMaintenancePlan({type:"fusion"});
 assert.equal(standard.tier,"standard");
 assert.equal(standard.durationSeconds,35);
 assert.deepEqual(standard.materials,{ironPlate:2,bearing:1,wire:1});
 assert.equal(heavy.tier,"heavy");
 assert.equal(heavy.durationSeconds,90);
 assert.deepEqual(heavy.materials,{steelPlate:4,motor:1,sensor:1,circuit:2});
});

test("maintenance jobs retain material quality, purity, synthetic flag and source lineage",()=>{
 const plan=resolveMaintenancePlan({type:"smelter"});
 const result=createMaintenanceJob({
  machineID:"M-1",tick:15,plan,
  materials:{
   ironPlate:{quantity:2,quality:98,purity:97,synthetic:false,sourceStackIDs:["IS-1"]},
   bearing:{quantity:1,quality:96,purity:95,synthetic:false,sourceStackIDs:["IS-2"]},
   wire:{quantity:1,quality:94,purity:93,synthetic:true,sourceStackIDs:["IS-3"]}
  }
 });
 assert.equal(result.ok,true);
 assert.equal(result.job.schemaVersion,MAINTENANCE_SCHEMA_VERSION);
 assert.equal(result.job.materials[0].quality,98);
 assert.equal(result.job.materials[2].synthetic,true);
 assert.deepEqual(result.job.materials[1].sourceStackIDs,["IS-2"]);
 assert.equal(validateMaintenanceJob(result.job).valid,true);
});

test("maintenance progress advances deterministically and only completes at the full duration",()=>{
 const plan=resolveMaintenancePlan({type:"smelter"});
 const result=createMaintenanceJob({machineID:"M-2",plan,materials:{
  ironPlate:{quantity:2},bearing:{quantity:1},wire:{quantity:1}
 }});
 assert.equal(result.ok,true);
 assert.equal(advanceMaintenanceJob(result.job,17.5).progress,.5);
 assert.equal(result.job.status,"IN_PROGRESS");
 const finish=advanceMaintenanceJob(result.job,17.5);
 assert.equal(finish.completed,true);
 assert.equal(finish.remainingSeconds,0);
 assert.equal(result.job.status,"READY_TO_COMMIT");
 assert.equal(validateMaintenanceJob(result.job).valid,true);
});

test("future maintenance schemas are rejected and never normalized destructively",()=>{
 const job={schemaVersion:2,machineID:"M-3",materials:[{itemID:"ironPlate",quantity:2}],durationSeconds:10,elapsedSeconds:0,status:"IN_PROGRESS",future:{retain:true}};
 const before=structuredClone(job);
 assert.throws(()=>advanceMaintenanceJob(job,1),/MAINTENANCE_SCHEMA_NEWER_THAN_RUNTIME/);
 assert.deepEqual(job,before);
});


test("ready-to-commit maintenance remains retryable without advancing beyond completion",()=>{
 const plan=resolveMaintenancePlan({type:"smelter"});
 const result=createMaintenanceJob({machineID:"M-RETRY",plan,materials:{
  ironPlate:{quantity:2},bearing:{quantity:1},wire:{quantity:1}
 }});
 advanceMaintenanceJob(result.job,plan.durationSeconds);
 const before=result.job.elapsedSeconds;
 const retry=advanceMaintenanceJob(result.job,100);
 assert.equal(retry.completed,true);
 assert.equal(retry.progress,1);
 assert.equal(result.job.elapsedSeconds,before);
 assert.equal(result.job.status,"READY_TO_COMMIT");
});
