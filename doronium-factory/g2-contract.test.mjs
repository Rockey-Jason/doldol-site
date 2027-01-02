import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  SIMULATION_STEP_SECONDS, TICK_STAGE_ORDER, TICK_STAGE_CONTRACTS
} from "./simulation-core.js";
import { validateItemConservation } from "./ownership-runtime.js";

const readJSON = async path => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const readText = async path => readFile(new URL(path, import.meta.url), "utf8");

test("G2 contract tracks exact 0.1s simulation and all canonical stage contracts", () => {
  assert.equal(SIMULATION_STEP_SECONDS, 0.1);
  assert.equal(TICK_STAGE_ORDER.length, 18);
  assert.equal(new Set(TICK_STAGE_ORDER).size, TICK_STAGE_ORDER.length);
  assert.deepEqual(Object.keys(TICK_STAGE_CONTRACTS).sort(), [...TICK_STAGE_ORDER].sort());
  for (const stage of TICK_STAGE_ORDER) {
    assert.ok(TICK_STAGE_CONTRACTS[stage].phase);
    assert.ok(TICK_STAGE_CONTRACTS[stage].purpose);
  }
});

test("G2 execution remains open until whole-game replay and live stage integration pass", async () => {
  const contract = await readJSON("./g1-contract.json");
  const g2 = contract.gateExecution.find(gate => gate.id === "G2");
  assert.equal(g2.status, "in-progress");
  assert.ok(g2.blockers.some(blocker => /whole-game|actual game commands/i.test(blocker) && /RNG/i.test(blocker)));
  assert.equal(contract.saveContract.schemaVersion, 5);
  assert.equal(contract.saveContract.runtimeSchemaVersion, 5);
  assert.equal(contract.saveContract.localBaseKey, "doronium_factory_infinite_industry_local_v1");
  assert.equal(contract.saveContract.cloudTable, "dori_cloud_storage");
});

test("G2 conservation contract rejects an unaccounted resource delta", () => {
  const valid = validateItemConservation({
    before: { ore: 4 }, after: { ore: 2, plate: 2 },
    consumed: { ore: 2 }, created: { plate: 2 }
  });
  const invalid = validateItemConservation({
    before: { ore: 4 }, after: { ore: 1, plate: 2 },
    consumed: { ore: 2 }, created: { plate: 2 }
  });
  assert.equal(valid.valid, true);
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.includes("item-conservation-mismatch:ore"));
});


test("the live factory coordinator requires every canonical tick stage to execute or delegate", async () => {
  const source = await readText("./factory.js");
  const html = await readText("./index.html");
  const worker = await readText("../sw.js");
  const browser = await readText("./e2e/factory-smoke.mjs");
  assert.match(source, /requireAllHandlers:\s*true/);
  assert.match(source, /OUTPUT_QUALITY_PURITY\(\)/);
  assert.match(source, /COMPLETION_BUFFER\(\)/);
  assert.match(source, /queueOutputCompletion\(/);
  assert.match(source, /commitPendingOutputCompletions\(/);
  const tick = source.slice(source.indexOf("function tick(dt){"), source.indexOf("\nfunction renderEventsSafe()", source.indexOf("function tick(dt){")));
  assert.ok(tick.indexOf("FAILURE_RESOLUTION") < tick.indexOf("OUTPUT_QUALITY_PURITY"));
  assert.ok(tick.indexOf("OUTPUT_QUALITY_PURITY") < tick.indexOf("COMPLETION_BUFFER"));
  assert.match(source, /pendingSourceQuantity\(/);
  for (const dependency of [
    "simulation-core.js?v=8", "rapier-cargo-runtime.js?v=2",
    "physical-sales-runtime.js?v=2", "ownership-runtime.js?v=4"
  ]) assert.ok(source.includes(dependency), "Factory must load " + dependency);
  assert.match(source, /RESERVATION_RESOLVE\(\)/);
  for (const stage of ["SPEED_RESOLVE","TEMPERATURE_UPDATE","PRESSURE_UPDATE","QUALITY","WEAR"]) {
    assert.match(source, new RegExp(stage + ':\\s*"PRODUCTION_PROGRESS"'));
  }
  assert.match(source, /RESERVATION_LEDGER_INTEGRITY_FAILED/);
  assert.match(source, /POWER_SNAPSHOT_INVALID/);
  assert.match(source, /validateReservationLedger\(S\)/);
  assert.match(source, /function nextBuildingUID\(\)/);
  assert.match(source, /uid:nextBuildingUID\(\)/);
  assert.doesNotMatch(source, /uid:"B"\+\(\+S\.tick\).*Math\.random/);
  assert.match(html, /factory\.js\?v=148/);
  assert.match(browser, /tickStageCoverage\(\)/);
  assert.match(browser, /wholeGameReplayTest\(\)/);
  assert.match(browser, /all 18 canonical tick stages/);
  assert.match(browser, /actual game command stream/);
  assert.match(source, /wholeGameReplayTest\(\)/);
  assert.match(worker, /doldol-site-pwa-v136-home-doronium-g2-stage-contracts-20270102/);
  for (const asset of [
    "factory.js?v=148", "simulation-core.js?v=8",
    "rapier-cargo-runtime.js?v=2", "physical-sales-runtime.js?v=2",
    "ownership-runtime.js?v=4"
  ]) assert.ok(worker.includes(asset), "PWA shell must cache " + asset);
});


test("the live coordinator resolves and commits outputs in canonical post-failure stages",async()=>{
  const source=await readText("./factory.js");
  assert.match(source,/OUTPUT_QUALITY_PURITY\(\)\s*\{\s*context\.resolvedCompletions=resolvePendingOutputQuality/);
  assert.match(source,/COMPLETION_BUFFER\(\)\s*\{\s*commitPendingOutputCompletions\(context\.resolvedCompletions\)/);
  assert.match(source,/tickBuilding\(b,dt,context\.power\|\|currentPower\(\),context\.failureCandidates,context\.pendingCompletions\)/);
  assert.doesNotMatch(source,/allowCompletedOwnerDelegation:\s*true/);
});
