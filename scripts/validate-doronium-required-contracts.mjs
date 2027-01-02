import { existsSync, readFileSync, statSync } from "node:fs";

const requiredFiles = [
  "doronium-factory/industrial-layout.js",
  "doronium-factory/industrial-layout.test.mjs",
  "doronium-factory/meat-tree-runtime.js",
  "doronium-factory/meat-tree-runtime.test.mjs",
  "doronium-factory/meat-tree-production.css",
  "doronium-factory/factory-item-art.js",
  "doronium-factory/index.html",
  "doronium-factory/assets/story/storyboard.svg",
  "doronium-factory/factory.css",
  "doronium-factory/factory.js",
  "doronium-factory/walk-camera-motion.js",
  "doronium-factory/walk-camera-motion.test.mjs",
  "doronium-factory/music-runtime.js",
  "doronium-factory/music-runtime.test.mjs",
  "doronium-factory/performance-runtime.js",
  "doronium-factory/performance-runtime.test.mjs",
  "doronium-factory/factory-overview-runtime.js",
  "doronium-factory/factory-overview-runtime.test.mjs",
  "doronium-factory/catalog.js",
  "doronium-factory/catalog.test.mjs",
  "doronium-factory/simulation-core.js",
  "doronium-factory/simulation-core.test.mjs",
  "doronium-factory/g2-contract.test.mjs",
  "doronium-factory/simulation-determinism.js",
  "doronium-factory/simulation-determinism.test.mjs",
  "doronium-factory/fusion-runtime.js",
  "doronium-factory/fusion-runtime.test.mjs",
  "doronium-factory/game-data-validation.js",
  "doronium-factory/game-data-validation.test.mjs",
  "doronium-factory/production-runtime.js",
  "doronium-factory/production-runtime.test.mjs",
  "doronium-factory/failure-runtime.js",
  "doronium-factory/failure-runtime.test.mjs",
  "doronium-factory/custody-runtime.js",
  "doronium-factory/custody-runtime.test.mjs",
  "doronium-factory/factory-systems.test.mjs",
  "doronium-factory/skill-runtime.js",
  "doronium-factory/skill-runtime.test.mjs",
  "doronium-factory/save-store.js",
  "doronium-factory/save-store.test.mjs",
  "doronium-factory/delivery-runtime.js",
  "doronium-factory/delivery-runtime.test.mjs",
  "doronium-factory/world3d.js",
  "doronium-factory/premium-asset-models.js",
  "doronium-factory/premium-asset-models.test.mjs",
  "doronium-factory/story-cinematic-3d.js",
  "doronium-factory/story-cinematic-3d.css",
  "doronium-factory/story-cinematic-3d.test.mjs",
  "doronium-factory/assets/industrial-equipment-mini.glb.gz.b64",
  "doronium-factory/industrial-assets.test.mjs",
  "doronium-factory/industrial-visual-upgrade.css",
  "doronium-factory/industrial-machine-models.js",
  "doronium-factory/industrial-machine-models.test.mjs",
  "doronium-factory/visual-design-contract.test.mjs",
  "doronium-factory/terrain-system.js",
  "doronium-factory/terrain-system.test.mjs",
  "doronium-factory/fluid-runtime.js",
  "doronium-factory/fluid-runtime.test.mjs",
  "doronium-factory/physical-sales-runtime.js",
  "doronium-factory/physical-sales-runtime.test.mjs",
  "doronium-factory/physics-runtime.js",
  "doronium-factory/physics-runtime.test.mjs",
  "doronium-factory/blueprint-runtime.js",
  "doronium-factory/blueprint-runtime.test.mjs",
  "doronium-factory/maintenance-runtime.js",
  "doronium-factory/maintenance-runtime.test.mjs",
  "doronium-factory/pallet-runtime.js",
  "doronium-factory/pallet-runtime.test.mjs",
  "doronium-factory/rapier-cargo-runtime.js",
  "doronium-factory/rapier-cargo-runtime.test.mjs",
  "doronium-factory/ownership-runtime.js",
  "doronium-factory/ownership-runtime.test.mjs",
  "doronium-factory/warehouse-runtime.js",
  "doronium-factory/warehouse-runtime.test.mjs"
];
const requiredMarkers = [
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"main-menu\"",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"continue-game-button\"",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"new-game-button\"",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"story-scene-art\"",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function startNewGame",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function continueSavedGame",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "rapier-cargo-runtime.js?v=2",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "createRapierCargoEngine",
    "absent": false
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "physicsBackend",
    "absent": false
  },
  {
    "path": "doronium-factory/terrain-system.js",
    "marker": "WORLD_W = 192",
    "absent": false
  },
  {
    "path": "doronium-factory/terrain-system.js",
    "marker": "WORLD_H = 160",
    "absent": false
  },
  {
    "path": "doronium-factory/terrain-system.js",
    "marker": "function terrainHeightAt",
    "absent": false
  },
  {
    "path": "doronium-factory/terrain-system.js",
    "marker": "function makeMineDeposits",
    "absent": false
  },
  {
    "path": "doronium-factory/terrain-system.js",
    "marker": "WORLD_GENERATION_VERSION = 6",
    "absent": false
  },
  {
    "path": "doronium-factory/terrain-system.js",
    "marker": "mineGeologyForLevel",
    "absent": false
  },
  {
    "path": "doronium-factory/fluid-runtime.js",
    "marker": "resolveFluidNetworks",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "beltAdaptive",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function harvestMineDeposit",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function enterMine",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function notifyNewMission",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "const CAMPAIGN_CHAPTERS",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "firstDoroniumCampaignFlowTest(){",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "campaignSnapshot",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function migrateMainCampaignProgress",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "campaignMigrationTest",
    "absent": false
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "campaignMigrationTest",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"campaign-progress-bar\"",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "data-panel=\"mission\"",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"doronium-tutorial\"",
    "absent": true
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"panel-academy\"",
    "absent": true
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "firstDoroniumCampaignFlowTest",
    "absent": false
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "campaignSnapshot",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function renderCatalog",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function renderFactory",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"factory-overview\"",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"factory-topology-map\"",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "factory.js?v=148",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "meat-tree-production.css?v=2",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "meat-tree-runtime.js?v=1",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "advanceMeatTreeProductionInGame",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function collectMeatDrop",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "function syncMeatDropModels",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "getTorusGeometry",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "sharedPipeGeometry",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "animationFrustum",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "visualProfile",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "groundMeatPickupCount",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "meatTreeDropFlowTest",
    "absent": false
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "meatTreeDropFlowTest",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "Native mouse clicks are enabled",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "title-scene.js",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "factory.css?v=44",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.css",
    "marker": "transform:none!important",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.css",
    "marker": "height:100dvh!important",
    "absent": false
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "inspectMobileViewport",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "industrial-visual-upgrade.css?v=5",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "mobile-ux.css?v=3",
    "absent": false
  },
  {
    "path": "sw.js",
    "marker": "doronium-factory/factory.js?v=148",
    "absent": false
  },
  {
    "path": "sw.js",
    "marker": "doronium-factory/world3d.js?v=51",
    "absent": false
  },
  {
    "path": "sw.js",
    "marker": "doronium-factory/walk-camera-motion.js?v=1",
    "absent": false
  },
  {
    "path": "sw.js",
    "marker": "doronium-factory/factory.css?v=44",
    "absent": false
  },
  {
    "path": "sw.js",
    "marker": "doronium-factory/industrial-visual-upgrade.css?v=5",
    "absent": false
  },
  {
    "path": "sw.js",
    "marker": "doronium-factory/mobile-ux.css?v=3",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "performance-runtime.js?v=2",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "getRenderIntervalMs",
    "absent": false
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "setupMergerBackpressureTest",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function renderDeliveryContracts",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "delivery-contract-list",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function renderMachineDetails",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function chooseCatalogRecipe",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "CATALOG_RECIPES",
    "absent": false
  },
  {
    "path": "doronium-factory/terrain-system.js",
    "marker": "export function regionAt",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"panel-catalog\"",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"story-scene-title\"",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "story-start-button",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"mission-alert\"",
    "absent": true
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"game-menu-toggle\"",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "WebGLRenderer",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "createWorld3D",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "STEP = 0.1",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "dori_cloud_storage",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "doronium_factory_infinite_industry_v1",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function tickMachine",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "runCanonicalTick(context",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "reserveFusionInputs",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "commitFusionInputs",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function abortFusionJob",
    "absent": false
  },
  {
    "path": "doronium-factory/simulation-core.js",
    "marker": "reservation-quantity-mismatch",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "addItemStack(S,id,quantity,meta)",
    "absent": false
  },
  {
    "path": "doronium-factory/simulation-core.js",
    "marker": "TICK_STAGE_ORDER",
    "absent": false
  },
  {
    "path": "doronium-factory/skill-runtime.js",
    "marker": "SKILL_NODES",
    "absent": false
  },
  {
    "path": "doronium-factory/save-store.js",
    "marker": "SAVE_BACKUP_COUNT=3",
    "absent": false
  },
  {
    "path": "doronium-factory/simulation-core.js",
    "marker": "calculateOutputQuality",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function tickBelts",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function startFusion",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function recipeHasSyntheticInput",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function updatePlayerMotion",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "playerMotion.speed",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "walkCameraShake",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "updateWalkCameraMotion",
    "absent": false
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "walkCameraShake",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "isIndustrialMovementBlocked",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "ADVENTURE_PLAYER_COLLISION_RADIUS = 0.28",
    "absent": false
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "setupPlayerFootprintCollisionTest",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "toggleFactoryGate",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "purchaseIndustrialPlotFromWall",
    "absent": false
  },
  {
    "path": "doronium-factory/industrial-layout.js",
    "marker": "INDUSTRIAL_PLOT_TILE_SIZE = 8",
    "absent": false
  },
  {
    "path": "doronium-factory/industrial-layout.js",
    "marker": "INDUSTRIAL_OUTDOOR_SITES",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "relocateIndustrialOutdoorSupplierNodes",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "function buildOutdoorSupplierYard",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "lockedSegments",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "factoryGateLeaves",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "const renderInterval=Math.max(1000/60",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "frameRenderAccumulator>=renderInterval",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "function createNodeBatches",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "nodeBatchDrawCalls",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "function adaptPerformanceFrame",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "sceneRevision",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "adaptPerformanceFrame",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "terrainChunks",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "terrainChunkCount",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "visibilityRevision",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "nodeGroupsByKey",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "syncBeltItemVisual",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "syncOutputVisual",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function performAdventureAction",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function completePhysicalCargoSale",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function createCargoFromInventory",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "processAutomaticSalesIntakes",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "data-cargo-pack",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function updateSurvival",
    "absent": true
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function consumeFood",
    "absent": true
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function drinkWater",
    "absent": true
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "survival-card",
    "absent": true
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "eat-button",
    "absent": true
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "drink-button",
    "absent": true
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "industrial-layout.js?v=5",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "industrial-layout.js?v=5",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "factory-item-art.js?v=2",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "function buildIndustrialEstate",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "attachIndustrialGLB",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "DecompressionStream",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function finishPlanetary",
    "absent": true
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function installCore",
    "absent": true
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "selectedLandTool",
    "absent": true
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "data-land-tool",
    "absent": true
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "행성 안정화 릴레이",
    "absent": true
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "행성 안정화 프로토콜",
    "absent": true
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "data-view-mode=\"first\"",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"adventure-crosshair\"",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "function updateGameCamera",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "function pickTarget",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "function pickTargetAt",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "industrial-target-hint",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "const gameCamera = new THREE.PerspectiveCamera",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "function crystalGeometry",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "DORONIUM_CRYSTAL_MODEL_SHAPES",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "itemGroup",
    "absent": false
  },
  {
    "path": "doronium-factory/world3d.js",
    "marker": "syncCargoCrateModels",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "physicsBodies:S.runtime?.physics?.bodies",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "cargoCrateFlowTest",
    "absent": false
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "cargoCrateFlowTest",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "physicalSalesFlowTest",
    "absent": false
  },
  {
    "path": "doronium-factory/e2e/factory-smoke.mjs",
    "marker": "physicalSalesFlowTest",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.css",
    "marker": "inventory-pack-button",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "data-cargo-pack",
    "absent": false
  },
  {
    "path": "doronium-factory/index.html",
    "marker": "id=\"cargo-action-controls\"",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "function syncCargoActionControls",
    "absent": false
  },
  {
    "path": "doronium-factory/factory.js",
    "marker": "bindCargoButton(\"cargo-throw-button\"",
    "absent": false
  }
];
const failures = [];

for (const path of requiredFiles) {
  if (!existsSync(path) || !statSync(path).isFile() || statSync(path).size <= 0) {
    failures.push({ path, reason: "required file is missing or empty" });
  }
}

for (const check of requiredMarkers) {
  if (!existsSync(check.path)) {
    failures.push({ path: check.path, marker: check.marker, reason: "marker target file is missing" });
    continue;
  }
  const source = readFileSync(check.path, "utf8");
  const found = source.includes(check.marker);
  if (check.absent ? found : !found) {
    failures.push({
      path: check.path,
      marker: check.marker,
      reason: check.absent ? "forbidden marker is present" : "required marker is missing"
    });
  }
}

if (failures.length) {
  for (const failure of failures) {
    console.error("FAIL", failure.path, failure.reason, failure.marker || "");
  }
  process.exitCode = 1;
} else {
  console.log(`PASS Doronium Factory static contracts: ${requiredFiles.length} non-empty files, ${requiredMarkers.length} literal markers.`);
}
