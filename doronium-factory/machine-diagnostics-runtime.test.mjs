import test from "node:test";
import assert from "node:assert/strict";
import {analyzeMachineDiagnostics} from "./machine-diagnostics-runtime.js";

const PROFILE={
 baseFailureProbability:.002,referenceDurationSec:3600,
 loadRiskRange:{optimalRatio:1,criticalRatio:1.8},
 weights:{temperature:1.8,pressure:1.8,powerInstability:1.2,wear:1.6,load:.6},
 gradeDistribution:{minor:.65,major:.27,critical:.08},
 outcomes:{minor:{conditionLoss:6},major:{conditionLoss:20},critical:{conditionLoss:48}}
};

test("sensor diagnostics use the exact same safe bands as production and never mutate machine state",()=>{
 const machine={uid:"sensor-1",temp:650,pressure:300,condition:90};
 const before=JSON.stringify(machine);
 const result=analyzeMachineDiagnostics({
  machine,recipe:{temp:700,pressure:300,safeTemperatureMin:600,safeTemperatureMax:800,safePressureMin:250,safePressureMax:350},
  powerRatio:1,profile:PROFILE
 });
 assert.equal(result.valid,true);
 assert.equal(result.measurements.temperature.within,true);
 assert.equal(result.measurements.pressure.within,true);
 assert.equal(result.safetyFault,false);
 assert.equal(JSON.stringify(machine),before);
 assert.equal(result.causes.length,5);
 assert.ok(result.oneHourFailureProbability>=0&&result.oneHourFailureProbability<1);
});

test("a sensor outside its declared safe band is reported as a safety fault, not hidden as zero risk",()=>{
 const result=analyzeMachineDiagnostics({
  machine:{temp:900,pressure:300,condition:100},
  recipe:{temp:700,pressure:300,safeTemperatureMin:600,safeTemperatureMax:800,safePressureMin:250,safePressureMax:350},
  powerRatio:1,profile:PROFILE
 });
 assert.equal(result.safetyFault,true);
 assert.equal(result.measurements.temperature.within,false);
 assert.equal(result.oneHourFailureProbability,0);
});

test("not-applicable process variables are not fabricated as measured values or risk causes",()=>{
 const result=analyzeMachineDiagnostics({
  machine:{temp:25,pressure:0,condition:100},
  recipe:{usesTemperature:false,usesPressure:false},
  powerRatio:1,profile:PROFILE
 });
 assert.equal(result.measurements.temperature.applicable,false);
 assert.equal(result.measurements.pressure.applicable,false);
 assert.deepEqual(result.causes.map(row=>row.id).sort(),["load","powerInstability","wear"]);
 assert.equal(result.safetyFault,false);
});

test("low power and worn condition are represented in the explicit risk breakdown",()=>{
 const result=analyzeMachineDiagnostics({
  machine:{temp:700,pressure:300,condition:40},
  recipe:{temp:700,pressure:300,safeTemperatureMin:600,safeTemperatureMax:800,safePressureMin:250,safePressureMax:350},
  powerRatio:.7,profile:PROFILE
 });
 assert.ok(Math.abs(result.causes.find(row=>row.id==="powerInstability").value-.3)<1e-9);
 assert.ok(Math.abs(result.causes.find(row=>row.id==="wear").value-.6)<1e-9);
 assert.ok(result.hazardMultiplier>1);
});
