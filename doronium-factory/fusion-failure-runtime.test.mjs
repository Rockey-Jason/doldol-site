import test from "node:test";
import assert from "node:assert/strict";
import {
 INFINITY_FUSION_FAILURE_PROFILE,
 calculateInfinityFusionHazard,
 validateInfinityFusionFailureProfile,
 applyFusionFailureEvent,
 acknowledgeFusionFailure
} from "./fusion-failure-runtime.js";

const optimal={temperature:0,pressure:0,powerInstability:0,wear:0,load:0,safetyFault:false};

test("Infinity failure profile preserves B28's 1% over 260 ideal RUNNING seconds and exact grade mix",()=>{
 const profile=INFINITY_FUSION_FAILURE_PROFILE;
 assert.equal(validateInfinityFusionFailureProfile().valid,true);
 assert.equal(profile.baseFailureProbability,.01);
 assert.equal(profile.referenceDurationSec,260);
 assert.deepEqual(profile.gradeDistribution,{minor:.30,major:.45,critical:.25});
 assert.ok(Math.abs(calculateInfinityFusionHazard(optimal,260).tickProbability-.01)<1e-12);
 assert.equal(calculateInfinityFusionHazard(optimal,0).tickProbability,0);
});

test("brownout and non-zero process risks increase Infinity's time-based failure hazard",()=>{
 const baseline=calculateInfinityFusionHazard(optimal,1);
 const stressed=calculateInfinityFusionHazard({...optimal,powerInstability:.2,temperature:.25,wear:.4},1);
 assert.ok(stressed.tickProbability>baseline.tickProbability);
});

test("failure keeps reserved inputs in custody, applies deterministic impact once and pauses for acknowledgement",()=>{
 for(const grade of ["minor","major","critical"]){
  const job={inputCustody:"reserved",progress:20};
  const machine={uid:"fusion",condition:100,status:"RUNNING"};
  const result=applyFusionFailureEvent(job,machine,{failureEventID:"F-"+grade,grade});
  assert.equal(result.ok,true);
  assert.equal(job.inputCustody,"reserved");
  assert.equal(job.requiresAcknowledgement,true);
  assert.equal(machine.status,"PAUSED_FAILURE");
  assert.ok(machine.condition<100);
  assert.ok(job.progress<20);
  assert.equal(applyFusionFailureEvent(job,machine,{failureEventID:"F-"+grade,grade}).reason,"DUPLICATE_FAILURE_EVENT");
 }
});

test("a broken fusion machine cannot resume until repaired; an acknowledged repair preserves reservation",()=>{
 const job={inputCustody:"reserved",progress:10};
 const machine={uid:"fusion",condition:30,status:"RUNNING"};
 const failed=applyFusionFailureEvent(job,machine,{failureEventID:"F-critical",grade:"critical"});
 assert.equal(failed.ok,true);
 assert.equal(machine.condition,0);
 assert.equal(acknowledgeFusionFailure(job,machine).reason,"MACHINE_REPAIR_REQUIRED");
 machine.condition=100;machine.status="IDLE";
 assert.equal(acknowledgeFusionFailure(job,machine).ok,true);
 assert.equal(job.inputCustody,"reserved");
 assert.equal(job.requiresAcknowledgement,false);
 assert.equal(machine.status,"CALIBRATING");
});
