import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (name) => readFile(new URL(name, import.meta.url), "utf8");

test("industrial visual layer is loaded after the base and academy styles", async () => {
  const html = await read("./index.html");
  assert.match(html, /factory\.css\?v=26/);
  assert.match(html, /academy\.css\?v=1/);
  assert.match(html, /industrial-visual-upgrade\.css\?v=1/);
  assert.match(html, /id="game-root" class="industrial-skin"/);
});

test("the seven existing navigation panels fit the seven-column tab system", async () => {
  const html = await read("./index.html");
  const nav = html.match(/<nav class="main-tabs"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || "";
  assert.equal((nav.match(/class="main-tab(?:\s|")/g) || []).length, 7);
  for (const panel of ["build", "factory", "inventory", "catalog", "research", "mission", "academy"]) {
    assert.ok(nav.includes(`data-panel="${panel}"`), `missing navigation tab: ${panel}`);
  }
});

test("visual stylesheet includes accessible focus, responsive and reduced-motion rules", async () => {
  const css = await read("./industrial-visual-upgrade.css");
  assert.match(css, /\.main-tabs\s*\{[^}]*grid-template-columns:\s*repeat\(7,/s);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /@media\s*\(max-width:\s*420px\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /:focus-visible/);
});

test("every catalog machine has a dedicated color identity for its vector icon", async () => {
  const art = await read("./factory-item-art.js");
  const catalog = await read("./catalog.js");
  const ids = [...new Set(catalog.split("\n").map(line => line.trim()).filter(line => line.startsWith('["machine_')).map(line => line.match(/^\["([^"]+)"/)?.[1]).filter(Boolean))];
  assert.equal(ids.length, 52);
  for (const id of ids) assert.ok(art.includes(`${id}:[`), `missing machine style: ${id}`);
});

test("strategic view selects the orthographic estate camera and centers it on the 8x8 plots", async () => {
  const world = await read("./world3d.js");
  assert.match(world, /else if\(activeViewMode==="map"\)\{cameraUpdate\(\);camera=mapCamera;/);
  assert.match(world, /setViewMode\(mode\)\{activeViewMode=mode==="map"\?"map"/);
  assert.match(world, /camera=mapCamera;cameraUpdate\(\)/);
  assert.match(world, /const span=2500\\/zoom/);
  assert.match(world, /const distance=2900,horizontal=Math\.cos\(pitch\)\*distance/);
  assert.match(world, /scene\.fog\.density=Math\.min\(currentTierConfig\.fogDensity,\.00014\)/);
  assert.match(world, /else\{scene\.fog\.density=currentTierConfig\.fogDensity;updateGameCamera\(state\);\}/);
  assert.match(world, /const estateCenterX=INDUSTRIAL_ORIGIN\.x\+\(INDUSTRIAL_GRID_SIZE*INDUSTRIAL_PLOT_TILE_SIZE\)\/2/);
  assert.match(world, /const estateCenterZ=INDUSTRIAL_ORIGIN\.z\+\(INDUSTRIAL_GRID_SIZE*INDUSTRIAL_PLOT_TILE_SIZE\)\/2/);
});

test("industrial scene adds visible transport lane markings and meat-tree collection equipment", async () => {
  const world = await read("./world3d.js");
  assert.match(world, /const roadPaint=\[\]/);
  assert.match(world, /new THREE\.LineSegments\(roadPaintGeometry/);
  assert.match(world, /const collectionRig=new THREE\.Group\(\)/);
  assert.match(world, /collectionRing/);
});

test("expanded industrial plots have locked walls, calculated prices, and an interactable gate", async () => {
  const world = await read("./world3d.js");
  const layout = await read("./industrial-layout.js");
  const factory = await read("./factory.js");
  const html = await read("./index.html");
  const css = await read("./industrial-visual-upgrade.css");
  assert.match(layout, /INDUSTRIAL_PLOT_TILE_SIZE = 8/);
  assert.match(world, /new THREE\.InstancedMesh\(wallGeometry/);
  assert.match(world, /context\.fillText\("잠금"/);
  assert.match(world, /calculateIndustrialPlotPrice\(x,z,floor\)/);
  assert.match(world, /kind:"factoryDoor"/);
  assert.match(world, /projectIndustrialPlotWallForTest/);
  assert.match(world, /spineCenterMeters/);
  assert.match(world, /plotWallInstances:plotWallMesh\?\.count/);
  assert.match(factory, /function isIndustrialCellAccessAllowed/);
  assert.match(factory, /function toggleIndustrialGate/);
  assert.match(factory, /function resolveIndustrialPlotAtPointer/);
  assert.match(factory, /purchaseIndustrialPlot\(S\.industrial/);
  assert.match(html, /id="industrial-plot-tooltip"/);
  assert.match(css, /\.industrial-plot-tooltip/);
});

test("movement collision checks ownership and requires the gate to be open", async () => {
  const factory = await read("./factory.js");
  assert.match(factory, /function isWalkable\(x,y,fromX=playerMotion\.x,fromY=playerMotion\.z\)/);
  assert.match(factory, /function isAdventureCellFree\(x,z,allowCurrentCell=true,fromX=playerMotion\.x,fromZ=playerMotion\.z\)/);
  assert.match(factory, /if\(!isIndustrialPlotOwned\(S\.industrial,targetPlot\.x,targetPlot\.z,floor\)\)return false/);
  assert.match(factory, /gateOpen=S\.industrial\?\.mainGateOpen===true/);
  assert.match(factory, /targetSpine/);
});
