import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  createPremiumEngineerModel,
  createPremiumDoriModel,
  createPremiumMeatTreeModel,
  createPremiumResourceItemModel,
  enhancePremiumMachineModel
} from "./premium-asset-models.js";

const readSource = async path => readFile(new URL(path, import.meta.url), "utf8");

test("premium model library exports dedicated character, bio-resource, item and machine builders", () => {
  for (const builder of [
    createPremiumEngineerModel,
    createPremiumDoriModel,
    createPremiumMeatTreeModel,
    createPremiumResourceItemModel,
    enhancePremiumMachineModel
  ]) assert.equal(typeof builder, "function");
});

test("Dori keeps the established tan-and-white plush corgi identity and articulated short legs", async () => {
  const source = await readSource("./premium-asset-models.js");
  for (const token of [
    "createPremiumDoriModel", "const plush", "const cream", "const tan",
    "new THREE.ConeGeometry(3.5, 10.8", "const legs = []",
    "tail.position.set(-14.0", "root.userData.doriPlush"
  ]) assert.ok(source.includes(token), "missing Dori identity/model detail: " + token);
});

test("the meat tree is a dedicated multi-part harvest prop with fruit pods and collection hardware", async () => {
  const source = await readSource("./premium-asset-models.js");
  for (const token of [
    "createPremiumMeatTreeModel", "Deep roots", "BranchTips", "Layered clusters",
    "Distinct fruit-like Dorimeat pods", "Industrial bio-harvest collar",
    "new THREE.CatmullRomCurve3", "new THREE.TubeGeometry"
  ]) assert.ok(source.toLowerCase().includes(token.toLowerCase()), "missing meat tree component: " + token);
});

test("player and world renderers consume the premium models without changing simulation interfaces", async () => {
  const world = await readSource("./world3d.js");
  for (const token of [
    "createPremiumEngineerModel", "createPremiumDoriModel", "createPremiumMeatTreeModel",
    "createPremiumResourceItemModel", "enhancePremiumMachineModel",
    "legs:model.legs", "arms:model.arms", "tail:doriModel.tail",
    "targetKind:{kind:\"meatDrop\",dropId:drop.id}"
  ]) assert.ok(world.includes(token), "premium renderer integration missing: " + token);
  assert.ok(!world.includes("SAVE_SCHEMA_VERSION"), "world renderer must not own save schema changes");
});

test("Doronium variants receive separate crystal silhouettes and PBR material treatment", async () => {
  const source = await readSource("./premium-asset-models.js");
  const ids = [
    "doronium_normal", "doronium_yellow", "doronium_blue", "doronium_red", "doronium_iron",
    "doronium_orange", "doronium_slightly_rusted", "doronium_rusted",
    "doronium_translucent", "doronium_thermal_crystal", "doronium_cold_crystal",
    "doronium_black", "doronium_special_edition", "doronium_limited_edition",
    "doronium_ultra", "doronium_clear", "doronium_prismatic",
    "doronium_void", "doronium_resonant", "doronium_crystal"
  ];
  for (const id of ids) assert.ok(source.includes('case "' + id + '"'), "missing individual crystal shape: " + id);
  assert.ok(source.includes("new THREE.MeshPhysicalMaterial"));
  assert.ok(source.includes("transmission: glassCrystal ? 0.78 : 0.18"));
});

test("resource cargo supports compact conveyor meshes and detailed inventory/drop meshes", async () => {
  const source = await readSource("./premium-asset-models.js");
  const world = await readSource("./world3d.js");
  assert.ok(source.includes("if (options.compact)"));
  assert.ok(source.includes("id === \"doriFur\""));
  assert.ok(source.includes('id.startsWith("pack")'));
  assert.ok(source.includes('id.startsWith("machine_")'));
  assert.ok(world.includes("createPremiumResourceItemModel(THREE,b.item.id,{highEndDevice,compact:true})"));
  assert.ok(world.includes('createPremiumResourceItemModel(THREE,"doriMeat",{highEndDevice})'));
});

test("machine embellishments batch repeated detail meshes for production-scale draw-call control", async () => {
  const source = await readSource("./premium-asset-models.js");
  assert.ok(source.includes("new THREE.InstancedMesh(geometryFactory(), mat, entries.length)"));
  assert.ok(source.includes("instancedBatchCount"));
  assert.ok(source.includes("family === \"pressure\""));
  assert.ok(source.includes("family === \"logistics\""));
  assert.ok(source.includes("family === \"power\""));
  assert.ok(source.includes("family === \"bio\""));
});

test("factory UI invalidates the world module cache after switching to the premium model library", async () => {
  const factory = await readSource("./factory.js");
  const world = await readSource("./world3d.js");
  assert.ok(factory.includes('from "./world3d.js?v=46"'));
  assert.ok(world.includes('from "./premium-asset-models.js?v=2"'));
});
