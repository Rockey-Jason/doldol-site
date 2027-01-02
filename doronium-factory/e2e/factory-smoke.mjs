import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const baseURL = process.env.DORONIUM_BASE_URL || "http://127.0.0.1:8765/doronium-factory/";
const artifactDir = process.env.ARTIFACT_DIR || "test-artifacts";
await mkdir(artifactDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: [
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage"
  ]
});

const failures = [];
function capture(page, label) {
  page.on("pageerror", error => failures.push(`[${label}] ${error.stack || error.message}`));
}
async function openPanel(page, panel) {
  const panelRoot = page.locator('#control-column');
  if (!(await panelRoot.isVisible())) await page.locator('#game-menu-toggle').click();
  await page.locator('[data-panel="' + panel + '"]').click();
  await panelRoot.waitFor({ state: 'visible' });
}
async function boot(page) {
  await page.goto(baseURL + "?e2e=1", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(() => !!window.__doroniumFactoryTest, { timeout: 45000 });
  await page.waitForFunction(() => {
    const c = document.querySelector("#world-canvas");
    return c && c.width > 0 && c.height > 0;
  }, { timeout: 30000 });
  return page.evaluate(() => window.__doroniumFactoryTest.backend);
}

try {
  // Verify the real title screen and first-run/replay/continue/new-game flows outside E2E bypass mode.
  const menuContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const menuPage = await menuContext.newPage();
  menuPage.setDefaultTimeout(45000);
  capture(menuPage, "title-menu");
  // Keep this guest-mode menu test independent of Supabase availability; Three.js remains untouched.
  await menuPage.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm", route => route.abort());
  await menuPage.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
  await menuPage.locator("#main-menu").waitFor({ state: "visible", timeout: 45000 });
  assert.equal(await menuPage.locator("#main-menu-backdrop .factory-title-scene-canvas").count(), 0,
    "The first title screen must remain interactive before the deferred Three.js showcase is constructed");
  await menuPage.waitForFunction(() => {
    const button = document.querySelector("#new-game-button");
    return button && !button.disabled;
  }, { timeout: 45000 });
  assert.equal(await menuPage.locator("#continue-game-button").isDisabled(), true,
    "Continue must be disabled when this browser has no played save");
  assert.equal(await menuPage.locator("#main-menu-story-button").isVisible(), false,
    "The replay-story option must stay hidden before the story has been seen");
  const titlePointer = await menuPage.evaluate(() => ({
    cursor: getComputedStyle(document.querySelector("#new-game-button")).cursor,
    locked: !!document.pointerLockElement,
    fullscreen: !!document.fullscreenElement
  }));
  assert.notEqual(titlePointer.cursor, "none", "The desktop title menu must keep the real mouse pointer visible");
  assert.equal(titlePointer.locked, false, "The desktop title menu must not capture the mouse pointer");
  assert.equal(titlePointer.fullscreen, false, "The title menu must not force fullscreen");
  await menuPage.locator("#new-game-button").click({ noWaitAfter: true });
  await menuPage.locator("#story-intro").waitFor({ state: "visible" });
  assert.equal(await menuPage.locator("#story-scene-art").getAttribute("data-scene"), "1",
    "The first story page must show its matching 2D illustration");
  const storyArt = await menuPage.locator("#story-scene-art").evaluate(el => getComputedStyle(el).backgroundImage);
  assert.ok(storyArt.includes("storyboard.svg"), "The story scene must render the bundled 2D art sprite");
  assert.equal(await menuPage.locator("#story-scene-art .story-cinematic-canvas").count(), 0,
    "First-game entry must show the bundled storyboard immediately and defer heavyweight 3D cinematic startup until the player explicitly starts the story");
  assert.equal(await menuPage.locator("#story-skip-button").isVisible(), true,
    "A first-time player must be able to skip the story");
  await menuPage.locator("#story-skip-button").click();
  await menuPage.locator("#story-intro").waitFor({ state: "hidden" });
  await menuPage.locator("#main-menu").waitFor({ state: "hidden" });

  await menuPage.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
  await menuPage.locator("#main-menu").waitFor({ state: "visible", timeout: 45000 });
  await menuPage.waitForFunction(() => {
    const button = document.querySelector("#continue-game-button");
    return button && !button.disabled;
  }, { timeout: 45000 });
  assert.equal(await menuPage.locator("#main-menu-story-button").isVisible(), true,
    "The story replay option must appear after the first complete/skip");
  await menuPage.locator("#main-menu-story-button").click();
  await menuPage.locator("#story-intro").waitFor({ state: "visible" });
  assert.equal(await menuPage.locator("#story-scene-art").getAttribute("data-scene"), "1",
    "Replay must begin at the first illustrated scene");
  assert.equal(await menuPage.locator("#story-skip-button").textContent(), "메뉴로 돌아가기",
    "Skipping a replay must return to the title menu, not restart gameplay");
  await menuPage.locator("#story-skip-button").click();
  await menuPage.locator("#story-intro").waitFor({ state: "hidden" });
  await menuPage.locator("#main-menu").waitFor({ state: "visible" });

  await menuPage.locator("#continue-game-button").click();
  await menuPage.locator("#main-menu").waitFor({ state: "hidden" });
  await menuPage.locator("#story-intro").waitFor({ state: "hidden" });
  await menuPage.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
  await menuPage.locator("#main-menu").waitFor({ state: "visible", timeout: 45000 });
  await menuPage.waitForFunction(() => {
    const button = document.querySelector("#new-game-button");
    return button && !button.disabled;
  }, { timeout: 45000 });
  const beforeConfirmation = await menuPage.evaluate(() => ({
    pointerLock: document.pointerLockElement?.id || null,
    fullscreen: document.fullscreenElement?.id || document.fullscreenElement?.tagName || null
  }));
  console.log("DORONIUM_BEFORE_CONFIRMATION", JSON.stringify(beforeConfirmation));
  await menuPage.locator("#new-game-button").click();
  await menuPage.locator("#modal-overlay.show").waitFor({ state: "visible" });
  const modalLayer = await menuPage.locator("#modal-overlay").evaluate(el => Number(getComputedStyle(el).zIndex));
  const titleLayer = await menuPage.locator("#main-menu").evaluate(el => Number(getComputedStyle(el).zIndex));
  assert.ok(modalLayer > titleLayer, "New-game confirmation must be displayed above the title menu");
  await menuPage.locator('[data-modal-action="1"]').click();
  await menuPage.locator("#main-menu").waitFor({ state: "hidden" });
  await menuPage.locator("#story-intro").waitFor({ state: "hidden" });
  const startedPointer = await menuPage.evaluate(() => ({
    cursor: getComputedStyle(document.querySelector("#game-settings-open")).cursor,
    locked: !!document.pointerLockElement,
    fullscreen: !!document.fullscreenElement
  }));
  assert.equal(startedPointer.locked, false, "Starting a new game must not silently seize the mouse");
  assert.equal(startedPointer.fullscreen, false, "Starting a new game must not force fullscreen over the player's desktop");
  assert.notEqual(startedPointer.cursor, "none", "The cursor must remain visible immediately after the game starts");
  // Settings belong to the live game shell, so verify them after the title flow
  // has actually started a game rather than on the hidden E2E title shell.
  await menuPage.locator("#game-settings-open").focus();
  await menuPage.locator("#game-settings-open").press("Enter");
  await menuPage.locator("#performance-monitor").waitFor({ state: "visible" });
  assert.ok(await menuPage.locator("#performance-fps").textContent(),
    "The live settings panel must expose rendered FPS after starting the game");
  assert.ok(await menuPage.locator("#performance-hardware").textContent(),
    "The live settings panel must expose detected device hardware");
  assert.equal(await menuPage.locator("#music-toggle").count(),0,
    "The game toolbar must not expose a background-music on/off button");
  assert.equal(await menuPage.locator("#setting-music").count(),0,
    "Game settings must not expose a background-music on/off toggle");
  assert.equal(await menuPage.locator("#setting-music-volume").isVisible(),true,
    "The music volume slider must remain available without a mute control");
  assert.equal(await menuPage.locator("#setting-music-volume").getAttribute("min"),"5",
    "The always-on soundtrack must retain an audible minimum volume");
  await menuPage.locator("#modal-x").focus();
  await menuPage.locator("#modal-x").press("Enter");
  await menuContext.close();

  // A stalled authenticated-session lookup must not trap a first-time player on the title screen.
  const timeoutContext = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const timeoutPage = await timeoutContext.newPage();
  timeoutPage.setDefaultTimeout(15000);
  capture(timeoutPage, "cloud-startup-timeout");
  await timeoutPage.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: 'export function createClient(){return {auth:{getSession(){return new Promise(()=>{})},onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}}}}}'
  }));
  await timeoutPage.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
  await timeoutPage.locator("#main-menu").waitFor({ state: "visible", timeout: 45000 });
  assert.equal(await timeoutPage.locator("#new-game-button").isDisabled(), false,
    "A stalled cloud session lookup must not disable starting a local first game");
  await timeoutPage.locator("#new-game-button").click({ noWaitAfter: true });
  await timeoutPage.waitForTimeout(300);
  console.log("DORONIUM_STALLED_SESSION_START_STATE", JSON.stringify(await timeoutPage.evaluate(() => ({storyHidden:document.querySelector("#story-intro")?.hidden,menuHidden:document.querySelector("#main-menu")?.hidden,modalVisible:document.querySelector("#modal-overlay")?.classList.contains("show"),newGameDisabled:document.querySelector("#new-game-button")?.disabled,storySeen:localStorage.getItem("doronium_factory_infinite_industry_v1_story_seen_v1"),saveKeys:Object.keys(localStorage).filter(key=>key.includes("doronium_factory")),cloudState:document.querySelector("#cloud-status")?.textContent||null,storyTitle:document.querySelector("#story-scene-title")?.textContent||null}))));
  await timeoutPage.locator("#story-intro").waitFor({ state: "visible", timeout: 10000 });
  await timeoutContext.close();

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  desktop.setDefaultTimeout(120000);
  capture(desktop, "desktop");
  const backend = await boot(desktop);
  await desktop.waitForFunction(() => window.__doroniumFactoryTest.tickStageCoverage().length === 18, { timeout: 15000 });
  const tickCoverage = await desktop.evaluate(() => window.__doroniumFactoryTest.tickStageCoverage());
  assert.equal(tickCoverage.length, 18, "The live game coordinator must report all 18 canonical tick stages");
  assert.ok(tickCoverage.every(row => ["executed", "delegated"].includes(row.status)),
    "Every live tick stage must execute or use a validated explicit delegation");
  assert.equal(tickCoverage.filter(row => row.status === "executed").length, 13);
  assert.equal(tickCoverage.filter(row => row.status === "delegated").length, 5);
  assert.deepEqual(tickCoverage.filter(row => row.status === "delegated").map(row => row.stage),
    ["SPEED_RESOLVE","TEMPERATURE_UPDATE","PRESSURE_UPDATE","QUALITY","WEAR"]);
  const replay = await desktop.evaluate(() => window.__doroniumFactoryTest.wholeGameReplayTest());
  console.log("DORONIUM_WHOLE_GAME_REPLAY_DIAGNOSTICS", JSON.stringify({
    deterministic: replay.deterministic, mismatchIndex: replay.mismatchIndex,
    firstHash: replay.first?.finalHash, secondHash: replay.second?.finalHash,
    first: replay.first && {ticks:replay.first.ticks,produced:replay.first.produced,rngIndex:replay.first.rngIndex,failureCount:replay.first.failureCount,doroniumChain:replay.first.doroniumChain,ownershipValid:replay.first.ownershipValid,cargoValid:replay.first.cargoValid},
    second: replay.second && {ticks:replay.second.ticks,produced:replay.second.produced,rngIndex:replay.second.rngIndex,failureCount:replay.second.failureCount,doroniumChain:replay.second.doroniumChain,ownershipValid:replay.second.ownershipValid,cargoValid:replay.second.cargoValid}
  }));
  console.log("DORONIUM_WHOLE_GAME_REPLAY", JSON.stringify(replay));
  assert.equal(replay.deterministic, true, "The actual game command stream, fixed ticks, production, saved RNG and cargo physics must replay identically: " + JSON.stringify(replay));
  assert.equal(replay.first.ticks, 1200);
  assert.ok(replay.first.produced > 0, "The real Dori starter chain must produce Doronium during replay");
  assert.ok(replay.first.doroniumChain.enchantedProduced > 0, "The Dori enchanter must create enchanted Dori meat");
  assert.ok(replay.first.doroniumChain.doroniumProduced > 0, "The starter press must create normal Doronium without external power");
  assert.ok(replay.first.rngIndex > 0, "The saved deterministic machine-failure RNG must advance during replay");
  assert.equal(replay.first.runtimeValid, true);
  assert.equal(replay.first.custodyValid, true);
  assert.equal(replay.first.cargoValid, true);
  assert.equal(replay.first.ownershipValid, true, JSON.stringify(replay.first.ownershipErrors));
  const beforePressure = await desktop.evaluate(() => window.__doroniumFactoryTest.performanceAudit());
  assert.ok(beforePressure?.visualProfile, "The WebGL renderer must expose its immutable initial visual profile");
  assert.equal(beforePressure.visualProfile.tier, beforePressure.initialTier,
    "The displayed visual profile must match the device's initial graphics profile");
  assert.equal(beforePressure.visualProfile.adaptiveVisualDegrade, false,
    "Runtime load pressure must not be permitted to lower render quality");
  assert.ok(beforePressure.sharedMaterialCacheCount > 0, "Machine standard materials must be shared by material key");
  assert.ok(beforePressure.sharedTorusCacheCount > 0, "Repeated ring geometries must use a shared cache");
  assert.ok(beforePressure.pipeGeometryShared, "Machine pipe segments must share their cylinder geometry");
  assert.equal(beforePressure.animationFrustumCulling, true,
    "Off-screen animation calculations must be culled by the camera frustum");
  const pressureResult = await desktop.evaluate(() => window.__doroniumFactoryTest.performancePressureTest(55, 80));
  assert.ok(pressureResult, "The frame-pressure regression must execute");
  assert.deepEqual(pressureResult.before, pressureResult.after,
    "Severe frame pressure must not modify the active device visual profile");
  assert.equal(pressureResult.after.adaptiveVisualDegrade, false);
  const initialSpawn = await desktop.evaluate(() => window.__doroniumFactoryTest.snapshot().player);
  assert.equal(initialSpawn.yaw, 0, "A new game must face into the production hall instead of looking out through the gate");
  const initialCameraPose = await desktop.evaluate(() => window.__doroniumFactoryTest.motion());
  assert.equal(initialCameraPose.yaw, 0, "The live first-person camera must begin oriented toward the factory interior");
  const meatTreeFlow = await desktop.evaluate(() => window.__doroniumFactoryTest.meatTreeDropFlowTest());
  assert.equal(meatTreeFlow.earlySpawn, 0, "The meat tree must not produce before its scheduled interval");
  assert.equal(meatTreeFlow.spawned, 1, "The tree must create one real ground drop when its production timer is due");
  assert.equal(meatTreeFlow.pickupMeshCount, 1, "The spawned food must have a real 3D pickup model in the WebGL scene");
  assert.ok(meatTreeFlow.pickupIDs.length === 1, "The pickup model must be keyed to the saved drop identity");
  assert.equal(meatTreeFlow.persisted, true, "A ground drop must survive node-state serialization before collection");
  assert.equal(meatTreeFlow.rangeRejected, true, "The interaction must reject a pickup outside the player collection radius");
  assert.equal(meatTreeFlow.collected, true, "A player standing on the drop must collect it through the actual E-key action path");
  assert.equal(meatTreeFlow.inventoryCount, 1, "Collecting the physical drop must add exactly one item to inventory");
  assert.equal(meatTreeFlow.gathered, 1, "Player collection must update the gathered-resource ledger");
  assert.equal(meatTreeFlow.producedCount, 1, "Tree production must be accounted before manual collection");
  assert.equal(meatTreeFlow.remaining, 0, "The collected ground object must be removed from the world state");
  assert.equal(meatTreeFlow.automatedSpawn, 1, "The tree must continue its production cycle after a manual pickup");
  assert.equal(meatTreeFlow.automaticOutput, true, "A powered Dori harvester must transfer a real ground drop into its output buffer");
  assert.equal(meatTreeFlow.automaticDropRemoved, true, "The automatic harvester may remove the drop only after output storage succeeds");
  assert.equal(meatTreeFlow.runtimeValid, true, "Manual and automated pickup must preserve inventory/runtime invariants");
  assert.equal(meatTreeFlow.custodyValid, true, "Automated harvesting must transfer custody from the meat tree to machine output");
  assert.equal(meatTreeFlow.ownershipValid, true, "Automated harvesting must preserve exactly-one active item ownership");
  const treeHud = await desktop.evaluate(() => window.__doroniumFactoryTest.meatTreeTargetHudTest());
  assert.equal(treeHud.aimedVisible, true, "The meat-tree status must appear only when the crosshair raycast targets the tree");
  assert.equal(treeHud.hiddenForOtherTarget, true, "The meat-tree status must hide when the crosshair targets another object");
  assert.match(treeHud.countText, /2 \/ 8/, "The billboard must show the actual ground-drop count");
  assert.match(treeHud.timerText, /30초/, "The billboard must show the next production countdown");
  assert.deepEqual(treeHud.projectedAnchor, { x: 1664, y: 76, z: 3008 },
    "The billboard must anchor above the selected tree in world coordinates");
  assert.equal(await desktop.locator("#mission-alert, #world-alerts").count(), 0,
    "The factory must not mount the old notification overlays");
  const objectiveLayout = await desktop.locator("#active-mission-hud").evaluate(el => {
    const style = getComputedStyle(el), rect = el.getBoundingClientRect();
    return { width: rect.width, top: parseFloat(style.top), left: parseFloat(style.left) };
  });
  assert.ok(objectiveLayout.width <= 200, "The active objective panel must be substantially narrower");
  assert.ok(objectiveLayout.left <= 14 && objectiveLayout.top < 90,
    "The active objective panel must stay in the upper-left corner");
  const firstDoronium = await desktop.evaluate(() => window.__doroniumFactoryTest.firstDoroniumCampaignFlowTest());
  assert.equal(firstDoronium.fur, 0, "The real enchantment recipe must consume the naturally collected Dori fur");
  assert.equal(firstDoronium.meat, 0, "The real enchantment recipe must consume the naturally collected meat-tree drop");
  assert.equal(firstDoronium.enchanted, 0, "The real starter press must consume the enchanted Dori meat");
  assert.equal(firstDoronium.doronium, 1, "A new player must be able to collect the first normal Doronium without prior research");
  assert.equal(firstDoronium.producedEnchanted, 1, "The starter bench must produce one enchanted Dori meat");
  assert.equal(firstDoronium.producedDoronium, 1, "The starter compression machine must produce one normal Doronium");
  assert.equal(firstDoronium.builtBench, true, "The tutorial must build the Dori enchantment bench on a starter plot");
  assert.equal(firstDoronium.builtPress, true, "The tutorial must build the first Doronium press on a starter plot");
  assert.equal(firstDoronium.benchPower, 0, "The first material-processing station must not require electricity");
  assert.equal(firstDoronium.pressPower, 0, "The first Doronium compression station must not require electricity");
  assert.equal(firstDoronium.firstEnchantedCollected, true, "The unified campaign must remember that the enchanted ingredient was collected even after the press consumes it");
  assert.equal(firstDoronium.campaignQuestIndex, 3, "Completing the real starter production chain must advance the unified campaign through its first three missions");
  assert.equal(firstDoronium.runtimeValid, true, "The first Doronium chain must preserve inventory and custody invariants");
  assert.equal(firstDoronium.custodyValid, true, "The first Doronium chain must preserve the custody ledger");
  await desktop.screenshot({ path: path.join(artifactDir, "doronium-desktop-initial.png"), fullPage: true });
  await desktop.evaluate(() => window.__doroniumFactoryTest.setViewMode("map"));
  await desktop.waitForTimeout(1200);
  await desktop.screenshot({ path: path.join(artifactDir, "doronium-estate-overview.png"), fullPage: true });
  await desktop.evaluate(() => window.__doroniumFactoryTest.setViewMode("first"));
  assert.equal(backend, "webgl", "Desktop must create the real WebGL renderer (not the fallback)");
  assert.equal(await desktop.locator("#eat-button").count(),0,"The industrial game must not expose an eating action");
  assert.equal(await desktop.locator("#drink-button").count(),0,"The industrial game must not expose a drinking action");
  assert.equal(await desktop.locator(".survival-card").count(),0,"The industrial HUD must not show hunger, health or thirst meters");
  assert.equal(await desktop.locator("[data-land-tool]").count(),0,"The old flattening/foundation tools must not appear in the industrial build UI");
  const initialPerformance = await desktop.evaluate(() => window.__doroniumFactoryTest.inspectPerformance());
  assert.ok(["high", "balanced", "performance", "emergency"].includes(initialPerformance.tier),
    "Device profiling must choose a supported automatic quality tier");
  assert.ok(initialPerformance.deviceProfile && initialPerformance.pixelRatio > 0,
    "The renderer must expose device analysis and the active render resolution");
  // Factory gameplay: real finite merger queue, upstream backpressure, FIFO release and control-room topology.
  const mergerSetup = await desktop.evaluate(() => window.__doroniumFactoryTest.setupMergerBackpressureTest());
  assert.equal(mergerSetup.accepted.length, 8, "Merger must accept eight finite input payloads");
  assert.ok(mergerSetup.accepted.every(Boolean), "Every payload inside merger capacity must be accepted");
  assert.equal(mergerSetup.queue, 8, "Accepted payloads must be held in the merger input queue");
  assert.equal(mergerSetup.overflowAccepted, false, "A full merger must reject the ninth payload and hold its upstream belt");
  const mergerRun = await desktop.evaluate(() => window.__doroniumFactoryTest.runMergerBackpressureTest(12));
  assert.equal(mergerRun.ticks, 120, "Merger routing must advance through the fixed 0.1-second tick");
  assert.equal(mergerRun.total, 8, "Merger, output buffer and belts must conserve every input item");
  assert.equal(mergerRun.uniqueLineage, 8, "The eight source Stack IDs must remain unique through merger and conveyor transfers");
  assert.equal(mergerRun.valid, true, "Merger flow must not duplicate or lose payload quantities");
  const sorterRuleChecks = await desktop.evaluate(() => ({
    accepted: window.__doroniumFactoryTest.sorterRuleMatches(
      { id: "ironPlate", qty: 1, meta: { quality: 95, purity: 97, synthetic: false } },
      { itemID: "ironPlate", category: "part", minimumQuality: 90, minimumPurity: 95 }
    ),
    rejected: window.__doroniumFactoryTest.sorterRuleMatches(
      { id: "ironPlate", qty: 1, meta: { quality: 95, purity: 97, synthetic: false } },
      { itemID: "ironPlate", category: "part", minimumQuality: 99, minimumPurity: 95 }
    )
  }));
  assert.deepEqual(sorterRuleChecks, { accepted: true, rejected: false },
    "Sorter must evaluate item ID, category, quality and purity rules before routing");
  await openPanel(desktop, "factory");
  await desktop.locator("#factory-topology-map svg").waitFor({ state: "visible" });
  const factoryOverview = await desktop.evaluate(() => ({
    kpis: document.querySelectorAll("#factory-live-kpis .factory-kpi").length,
    nodes: document.querySelectorAll("#factory-topology-map .factory-map-node").length,
    links: document.querySelectorAll("#factory-topology-map .factory-map-edge").length,
    issuesPanel: !!document.querySelector("#factory-bottlenecks")
  }));
  assert.equal(factoryOverview.kpis, 6, "The control room must show six live factory KPIs");
  assert.equal(factoryOverview.nodes, 4, "The topology map must render the actual merger and three belts");
  assert.ok(factoryOverview.links >= 3, "The topology map must visualize the connected conveyor path");
  assert.equal(factoryOverview.issuesPanel, true, "The control room must expose a live bottleneck panel");
  await desktop.locator('#factory-machine-list [data-focus-factory-building="E2E-MERGER"]').click();
  assert.ok((await desktop.locator("#machine-details").innerText()).includes("합류 입력 큐"),
    "Selecting the merger in the overview must open its live queue inspector");
  assert.equal(await desktop.evaluate(() => window.__doroniumFactoryTest.restoreMergerBackpressureTest()), true,
    "Factory logistics regression must restore the exact original world, resources and save state");
  await openPanel(desktop, "mission");
  const campaign = await desktop.evaluate(() => window.__doroniumFactoryTest.campaignSnapshot());
  assert.equal(campaign.missionCount, 12, "The unified main campaign must contain twelve authoritative missions");
  assert.equal(campaign.chapterCount, 8, "The unified main campaign must contain eight chapters");
  assert.equal(campaign.activeMissionId, "q1", "A new game must start with the first resource acquisition mission");
  assert.equal(campaign.mainCampaignVersion, 2, "The new campaign schema version must be active");
  const campaignMigration = await desktop.evaluate(() => window.__doroniumFactoryTest.campaignMigrationTest());
  assert.deepEqual(campaignMigration, {
    notYetSoldQuestIndex: 3,
    alreadySoldQuestIndex: 4,
    starterQuestIndex: 2,
    starterIngredientPreserved: true,
    completedQuestIndex: 12,
    versions: [2, 2, 2, 2]
  }, "Legacy campaign progress must migrate without replaying completed production or losing the first-sale gate");
  assert.equal(await desktop.locator('[data-panel="academy"]').count(), 0, "The separate Academy tab must be removed");
  assert.equal(await desktop.locator("#panel-academy, #academy-root, #doronium-tutorial, #doronium-tutorial-reopen").count(), 0,
    "The separate Academy and startup tutorial interfaces must not be mounted");
  assert.equal(await desktop.locator(".campaign-progress-track").isVisible(), true,
    "The campaign panel must display the aggregate completion track at zero progress");
  assert.equal(await desktop.locator("#campaign-progress-label").isVisible(), true,
    "The campaign panel must display the overall completion label");
  assert.equal(await desktop.locator("#mission-list .mission-card").count(), 12,
    "The campaign panel must render all twelve real missions");
  assert.equal(await desktop.locator("#story-chapters .chapter-chip").count(), 8,
    "The campaign panel must render all eight chapters");
  const perfBefore = await desktop.evaluate(() => window.__doroniumFactoryTest.inspect3D());
  assert.equal(perfBefore.terrainChunkCount, 1, "The fixed industrial estate must render as one shared ground platform");
  await desktop.waitForTimeout(600);
  const perfAfter = await desktop.evaluate(() => window.__doroniumFactoryTest.inspect3D());
  assert.equal(perfAfter.rebuildCount, perfBefore.rebuildCount, "Static frames must not rebuild the full world scene");
  assert.ok(perfAfter.renderCount - perfBefore.renderCount < 50, "The main loop must render at most once per 60Hz frame");
  assert.ok(perfAfter.pixelRatio > 0 && perfAfter.pixelRatio <= perfAfter.basePixelRatio, "Adaptive render resolution must remain within device limits");

  const audit = await desktop.evaluate(() => window.__doroniumFactoryTest.audit());
  assert.deepEqual(audit.music,{tier:0,tierCount:8,tracksPerTier:5,totalTracks:40,trackSeconds:120,crossfadeSeconds:7},
    "The factory must expose eight five-track original soundtrack tiers with two-minute tracks and smooth handoffs");
  assert.equal(audit.dataValidation.valid, true, "All game data references and research dependencies must validate");
  assert.equal(audit.catalogValidation.valid, true, "Every catalogue recipe must resolve all input and output items");
  assert.ok(audit.catalogItemCount >= 240, "The trimmed industrial item, machine and packaging catalogue must remain complete after retiring survival and combat items");
  assert.deepEqual(audit.catalogLegacySurvivalItemsPresent, [], "Legacy food, tree-care, axe and shovel items must not remain in the live catalogue");
  assert.deepEqual(audit.catalogIndustrialCoreItemsPresent, ["doriFur","doriMeat","enchantedDoriMeat","doronium_normal","infinity","pack1_doronium_normal","pack2_doronium_normal","pack3_doronium_normal"], "Industrial raw materials, Doronium and three shipping package tiers must remain available");
  assert.ok(audit.catalogRecipeCount >= 200, "The full production, construction and packaging recipes must be registered");
  assert.equal(audit.catalogMachineCount, 52, "All 52 machine designs, including two industrial battery tiers, must be registered in the encyclopedia");
   assert.ok(audit.catalogMachineIDs.includes("machine_energy_battery") && audit.catalogMachineIDs.includes("machine_large_energy_battery"), "Both rechargeable battery designs must be included in the catalogue");
   assert.ok(audit.batteryBuildingTypes.includes("catalog_energy_battery") && audit.batteryBuildingTypes.includes("catalog_large_energy_battery"), "Both battery tiers must be installable power-network hubs");
  assert.equal(audit.buildingCount, 82, "The industrial build list must include the pallet plus both research-free starter Doronium stations and exclude retired planetary facilities");
  assert.equal(await desktop.locator('#build-list [data-build="pallet"]').count(), 1, "The new physical pallet must be visible as a real buildable logistics facility");
  assert.equal(audit.runtimeValidation.valid, true, "Initial item stacks and reservations must validate");
  assert.equal(audit.custodyValidation.valid, true, "The persistent custody event journal must validate");
  assert.equal(audit.failureProfileValidation.valid, true, "The live machine failure profile must validate");
  assert.equal(audit.saveSchemaVersion, 5, "Phase 5 must use save schema version 5");
  assert.equal(audit.runtimeSchemaVersion, 5, "Phase 5 must use runtime schema version 5");
  assert.equal(audit.variantCount, 15, "15 canonical Doronium variants must be present");
  assert.equal(audit.uniqueVariants, 15, "Variant IDs must be unique");
  assert.equal(audit.uniqueCrystalModels, 15, "All 15 variants must have 3D models");
  assert.equal(audit.uniqueCrystalShapes, 15, "Each variant must use a distinct geometry family");
  assert.equal(audit.allCrystalModels, true, "Every variant must resolve to a crystal model");
  assert.equal(audit.researchCount, 18, "18 research nodes must be present");
  assert.equal(audit.skillNodeCount, 20, "The separate specialization tree must define twenty real skill nodes");
  assert.equal(audit.skillGroupCount, 5, "The skill tree must contain five specialization groups");
  assert.equal(audit.skillTreeValidation.valid, true, "All skill prerequisites and tiers must validate");
  assert.equal(audit.skillStateValidation.valid, true, "Skill points and unlocked nodes must validate");
  assert.equal(audit.buildingCount, 82, "The industrial build list must include the pallet plus both starter Doronium stations and exclude retired planetary facilities");
  assert.equal(audit.worldWidth, 192, "The world must be expanded to 192 tiles wide");
  assert.equal(audit.industrialWorldEnabled, true, "The new industrial world mode must be active");
  assert.equal(audit.industrialGridSize, 8, "The factory estate must expose an 8 by 8 purchasable plot grid");
  assert.equal(audit.industrialOwnedPlotCount, 6, "A fresh estate must own exactly six south-perimeter plots");
  assert.equal(audit.industrialStarterPlotCount, 6, "The starter strip must contain six adjacent parcels");
  assert.equal(audit.industrialStarterLayoutVersion, 2, "The perimeter starter layout must be versioned");
  assert.equal(audit.industrialFloorCount, 1, "A fresh industrial estate must begin with one unlocked floor");
  const plotAndGate = await desktop.evaluate(() => window.__doroniumFactoryTest.plotAndGateSystemTest());
  assert.equal(plotAndGate.plotTileSize, 8, "Each industrial plot must occupy an 8x8 world-tile footprint");
  assert.equal(plotAndGate.estateTileSize, 64, "The 8x8 parcel estate must span 64 world tiles in each direction");
  assert.equal(plotAndGate.starterPlotCount, 6, "The fresh starter estate must expose six edge parcels");
  assert.equal(plotAndGate.starterEdgeOwned, true, "The perimeter strip must include the gate-facing parcel");
  assert.equal(plotAndGate.ownedCellOpen, true, "The starting strip must be traversable");
  assert.equal(plotAndGate.lockedCellBlocked, true, "A locked parcel must reject movement");
  assert.equal(plotAndGate.closedGateBlocked, true, "The closed main gate must block passage");
  assert.equal(plotAndGate.openGatePassable, true, "Opening the gate must permit passage through its threshold");
  assert.equal(plotAndGate.migrationPreservesCore, true, "Legacy central ownership and producer progress must be preserved with an access spine");
  assert.equal(plotAndGate.gateDefaultClosed, true, "Fresh factory saves must begin with the gate closed");
  const closedDirectPassage = await desktop.evaluate(() => window.__doroniumFactoryTest.setupGatePassageTest(false));
  assert.equal(closedDirectPassage.outward, false, "WASD collision must block direct movement through a closed gate");
  assert.equal(closedDirectPassage.inward, false, "WASD collision must block direct re-entry through a closed gate");
  const openDirectPassage = await desktop.evaluate(() => window.__doroniumFactoryTest.setupGatePassageTest(true));
  assert.equal(openDirectPassage.outward, true, "WASD collision must allow direct movement out through an open gate");
  assert.equal(openDirectPassage.inward, true, "WASD collision must allow direct movement back inside through an open gate");
  assert.equal(openDirectPassage.outsideWallBlocked, true, "Direct movement must not bypass other perimeter walls");
  assert.equal(openDirectPassage.serviceRoadEndBlocked, true, "Direct movement must stay within the exterior service road");
  const footprintCollision = await desktop.evaluate(() => window.__doroniumFactoryTest.setupPlayerFootprintCollisionTest());
  assert.equal(footprintCollision.nearWallCandidateBlocked, true,
    "The avatar collision footprint must stop before its body overlaps an occupied wall-adjacent tile");
  assert.ok(footprintCollision.clearance >= footprintCollision.playerRadius - 0.01,
    "The avatar must retain its configured collision radius from occupied geometry");
  assert.equal(footprintCollision.footprintFreeAtStop, true,
    "The resolved avatar position must remain free across the complete collision footprint");
  await desktop.waitForFunction(() => {
    const audit = window.__doroniumFactoryTest.inspect3D().factoryVisualAudit;
    return audit.glbAssetLoadedCount >= 2 || audit.glbAssetFailedCount >= 2;
  }, { timeout: 20000 });
  const estateVisuals = await desktop.evaluate(() => window.__doroniumFactoryTest.inspect3D());
  assert.ok(estateVisuals.lockedPlotWallMeshes > 0, "Locked plots must render physical collision walls");
  assert.equal(estateVisuals.factoryGateLeafCount, 2, "The factory entrance must render two interactive sliding door leaves");
  const daylightFactory = estateVisuals.factoryVisualAudit;
  assert.equal(daylightFactory.profile, "daylight-industrial", "The factory must use the daylight industrial visual profile");
  assert.ok(daylightFactory.roofFrameCount >= 7, "The production hall must contain a real steel portal-frame roof structure");
  assert.ok(daylightFactory.batchedStructureGroups <= 12, "The factory hall structure must be grouped into a small number of GPU batches");
  assert.ok(daylightFactory.batchedStructureParts >= 80, "Most structural members must be instanced rather than submitted as individual draw calls");
  assert.equal(daylightFactory.processTankCount, 2, "The production hall must include two detailed stainless process tanks");
  assert.equal(daylightFactory.pipeRunCount, 4, "The pipe rack must render four color-coded utility lines");
  assert.ok(daylightFactory.roofLightCount >= 20, "The production hall must install distributed industrial lighting");
  assert.equal(daylightFactory.roofFanCount, 20, "All five roof ventilator modules must contain four rotating impellers");
  assert.equal(daylightFactory.gateColumnClearance, true, "The steel portal frame must preserve a completely unobstructed main gate");
  assert.equal(daylightFactory.industrialMaterials, true, "Factory structures must use the light industrial material set");
  assert.equal(daylightFactory.pbrMetalTextures, true, "The stainless equipment and galvanized roof must use generated PBR metal maps");
  assert.equal(daylightFactory.handcraftedGLBAssetFamilies, 2, "The imported production and packaging families must be registered");
  assert.equal(daylightFactory.handcraftedGLBAssetInstances, 2, "One production cell and one packaging line must be placed");
  assert.equal(daylightFactory.glbAssetLoadedCount, 2, "Both industrial GLB instances must load in the browser");
  assert.equal(daylightFactory.glbAssetFailedCount, 0, "No industrial GLB instance may fail to load");
  assert.equal(daylightFactory.pluginGeneratedGLBCount, 0, "Locally authored GLB assets must not be misreported as plugin-generated");
  const gateMotion = await desktop.evaluate(() => window.__doroniumFactoryTest.toggleGateForTest());
  assert.equal(gateMotion.open, true, "The main sliding gate must open from an interaction");
  await desktop.waitForFunction(() => {
    const progress = window.__doroniumFactoryTest.inspect3D().factoryGateProgress;
    return progress > 0.12 && progress < 0.92;
  }, { timeout: 4000 });
  const gateMidMotion = await desktop.evaluate(() => window.__doroniumFactoryTest.inspect3D().factoryGateProgress);
  assert.ok(gateMidMotion > 0 && gateMidMotion < 1, "The sliding leaves must animate through intermediate positions");
  await desktop.waitForFunction(() => window.__doroniumFactoryTest.inspect3D().factoryGateProgress >= 0.99, { timeout: 4000 });
  const floorSystem = await desktop.evaluate(() => window.__doroniumFactoryTest.floorSystemTest());
  assert.equal(floorSystem.initialFloors, 1, "A fresh factory starts with one floor");
  assert.equal(floorSystem.lockedReason, "FLOOR_LOCKED", "An upper floor must be purchased before its plots can be unlocked");
  assert.equal(floorSystem.unlockedFloors, 2, "Purchasing the next floor must unlock a new 8x8 layer");
  assert.equal(floorSystem.activeFloor, 1, "The purchased floor must become active");
  assert.equal(floorSystem.upperBought, true, "Upper-floor plots must be purchased individually");
  assert.equal(floorSystem.baseCoreOwned, true, "Upper-floor purchases must preserve the six-plot starter frontage");
  assert.equal(floorSystem.upperPlotOwned, true, "Plot ownership must be scoped to its floor");
  assert.deepEqual(audit.industrialNodeTypes, ["harbor","meatTree","mineEntrance","salesShop","wildDori"], "The starter strip must provide Dori, the meat tree, sales shop, harbor and mine access; the gate is part of the perimeter wall");
  assert.equal(audit.worldHeight, 160, "The world must be expanded to 160 tiles high");
  assert.equal(audit.mineLevels, 5, "The mine must expose five depth levels");
  assert.equal(audit.worldGenerationVersion, 6, "The seeded geology generator must be versioned in the save state");
  assert.ok(audit.generatedMineDepositCount >= 50, "The five underground layers must include seeded mineral clusters");
  assert.equal(audit.generatedMineDepositLevels.length, 5, "Every mine depth must expose its generated-deposit count");
  assert.ok(audit.generatedMineDepositLevels.every(count => count >= 10), "Every underground layer must contain multiple accessible generated veins");
  assert.equal(audit.surfaceHasExposedOre, false, "Surface mineral deposits must be removed");
  assert.equal(audit.simulationStep, 0.1, "Simulation must use a fixed 0.1-second step");
  assert.equal(audit.variantRecipeCount, 14, "All fourteen non-base crystal recipes must be defined");
  assert.equal(audit.variantRecipesValid, true, "All variant recipe inputs must resolve");
  assert.equal(audit.researchGraphValid, true, "Research prerequisites must exist and form an acyclic graph");
  assert.equal(audit.fusionStageCount, 7, "Infinity fusion must contain seven stages");
  assert.equal(audit.fusionIdealDuration, 260, "Ideal fusion-stage duration must total 260 seconds");
  assert.equal(audit.recipeInputsValid, true, "All recipe input IDs must resolve");
  assert.equal(audit.buildingMaterialsValid, true, "All construction material IDs must resolve");

  await openPanel(desktop, "inventory");
  assert.ok(await desktop.locator(".industrial-item-art").count() >= 5, "The inventory must render original SVG artwork for its 2D items");
  assert.equal(await desktop.locator("[data-crystal]").count(), 16, "15 normal variants plus Infinity must be listed");
  await desktop.locator('[data-crystal="doronium_blue"]').click();
  await desktop.waitForSelector("#crystal-preview-canvas");
  const preview = await desktop.evaluate(() => {
    const c = document.querySelector("#crystal-preview-canvas");
    return { width: c.width, height: c.height, visible: c.getBoundingClientRect().width > 0 };
  });
  assert.ok(preview.visible && preview.width > 0 && preview.height > 0, "3D crystal preview must render to a visible canvas");
  await desktop.locator("#modal-x").click();
  await openPanel(desktop, "catalog");
  await desktop.locator("#catalog-search").fill("도로늄");
  assert.ok(await desktop.locator(".catalog-card").count() > 0, "The encyclopedia must search Doronium items");
  await desktop.locator("#catalog-search").fill("");
  await desktop.locator("#catalog-mode").selectOption("recipes");
  assert.ok(await desktop.locator(".catalog-recipe-card").count() >= 150, "The encyclopedia must list the full production and packaging recipe catalogue");
  await desktop.locator("#catalog-mode").selectOption("machines");
  assert.ok(await desktop.locator(".catalog-machine-card").count() >= 45, "The encyclopedia must list the new industrial machine designs");
  await desktop.locator("#catalog-category").selectOption("power");
  assert.ok(await desktop.locator(".catalog-machine-card").count() >= 3, "Power facilities must be filterable by category");
  await desktop.locator("#catalog-category").selectOption("all");
  const migration = await desktop.evaluate(() => window.__doroniumFactoryTest.saveMigrationTest());
  assert.equal(migration.newOrePresent, true, "Legacy mine saves must receive new resource veins");
  assert.ok(migration.newOreType, "The generated deposit migration must retain a valid ore type");
  assert.equal(migration.newOreGenerated, true, "The missing generated vein must be restored from the seeded world definition");
  assert.equal(migration.legacyAmount, 7, "Existing mine deposit quantities must be preserved during migration");
  assert.equal(migration.worldVersion, 6, "Version-five saves must upgrade to the version-six world schema");
  assert.equal(migration.saveValid, true, "Migrated world state must pass the save runtime validator");
  const generatedMining = await desktop.evaluate(() => window.__doroniumFactoryTest.generatedMiningTest());
  assert.equal(generatedMining.found, true, "The new geology must provide a generated deposit to mine");
  assert.ok(generatedMining.depleted > 0 && generatedMining.added === generatedMining.depleted, "Mining a generated vein must reduce its deposit and add exactly the extracted quantity");
  assert.ok(generatedMining.quality >= 80 && generatedMining.quality <= 99, "Generated ore quality must be transferred into its ItemStack");
  assert.ok(generatedMining.purity >= 80 && generatedMining.purity <= 99, "Generated ore purity must be transferred into its ItemStack");
  assert.equal(generatedMining.runtimeValid, true, "Generated-ore extraction must preserve inventory invariants");
  const expandedSystems = await desktop.evaluate(() => window.__doroniumFactoryTest.expandedSystemsTest());
  assert.equal(expandedSystems.bridge.placed, true, "A bridge machine item must install on a river tile");
  assert.equal(expandedSystems.bridge.walkable, true, "A placed bridge must become a walkable path across water");
  assert.equal(expandedSystems.retiredForestCareActions, true, "Forest-only growth and tree-care actions must not exist in the industrial game");
  assert.equal(expandedSystems.meatTreeInteraction, true, "The industrial meat tree must remain a separate non-synthetic production source");
  assert.equal(expandedSystems.elevator.after - expandedSystems.elevator.before, 2, "An elevator must transfer buffered mine items back into the warehouse");
  assert.equal(expandedSystems.elevator.remaining, 2, "The elevator must preserve the untransferred floor buffer");
  assert.equal(expandedSystems.waterElevatorRejectsSolid, true, "Water elevators must reject solid items");
  assert.equal(expandedSystems.transformer.count, 1, "A transformer must register in the factory grid");
  assert.ok(expandedSystems.transformer.near > 0, "A nearby machine must receive power through a connected transformer");
  assert.equal(expandedSystems.transformer.far, 0, "A remote machine outside the grid must be disconnected");
  const fluidNetwork = await desktop.evaluate(() => window.__doroniumFactoryTest.fluidNetworkTest());
  assert.ok(fluidNetwork.fractional.firstTickRemainder > 0 && fluidNetwork.fractional.firstTickRemainder < 1, "Fractional litres must remain in the saved machine fluid buffer until a complete recipe unit is available");
  assert.equal(fluidNetwork.fractional.restoredRemainder, fluidNetwork.fractional.firstTickRemainder, "Fractional machine fluid buffers must survive save hydration");
  assert.equal(fluidNetwork.connected.receiverLiters, 1, "A refinery recipe must receive whole integral fluid units, not fractional item quantities");
  assert.equal(fluidNetwork.connected.remainingRemainder, 0, "A complete recipe unit must clear the fluid remainder");
  assert.ok(fluidNetwork.connected.powerRatio >= 0.8, "An industrial fluid pump must be powered by the local connected generation network");
  assert.ok(fluidNetwork.connected.receiverLiters >= 1, "Oil must travel from the resource node through the pipe network into a refinery input");
  assert.ok(fluidNetwork.connected.tankLiters > 0, "A fluid network must store surplus in its connected tank");
  assert.ok(fluidNetwork.connected.sourceRemaining < 100, "The pump must debit the real source resource stock");
  assert.ok(fluidNetwork.restoredTankLiters > 0, "Fluid tank contents must survive a game save hydration");
  assert.equal(fluidNetwork.blocked.receiverLiters, 0, "A closed valve must prevent fluid from reaching a downstream machine");
  assert.equal(fluidNetwork.blocked.deliveries, 0, "A closed valve must split the fluid topology without deliveries");
  assert.equal(fluidNetwork.blocked.sourceRemaining, 100, "A disconnected pump must not drain a source when no demand or tank is reachable");
  const reliability = await desktop.evaluate(() => window.__doroniumFactoryTest.machineReliabilityTest());
  assert.equal(reliability.failed.status, "PAUSED_FAILURE", "A deterministic failure must halt a machine");
  assert.equal(reliability.failed.activeMetaPreserved, true, "A failure must preserve committed process inputs");
  assert.equal(reliability.repairStarted, true, "A damaged machine must start a real maintenance job after reserving spare parts");
  assert.equal(reliability.startedStatus, "IN_PROGRESS", "Maintenance must begin in a persisted in-progress state");
  assert.ok(reliability.startedDuration > 0, "Maintenance must consume actual in-game time");
  assert.equal(reliability.startedMaterialCount, 4, "The standard machine maintenance plan must reserve all four spare parts");
  assert.equal(reliability.reservedOwnershipValid, true, "Reserved maintenance parts must reconcile in the dedicated owner domain");
  assert.equal(reliability.reservedQuantity, 2, "Two steel-free iron plates must be held by the maintenance buffer");
  assert.equal(reliability.reservedBearing, 1, "The maintenance buffer must reserve a bearing");
  assert.equal(reliability.completed, true, "Maintenance must finish after the full simulated work duration");
  assert.equal(reliability.repairedStatus, "IDLE", "Completed maintenance must clear the failure lock");
  assert.equal(reliability.repairedCondition, 100, "Completed maintenance must restore machine condition to 100 percent");
  assert.equal(reliability.activeMetaPreserved, true, "Maintenance must preserve the interrupted recipe and its committed inputs");
  assert.equal(reliability.inventoryIronPlate, 0, "Maintenance must consume the reserved iron plates exactly once");
  assert.equal(reliability.inventoryBearing, 0, "Maintenance must consume the reserved bearing exactly once");
  assert.equal(reliability.inventoryWire, 0, "Maintenance must consume the reserved wire exactly once");
  assert.equal(reliability.consumedPartQuantity, 4, "Maintenance part consumption must be recorded with exact quantities");
  assert.equal(reliability.consumedPartEvents, 3, "Each distinct maintenance material must have a custody event");
  assert.equal(reliability.custodyValid, true, "Maintenance must keep the custody ledger valid");
  assert.equal(reliability.ownershipValid, true, "Maintenance must reconcile global item ownership after consuming the parts");
  assert.equal(reliability.finalMaintenanceBufferQuantity, 0, "No maintenance parts may remain reserved after repair");
  assert.equal(reliability.failureEventRepaired, true, "The original failure event must be marked as repaired");
  const custody = await desktop.evaluate(() => window.__doroniumFactoryTest.custodyLedgerTest());
  assert.equal(custody.validation.valid, true, "The live machine custody event journal must validate");
  for (const reason of ["RESOURCE_ACQUISITION","INVENTORY_TRANSFER_OR_CONSUMPTION","RECIPE_CONSUMPTION","PRODUCTION_OUTPUT","SYSTEM_CREDIT"]) {
    assert.ok(custody.events.some(event => event.reason === reason), "Custody journal must include " + reason);
  }
  assert.ok(custody.events.some(event => event.fromOwner.startsWith("MACHINE_OUTPUT:") && event.toOwner === "INVENTORY"), "Collected machine output must transfer ownership back to inventory");
  await openPanel(desktop, "research");
  assert.equal(await desktop.locator("[data-skill]").count(), 20, "All twenty specialization nodes must be visible");
  await desktop.locator('[data-skill="FIELD_SURVEYOR"]').click();
  await desktop.locator('[data-modal-action="1"]').click();
  const skillUnlock = await desktop.evaluate(() => window.__doroniumFactoryTest.snapshot().skills);
  assert.deepEqual(skillUnlock.unlockedSkillIDs, ["FIELD_SURVEYOR"], "A confirmed first-tier skill must unlock and persist in state");
  assert.equal(skillUnlock.availablePoints, 0, "Unlocking a skill must spend exactly one point");
  await desktop.locator("#panel-close").click();
  await desktop.locator("#factory-expansion-open").click();
  assert.equal(await desktop.locator(".industrial-plot-grid .industrial-plot").count(),64,"The expansion screen must show all 64 industrial plots");
  assert.equal(await desktop.locator(".industrial-floor-tab").count(),1,"The expansion screen must show the current unlocked floor tab");
  assert.equal(await desktop.locator(".industrial-floor-buy").count(),1,"The expansion screen must offer a real action to unlock the next floor");
  await desktop.locator('[data-industrial-plot="2,2"]').click();
  const boughtPlot = await desktop.evaluate(() => window.__doroniumFactoryTest.snapshot().industrial.ownedPlots.includes("0:2:2"));
  assert.equal(boughtPlot,true,"Purchasing a factory plot must update and save industrial ownership");
  assert.equal(await desktop.locator(".industrial-plot.owned").count(),7,"The six starter parcels plus the newly purchased parcel must be shown as owned");
  await desktop.locator("#modal-x").click();
  const producers = await desktop.evaluate(() => window.__doroniumFactoryTest.industrialSourcesTest());
  assert.equal(producers.doriFur,1,"Dori must produce one fur item when interacted with");
  assert.equal(producers.meatBeforeSpawn,0,"Touching the tree itself must not directly add meat to inventory");
  assert.equal(producers.spawned,1,"The tree must first create one physical ground drop");
  assert.equal(producers.pickupMeshCount,1,"The physical meat drop must be rendered as a collectible 3D object");
  assert.equal(producers.collected,true,"The player must explicitly collect the spawned item");
  assert.equal(producers.doriMeat,1,"Collecting the physical drop must add one Dori Meat item to inventory");
  assert.equal(producers.furSynthetic,false,"Dori fur must remain non-synthetic");
  assert.equal(producers.meatSynthetic,false,"Tree-produced meat must remain non-synthetic");
  assert.equal(producers.waterAfter,producers.waterBefore,"Neither producer may consume water");
  assert.equal(producers.repeatDoriBlocked,true,"Dori fur must be protected by a saved producer cooldown");
  assert.equal(producers.repeatTreeBlocked,true,"Meat-tree output must be protected by its saved cooldown");
  assert.ok(producers.doriCooldown>0,"Dori cooldown must be persisted in the industrial save state");
  assert.ok(producers.meatCooldown>0,"The next meat-tree production deadline must remain persisted after collection");
  const rendererAudit = await desktop.evaluate(() => ({
    scene: window.__doroniumFactoryTest.inspect3D(),
    performance: window.__doroniumFactoryTest.inspectPerformance()
  }));
  assert.ok(rendererAudit.scene.nodeBatchDrawCalls <= 12, "Trees, Dori trees and water should be rendered in a small number of instanced batches");
  assert.ok(rendererAudit.scene.nodeBatchInstances > 0, "Visible surface resources must be present in instanced batches");
  assert.equal(rendererAudit.scene.terrainChunkCount, 1, "The factory floor should render as one large ground platform");
  assert.ok(rendererAudit.performance.drawCalls < 180, "The initial scene should avoid excessive WebGL draw calls (actual: " + rendererAudit.performance.drawCalls + ")");
  assert.equal(rendererAudit.scene.terrainGeometryType, "PlaneGeometry", "The industrial estate must use a single purpose-built floor platform");
  assert.equal(rendererAudit.scene.terrainSurfaceModel, "", "The old outdoor heightfield is no longer part of the active industrial yard");
  assert.equal(rendererAudit.scene.terrainVertexCount, 4, "The fixed platform geometry must avoid unnecessary outdoor terrain subdivisions");
  assert.equal(rendererAudit.scene.treeCanopyLayers, 3, "The Dori meat tree must use a three-layer industrial supplier canopy");
  assert.equal(rendererAudit.scene.doriCanopyLayers, 3, "The Dori meat tree must expose three separate 3D canopy layers");
  const desktopCursor = await desktop.locator("#world-canvas").evaluate(el => getComputedStyle(el).cursor);
  assert.equal(desktopCursor, "crosshair", "Desktop canvas must keep a visible crosshair until pointer lock is explicitly activated");
  await desktop.keyboard.press("b");
  await desktop.locator("#control-column").waitFor({ state: "visible" });
  await desktop.keyboard.press("c");
  assert.equal(await desktop.locator("#panel-catalog").evaluate(el => el.classList.contains("active")), true,
    "The catalogue menu must be reachable through keyboard hotkeys");
  await desktop.keyboard.press("Escape");
  assert.equal(await desktop.locator("#control-column").evaluate(el => el.classList.contains("panel-open")), false,
    "Escape must close the keyboard menu");

  const movementStart = await desktop.evaluate(() => window.__doroniumFactoryTest.setupMovementTest());
  assert.deepEqual(movementStart, {x:68,z:80,viewMode:"first",paused:false},
    "The real-input test must begin on a clear, unpaused first-person surface");
  await desktop.bringToFront();
  await desktop.locator("#world-canvas").evaluate(canvas=>canvas.focus({preventScroll:true}));
  assert.equal(await desktop.evaluate(()=>document.activeElement?.id),"world-canvas",
    "The gameplay canvas must hold keyboard focus before the real-input movement regression");
  const beforeKeyboardMove = await desktop.evaluate(() => window.__doroniumFactoryTest.motion());
  await desktop.keyboard.down("w");
  assert.ok((await desktop.evaluate(() => window.__doroniumFactoryTest.heldKeys())).includes("w"),
    "A real browser W keydown must enter the movement input state");
  await desktop.waitForFunction(
    startZ => window.__doroniumFactoryTest.motion().z < startZ - 0.001,
    beforeKeyboardMove.z,
    { timeout: 4000, polling: 50 }
  );
  await desktop.keyboard.up("w");
  const afterKeyboardMove = await desktop.evaluate(() => window.__doroniumFactoryTest.motion());
  assert.ok(afterKeyboardMove.z < beforeKeyboardMove.z,
    "A real browser WASD keydown/keyup pair must move the engineer through a clear tile");

  await desktop.keyboard.down("w");
  await desktop.waitForFunction(() => {
    const motion = window.__doroniumFactoryTest.motion();
    const shake = window.__doroniumFactoryTest.inspect3D().walkCameraShake;
    return motion.speed > 3 && shake && shake.intensity > 0.4;
  }, null, { timeout: 4000, polling: 50 });
  const walkingCamera = await desktop.evaluate(() => ({
    speed: window.__doroniumFactoryTest.motion().speed,
    shake: window.__doroniumFactoryTest.inspect3D().walkCameraShake
  }));
  await desktop.keyboard.down("Shift");
  await desktop.waitForFunction(walkingSpeed => {
    const motion = window.__doroniumFactoryTest.motion();
    const shake = window.__doroniumFactoryTest.inspect3D().walkCameraShake;
    return motion.speed > walkingSpeed + 1.5 && shake && shake.intensity > 0.85;
  }, walkingCamera.speed, { timeout: 4000, polling: 50 });
  const runningCamera = await desktop.evaluate(() => ({
    speed: window.__doroniumFactoryTest.motion().speed,
    shake: window.__doroniumFactoryTest.inspect3D().walkCameraShake
  }));
  assert.ok(runningCamera.speed > walkingCamera.speed + 1.5,
    "Holding Shift must increase the measured player movement speed");
  assert.ok(runningCamera.shake.intensity > walkingCamera.shake.intensity,
    "Running must make the camera shake more intense than walking");
  assert.ok(runningCamera.shake.frequency > walkingCamera.shake.frequency,
    "Running must increase the camera gait cadence");
  await desktop.keyboard.up("Shift");
  await desktop.keyboard.up("w");
  await desktop.waitForFunction(() => window.__doroniumFactoryTest.motion().speed < 0.1,
    null, { timeout: 2000, polling: 50 });
  await desktop.waitForFunction(runningIntensity =>
    window.__doroniumFactoryTest.inspect3D().walkCameraShake.intensity < runningIntensity * 0.1,
    runningCamera.shake.intensity,
    { timeout: 3000, polling: 50 }
  );

  await desktop.keyboard.down("Space");
  assert.ok((await desktop.evaluate(() => window.__doroniumFactoryTest.heldKeys())).includes(" "),
    "The physical Space key must be normalized into the jump action state");
  await desktop.waitForFunction(() => window.__doroniumFactoryTest.motion().y > 0,
    {timeout:3000});
  const airborne = await desktop.evaluate(() => window.__doroniumFactoryTest.motion());
  assert.ok(airborne.y > 0 && !airborne.grounded,
    "The Space key must initiate a real vertical jump");
  await desktop.keyboard.up("Space");
  await desktop.waitForFunction(() => window.__doroniumFactoryTest.motion().grounded,
    {timeout:3000});
  const landed = await desktop.evaluate(() => window.__doroniumFactoryTest.motion());
  assert.equal(landed.grounded, true, "The engineer must land after a normal jump");
  assert.equal(landed.y, 0, "The jump must settle back onto the ground plane");
  await desktop.evaluate(() => window.__doroniumFactoryTest.holdKeyForTest("w"));
  assert.deepEqual(await desktop.evaluate(() => window.__doroniumFactoryTest.heldKeys()), ["w"],
    "The input regression fixture must establish a held movement key");
  await desktop.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.deepEqual(await desktop.evaluate(() => window.__doroniumFactoryTest.heldKeys()), [],
    "Losing browser focus must clear held movement and action keys");
  assert.equal(await desktop.evaluate(() => window.__doroniumFactoryTest.viewMode()), "first");
  const firstPersonVisual = await desktop.evaluate(() => window.__doroniumFactoryTest.inspect3D());
  assert.equal(firstPersonVisual.playerVisible, false, "The third-person avatar must be hidden in first-person");
  assert.equal(firstPersonVisual.firstPersonHandsVisible, true, "First-person arms and the mining tool must be rendered");
  await desktop.evaluate(() => window.__doroniumFactoryTest.setViewMode("third"));
  assert.equal(await desktop.evaluate(() => window.__doroniumFactoryTest.viewMode()), "third", "Third-person camera must be selectable");
  const thirdPersonVisual = await desktop.evaluate(() => window.__doroniumFactoryTest.inspect3D());
  assert.equal(thirdPersonVisual.playerVisible, true, "The engineer avatar must be visible in third-person");
  assert.equal(thirdPersonVisual.firstPersonHandsVisible, false, "First-person hands must be hidden in third-person");
  await desktop.evaluate(() => window.__doroniumFactoryTest.setViewMode("map"));
  assert.equal(await desktop.evaluate(() => window.__doroniumFactoryTest.viewMode()), "map", "Factory strategy view must remain available");
  const mapVisual = await desktop.evaluate(() => window.__doroniumFactoryTest.inspect3D());
  assert.equal(mapVisual.playerVisible, true, "The engineer avatar must reappear in the strategy map");
  assert.equal(mapVisual.firstPersonHandsVisible, false, "First-person hands must stay hidden in the strategy map");
  await desktop.evaluate(() => window.__doroniumFactoryTest.setViewMode("first"));

  const cameraCollision = await desktop.evaluate(() => window.__doroniumFactoryTest.setupCameraCollisionTest());
  assert.equal(cameraCollision.clear.blocked, false, "A clear third-person camera path must keep the normal follow distance");
  assert.equal(cameraCollision.blockedByResource.blocked, true, "A resource tree behind the engineer must obstruct the third-person camera");
  assert.equal(cameraCollision.blockedByResource.source, "resource", "Resource obstruction must be identified by the world occupancy check");
  assert.ok(cameraCollision.blockedByResource.actualDistance < cameraCollision.blockedByResource.desiredDistance - 20,
    "The third-person camera must pull in before intersecting the resource tree");
  assert.ok(cameraCollision.blockedByResource.hitDistance > 0, "Camera obstruction must expose a positive hit distance");

  const blockedSpawn = await desktop.evaluate(() => window.__doroniumFactoryTest.setupBlockedSpawnTest());
  assert.equal(blockedSpawn.changed, true, "A saved player position inside a blocking resource tile must be repaired");
  assert.equal(blockedSpawn.free, true, "Recovered player position must be a free walkable tile");
  assert.notDeepEqual(blockedSpawn.player, blockedSpawn.start, "Safe-position recovery must not leave the engineer inside the obstruction");

  const sweptCollision = await desktop.evaluate(() => window.__doroniumFactoryTest.setupMovementCollisionTest());
  assert.equal(sweptCollision.blockedTileOccupied, true, "The movement fixture must contain a blocked resource tile");
  assert.ok(sweptCollision.after.x > sweptCollision.before.x + 1, "The engineer should slide sideways along a blocked tile");
  const finalMovementCell = {x:Math.floor(sweptCollision.after.x + .5),z:Math.floor(sweptCollision.after.z + .5)};
  assert.notDeepEqual(finalMovementCell, sweptCollision.blocked, "Swept movement must never finish inside the occupied tile");

  const worldBoundary = await desktop.evaluate(() => window.__doroniumFactoryTest.setupBoundaryTest());
  assert.ok(worldBoundary.after.x >= 36.3 && worldBoundary.after.x < 36.6 && worldBoundary.westPlotOwned,
    "Movement must remain inside the west world boundary without escaping the map");

  await desktop.evaluate(() => window.__doroniumFactoryTest.setupMiningTest());
  const miningBefore = await desktop.evaluate(() => ({ stone: window.__doroniumFactoryTest.snapshot().inventory.stone || 0 }));
  await desktop.locator("#action-button").click();
  const miningAfter = await desktop.evaluate(() => window.__doroniumFactoryTest.snapshot());
  assert.equal(miningAfter.inventory.stone, miningBefore.stone + 2, "Clicking the desktop Use button must mine the aimed stone vein");
  assert.equal(miningAfter.mineDeposits["1:8:12"].amount, 10, "A successful mouse Use action must reduce the vein by two");
  assert.equal(miningAfter.player.layer, "mine", "The Use button must preserve the underground layer");
  const toolGuard = await desktop.evaluate(() => window.__doroniumFactoryTest.toolGuard());
  assert.equal(toolGuard.tool, "pickaxe", "Legacy axe selection must be rejected in the industrial factory");
  assert.equal(toolGuard.after, toolGuard.before, "Rejecting the obsolete axe must not perform a mining action");
  const construction = await desktop.evaluate(() => window.__doroniumFactoryTest.constructionRules());
  assert.equal(construction.unownedPlotBlocked, true, "Building on an unpurchased plot must be rejected");
  assert.equal(construction.purchasedPlotPlaced, true, "A conveyor must place immediately on a purchased factory plot without flattening or foundations");
  assert.equal(construction.outsideEstateBlocked, true, "Buildings outside the 8×8 factory grid must be rejected");
  assert.equal(construction.plotOwned, true, "A purchased plot must be persisted in the industrial state");
  const legacyBlueprintDefaults = await desktop.evaluate(() => window.__doroniumFactoryTest.legacyBlueprintSaveDefaultsTest());
  assert.equal(legacyBlueprintDefaults.palletsInitialized, true, "Legacy saves without pallet state must load with a safe empty pallet collection");
  assert.equal(legacyBlueprintDefaults.blueprintsInitialized, true, "Legacy saves without blueprints must load with a safe empty blueprint collection");
  assert.equal(legacyBlueprintDefaults.selectedBlueprintReset, true, "Legacy saves must not inherit a stale blueprint selection");

  const blueprintSetup = await desktop.evaluate(() => window.__doroniumFactoryTest.blueprintFlowSetupTest());
  assert.equal(blueprintSetup.ready, true, "Blueprint integration fixture must construct two real pallet buildings in owned starter plots");
  await openPanel(desktop, "build");
  assert.equal(blueprintSetup.sourceCount, 2, "Blueprint capture must start from two actual built facilities");
  assert.equal(blueprintSetup.technicianUnlocked, true, "The Blueprint Technician specialization must unlock the blueprint manager");
  await desktop.locator("#blueprint-name").fill("E2E 적재 설비 배치");
  await desktop.locator("#blueprint-save").click();
  const savedBlueprint = await desktop.evaluate(() => window.__doroniumFactoryTest.blueprintFlowResultTest());
  assert.equal(savedBlueprint.blueprintSaved, true, "The actual save button must create a persisted blueprint entry before placement");
  assert.equal(savedBlueprint.blueprintValid, true, "The saved blueprint must pass schema validation immediately after save");
  assert.equal(savedBlueprint.blueprintCount, 1, "The save button must add exactly one blueprint to the persistent collection");
  const savedBlueprintID = savedBlueprint.selectedBlueprintID;
  assert.ok(savedBlueprintID, "The test must read the real blueprint ID generated when the save button is pressed");
  await desktop.locator("#blueprint-select").selectOption(savedBlueprintID);
  await desktop.locator("#blueprint-place").click();
  const blueprintResult = await desktop.evaluate(id => window.__doroniumFactoryTest.blueprintFlowResultTest(id), savedBlueprintID);
  assert.equal(blueprintResult.blueprintSaved, true, "The actual blueprint save control must persist the selected factory layout");
  assert.equal(blueprintResult.blueprintValid, true, "The saved blueprint must pass its schema and overlap validation");
  assert.equal(blueprintResult.blueprintBuildingCount, 2, "The blueprint must retain both source buildings");
  assert.equal(blueprintResult.blueprintWidth, 2, "The blueprint must preserve its horizontal footprint");
  assert.equal(blueprintResult.blueprintHeight, 1, "The blueprint must preserve its vertical footprint");
  assert.equal(blueprintResult.buildingCount, 4, "The actual placement control must create a second physical pair of pallet buildings");
  assert.deepEqual(blueprintResult.destinationPositions, [[blueprintSetup.destinationX, blueprintSetup.destinationY], [blueprintSetup.destinationX + 1, blueprintSetup.destinationY]], "Blueprint placement must preserve relative coordinates at the selected destination");
  assert.equal(blueprintResult.settingsPreserved, true, "Blueprint placement must preserve each machine's direction and configuration");
  assert.equal(blueprintResult.woodRemaining, 76, "Blueprint placement must consume exact construction wood only after preflight succeeds");
  assert.equal(blueprintResult.ironPlateRemaining, 6, "Blueprint placement must consume exact construction plates only after preflight succeeds");
  assert.equal(blueprintResult.moneyRemaining, 9780, "Blueprint placement must charge only the four actual facility costs");
  assert.equal(blueprintResult.custodyValid, true, "Blueprint construction must preserve custody history");
  assert.equal(blueprintResult.ownershipValid, true, "Blueprint construction must preserve global item ownership");

  const sampleEfficiency = await desktop.evaluate(() => window.__doroniumFactoryTest.researchSampleEfficiencyTest());
  assert.equal(sampleEfficiency.started, true, "Sample Efficiency must allow eligible automation research to start");
  assert.deepEqual(sampleEfficiency.requirements, { circuit: 19, ironPlate: 24 }, "The eligible ResearchData must apply the capped 5% integer sample reduction");
  assert.equal(sampleEfficiency.circuitRemaining, 1, "Research must consume the reduced 19 circuit samples, not the original 20");
  assert.equal(sampleEfficiency.ironPlateRemaining, 1, "Research must consume the reduced 24 plate samples, not the original 25");
  assert.equal(sampleEfficiency.moneySpent, 7600, "Sample Efficiency must not discount research money cost");
  assert.equal(sampleEfficiency.custodyValid, true, "Reduced sample consumption must preserve item custody accounting");

  const palletFlow = await desktop.evaluate(() => window.__doroniumFactoryTest.palletCargoFlowTest());
  assert.equal(palletFlow.picked, true, "A player must be able to pick up a cargo crate for pallet loading");
  assert.equal(palletFlow.loaded, true, "Carried physical cargo must load onto an installed pallet");
  assert.equal(palletFlow.loadedCount, 1, "The pallet must own the transferred cargo as one stack");
  assert.equal(palletFlow.loadedQuantity, 5, "Pallet loading must preserve the complete cargo quantity");
  assert.equal(palletFlow.loadedStage, 2, "Pallet loading must preserve the three-stage packaging metadata");
  assert.equal(palletFlow.afterLoadValid, true, "Pallet ownership must reconcile immediately after loading");
  assert.equal(palletFlow.unloaded, true, "An empty-handed player must unload the top pallet stack into a physical crate");
  assert.equal(palletFlow.remainingPalletStacks, 0, "Unloading must remove the stack from the pallet exactly once");
  assert.equal(palletFlow.cargoRestored, true, "Pallet unloading must create a new physical cargo body");
  assert.equal(palletFlow.cargoQuantity, 5, "Pallet unloading must preserve cargo quantity");
  assert.equal(palletFlow.cargoQuality, 97, "Pallet unloading must preserve cargo quality");
  assert.equal(palletFlow.cargoPurity, 96, "Pallet unloading must preserve cargo purity");
  assert.equal(palletFlow.cargoPackageStage, 2, "Pallet unloading must preserve packaging stage");
  assert.equal(palletFlow.custodyValid, true, "Both pallet transfers must be recorded in the custody journal");
  assert.equal(palletFlow.ownershipValid, true, "Pallet loading and unloading must reconcile global item ownership");
  assert.equal(palletFlow.palletOwnerQuantity, 0, "No cargo may remain owned by the pallet after unload");
  assert.equal(palletFlow.groundDropQuantity, 5, "Unloaded cargo must be owned by the physical crate in the world");

  const cargoFlow = await desktop.evaluate(() => window.__doroniumFactoryTest.cargoCrateFlowTest());
  const physicalSales = await desktop.evaluate(() => window.__doroniumFactoryTest.physicalSalesFlowTest());
  assert.equal(physicalSales.rawSold, true, "A ground crate entering the industrial sales intake must be sold automatically");
  assert.equal(physicalSales.rawRevenue, physicalSales.expectedRawRevenue, "Raw-material sale revenue must match the catalog price and exact crate quantity");
  assert.equal(physicalSales.carriedDepositPlaced, true, "The carried crate must be aligned over the real intake before being released");
  assert.equal(physicalSales.carriedDepositNotSoldImmediately, true, "Releasing a carried crate must not teleport it into the intake or pay before it falls");
  assert.ok(physicalSales.carriedDepositDropHeight > 28, "The carried crate must begin above the intake and enter under gravity");
  assert.equal(physicalSales.carriedDepositSold, true, "The crate must be sold only after Rapier physics moves it into the physical intake volume: " + JSON.stringify(physicalSales.carriedDepositFinalState));
  assert.equal(physicalSales.carriedDepositRevenue, physicalSales.expectedCarriedDepositRevenue, "Carried cargo deposit must pay exactly once at the catalog unit price");
  assert.equal(physicalSales.harborSold, true, "A packaged crate entering the harbor intake must be sold automatically");
  assert.equal(physicalSales.harborRevenue, physicalSales.expectedHarborRevenue, "Harbor payout must preserve the packaged product's unit price");
  assert.equal(physicalSales.wrongStationPreserved, true, "The harbor must reject unpackaged goods without deleting their physical crate");
  assert.equal(physicalSales.wrongStationMoneyUnchanged, true, "Rejected cargo must never credit money");
  assert.deepEqual(physicalSales.receiptStations, ["salesShop", "salesShop", "harbor"], "Ground and carried physical deposits must create station-specific persistent receipts");
  assert.equal(physicalSales.custodyValid, true, "Physical sales must append valid item-custody transfers");
  assert.equal(physicalSales.ownershipValid, true, "Physical sales must reconcile item ownership without duplication or loss");

  assert.equal(cargoFlow.created, true, "A machine output buffer must convert into a persistent physical cargo crate");
  assert.equal(cargoFlow.renderedCount, 1, "The physical cargo crate must have a matching WebGL model");
  assert.equal(cargoFlow.picked, true, "The player must be able to pick up the physical crate");
  assert.equal(cargoFlow.rotated, true, "A carried crate must support quarter-turn rotation");
  assert.equal(cargoFlow.dropped, true, "The carried crate must support a stable drop action");
  assert.equal(cargoFlow.thrown, true, "The carried crate must support an impulse-driven throw");
  assert.ok(cargoFlow.throwSpeed > 0, "Throwing a crate must apply a real velocity impulse");
  assert.equal(cargoFlow.inserted, true, "The carried crate must insert into an adjacent warehouse");
  assert.equal(cargoFlow.warehouseBeforeWithdrawal, 3, "The physical cargo insertion must credit warehouse stock exactly once");
  assert.equal(cargoFlow.withdrawn, true, "The warehouse must support an atomic partial withdrawal back to inventory");
  assert.equal(cargoFlow.warehouseWithdrawalRecorded, true, "The warehouse withdrawal must append a custody event for the exact quantity");
  assert.equal(cargoFlow.physicsBackend, "rapier-3d", "Desktop production, pickup and delivery must use the real Rapier 3D backend");
  assert.equal(cargoFlow.remainingBodies, 0, "Transferred cargo must no longer exist as a world crate");
  assert.equal(cargoFlow.carriedBodyId, null, "A successful warehouse transfer must clear the carried slot");
  assert.equal(cargoFlow.inventoryIronPlate, 2, "The atomic warehouse withdrawal must credit exactly two units to inventory");
  assert.equal(cargoFlow.warehouseIronPlate, 1, "The partial warehouse withdrawal must leave the remaining unit in warehouse stock");
  assert.ok(cargoFlow.warehouseUsed > 0, "A warehouse deposit must consume persistent warehouse capacity");
  assert.equal(cargoFlow.quality, 96, "The physical transport loop must preserve item quality");
  assert.equal(cargoFlow.purity, 95, "The physical transport loop must preserve item purity");
  assert.equal(cargoFlow.cargoValid, true, "The cargo physics state must remain valid");
  assert.equal(cargoFlow.custodyValid, true, "The cargo journey must be recorded by the custody journal");
  assert.equal(cargoFlow.ownershipValid, true, "The final cargo ownership snapshot must reconcile");
  assert.equal(cargoFlow.ownershipQuantities.WAREHOUSE_STORAGE.ironPlate, 1, "The remaining iron plate must reside in the independent warehouse ownership domain");
  assert.equal(cargoFlow.ownershipQuantities.INVENTORY.ironPlate, 2, "The withdrawn iron plates must reside in the independent inventory ownership domain");

  const cargoStacking = await desktop.evaluate(() => window.__doroniumFactoryTest.rapierCargoStackingTest());
  assert.equal(cargoStacking.ready, true, "The real Rapier engine must initialize for the 3D stacking regression");
  assert.equal(cargoStacking.backend, "rapier-3d", "Cargo stacking must run on Rapier, not the fallback solver");
  assert.equal(cargoStacking.stacked, true, "A dropped cargo crate must physically support a second crate without interpenetration");
  assert.equal(cargoStacking.settled, true, "Stacked crates must settle rather than jitter indefinitely");
  assert.equal(cargoStacking.wallBlocked, true, "A dropped crate must collide with and remain outside a fixed factory wall collider");
  assert.equal(cargoStacking.valid, true, "The stacked and wall-contact cargo physics state must remain valid");

  const custodyAtomic = await desktop.evaluate(() => window.__doroniumFactoryTest.custodyAtomicTransferTest());
  assert.equal(custodyAtomic.add.rejected, true, "Inventory credit must fail closed when the custody journal is corrupt");
  assert.equal(custodyAtomic.add.count, 0, "A rejected inventory credit must not add aggregate quantity");
  assert.equal(custodyAtomic.add.stacks, 0, "A rejected inventory credit must not create physical ItemStacks");
  assert.equal(custodyAtomic.take.seeded, true, "The valid seed inventory transfer must succeed");
  assert.equal(custodyAtomic.take.rejected, true, "Inventory consumption must reject a corrupt custody journal before reservation commit");
  assert.equal(custodyAtomic.take.countAfter, custodyAtomic.take.countBefore, "A rejected inventory debit must preserve the original quantity");
  assert.equal(custodyAtomic.take.stackTotal, custodyAtomic.take.countBefore, "A rejected inventory debit must preserve physical stack quantity");
  assert.equal(custodyAtomic.output.collected, true, "Output collection must fail closed when inventory ownership cannot be recorded");
  assert.equal(custodyAtomic.output.stillBuffered, true, "A failed output collection must preserve the machine output buffer");
  assert.equal(custodyAtomic.output.inventory, 0, "A failed output collection must not duplicate inventory");
  assert.equal(custodyAtomic.supplyRollback.rejected, true, "Machine supply must reject a corrupt custody journal");
  assert.equal(custodyAtomic.supplyRollback.warehouseUnchanged, true, "A failed multi-warehouse supply must restore warehouse stock");
  assert.equal(custodyAtomic.supplyRollback.machineInputTotal, 0, "A failed multi-warehouse supply must not partially fill machine buffers");
  assert.equal(custodyAtomic.supplyRollback.inventoryTotal, 0, "A failed multi-warehouse supply must not create duplicate inventory");
  assert.equal(custodyAtomic.recipeRollback.rejected, true, "Recipe consumption must reject a corrupt custody journal before consuming ingredients");
  assert.equal(custodyAtomic.recipeRollback.inventoryAfter, custodyAtomic.recipeRollback.inventoryBefore, "Failed recipe consumption must preserve inventory ingredients");
  assert.equal(custodyAtomic.recipeRollback.bufferAfter, custodyAtomic.recipeRollback.bufferBefore, "Failed recipe consumption must preserve machine input buffers");

  const warehouseFlow = await desktop.evaluate(() => window.__doroniumFactoryTest.warehouseStorageFlowTest());
  assert.equal(warehouseFlow.firstStage.first, true, "Storage must accept cargo into its own owner domain");
  assert.equal(warehouseFlow.firstStage.rejectedReason, "WAREHOUSE_FULL", "Storage must reject deposits beyond its capacity without partial writes");
  assert.equal(warehouseFlow.firstStage.panelVisible, true, "The selected storage building must display its own stock panel");
  assert.equal(warehouseFlow.firstStage.rowVisible, true, "Stored stock must expose a working withdrawal action");
  assert.equal(warehouseFlow.firstStage.manuallyWithdrawn, true, "The stock panel must withdraw stored items to inventory");
  assert.equal(warehouseFlow.firstStage.metadataPreserved, true, "Manual warehouse withdrawal must preserve stack metadata and lineage");
  assert.equal(warehouseFlow.supply.supplied, true, "Machine supply must draw required ingredients from warehouse storage");
  assert.ok(Object.values(warehouseFlow.supply.warehouseAfter).every(value => value === 0), "Machine input transfer must debit the warehouse stock");
  assert.ok(Object.values(warehouseFlow.supply.inventory).every(value => value === 0), "Warehouse-fed machine inputs must not remain duplicated in player inventory");
  assert.equal(warehouseFlow.supply.ownershipValid, true, "Warehouse-to-machine transfers must reconcile across owner domains");
  assert.equal(warehouseFlow.supply.custodyValid, true, "Warehouse-to-machine transfers must be recorded in the custody journal");

  await openPanel(desktop, "build");

  const synthetic = await desktop.evaluate(() => window.__doroniumFactoryTest.syntheticGuard());
  assert.equal(synthetic.status, "ERROR", "Reactor must reject synthetic Dori Meat");
  assert.equal(synthetic.remaining, 10, "Rejected synthetic inputs must not be consumed");

  await desktop.evaluate(() => window.__doroniumFactoryTest.setupSoak());
  const beltRebuildBefore = await desktop.evaluate(() => window.__doroniumFactoryTest.inspect3D().rebuildCount);
  const beltCap = await desktop.evaluate(() => window.__doroniumFactoryTest.loadBeltVisual("ironOre", 24));
  assert.equal(beltCap.refreshedCargoGroups, 4, "The renderer must immediately synchronize visible machine cargo groups");
  assert.equal(beltCap.beltCount, 1, "The industrial scene must contain exactly one conveyor fixture");
  assert.equal(beltCap.beltItemMeshes, 8, "A large conveyor stack must be represented by at most eight lightweight visual meshes");
  const beltBefore = await desktop.evaluate(() => window.__doroniumFactoryTest.loadBeltVisual("ironOre", 8));
  assert.equal(beltBefore.beltItemMeshes, 8, "A belt stack of eight units must create eight individual 3D item meshes");
  assert.equal(beltBefore.rebuildCount, beltRebuildBefore, "Changing belt cargo must not rebuild the full terrain scene");
  const beltAfter = await desktop.evaluate(() => {
    const simulation = window.__doroniumFactoryTest.runSeconds(0.5);
    const belt = simulation.state.buildings.find(row => row.type === "belt");
    return {...window.__doroniumFactoryTest.inspect3D(), moveTimer: belt?.moveTimer || 0};
  });
  assert.ok(beltAfter.moveTimer >= 0.5 && beltAfter.moveTimer < 0.75, "A belt must accumulate its simulation timer before the 0.75-second transfer interval");
  assert.ok(beltAfter.beltItemPositions.some((z, i) => Math.abs(z - beltBefore.beltItemPositions[i]) > 0.1), "Conveyor item meshes must animate along the belt according to the simulation move timer");

  await desktop.evaluate(() => window.__doroniumFactoryTest.setupSoak());
  const machineInteraction = await desktop.evaluate(() => window.__doroniumFactoryTest.interactAt(70, 51));
  assert.equal(machineInteraction.selectedBuilding, "test-smelter", "Clicking a facility must select the correct machine");
  assert.ok(machineInteraction.path > 0, "Engineer must path toward an adjacent interaction tile instead of teleporting into the machine");
  // interactAt opens the selected facility details modal; dismiss it before opening another panel.
  await desktop.locator("#modal-x").click();
  await desktop.waitForFunction(() => !document.querySelector("#modal-overlay")?.classList.contains("show"));
  await openPanel(desktop, "build");
  await desktop.evaluate(() => window.__doroniumFactoryTest.setupSoak());
  const nightPower = await desktop.evaluate(() => window.__doroniumFactoryTest.setClock(0));
  assert.ok(nightPower.ratio < 0.8, "Solar-only test factory must enter a low-power state at night");
  const powerGate = await desktop.evaluate(() => window.__doroniumFactoryTest.machinePowerGate());
  assert.equal(powerGate.status, "PAUSED_POWER", "A machine below the 0.8 power ratio must pause");
  assert.equal(powerGate.ironOreAfter, powerGate.ironOreBefore, "A power-paused machine must not consume inputs");
  const power = await desktop.evaluate(() => window.__doroniumFactoryTest.setClock(8 * 3600));
  assert.ok(power.gen >= power.used, "Solar generation should cover the test smelter at the initial daytime clock");
  assert.ok(power.ratio >= 0.8, "Test factory should not start in a power-starved state");

  const occupiedPath = await desktop.evaluate(() => window.__doroniumFactoryTest.testPath(2, 2));
  assert.equal(occupiedPath, null, "Character pathfinding must not route through a machine footprint");

  const soak = await desktop.evaluate(() => {
    const result = window.__doroniumFactoryTest.runSeconds(3600);
    return {
      ticks: result.ticks,
      seconds: result.state.seconds,
      produced: result.state.stats.produced.ironPlate || 0,
      inventory: result.state.inventory.ironPlate || 0,
      warehouse: result.state.warehouseStorage?.warehouses?.["test-storage"]?.stacks?.filter(stack => stack.itemID === "ironPlate").reduce((sum, stack) => sum + stack.quantity, 0) || 0,
      beltOccupied: result.state.buildings.some(b => b.type === "belt" && !!b.item),
      ledger: window.__doroniumFactoryTest.ledger()
    };
  });
  assert.equal(soak.ticks, 36000, "A virtual hour must execute exactly 36,000 fixed 0.1-second ticks");
  assert.ok(soak.seconds >= 8 * 3600 + 3600 - 0.001, "Simulation clock must advance by one virtual hour");
  assert.ok(soak.produced > 0, "Smelter must produce during the one-hour soak");
  assert.ok(soak.warehouse > 0, "Conveyor must route finished plates into the independent warehouse stock ledger");
  assert.equal(soak.inventory, 0, "Conveyor warehouse deposits must not duplicate finished plates into player inventory");
  assert.equal(soak.ledger.oreBalance, 50000, "Ore + in-process and finished-plate equivalent must be conserved");
  assert.equal(soak.ledger.coalBalance, 30000, "Coal + in-process and finished-plate equivalent must be conserved");

  const fusionSetup = await desktop.evaluate(() => window.__doroniumFactoryTest.prepareFusionTest());
  assert.ok(fusionSetup.power.gen >= 5000 && fusionSetup.power.ratio >= 0.8, "Fusion test rig must have at least 5 MW generation");
  assert.equal(fusionSetup.readiness.passed, true, "The Fusion test rig must pass the transformer, battery, sensor and cooling interlocks: " + fusionSetup.readiness.failures.join(" / "));
  assert.equal(fusionSetup.stock.doronium_normal, 40, "A partial first variant must be sourced from player inventory");
  assert.equal(fusionSetup.warehouseStock.doronium_normal, 60, "The remaining first-variant quantity must be sourced from warehouse stock");
  assert.ok(Object.entries(fusionSetup.warehouseStock).filter(([id]) => id !== "doronium_normal").every(([,value]) => value === 100), "The other fourteen eligible Doronium variants must begin in independent warehouse stock");
  assert.ok(Object.entries(fusionSetup.stock).filter(([id]) => id !== "doronium_normal").every(([,value]) => value === 0), "Only the first variant may be pre-loaded in player inventory");
  await openPanel(desktop, "factory");
  await desktop.locator("#machine-fusion").click();
  await desktop.locator('[data-modal-action="1"]').click();
  const fusionReserved = await desktop.evaluate(() => window.__doroniumFactoryTest.fusionStatus());
  assert.equal(fusionReserved.job.inputCustody, "reserved", "Starting Fusion must reserve inputs instead of immediately consuming them");
  assert.equal(fusionReserved.activeReservations, 15, "Every one of the 15 variant inputs must receive one reservation");
  assert.equal(fusionReserved.valid, true, "Fusion reservations must preserve runtime invariants");
  assert.ok(Object.values(fusionReserved.stock).every(value => value === 100), "Warehouse-sourced inputs must move into reserved inventory stacks");
  assert.ok(Object.values(fusionReserved.warehouseStock).every(value => value === 0), "Only the required 100 units per variant may be withdrawn from warehouse stock");
  assert.equal(fusionReserved.warehouseValid, true, "Fusion input sourcing must preserve warehouse ledger invariants");
  assert.equal(fusionReserved.custodyValid, true, "Every fusion warehouse withdrawal must be represented in the custody journal");
  assert.equal(fusionReserved.ownershipValid, true, "The combined ownership snapshot must reconcile after input reservation");
  assert.ok(Object.values(fusionReserved.available).every(value => value === 0), "Reserved inputs must not be spendable elsewhere");
  assert.equal(await desktop.evaluate(() => window.__doroniumFactoryTest.attemptSpendFusionInput()), false, "Other transactions must not spend a reserved Fusion input");

  await desktop.locator("#machine-fusion-cancel").click();
  const fusionCancelled = await desktop.evaluate(() => window.__doroniumFactoryTest.fusionStatus());
  assert.equal(fusionCancelled.job, null, "The player must be able to cancel an active Fusion job");
  assert.equal(fusionCancelled.activeReservations, 0, "Manual cancellation must release all 15 input reservations");
  assert.equal(fusionCancelled.valid, true, "Manually cancelled Fusion state must remain valid");
  assert.ok(Object.values(fusionCancelled.available).every(value => value === 100), "Manual cancellation must release all 1,500 inputs back to available inventory");
  assert.ok(Object.values(fusionCancelled.warehouseStock).every(value => value === 0), "Cancelled inputs remain in inventory and must not be duplicated back into storage");

  await desktop.locator("#machine-fusion").click();
  await desktop.locator('[data-modal-action="1"]').click();
  const fusionRestarted = await desktop.evaluate(() => window.__doroniumFactoryTest.fusionStatus());
  assert.equal(fusionRestarted.job.inputCustody, "reserved", "Fusion must be restartable after a safe cancellation");
  assert.equal(fusionRestarted.activeReservations, 15, "Restart must create one fresh reservation per variant");
  assert.equal(await desktop.evaluate(() => window.__doroniumFactoryTest.attemptSpendFusionInput()), false, "Restarted Fusion inputs must again be locked");

  const fusionRecovery = await desktop.evaluate(() => window.__doroniumFactoryTest.removeFusionMachineForRecoveryTest());
  assert.equal(fusionRecovery.status.job, null, "A missing Fusion machine must safely cancel the job");
  assert.equal(fusionRecovery.status.activeReservations, 0, "Recovery must release all 15 reservations");
  assert.equal(fusionRecovery.status.valid, true, "Recovered Fusion state must pass runtime validation");
  assert.ok(Object.values(fusionRecovery.status.available).every(value => value === 100), "Recovery must return all 1,500 reserved inputs unchanged");

  const reservationGuards = await desktop.evaluate(() => window.__doroniumFactoryTest.reservationGuardTest());
  assert.deepEqual(reservationGuards.machineInput, {}, "Machine supply must not copy reserved ingredients into its input buffer");
  assert.equal(reservationGuards.moneyAfter, reservationGuards.moneyBefore, "Selling locked inventory must not mint currency");
  assert.equal(reservationGuards.soldAfter, reservationGuards.soldBefore, "A rejected sale must not increase the sales ledger");
  assert.deepEqual(reservationGuards.tree, { cooldown: 0, meat: 2, drops: 0 }, "The tree must leave its meat on the ground rather than crediting inventory directly");
  assert.deepEqual(reservationGuards.farm, { status: "PAUSED_OUTPUT", progress: 0, output: "doriMeat", meat: 2 }, "A powered automatic harvester must move a ground drop into its output buffer");
  assert.deepEqual(reservationGuards.stock, { water: 8, doriMeat: 2, blue: 100 }, "Ground production and machine collection must not consume water or bypass item reservations");
  assert.deepEqual(reservationGuards.available, { water: 0, doriMeat: 0, blue: 0 }, "The reserved Dori Meat must remain unavailable while the harvested drop sits in machine output");
  assert.equal(reservationGuards.runtimeValid, true, "All reservation-guard checks must preserve valid runtime state");
  assert.equal(reservationGuards.construction.attempted, true, "A clear building site must be found for the reserved-material test");
  assert.equal(reservationGuards.construction.placed, false, "Reserved materials must not pay for a new building");
  assert.equal(reservationGuards.construction.moneyAfter, reservationGuards.construction.moneyBefore, "A rejected construction must not charge currency");
  assert.equal(reservationGuards.construction.buildingsAfter, reservationGuards.construction.buildingsBefore, "A rejected construction must not place a free building");
  assert.deepEqual(reservationGuards.coalGenerator, { fuelTimer: 0, status: "NO_INPUT", power: 0, stock: 1, available: 0, runtimeValid: true }, "A coal generator must not receive free fuel from a reserved coal stack");

  const researchUi = await desktop.evaluate(() => window.__doroniumFactoryTest.researchAndFacilityPopupTest());
  assert.equal(researchUi.countdown, "남은 시간 17초", "Research cards must show the exact remaining seconds");
  assert.equal(researchUi.popupCountdown, "남은 시간 17초", "Selecting a research lab must open a management popup with the live countdown");
  assert.equal(researchUi.popupVisible, true, "Selecting a facility must open its management popup");
  assert.equal(researchUi.requirementsIncludeNames, true, "Research requirements must show exact Korean resource names: " + JSON.stringify(researchUi.researchText));
  assert.equal(researchUi.shortageVisible, true, "Research UI must identify the exact missing quantity for unavailable resources");
  assert.match(researchUi.popupText, /연구 관리 열기/, "The research-lab popup must provide direct access to research management");

  const syntheticIsolation = await desktop.evaluate(() => window.__doroniumFactoryTest.syntheticReservationIsolationTest());
  assert.equal(syntheticIsolation.aggregate.synthetic, true, "Legacy aggregate metadata should reflect the reserved synthetic stack in this test");
  assert.equal(syntheticIsolation.errorCode, null, "A reactor must not reject non-synthetic inputs because an unrelated synthetic stack is reserved");
  assert.equal(syntheticIsolation.activeMeta.synthetic, false, "The reactor must consume only the available non-synthetic Dori Meat");
  assert.equal(syntheticIsolation.activeMeta.quality, 96, "Reactor input quality must come from the available non-synthetic stack");
  assert.equal(syntheticIsolation.total, 10, "The reserved synthetic stack must remain in total inventory");
  assert.equal(syntheticIsolation.available, 0, "All remaining Dori Meat should be reserved after the valid batch is consumed");
  assert.deepEqual(syntheticIsolation.reservedStack, [true], "The separately reserved synthetic stack must remain untouched");
  assert.equal(syntheticIsolation.runtimeValid, true, "Synthetic reservation isolation must preserve runtime invariants");

  const provenance = await desktop.evaluate(() => window.__doroniumFactoryTest.reservationMetadataTest());
  assert.ok(Math.abs(provenance.aggregateMeta.quality - 84.5) < 0.001, "The compatibility inventory metadata should reflect both high-grade reserved and lower-grade free stacks");
  assert.equal(provenance.suppliedMeta.quality, 70, "Machine input quality must come from the actual free stacks consumed, not the aggregate inventory average");
  assert.equal(provenance.suppliedMeta.purity, 75, "Machine input purity must preserve the actual consumed stack provenance");
  assert.equal(provenance.suppliedMeta.synthetic, false, "Machine input synthetic status must come from the actual consumed stacks");
  assert.equal(provenance.reservedStack[0].stack.quality, 99, "Reserved high-grade material must remain in its original stack");
  assert.equal(provenance.stock, 5, "Manual supply must consume only one unit from the three unreserved normal Doronium units");
  assert.equal(provenance.available, 2, "The three high-grade units must remain reserved while two free units remain available");
  assert.deepEqual(provenance.machineInput, { doronium_normal: 1, quartz: 2, coldCrystal: 2 }, "Machine supply must transfer the canonical Blue Doronium recipe quantities");
  assert.equal(provenance.runtimeValid, true, "Provenance-preserving supply must maintain valid runtime state");

  await desktop.screenshot({ path: path.join(artifactDir, "doronium-desktop.png"), fullPage: true });
  // Free the desktop WebGL context before testing persistence and other render contexts.
  await desktop.close();

  const saveContext = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const savePage = await saveContext.newPage();
  capture(savePage, "save-reload");
  await boot(savePage);
  const saveProbe = await savePage.evaluate(() => window.__doroniumFactoryTest.prepareSaveReloadTest());
  assert.equal(saveProbe.saved, true, "The game must successfully write a validated local save");
  await savePage.reload({ waitUntil: "domcontentloaded" });
  await savePage.waitForFunction(() => !!window.__doroniumFactoryTest, { timeout: 45000 });
  await savePage.waitForFunction(() => {
    const canvas = document.querySelector("#world-canvas");
    return canvas && canvas.width > 0 && canvas.height > 0;
  }, { timeout: 30000 });
  const restoredSave = await savePage.evaluate(() => window.__doroniumFactoryTest.snapshot());
  assert.equal(restoredSave.money, saveProbe.money, "Currency must survive a full page reload");
  assert.equal(restoredSave.player.x, saveProbe.x, "Player X position must survive a full page reload");
  assert.equal(restoredSave.player.y, saveProbe.y, "Player Y position must survive a full page reload");
  assert.equal(saveProbe.ownedPlot, true, "The persistence fixture must begin with its large parcel owned");
  assert.equal(restoredSave.industrial.ownedPlots.includes("0:5:5"), true, "Purchased plot ownership must survive a full page reload");
  assert.equal(restoredSave.inventory.ironOre, saveProbe.ironOre, "Inventory quantities must survive a full page reload");
  const restoredRuntime = await savePage.evaluate(() => window.__doroniumFactoryTest.audit().runtimeValidation);
  assert.equal(restoredRuntime.valid, true, "Restored item stacks and reservations must pass runtime validation");
  const restoredCargo = restoredSave.runtime?.physics?.bodies?.find(body => body.id === saveProbe.cargoID);
  assert.ok(restoredCargo, "Physical cargo crate identity must survive a full page reload");
  assert.equal(restoredCargo.itemID, "ironPlate", "Cargo item identity must survive a full page reload");
  assert.equal(restoredCargo.quantity, 2, "Cargo quantity must survive a full page reload");
  assert.equal(restoredCargo.payload.meta.quality, 97, "Cargo quality metadata must survive a full page reload");
  assert.equal(restoredCargo.payload.meta.purity, 96, "Cargo purity metadata must survive a full page reload");
  assert.equal(restoredCargo.payload.meta.synthetic, false, "Cargo provenance must survive a full page reload");
  const cargoSaveAudit = await savePage.evaluate(() => window.__doroniumFactoryTest.cargoAudit());
  assert.equal(cargoSaveAudit.valid, true, "Restored physical cargo must pass the physics runtime validator");
  const ownershipSaveAudit = await savePage.evaluate(() => window.__doroniumFactoryTest.ownershipAudit());
  assert.equal(ownershipSaveAudit.valid, true, "The post-reload ownership snapshot must reconcile");
  const slotRoundTrip = await savePage.evaluate(async () => {
    const api = window.__doroniumFactoryTest;
    const select = document.querySelector("#save-slot-select");
    const menu = document.querySelector("#main-menu");
    menu.hidden = false;
    const options = [...select.options].map(option => option.value);
    const switchTo = async slot => {
      select.value = String(slot);
      select.dispatchEvent(new Event("change", { bubbles: true }));
      const deadline = Date.now() + 8000;
      while (api.saveSlotStatus().slot !== slot && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 20));
      if (api.saveSlotStatus().slot !== slot) throw new Error("Save slot selection did not finish: " + slot);
    };
    await switchTo(2);
    const slotTwoSaved = api.setMoneyForSaveSlotTest(222222);
    await switchTo(1);
    const slotOneMoney = api.snapshot().money;
    const slotOneKey = api.saveSlotStatus().localKey;
    await switchTo(2);
    return { options, slotTwoSaved, slotOneMoney, slotTwoMoney: api.snapshot().money, slotOneKey, slotTwoKey: api.saveSlotStatus().localKey };
  });
  assert.deepEqual(slotRoundTrip.options, ["1", "2", "3"], "The menu must expose three manual save slots");
  assert.ok(slotRoundTrip.slotTwoSaved, "The selected second slot must accept a validated save");
  assert.equal(slotRoundTrip.slotOneMoney, saveProbe.money, "Switching slots must preserve slot one's independent progress");
  assert.equal(slotRoundTrip.slotTwoMoney, 222222, "Slot two must restore its own saved progress");
  assert.notEqual(slotRoundTrip.slotOneKey, slotRoundTrip.slotTwoKey, "Each manual slot must use a separate local key");
  await savePage.evaluate(() => { document.querySelector("#main-menu").hidden = true; });
  await openPanel(savePage, "inventory");
  const deliveryBefore = await savePage.evaluate(() => window.__doroniumFactoryTest.snapshot());
  await savePage.locator('[data-delivery-contract-card="coal-relay"] [data-delivery-route]').selectOption("safe");
  await savePage.locator('[data-delivery-contract="coal-relay"]').click();
  const dispatched = await savePage.evaluate(() => window.__doroniumFactoryTest.snapshot());
  assert.equal(dispatched.deliveryLedger[0]?.status, "IN_TRANSIT", "The contract board must create a saved in-transit shipment");
  assert.equal(dispatched.inventory.coal, deliveryBefore.inventory.coal - 12, "Dispatch must reserve and consume the contract cargo");
  assert.equal(dispatched.inventory.wood, deliveryBefore.inventory.wood - 2, "Dispatch must consume the crate packaging material");
  assert.equal(dispatched.money, deliveryBefore.money, "Contract payment must wait until delivery");
  const deliveryClaimID = dispatched.deliveryLedger[0].claimId;
  const dispatchEvents = dispatched.runtime.custodyLedger.events;
  assert.ok(dispatchEvents.some(event => event.itemID === "coal" && event.fromOwner === "INVENTORY" && event.toOwner === "SHIPMENT:" + deliveryClaimID),
    "Cargo must move from inventory into the shipment ownership domain");
  assert.ok(dispatchEvents.some(event => event.itemID === "wood" && event.fromOwner === "INVENTORY" && event.toOwner === "DELIVERY_PACKAGING:" + deliveryClaimID),
    "Packaging materials must be accounted separately from delivered cargo");
  const transitAudit = await savePage.evaluate(() => window.__doroniumFactoryTest.ownershipAudit());
  assert.equal(transitAudit.valid, true, "Dispatch must leave a valid cross-domain ownership snapshot");
  assert.equal(transitAudit.snapshot.domains.IN_TRANSIT.reduce((sum,row)=>sum+row.quantity,0), 12,
    "Only actual shipment cargo belongs in the in-transit ownership domain");
  assert.ok(await savePage.evaluate(() => window.__doroniumFactoryTest.saveNowForTest()), "The in-transit shipment must save immediately");
  await savePage.reload({ waitUntil: "domcontentloaded" });
  await savePage.waitForFunction(() => !!window.__doroniumFactoryTest, { timeout: 45000 });
  assert.equal(await savePage.evaluate(() => window.__doroniumFactoryTest.saveSlotStatus().slot), 2,
    "The selected save slot must remain active after a browser reload");
  const restoredShipment = await savePage.evaluate(() => window.__doroniumFactoryTest.snapshot());
  assert.equal(restoredShipment.deliveryLedger[0]?.status, "IN_TRANSIT", "An in-transit shipment must survive a page reload");
  await savePage.evaluate(() => window.__doroniumFactoryTest.advanceTicksForTest(140));
  const delivered = await savePage.evaluate(() => window.__doroniumFactoryTest.snapshot());
  assert.equal(delivered.deliveryLedger[0]?.status, "DELIVERED", "The shipment must resolve when its saved arrival tick is reached");
  assert.ok(delivered.runtime.custodyLedger.events.some(event => event.itemID === "coal" && event.fromOwner === "SHIPMENT:" + deliveryClaimID && event.toOwner === "DELIVERY_DELIVERED"),
    "Delivery completion must close the shipment ownership transfer into a settlement sink");
  assert.equal(delivered.money, deliveryBefore.money + 160, "The contract reward must arrive with the cargo");
  assert.equal(delivered.stats.delivered, 12, "Delivery progress must update the saved production record");
  const duplicateDelivery = await savePage.evaluate(() => window.__doroniumFactoryTest.startDeliveryContractForTest("coal-relay"));
  assert.equal(duplicateDelivery.reason, "ALREADY_DISPATCHED", "A completed claim cannot be dispatched or paid twice");
  assert.equal((await savePage.evaluate(() => window.__doroniumFactoryTest.snapshot())).money, delivered.money,
    "Duplicate delivery attempts must not create another payout");
  await saveContext.close();

  const mouseContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const mouseLookPage = await mouseContext.newPage();
  capture(mouseLookPage, "desktop-pointer-lock");
  await boot(mouseLookPage);
  await mouseLookPage.evaluate(() => window.__doroniumFactoryTest.setViewMode("first"));
  assert.equal(await mouseLookPage.evaluate(() => window.__doroniumFactoryTest.viewMode()), "first",
    "The mouse-look regression must run in first-person mode");
  await mouseLookPage.locator("#world-canvas").click({ position: { x: 720, y: 450 } });
  await mouseLookPage.waitForFunction(
    () => document.pointerLockElement === document.querySelector("#world-canvas"),
    { timeout: 8000 }
  );
  const lockedYawBefore = await mouseLookPage.evaluate(() => window.__doroniumFactoryTest.motion().yaw);
  const lockedPitchBefore = await mouseLookPage.evaluate(() => window.__doroniumFactoryTest.motion().pitch);
  // Chromium headless does not always emit native relative mouse deltas after pointer lock.
  // Dispatch the same browser MouseEvent payload produced by a physical locked-pointer move.
  await mouseLookPage.evaluate(() => document.dispatchEvent(new MouseEvent("mousemove", {
    bubbles: true, movementX: 64, movementY: 24
  })));
  const lockedYawAfter = await mouseLookPage.evaluate(() => window.__doroniumFactoryTest.motion().yaw);
  const lockedPitchAfter = await mouseLookPage.evaluate(() => window.__doroniumFactoryTest.motion().pitch);
  assert.notEqual(lockedYawAfter, lockedYawBefore, "Pointer-locked mouse movement must rotate the player camera");
  assert.notEqual(lockedPitchAfter, lockedPitchBefore, "Pointer-locked vertical mouse movement must tilt the camera");
  await mouseLookPage.keyboard.press("Escape");
  assert.equal(await mouseLookPage.evaluate(() => document.pointerLockElement), null, "Escape must release desktop pointer lock");
  await mouseContext.close();

  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const mobile = await mobileContext.newPage();
  capture(mobile, "mobile-emulation");
  const mobileBackend = await boot(mobile);
  await mobile.screenshot({ path: path.join(artifactDir, "doronium-mobile-initial.png"), fullPage: true });
  assert.equal(mobileBackend, "webgl", "Mobile-emulation browser must initialize WebGL");
  const mobileProfile = await mobile.evaluate(() => window.__doroniumFactoryTest.inspectPerformance());
  assert.equal(mobileProfile.deviceProfile.compactDevice, true,
    "The mobile viewport and coarse touch input must be recognized by device profiling");
  assert.equal(mobileProfile.deviceProfile.initialTier, "performance",
    "A phone must start with a performance-first graphics tier");
  assert.equal(await mobile.locator(".move-pad").isVisible(), true, "Touch movement joystick must be visible on a phone-sized viewport");
  assert.equal(await mobile.locator("#move-stick-base").isVisible(), true, "A real analog joystick base must be rendered on touch devices");
  assert.equal(await mobile.locator("#move-stick-thumb").isVisible(), true, "The joystick thumb must be visible and return to its centre");
  assert.equal(await mobile.locator(".move-pad [data-move]").count(), 0, "The old four-button directional pad must be removed");
  assert.equal(await mobile.locator(".dn-bell, #dori-cloud-sync-status").count(), 0,
    "The factory page must not mount the site's floating notification bell or cloud-sync popup");
  const factoryManifestOrientation = await mobile.evaluate(async () => {
    const manifestUrl = document.querySelector('link[rel="manifest"]')?.href;
    if (!manifestUrl) return null;
    const response = await fetch(manifestUrl);
    return response.ok ? (await response.json()).orientation : null;
  });
  assert.equal(factoryManifestOrientation, "landscape", "The installed factory PWA must request landscape orientation");
  const serviceWorkerIsolation = await mobile.evaluate(async () => {
    const response = await fetch("../sw.js");
    const source = await response.text();
    return {
      skipsCloudPopup: source.includes("const hasCloudSync = isDoroniumFactoryPage"),
      skipsNotificationBell: source.includes("const hasNotificationCenter = isDoroniumFactoryPage")
    };
  });
  assert.deepEqual(serviceWorkerIsolation, { skipsCloudPopup: true, skipsNotificationBell: true },
    "The service worker must not inject the global cloud status or bell into Doronium Factory");
  const inspectMobileViewport = async (width, height, label) => {
    await mobile.setViewportSize({ width, height });
    await mobile.waitForTimeout(180);
    const metrics = await mobile.evaluate(() => {
      const root = document.querySelector("#game-root");
      const frame = document.querySelector("#world-frame");
      const canvas = document.querySelector("#world-canvas");
      const rootRect = root.getBoundingClientRect();
      const frameRect = frame.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      return {
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        root: { x: rootRect.x, y: rootRect.y, width: rootRect.width, height: rootRect.height, transform: getComputedStyle(root).transform },
        frame: { x: frameRect.x, y: frameRect.y, width: frameRect.width, height: frameRect.height },
        canvas: { width: canvasRect.width, height: canvasRect.height, pixelWidth: canvas.width, pixelHeight: canvas.height },
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth
      };
    });
    assert.equal(metrics.root.transform, "none",
      label + " must not rotate the application shell out of its CSS layout viewport");
    assert.ok(Math.abs(metrics.root.x) <= 1 && Math.abs(metrics.root.y) <= 1,
      label + " application shell must start at the viewport origin");
    assert.ok(Math.abs(metrics.root.width - metrics.viewportWidth) <= 1,
      label + " application shell width must match the actual viewport");
    assert.ok(Math.abs(metrics.root.height - metrics.viewportHeight) <= 1,
      label + " application shell height must match the actual viewport");
    assert.ok(Math.abs(metrics.frame.x) <= 1 && Math.abs(metrics.frame.y) <= 1,
      label + " 3D world must be aligned to the viewport origin");
    assert.ok(metrics.frame.width >= metrics.viewportWidth - 1 && metrics.frame.height >= metrics.viewportHeight - 1,
      label + " 3D world must fill the available viewport without stretching or clipping");
    assert.ok(Math.abs(metrics.canvas.width - metrics.frame.width) <= 1 && Math.abs(metrics.canvas.height - metrics.frame.height) <= 1,
      label + " WebGL canvas CSS dimensions must match the world frame");
    assert.ok(metrics.canvas.pixelWidth > 0 && metrics.canvas.pixelHeight > 0,
      label + " WebGL drawing buffer must remain initialized after viewport resize");
    assert.ok(metrics.documentWidth <= metrics.viewportWidth + 1 && metrics.bodyWidth <= metrics.viewportWidth + 1,
      label + " must not introduce horizontal page overflow");
    return metrics;
  };
  await inspectMobileViewport(390, 844, "390x844 portrait phone");
  await inspectMobileViewport(360, 800, "360x800 compact portrait phone");
  await inspectMobileViewport(430, 932, "430x932 large portrait phone");
  await inspectMobileViewport(844, 390, "844x390 landscape phone");
  await mobile.setViewportSize({ width: 844, height: 390 });
  await mobile.waitForTimeout(160);
  await mobile.locator("#game-menu-toggle").click();
  const landscapeMenuMetrics = await mobile.locator("#control-column").evaluate(el => {
    const rect = el.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, height: rect.height, viewportHeight: innerHeight };
  });
  assert.ok(landscapeMenuMetrics.height >= landscapeMenuMetrics.viewportHeight * .82,
    "The landscape ≡ panel must use nearly the full available screen height");
  assert.ok(landscapeMenuMetrics.top >= -1 && landscapeMenuMetrics.bottom <= landscapeMenuMetrics.viewportHeight + 1,
    "The tall landscape panel must remain inside the usable screen");
  assert.equal(await mobile.locator(".move-pad").isVisible(), false,
    "The joystick must temporarily hide while the expanded panel is open");
  await mobile.locator("#panel-close").click();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.waitForTimeout(120);
  assert.equal(await mobile.locator(".move-pad").isVisible(), true,
    "Touch movement pad must remain visible in portrait and landscape orientations");
  assert.equal(await mobile.locator("#mobile-hud-toggle").isVisible(), true,
    "The compact status toggle must be available on touch devices");
  for (const selector of [".top-resource-strip", ".world-clock", ".world-coordinate", ".view-switcher", ".target-label"]) {
    assert.equal(await mobile.locator(selector).isVisible(), false,
      "Secondary mobile HUD panel must start hidden: " + selector);
  }
  await mobile.locator("#mobile-hud-toggle").click();
  assert.equal(await mobile.locator("#game-root").evaluate(el => el.classList.contains("mobile-hud-expanded")), true,
    "The status toggle must expand the mobile HUD");
  for (const selector of [".top-resource-strip", ".world-clock", ".world-coordinate", ".view-switcher"]) {
    assert.equal(await mobile.locator(selector).isVisible(), true,
      "The expanded status HUD must restore its information panel: " + selector);
  }
  await mobile.locator("#mobile-hud-toggle").click();
  assert.equal(await mobile.locator("#game-root").evaluate(el => el.classList.contains("mobile-hud-expanded")), false,
    "The status toggle must collapse the mobile HUD again");
  const mobileControls = await mobile.evaluate(() => {
    const bounds = selector => {
      const element = document.querySelector(selector);
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
    };
    return {
      menu: bounds("#game-menu-toggle"),
      hotbar: bounds(".tool-hotbar"),
      expansion: bounds("#factory-expansion-open"),
      info: bounds("#mobile-hud-toggle"),
      settings: bounds("#game-settings-open"),
      movement: bounds(".move-pad"),
      actions: bounds(".adventure-actions")
    };
  });
  assert.ok(mobileControls.menu.right <= mobileControls.hotbar.left + 2,
    "The mobile menu button and tool slot must occupy separate tap targets");
  assert.ok(mobileControls.hotbar.right <= mobileControls.expansion.left + 2,
    "The tool slot must not collide with the right-side action buttons");
  assert.ok(mobileControls.expansion.right <= mobileControls.info.left + 2,
    "The plot and information buttons must have independent hit areas");
  assert.ok(mobileControls.info.right <= mobileControls.settings.left + 2,
    "The information and settings buttons must not overlap");
  assert.ok(mobileControls.movement.right < mobileControls.actions.left,
    "The movement pad and contextual action controls must stay in separate lower-corner zones");
  assert.ok(mobileControls.menu.top >= -1 && mobileControls.settings.bottom <= 844,
    "The phone toolbar must stay inside the portrait viewport");
  await mobile.locator("#game-menu-toggle").click();
  const mobilePanel = await mobile.locator("#control-column").evaluate(el => {
    const rect = el.getBoundingClientRect();
    const tabs = el.querySelector(".main-tabs");
    return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
      width: rect.width, height: rect.height, viewportWidth: innerWidth, viewportHeight: innerHeight,
      tabClientWidth: tabs.clientWidth, tabScrollWidth: tabs.scrollWidth };
  });
  assert.ok(mobilePanel.left >= -1 && mobilePanel.right <= mobilePanel.viewportWidth + 1,
    "Mobile game menu must remain inside the phone width");
  assert.ok(mobilePanel.top >= -1 && mobilePanel.bottom <= mobilePanel.viewportHeight + 1,
    "Mobile game menu must remain inside the phone height");
  assert.ok(mobilePanel.width <= mobilePanel.viewportWidth,
    "Mobile game menu must not force the viewport wider");
  assert.ok(mobilePanel.tabScrollWidth <= mobilePanel.tabClientWidth + 2,
    "All seven mobile navigation tabs must fit without stretching the panel");
  const menuControlsState = await mobile.evaluate(() => ({
    movementHidden: getComputedStyle(document.querySelector(".move-pad")).display === "none",
    actionsHidden: getComputedStyle(document.querySelector(".adventure-actions")).display === "none"
  }));
  assert.deepEqual(menuControlsState, { movementHidden: true, actionsHidden: true },
    "The expanded menu must temporarily hide play controls rather than overlap them");
  await mobile.locator('[data-panel="mission"]').click();
  await mobile.locator("#panel-mission").waitFor({ state: "visible" });
  const missionPanelMetrics = await mobile.locator("#panel-mission").evaluate(el => {
    const panel = el.getBoundingClientRect();
    const list = el.querySelector("#mission-list");
    const cards = [...list.querySelectorAll(".mission-card")];
    const active = list.querySelector(".mission-card:has(.mission-progress)");
    const first = cards[0];
    const activeRect = active?.getBoundingClientRect();
    const firstRect = first?.getBoundingClientRect();
    return {
      panelWidth: panel.width,
      panelClientHeight: el.clientHeight,
      panelScrollHeight: el.scrollHeight,
      panelOverflowY: getComputedStyle(el).overflowY,
      listWidth: list.getBoundingClientRect().width,
      listClientHeight: list.clientHeight,
      listScrollHeight: list.scrollHeight,
      cards: cards.length,
      activeFirst: !!activeRect && !!firstRect && activeRect.top <= firstRect.top + 1,
      activeCardRight: activeRect?.right ?? 0,
      listRight: list.getBoundingClientRect().right
    };
  });
  assert.equal(missionPanelMetrics.cards, 12, "The mobile campaign must render all twelve main missions");
  assert.ok(missionPanelMetrics.activeFirst,
    "The current mission must be surfaced before completed and locked missions");
  assert.ok(missionPanelMetrics.activeCardRight <= missionPanelMetrics.listRight + 1,
    "Mission cards must stay within the scrollable mission panel width");
  assert.equal(missionPanelMetrics.panelOverflowY, "auto",
    "The mission panel must own its vertical scroll area");
  assert.ok(missionPanelMetrics.panelScrollHeight > missionPanelMetrics.panelClientHeight,
    "The complete campaign must scroll inside the compact mission panel");
  await mobile.screenshot({ path: path.join(artifactDir, "doronium-mobile-mission-panel.png"), fullPage: true });
  await mobile.locator("#panel-close").click();
  await mobile.evaluate(() => window.__doroniumFactoryTest.setupMovementTest());
  const moveChoice = await mobile.evaluate(() => {
    const api = window.__doroniumFactoryTest;
    const s = api.snapshot();
    for (const [dx, dy, value] of [[1,0,"1,0"],[0,1,"0,1"],[-1,0,"-1,0"],[0,-1,"0,-1"]]) {
      if (api.testPath(s.player.x + dx, s.player.y + dy) !== null) return value;
    }
    return null;
  });
  assert.ok(moveChoice, "There must be at least one walkable adjacent tile for mobile movement");
  const beforeTouchMove = await mobile.evaluate(() => {
    const motion = window.__doroniumFactoryTest.motion();
    return { x: motion.x, z: motion.z };
  });
  const joystickGesture = await mobile.evaluate(moveChoice => {
    const base = document.querySelector("#move-stick-base");
    const rect = base.getBoundingClientRect();
    const [dx,dy] = moveChoice.split(",").map(Number);
    const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const travel = Math.min(rect.width,rect.height) * .34;
    return { center, target: { x: center.x + dx * travel, y: center.y + dy * travel } };
  }, moveChoice);
  await mobile.evaluate(({center,target}) => {
    const base = document.querySelector("#move-stick-base");
    const common = { bubbles:true, cancelable:true, pointerId:41, pointerType:"touch", isPrimary:true, button:0, buttons:1 };
    base.dispatchEvent(new PointerEvent("pointerdown",{...common,clientX:center.x,clientY:center.y}));
    base.dispatchEvent(new PointerEvent("pointermove",{...common,clientX:target.x,clientY:target.y}));
  }, joystickGesture);
  await mobile.waitForFunction(({x,z}) => {
    const motion = window.__doroniumFactoryTest.motion();
    return Math.abs(motion.x-x)+Math.abs(motion.z-z)>.15;
  }, beforeTouchMove, { timeout: 1800 }).catch(() => {});
  await mobile.evaluate(({target}) => {
    document.querySelector("#move-stick-base").dispatchEvent(new PointerEvent("pointerup",{
      bubbles:true,cancelable:true,pointerId:41,pointerType:"touch",isPrimary:true,button:0,buttons:0,
      clientX:target.x,clientY:target.y
    }));
  }, joystickGesture);
  const moved = await mobile.evaluate(() => {
    const motion = window.__doroniumFactoryTest.motion();
    return { x: motion.x, z: motion.z, released: document.querySelector("#mobile-joystick").dataset.moving === "false" };
  });
  assert.ok(Math.abs(moved.x-beforeTouchMove.x)+Math.abs(moved.z-beforeTouchMove.z)>.15,
    "Dragging the analog thumbstick must move the engineer in the selected direction");
  assert.equal(moved.released, true, "Releasing the joystick must stop its movement vector immediately");
  const cargoTouchSetup = await mobile.evaluate(() => window.__doroniumFactoryTest.prepareCargoTouchControlsTest());
  assert.equal(cargoTouchSetup.picked, true, "The mobile cargo fixture must enter the carried state");
  assert.equal(cargoTouchSetup.physicsBackend, "rapier-3d", `Mobile cargo must initialize the Rapier rigid-body backend; loader error: ${cargoTouchSetup.physicsStatus?.error || "none"}`);
  assert.equal(cargoTouchSetup.visible, true, "Contextual cargo actions must appear when a crate is carried on a phone");
  assert.equal(await mobile.locator("#cargo-drop-button").isVisible(), true, "Mobile drop control must be visible while carrying");
  assert.equal(await mobile.locator("#cargo-throw-button").isVisible(), true, "Mobile throw control must be visible while carrying");
  assert.equal(await mobile.locator("#cargo-rotate-button").isVisible(), true, "Mobile rotate control must be visible while carrying");
  await mobile.locator("#cargo-rotate-button").click();
  const mobileRotatedCargo = await mobile.evaluate(() => window.__doroniumFactoryTest.cargoTouchControlsState());
  assert.ok(Math.abs(mobileRotatedCargo.angleY - Math.PI / 2) < 1e-8, "Mobile rotate control must rotate the carried crate by 90 degrees");
  await mobile.locator("#cargo-throw-button").click();
  const mobileThrownCargo = await mobile.evaluate(() => window.__doroniumFactoryTest.cargoTouchControlsState());
  assert.equal(mobileThrownCargo.visible, false, "Cargo controls must hide after throwing the crate");
  assert.equal(mobileThrownCargo.carriedBodyId, null, "Throwing on mobile must release the carried slot");
  assert.ok(Math.hypot(mobileThrownCargo.velocity?.x || 0, mobileThrownCargo.velocity?.y || 0, mobileThrownCargo.velocity?.z || 0) > 0,
    "Mobile throw must apply a physical impulse");
  const cargoRepick = await mobile.evaluate(() => window.__doroniumFactoryTest.repickCargoTouchControlsTest());
  assert.equal(cargoRepick.picked, true, "The test must be able to pick the thrown crate back up");
  assert.equal(cargoRepick.visible, true, "Contextual mobile controls must return after repicking");
  await mobile.locator("#cargo-drop-button").click();
  const mobileDroppedCargo = await mobile.evaluate(() => window.__doroniumFactoryTest.cargoTouchControlsState());
  assert.equal(mobileDroppedCargo.visible, false, "Cargo controls must hide after dropping the crate");
  assert.equal(mobileDroppedCargo.carriedBodyId, null, "Mobile drop must release the carried slot");
  const mobileToastLayout = await mobile.evaluate(() => {
    const stack = document.querySelector("#toast-stack");
    const visible = [...stack.children].filter(el => getComputedStyle(el).display !== "none");
    const stackRect = stack.getBoundingClientRect();
    const movementRect = document.querySelector(".move-pad").getBoundingClientRect();
    const actionRect = document.querySelector(".adventure-actions").getBoundingClientRect();
    return { visibleToasts: visible.length, bottom: stackRect.bottom,
      movementTop: movementRect.top, actionTop: actionRect.top };
  });
  assert.ok(mobileToastLayout.visibleToasts <= 1,
    "The mobile HUD must not stack multiple toast cards over the gameplay screen");
  assert.ok(mobileToastLayout.bottom <= mobileToastLayout.movementTop + 2,
    "Mobile notifications must end above the movement controls");
  assert.ok(mobileToastLayout.bottom <= mobileToastLayout.actionTop + 2,
    "Mobile notifications must end above contextual action controls");
  await mobile.screenshot({ path: path.join(artifactDir, "doronium-mobile-emulation.png"), fullPage: true });

  assert.deepEqual(failures, [], "No uncaught browser JavaScript errors are allowed");
  console.log(JSON.stringify({
    result: "PASS",
    renderer: backend,
    mobileRenderer: mobileBackend,
    audit,
    soak,
    mobile: { viewport: "390x844", joystick: "analog", landscapeMenu: "expanded", moved },
    screenshots: ["doronium-desktop.png", "doronium-mobile-emulation.png"]
  }, null, 2));
  await mobileContext.close();
} catch (error) {
  console.error(error);
  if (failures.length) console.error(failures.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
}
