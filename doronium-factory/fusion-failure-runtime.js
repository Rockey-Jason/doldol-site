import {calculateFailureHazard,validateFailureProfile,FAILURE_GRADE_DISTRIBUTIONS} from "./failure-runtime.js";

const freeze=value=>Object.freeze(value);
export const INFINITY_FUSION_FAILURE_PROFILE=freeze({
 baseFailureProbability:.01,
 referenceDurationSec:260,
 loadRiskRange:freeze({optimalRatio:1,criticalRatio:1.8}),
 weights:freeze({temperature:1.8,pressure:1.8,powerInstability:1.2,wear:1.6,load:.6}),
 gradeDistribution:FAILURE_GRADE_DISTRIBUTIONS.INFINITY,
 outcomes:freeze({
  minor:freeze({conditionLoss:6,progressLossSeconds:1,forceShutdown:true}),
  major:freeze({conditionLoss:20,progressLossSeconds:4,forceShutdown:true}),
  critical:freeze({conditionLoss:48,progressLossSeconds:10,forceShutdown:true})
 })
});

export function calculateInfinityFusionHazard(risks,exposureSeconds){
 return calculateFailureHazard(INFINITY_FUSION_FAILURE_PROFILE,risks,exposureSeconds);
}

export function validateInfinityFusionFailureProfile(){
 return validateFailureProfile(INFINITY_FUSION_FAILURE_PROFILE);
}

export function applyFusionFailureEvent(job,machine,event){
 if(!job||job.inputCustody!=="reserved"||!machine||!event||!["minor","major","critical"].includes(event.grade))return {ok:false,reason:"INVALID_FUSION_FAILURE_STATE"};
 const eventID=String(event.failureEventID||"");
 if(!eventID||job.lastFailureEventID===eventID)return {ok:false,reason:"DUPLICATE_FAILURE_EVENT"};
 if(job.requiresAcknowledgement)return {ok:false,reason:"FAILURE_ALREADY_PENDING"};
 const outcome=INFINITY_FUSION_FAILURE_PROFILE.outcomes[event.grade];
 const condition=Math.max(0,Math.min(100,(Number.isFinite(Number(machine.condition))?Number(machine.condition):100)-outcome.conditionLoss));
 const progress=Math.max(0,Math.max(0,Number(job.progress)||0)-outcome.progressLossSeconds);
 machine.condition=condition;
 if("durability" in machine)machine.durability=condition;
 machine.status=condition<=0?"BROKEN":"PAUSED_FAILURE";
 machine.activeFailureReason="INFINITY_FUSION_"+event.grade.toUpperCase();
 job.progress=progress;
 job.requiresAcknowledgement=true;
 job.lastFailureEventID=eventID;
 job.lastFailure={failureEventID:eventID,grade:event.grade,conditionLoss:outcome.conditionLoss,progressLossSeconds:outcome.progressLossSeconds};
 return {ok:true,reason:"FUSION_FAILURE_APPLIED",condition,progress,grade:event.grade};
}

export function acknowledgeFusionFailure(job,machine){
 if(!job||job.inputCustody!=="reserved"||!job.requiresAcknowledgement||!machine)return {ok:false,reason:"NO_PENDING_FUSION_FAILURE"};
 const condition=Math.max(0,Math.min(100,Number(machine.condition??machine.durability??100)));
 if(condition<=0||machine.status==="BROKEN")return {ok:false,reason:"MACHINE_REPAIR_REQUIRED"};
 job.requiresAcknowledgement=false;
 machine.activeFailureReason=null;
 machine.status="CALIBRATING";
 return {ok:true,reason:"FUSION_FAILURE_ACKNOWLEDGED"};
}
