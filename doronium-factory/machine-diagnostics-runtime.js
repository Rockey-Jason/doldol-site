/* Read-only machine sensor and failure-risk diagnostics. This module never changes
   machine state or production outcomes; it only explains the current runtime inputs. */
import {getMachineOperatingLimits} from "./production-runtime.js";
import {calculateFailureRisks,calculateFailureHazard} from "./failure-runtime.js";

const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||0));
const finite=(value,fallback)=>Number.isFinite(Number(value))?Number(value):fallback;

export function analyzeMachineDiagnostics({machine,recipe,powerRatio=1,profile,exposureSeconds=3600}={}){
  if(!machine||typeof machine!=="object")throw new TypeError("A machine state is required");
  if(!recipe||typeof recipe!=="object")throw new TypeError("A recipe definition is required");
  if(!profile||typeof profile!=="object")throw new TypeError("A failure profile is required");

  const limits=getMachineOperatingLimits(recipe);
  const temperature=finite(machine.temp,25),pressure=finite(machine.pressure,0);
  const ratio=clamp(powerRatio,0,1);
  const condition=clamp(machine.condition??machine.durability??100,0,100);
  const tempWithin=!limits.usesTemperature||(temperature>=limits.tempMin&&temperature<=limits.tempMax);
  const pressureWithin=!limits.usesPressure||(pressure>=limits.pressureMin&&pressure<=limits.pressureMax);
  const risks=calculateFailureRisks({
    profile,
    temperature:limits.usesTemperature?temperature:0,
    targetTemperature:limits.usesTemperature?limits.targetTemperature:0,
    safeTemperatureMin:limits.usesTemperature?limits.tempMin:-1,
    safeTemperatureMax:limits.usesTemperature?limits.tempMax:1,
    pressure:limits.usesPressure?pressure:0,
    targetPressure:limits.usesPressure?limits.targetPressure:0,
    safePressureMin:limits.usesPressure?limits.pressureMin:-1,
    safePressureMax:limits.usesPressure?limits.pressureMax:1,
    powerRatio:ratio,condition,actualLoad:ratio,nominalLoad:1
  });
  const hazard=calculateFailureHazard(profile,risks,Math.max(0,finite(exposureSeconds,3600)));
  const causes=[
    {id:"temperature",label:"온도 편차",value:risks.temperature,applicable:limits.usesTemperature},
    {id:"pressure",label:"압력 편차",value:risks.pressure,applicable:limits.usesPressure},
    {id:"powerInstability",label:"전력 불안정",value:risks.powerInstability,applicable:true},
    {id:"wear",label:"설비 마모",value:risks.wear,applicable:true},
    {id:"load",label:"부하 초과",value:risks.load,applicable:true}
  ].filter(row=>row.applicable).sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id));

  return {
    valid:hazard.valid,
    safetyFault:!!risks.safetyFault,
    limits,
    measurements:{
      temperature:{actual:temperature,target:limits.targetTemperature,min:limits.tempMin,max:limits.tempMax,applicable:limits.usesTemperature,within:tempWithin},
      pressure:{actual:pressure,target:limits.targetPressure,min:limits.pressureMin,max:limits.pressureMax,applicable:limits.usesPressure,within:pressureWithin}
    },
    condition,powerRatio:ratio,causes,
    oneHourFailureProbability:hazard.valid?hazard.tickProbability:null,
    hazardMultiplier:hazard.valid?hazard.hazardMultiplier:null,
    expectedExposureSeconds:Math.max(0,finite(exposureSeconds,3600))
  };
}
