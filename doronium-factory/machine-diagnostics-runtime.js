import {
  calculateFailureHazard,
  calculateFailureRisks,
  validateFailureProfile
} from "./failure-runtime.js";

const finite = (value, fallback = NaN) =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;

function measurement(actual, target, min, max, applicable) {
  if (!applicable) {
    return {
      applicable: false,
      actual: null,
      target: null,
      safeMin: null,
      safeMax: null,
      within: null
    };
  }

  const value = finite(actual);
  const targetValue = finite(target);
  const lower = finite(min);
  const upper = finite(max);
  const hasBand =
    Number.isFinite(value) &&
    Number.isFinite(targetValue) &&
    Number.isFinite(lower) &&
    Number.isFinite(upper) &&
    lower <= targetValue &&
    targetValue <= upper &&
    lower < upper;

  return {
    applicable: true,
    actual: Number.isFinite(value) ? value : null,
    target: Number.isFinite(targetValue) ? targetValue : null,
    safeMin: Number.isFinite(lower) ? lower : null,
    safeMax: Number.isFinite(upper) ? upper : null,
    within: hasBand ? value >= lower && value <= upper : false
  };
}

export function analyzeMachineDiagnostics({
  machine,
  recipe,
  powerRatio,
  profile
} = {}) {
  if (!machine || typeof machine !== "object") {
    return { valid: false, errors: ["machine is required"] };
  }
  if (!recipe || typeof recipe !== "object") {
    return { valid: false, errors: ["recipe is required"] };
  }

  const profileValidation = validateFailureProfile(profile);
  if (!profileValidation.valid) {
    return { valid: false, errors: profileValidation.errors };
  }

  const temperatureApplicable = recipe.usesTemperature !== false;
  const pressureApplicable = recipe.usesPressure !== false;

  const temperature = measurement(
    machine.temp,
    recipe.temp,
    recipe.safeTemperatureMin,
    recipe.safeTemperatureMax,
    temperatureApplicable
  );
  const pressure = measurement(
    machine.pressure,
    recipe.pressure,
    recipe.safePressureMin,
    recipe.safePressureMax,
    pressureApplicable
  );

  // Disabled process variables are deliberately neutralized before using the
  // same canonical risk calculation as production; they are not shown as
  // fabricated sensor measurements or included in the cause breakdown.
  const neutral = { actual: 0, target: 0, min: -1, max: 1 };
  const risks = calculateFailureRisks({
    profile,
    temperature: temperatureApplicable ? machine.temp : neutral.actual,
    targetTemperature: temperatureApplicable ? recipe.temp : neutral.target,
    safeTemperatureMin: temperatureApplicable ? recipe.safeTemperatureMin : neutral.min,
    safeTemperatureMax: temperatureApplicable ? recipe.safeTemperatureMax : neutral.max,
    pressure: pressureApplicable ? machine.pressure : neutral.actual,
    targetPressure: pressureApplicable ? recipe.pressure : neutral.target,
    safePressureMin: pressureApplicable ? recipe.safePressureMin : neutral.min,
    safePressureMax: pressureApplicable ? recipe.safePressureMax : neutral.max,
    powerRatio,
    condition: machine.condition,
    actualLoad: finite(machine.actualLoad, finite(powerRatio, 0)),
    nominalLoad: finite(recipe.nominalLoad, 1)
  });

  const stableRisk = (value) => Number(Number(value).toFixed(12));
  const causes = [];
  if (temperatureApplicable) {
    causes.push({ id: "temperature", value: stableRisk(risks.temperature) });
  }
  if (pressureApplicable) {
    causes.push({ id: "pressure", value: stableRisk(risks.pressure) });
  }
  causes.push(
    { id: "powerInstability", value: stableRisk(risks.powerInstability) },
    { id: "wear", value: stableRisk(risks.wear) },
    { id: "load", value: stableRisk(risks.load) }
  );

  const hazard = calculateFailureHazard(profile, risks, 3600);
  if (!hazard.valid) {
    return { valid: false, errors: hazard.errors, measurements: { temperature, pressure }, causes };
  }

  return {
    valid: true,
    safetyFault: Boolean(risks.safetyFault),
    measurements: { temperature, pressure },
    causes,
    hazardMultiplier: hazard.hazardMultiplier,
    oneHourFailureProbability: hazard.tickProbability,
    baseHazardRate: hazard.baseHazardRate
  };
}
