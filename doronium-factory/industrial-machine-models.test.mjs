import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { CATALOG_MACHINES } from "./catalog.js";

import { hasProfessionalMachineModel, PROFESSIONAL_MACHINE_MODEL_TYPES } from "./industrial-machine-models.js";

test("every dedicated model maps to a real catalog machine ID", () => {
  const catalogIDs = new Set(CATALOG_MACHINES.map(machine => machine.id));
  assert.ok(PROFESSIONAL_MACHINE_MODEL_TYPES.length >= 20);
  for (const type of PROFESSIONAL_MACHINE_MODEL_TYPES) {
    assert.ok(catalogIDs.has(type), "model ID is not present in the live catalog: " + type);
  }
});

test("professional machine silhouettes cover the main automation families", () => {
  for (const type of [
    "catalog_compressor", "catalog_high_pressure_compressor", "catalog_doronium_compressor",
    "catalog_furnace", "catalog_electric_furnace", "catalog_doronium_furnace",
    "catalog_packager_1", "catalog_packager_2", "catalog_packager_3",
    "catalog_sorter", "catalog_merger", "catalog_distributor",
    "catalog_quality_checker", "catalog_auto_quality_checker", "catalog_shipping_center",
    "catalog_control_computer", "catalog_doronium_fusion", "catalog_dori_harvester",
    "catalog_rapid_cooler", "catalog_item_elevator", "catalog_water_elevator", "catalog_maglev_elevator",
    "catalog_oil_drill", "catalog_rolling_mill", "catalog_refinery",
    "catalog_auto_crafter", "catalog_auto_miner", "catalog_maglev_conveyor",
    "catalog_carbon_extractor", "catalog_wood_bridge", "catalog_iron_bridge",
    "catalog_concrete_bridge", "catalog_air_conditioner", "catalog_fan", "catalog_heater",
    "catalog_solar_panel", "catalog_wind_turbine", "catalog_thermal_generator",
    "catalog_doronium_generator", "catalog_energy_battery", "catalog_large_energy_battery",
    "catalog_shape_converter", "catalog_magnetic_inserter", "catalog_transformer",
    "catalog_resource_copier", "catalog_item_copier"
  ]) assert.equal(hasProfessionalMachineModel(type), true, type);
  assert.equal(hasProfessionalMachineModel("fusion"), false);
  assert.equal(hasProfessionalMachineModel("belt"), false);
  assert.equal(hasProfessionalMachineModel("unknown"), false);
});

test("tall production equipment stays within the multi-floor clearance and adapts detail by device tier", async () => {
  const source = await readFile(new URL("./industrial-machine-models.js", import.meta.url), "utf8");
  assert.ok(source.includes("31 + tier"), "compressor ram must stay below the next factory floor");
  assert.ok(source.includes("34.5,-11,23,3,5"), "dispatch dock header must fit the floor clearance");
  assert.ok(source.includes("h.makeBox(root,0,34,0,23,2.4,23"), "elevator cap must fit the floor clearance");
  assert.ok(source.includes("h.highEndDevice === false ? 6 : 3"), "belt roller detail must adapt to low-end devices");
  assert.ok(source.includes("const finCount=h.highEndDevice===false?6:12"), "cooler detail must adapt to low-end devices");
});

test("machine visual models expose the animation hooks used by the existing world renderer", async () => {
  const source = await readFile(new URL("./industrial-machine-models.js", import.meta.url), "utf8");
  for (const hook of ["anim.rollers.push", "anim.arms.push", "anim.pistons.push", "anim.spin=", "anim.fan=", "anim.orb="]) {
    assert.ok(source.includes(hook), "missing renderer animation hook: " + hook);
  }
  assert.ok(source.includes("new THREE.OctahedronGeometry"));
  assert.ok(source.includes("new THREE.MeshPhysicalMaterial"));
});

test("every catalog-installed machine has a dedicated industrial model", () => {
  const skippedBaseImplementations = new Set([
    "machine_wiremill", "machine_storage", "machine_conveyor", "machine_doronium_fusion"
  ]);
  const expected = CATALOG_MACHINES
    .filter(machine => !skippedBaseImplementations.has(machine.itemId))
    .map(machine => machine.id);
  assert.equal(expected.length, 48, "catalog machine registry changed; review the dedicated model coverage");
  for (const type of expected) {
    assert.ok(PROFESSIONAL_MACHINE_MODEL_TYPES.includes(type), "missing dedicated model: " + type);
    assert.equal(hasProfessionalMachineModel(type), true, type);
  }
});

test("additional industrial model families expose state-driven animation hooks", async () => {
  const source = await readFile(new URL("./industrial-machine-models.js", import.meta.url), "utf8");
  for (const family of [
    "catalog_oil_drill", "catalog_auto_miner", "catalog_rolling_mill", "catalog_refinery",
    "catalog_auto_crafter", "catalog_maglev_conveyor", "catalog_carbon_extractor",
    "catalog_wind_turbine", "catalog_thermal_generator", "catalog_doronium_generator",
    "catalog_shape_converter", "catalog_magnetic_inserter", "catalog_resource_copier",
    "catalog_item_copier"
  ]) assert.ok(source.includes(family), "missing model family: " + family);
  for (const hook of ["anim.spin=", "anim.fan=", "anim.arms.push", "anim.pistons.push", "anim.rollers"]) {
    assert.ok(source.includes(hook), "missing animation integration hook: " + hook);
  }
});
