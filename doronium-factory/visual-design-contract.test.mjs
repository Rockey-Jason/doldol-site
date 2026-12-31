import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (name) => readFile(new URL(name, import.meta.url), "utf8");

test("industrial visual layer is loaded after the base styles with Academy retired", async () => {
  const html = await read("./index.html");
  assert.match(html, /factory\.css\?v=43/);
  assert.doesNotMatch(html, /academy\.css|academy\.js|id="panel-academy"/);
  assert.match(html, /industrial-visual-upgrade\.css\?v=5/);
  assert.match(html, /id="game-root" class="industrial-skin"/);
  assert.match(html, /id="industrial-target-hint"/);
});

test("phone layouts use native portrait and landscape viewports without transforming the app shell", async () => {
  const css = await read("./factory.css");
  const html = await read("./index.html");
  assert.match(html, /factory\.css\?v=43/);
  assert.match(css, /@media \(pointer:coarse\)/);
  assert.match(css, /height:100dvh!important/);
  assert.match(css, /transform:none!important/);
  assert.doesNotMatch(css, /transform:rotate\(90deg\)!important/);
  assert.match(css, /\.world-frame,\.world-frame\.adventure-active\{[\s\S]*?height:100%!important/);
});

test("mobile gameplay requests native landscape lock and provides a safe fallback", async () => {
  const html = await read("./index.html");
  const factory = await read("./factory.js");
  const css = await read("./factory.css");
  assert.match(html, /id="mobile-landscape-gate"/);
  assert.match(html, /id="mobile-landscape-retry"/);
  assert.match(factory, /function requestMobileLandscapeMode\(\)/);
  assert.match(factory, /orientation\.lock\("landscape"\)/);
  assert.match(factory, /requestMobileLandscapeMode\(\);/);
  assert.match(factory, /screen\.orientation\?\.unlock\?\.\(\)/);
  assert.match(css, /@media\(orientation:landscape\) and \(max-height:560px\) and \(pointer:coarse\)/);
});

test("phone HUD and mission UI stay compact, separated and scrollable", async () => {
  const html = await read("./index.html");
  const css = await read("./mobile-ux.css");
  assert.match(html, /meat-tree-production\.css\?v=2[\s\S]*mobile-ux\.css\?v=2/,
    "The dedicated phone layout must load after every existing presentation layer");
  assert.match(css, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/,
    "The expanded mobile status strip must fit all four resource metrics");
  assert.ok(css.includes(".adventure-hud .move-pad") && css.includes(".adventure-hud .adventure-actions"),
    "Movement and action controls must have dedicated layout zones");
  assert.match(css, /bottom:max\(104px,calc\(env\(safe-area-inset-bottom\) \+ 100px\)\)/,
    "The mission sheet must leave a safe area for the lower-corner touch controls");
  assert.match(css, /#panel-mission[\s\S]*mission-card:has\(\.mission-progress\)/,
    "The current mission must be visually prioritized in the mobile mission list");
  assert.match(css, /overscroll-behavior:contain/);
  assert.match(css, /@media \(pointer:coarse\) and \(orientation:landscape\)/,
    "Short landscape phones need a separately sized menu sheet");
  assert.match(css, /\.toast-stack \.toast:not\(:last-child\)/,
    "Only the latest phone notification should be visible at once");
  assert.match(css, /bottom:calc\(env\(safe-area-inset-bottom\) \+ 112px\)/,
    "Phone notifications must sit above movement and action controls");
  assert.match(css, /:has\(\.control-column\.panel-open\)/,
    "The active mission overlay should pause while the navigation panel is open");
  assert.doesNotMatch(css, /doronium-tutorial/,
    "The retired startup tutorial must not leave mobile-only overlay styles");
});

test("machine-state presentation remains tied to real simulation status", async () => {
  const html = await read("./index.html");
  const factory = await read("./factory.js");
  const world = await read("./world3d.js");
  const css = await read("./factory.css");
  const presentation = await read("./machine-presentation.js");
  const machineModels = await read("./industrial-machine-models.js");
  assert.match(html, /factory\.css\?v=43/);
  assert.match(html, /factory\.js\?v=140/);
  assert.match(factory, /machine-operating-card/);
  assert.match(factory, /resolveMachinePresentation/);
  assert.match(factory, /function updateSelectedMachineTelemetry\(\)/);
  assert.match(factory, /lastMachineTelemetryUpdate>=500/);
  assert.ok(factory.includes("gameSessionStarted&&!E2E_MODE&&isCoarsePointer()"));
  assert.match(factory, /data-machine-progress-fill/);
  assert.match(world, /machine-status-beacon/);
  assert.match(world, /getMachineSignalIntensity/);
  assert.match(css, /\.machine-operating-card/);
  assert.match(presentation, /BROWNOUT_RUNNING/);
  assert.match(presentation, /PAUSED_FAILURE/);
  assert.ok(world.includes("industrial-machine-models.js?v=1"));
  assert.match(world, /attachProfessionalMachineModel/);
  assert.match(machineModels, /catalog_quality_checker/);
  assert.match(machineModels, /catalog_doronium_fusion/);
});

test("the six gameplay navigation panels fit the six-column tab system", async () => {
  const html = await read("./index.html");
  const nav = html.match(/<nav class="main-tabs"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || "";
  assert.equal((nav.match(/class="main-tab(?:\s|")/g) || []).length, 6);
  for (const panel of ["build", "factory", "inventory", "catalog", "research", "mission"]) {
    assert.ok(nav.includes(`data-panel="${panel}"`), `missing navigation tab: ${panel}`);
  }
});

test("visual stylesheet includes accessible focus, responsive, reduced-motion and contextual wall hints", async () => {
  const css = await read("./industrial-visual-upgrade.css");
  assert.match(css, /\.main-tabs\s*\{[^}]*grid-template-columns:\s*repeat\(6,/s);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /@media\s*\(max-width:\s*420px\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /industrial-target-hint/);
});

test("every catalog machine has a dedicated color identity for its vector icon", async () => {
  const art = await read("./factory-item-art.js");
  const catalog = await read("./catalog.js");
  const ids = [...new Set(catalog.split("\n").map(line => line.trim()).filter(line => line.startsWith('["machine_')).map(line => line.match(/^\["([^"]+)"/)?.[1]).filter(Boolean))];
  assert.equal(ids.length, 52);
  for (const id of ids) assert.ok(art.includes(`${id}:[`), `missing machine style: ${id}`);
});

test("strategic map frames the expanded 8x8 estate", async () => {
  const world = await read("./world3d.js");
  assert.match(world, /else if\(activeViewMode==="map"\)\{cameraUpdate\(\);camera=mapCamera;/);
  assert.match(world, /setViewMode\(mode\)\{activeViewMode=mode==="map"\?"map"/);
  assert.match(world, /camera=mapCamera;cameraUpdate\(\)/);
  assert.match(world, /const span=2350\/zoom/);
  assert.match(world, /const distance=2600,horizontal=Math\.cos\(pitch\)\*distance/);
  assert.match(world, /scene\.fog\.density=Math\.min\(currentTierConfig\.fogDensity,\.00014\)/);
  assert.match(world, /else\{scene\.fog\.density=currentTierConfig\.fogDensity;updateGameCamera\(state\);\}/);
  assert.match(world, /const estateCenterX=INDUSTRIAL_ORIGIN\.x\+\(INDUSTRIAL_ESTATE_TILE_SIZE-1\)\/2/);
  assert.match(world, /const estateCenterZ=INDUSTRIAL_ORIGIN\.z\+\(INDUSTRIAL_ESTATE_TILE_SIZE-1\)\/2/);
});

test("locked plots render price-labelled instanced walls and the factory entrance has targetable sliding doors", async () => {
  const world = await read("./world3d.js");
  const factory = await read("./factory.js");
  const html = await read("./index.html");
  assert.match(world, /INDUSTRIAL_PLOT_TILE_SIZE/);
  assert.match(world, /lockedSegments/);
  assert.match(world, /lockedWallHitMeshes/);
  assert.match(world, /calculateIndustrialPlotPrice/);
  assert.match(world, /factoryGateLeaves/);
  assert.match(world, /function buildFactoryCampus/);
  assert.match(world, /factoryConcreteMaterial/);
  assert.match(world, /processTankCount/);
  assert.match(world, /factorySafetyMaterial/);
  assert.match(world, /factoryGlassMaterial/);
  assert.match(world, /daylight-industrial/);
  assert.match(world, /pickTargetAt/);
  assert.match(factory, /isIndustrialMovementBlocked/);
  assert.match(factory, /toggleFactoryGate/);
  assert.match(factory, /purchaseIndustrialPlotFromWall/);
  assert.match(factory, /industrial-layout\.js\?v=5/);
  assert.match(factory, /world3d\.js\?v=50/);
  assert.match(html, /industrial-target-hint/);
});

test("high-quality factory reflections use a linear HDR environment with PMREM and a safe canvas fallback",async()=>{
  const world=await read("./world3d.js");
  assert.match(world,/new THREE\.DataTexture\(pixels,width,height,THREE\.RGBAFormat,THREE\.FloatType\)/);
  assert.match(world,/hdrTexture\.mapping=THREE\.EquirectangularReflectionMapping/);
  assert.match(world,/hdrTexture\.colorSpace=THREE\.NoColorSpace/);
  assert.match(world,/new THREE\.PMREMGenerator\(renderer\)/);
  assert.match(world,/generator\.fromEquirectangular\(hdrTexture\)/);
  assert.match(world,/factoryEnvironmentHDR=true;factoryEnvironmentPMREM=true/);
  assert.match(world,/scene\.environment=texture/);
  assert.match(world,/factoryEnvironmentPMREM/);
});

test("industrial scene adds visible transport lane markings and the premium meat-tree collection model", async () => {
  const world = await read("./world3d.js");
  const models = await read("./premium-asset-models.js");
  assert.match(world, /function buildOutdoorSupplierYard\(/);
  assert.match(world, /const roadPaint=\[\]/);
  assert.match(world, /new THREE\.LineSegments\(roadPaintGeometry/);
  assert.match(world, /createPremiumMeatTreeModel\(THREE,nodeRoot,worldX,y,worldZ/);
  assert.match(models, /Industrial bio-harvest collar/);
  assert.match(models, /addRing\(THREE, root, gold, \[0, 2\.8, 0\], 14\.2/);
  assert.match(models, /segmented collector rails/);
  assert.match(models, /0x72d9e5/);
});


test("the outdoor industrial yard uses shared concrete, asphalt PBR and detailed port, mine and market structures",async()=>{
  const world=await read("./world3d.js");
  assert.match(world,/function makeAsphaltCanvas\(/);
  assert.match(world,/factoryAsphaltMaterial=new THREE\.MeshStandardMaterial/);
  assert.match(world,/const asphalt=factoryAsphaltMaterial,walkway=factoryConcreteMaterial/);
  assert.match(world,/const concrete=factoryConcreteMaterial/);
  assert.match(world,/roller-shutter loading bay/);
  assert.match(world,/Corrugated container ribs/);
  assert.match(world,/Container-crane lattice/);
  assert.match(world,/Reinforced steel portal/);
  assert.match(world,/makeBox\(g,0,1\.0,z,7\.2,\.28,\.48,factoryGraphiteMaterial/);
});

test("the title menu uses a rotating 3D factory showcase and squared block-style controls", async () => {
  const html = await read("./index.html");
  const factory = await read("./factory.js");
  const css = await read("./factory.css");
  const titleScene = await read("./title-scene.js");
  assert.match(html, /id="main-menu-backdrop"/);
  assert.match(factory, /import\("\.\/title-scene\.js\?v=1"\)/);
  assert.match(css, /\.main-menu-action\{[\s\S]*?border-radius:2px/);
  assert.match(titleScene, /new THREE\.WebGLRenderer/);
  assert.match(titleScene, /world\.rotation\.y \+= delta \* 0\.036/);
  assert.match(titleScene, /dispose\(\)/);
});
