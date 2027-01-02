import { createWorld3D, createCrystalViewer, DORONIUM_CRYSTAL_MODELS, DORONIUM_CRYSTAL_MODEL_SHAPES } from "./world3d.js?v=51";
import { resolveMachinePresentation } from "./machine-presentation.js?v=3";
import { MEAT_TREE_DROP_INTERVAL_SECONDS, MEAT_TREE_INITIAL_DROP_DELAY_SECONDS, MEAT_TREE_DROP_CAPACITY, MEAT_TREE_PICKUP_RADIUS, advanceMeatTreeProduction, ensureMeatTreeProductionState, findMeatDropById, findNearestMeatDrop, removeMeatDrop, invalidateMeatTreeIndex } from "./meat-tree-runtime.js?v=1";
import { CATALOG_ITEMS, CATALOG_RECIPES, CATALOG_MACHINES, validateCatalog } from "./catalog.js?v=5";
import { createIndustrialState, normalizeIndustrialState, canBuildOnIndustrialPlot, purchaseIndustrialPlot, purchaseIndustrialFloor, harvestIndustrialProducer, INDUSTRIAL_CONVEYORS, INDUSTRIAL_GRID_SIZE, INDUSTRIAL_PLOT_TILE_SIZE, INDUSTRIAL_ESTATE_TILE_SIZE, INDUSTRIAL_ORIGIN, INDUSTRIAL_STARTER_PLOTS, INDUSTRIAL_START_POSITION, INDUSTRIAL_OUTDOOR_SITES, relocateIndustrialOutdoorSupplierNodes, isIndustrialCellInsideEstate, isIndustrialServiceRoadCell, isIndustrialPlotOwned, isIndustrialPlotCellBlocked, isIndustrialMovementBlocked, toggleIndustrialDoor, calculateIndustrialPlotPrice, calculateIndustrialFloorPrice } from "./industrial-layout.js?v=5";
import { renderIndustrialItemIcon } from "./factory-item-art.js?v=2";
import { createRuntimeState, ensureItemStacks, addItemStack, syncLegacyInventory, availableItemCount, reserveItemStacks, reserveItemBatch, releaseItemReservation, commitItemReservations, removeItemStacks, runCanonicalTick, requestSaveSnapshot, calculateOutputQuality, calculateOutputPurity, accuracyQuality, validateRuntimeState, validateReservationLedger } from "./simulation-core.js?v=8";
import { WORLD_W, WORLD_H, MINE_W, MINE_H, MINE_LEVELS, WORLD_GENERATION_VERSION, biomeAt, regionAt, terrainHeightAt, mineFloorY, mineDepositKey, mineTunnelAt, mineGeologyForLevel, makeMineDeposits } from "./terrain-system.js?v=8";
import { validateGameData } from "./game-data-validation.js?v=3";
import { resolveMachinePower, advanceMachineEnvironment, applyMachineWear, commitCompletionBuffer, clearCompletionBuffer } from "./production-runtime.js?v=6";
import { SKILL_NODES, SKILL_GROUPS, createSkillState, normalizeSkillState, awardSkillPoints, unlockSkill, skillNodeStatus, calculateSkillBonuses, calculateResearchSampleRequirements, validateSkillTree, validateSkillState } from "./skill-runtime.js?v=2";
import { createSaveEnvelope, decodeSave, inspectSaveSlots, SAVE_SLOT_COUNT, readBestSave, restoreSaveCandidate, saveSlotKey, validateSaveEnvelope, writeSaveEnvelope } from "./save-store.js?v=3";
import { reserveFusionInputs, validateFusionReservations, releaseFusionInputs, commitFusionInputs, inspectFusionInputAvailability } from "./fusion-runtime.js?v=1";
import { resolveFactoryPower, transferConveyorItems, migrateDoroniumSave, CANONICAL_DORONIUM_IDS, FUSION_STAGES, evaluateFusionReadiness } from "./factory-systems.js?v=5";
import { resolveFluidNetworks, isFluidResource, FLUID_PIPE_FLOW_LPS } from "./fluid-runtime.js?v=1";
import { DELIVERY_CONTRACTS, DELIVERY_ROUTES, advanceDeliveryShipments, deliveryContractStatus, deliveryInsurancePremium, startDeliveryShipment } from "./delivery-runtime.js?v=2";
import { calculateFailureRisks, calculateFailureHazard, rollMachineFailure, advanceFailureExposure, validateFailureProfile } from "./failure-runtime.js?v=2";
import { ensureCustodyLedger, canRecordCustodyTransfer, recordCustodyTransfer, validateCustodyLedger } from "./custody-runtime.js?v=2";
import { createCargoCrate, ensureCargoPhysicsState, setCargoCarried, removeCargoCrate, applyCargoImpulse, rotateCargoCrate, stepCargoPhysics, validateCargoPhysicsState } from "./physics-runtime.js?v=1";
import { resolvePhysicalSale, isInsideSalesIntake } from "./physical-sales-runtime.js?v=2";
import { loadRapierSingleton, createRapierCargoEngine, RAPIER_VERSION } from "./rapier-cargo-runtime.js?v=2";
import { snapshotOwnershipByDomain, validateOwnershipSnapshot, reconcileWorldOwnership, transferOwnershipAtomically } from "./ownership-runtime.js?v=5";
import { createWarehouseStorageState, ensureWarehouseStorageState, depositWarehousePayload, withdrawWarehouseItems, warehouseItemCount, warehouseTotals, warehouseUsedCapacity, listWarehouseStacks, validateWarehouseStorage } from "./warehouse-runtime.js?v=1";
import { ensurePalletRecord, palletUsedUnits, canLoadPalletStack, pushPalletStack, popPalletTopStack, validatePalletRecord, PALLET_MAX_STACKS, PALLET_MAX_UNITS } from "./pallet-runtime.js?v=1";
import { resolveMaintenancePlan, createMaintenanceJob, advanceMaintenanceJob, validateMaintenanceJob } from "./maintenance-runtime.js?v=1";
import { captureFactoryBlueprint, validateFactoryBlueprint, planFactoryBlueprintPlacement, BLUEPRINT_MAX_COUNT } from "./blueprint-runtime.js?v=1";
import { MERGER_QUEUE_CAPACITY, enqueueMergerPayload, dequeueMergerPayload, sanitizeMergerQueue, normalizeSorterRule, matchesSorterRule, analyzeFactoryOverview } from "./factory-overview-runtime.js?v=1";
import { SAVE_SCHEMA_VERSION } from "./save-store.js?v=3";
import { createDoroniumStoryCinematic } from "./story-cinematic-3d.js?v=1";
import { createFactoryMusicController, resolveFactoryMusicTier, FACTORY_MUSIC_THEMES, FACTORY_MUSIC_TRACKS_PER_TIER, FACTORY_MUSIC_TRACK_SECONDS, FACTORY_MUSIC_CROSSFADE_SECONDS } from "./music-runtime.js?v=2";
let createClient = null;

/* DORONIUM FACTORY — INFINITE INDUSTRY
   Standalone Canvas game, deterministic map seed, fixed-step simulation,
   persistent browser save + authenticated per-user Supabase cloud save.
*/
const E2E_MODE = new URLSearchParams(location.search).has("e2e");
let lastTickStageCoverage = [];
const STORY_SEEN_SUFFIX = "_story_seen_v1";
let hasExistingSave = false;
let cloudBootReady = E2E_MODE;
let gameSessionStarted = E2E_MODE;
let savedPauseStateBeforeMenu = false;
let pendingStoryAction = "none";
let storyActionsBound = false;
let activeModalActions = [];
let modalActionsBound = false;
const SUPABASE_URL = "https://scttowfhygcpdirrekqm.supabase.co";
const SUPABASE_KEY = "sb_publishable_-ZvJjR5oRhWxGge0l-l86g_Nv0ttZLF";
const CLOUD_KEY = "doronium_factory_infinite_industry_v1";
const LOCAL_KEY = "doronium_factory_infinite_industry_local_v1";
const ACTIVE_SAVE_SLOT_KEY = "doronium_factory_active_slot_v1";
function readActiveSaveSlotPreference(){
 try{const slot=Number(localStorage.getItem(ACTIVE_SAVE_SLOT_KEY));return Number.isInteger(slot)&&slot>=1&&slot<=SAVE_SLOT_COUNT?slot:1}catch{return 1}
}
function persistActiveSaveSlotPreference(slot){try{localStorage.setItem(ACTIVE_SAVE_SLOT_KEY,String(slot))}catch{}}
let activeSaveSlot = readActiveSaveSlotPreference();
let activeLocalKey = saveSlotKey(LOCAL_KEY,activeSaveSlot);
let activeCloudKey = saveSlotKey(CLOUD_KEY,activeSaveSlot), saveSlotSwitchBusy = false;
let saveBlockedForFutureSchema = false;
const TILE = 46, STEP = 0.1, BUILDING_LIMIT = 64;
const MACHINE_FAILURE_PROFILE = Object.freeze({
 baseFailureProbability:.002,referenceDurationSec:3600,
 loadRiskRange:Object.freeze({optimalRatio:1,criticalRatio:1.8}),
 weights:Object.freeze({temperature:1.8,pressure:1.8,powerInstability:1.2,wear:1.6,load:.6}),
 gradeDistribution:Object.freeze({minor:.65,major:.27,critical:.08}),
 outcomes:Object.freeze({
  minor:Object.freeze({conditionLoss:6,progressLossSeconds:1,forceShutdown:true}),
  major:Object.freeze({conditionLoss:20,progressLossSeconds:4,forceShutdown:true}),
  critical:Object.freeze({conditionLoss:48,progressLossSeconds:10,forceShutdown:true})
 })
});
const $ = (id) => document.getElementById(id);
const clamp = (n,a,b)=>Math.max(a,Math.min(b,n));
const nonNegativeFluid=value=>Math.max(0,Number.isFinite(Number(value))?Number(value):0);
const fmt = (n)=>Math.floor(Number(n)||0).toLocaleString("ko-KR");
const short = (n)=>{n=Number(n)||0;return n>=1e9?(n/1e9).toFixed(1)+"B":n>=1e6?(n/1e6).toFixed(1)+"M":n>=1e3?(n/1e3).toFixed(1)+"K":fmt(n)};
const nowISO=()=>new Date().toISOString();
function withTimeout(promise,milliseconds,label){let timer;return Promise.race([Promise.resolve(promise),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+" timed out")),milliseconds)})]).finally(()=>clearTimeout(timer));}
function syncFactoryMusicVolume(state){
 const slider=$("setting-music-volume");
 const value=$("setting-music-volume-value");
 if(slider&&state)slider.value=String(Math.round(state.volume*100));
 if(value&&state)value.textContent=Math.round(state.volume*100)+"%";
}
const factoryMusic=createFactoryMusicController({onStateChange:syncFactoryMusicVolume});
syncFactoryMusicVolume(factoryMusic.getState());
const checksumText=(value)=>{let h=0x811c9dc5;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,0x01000193)}return (h>>>0).toString(16).padStart(8,"0")};
const DIRS=[{x:0,y:-1,name:"북"},{x:1,y:0,name:"동"},{x:0,y:1,name:"남"},{x:-1,y:0,name:"서"}];
const RESOURCE={
 wood:{name:"목재",icon:"🪵",price:5,kind:"raw"},stone:{name:"석재",icon:"🪨",price:4,kind:"raw"},
 ironOre:{name:"철광석",icon:"⛏️",price:8,kind:"raw"},copperOre:{name:"구리 광석",icon:"🟠",price:9,kind:"raw"},
 coal:{name:"석탄",icon:"⬛",price:6,kind:"raw"},water:{name:"물",icon:"💧",price:2,kind:"fluid"},
 quartz:{name:"석영",icon:"🔹",price:16,kind:"raw"},goldOre:{name:"금 광석",icon:"🟡",price:24,kind:"raw"},
 diamond:{name:"다이아몬드",icon:"💠",price:80,kind:"rare"},ironPlate:{name:"철판",icon:"▰",price:25,kind:"part"},
 wire:{name:"구리 전선",icon:"〰️",price:18,kind:"part"},circuit:{name:"산업 회로",icon:"▦",price:95,kind:"part"},
 doriMeat:{name:"돌이 고기",icon:"🍖",price:55,kind:"special"},doriFur:{name:"돌이 털",icon:"🧶",price:80,kind:"special"},
 doronium_normal:{name:"일반 도로늄",icon:"🔷",price:900,kind:"doronium"},
 doronium_blue:{name:"블루 도로늄",icon:"🟦",price:1400,kind:"doronium"},
 doronium_red:{name:"레드 도로늄",icon:"🟥",price:1500,kind:"doronium"},
 doronium_iron:{name:"아이언 도로늄",icon:"⚙️",price:1600,kind:"doronium"},
 doronium_orange:{name:"오렌지 도로늄",icon:"🟠",price:1700,kind:"doronium"},
 doronium_thermal:{name:"써멀 크리스탈",icon:"🔥",price:1900,kind:"doronium"},
 doronium_cold:{name:"콜드 크리스탈",icon:"❄️",price:1900,kind:"doronium"},
 doronium_black:{name:"블랙 도로늄",icon:"⚫",price:2400,kind:"doronium"},
 doronium_clear:{name:"투명 도로늄",icon:"💎",price:2600,kind:"doronium"},
 doronium_special:{name:"스페셜 도로늄",icon:"✨",price:3200,kind:"doronium"},
 doronium_limited:{name:"리미티드 도로늄",icon:"🌟",price:5000,kind:"doronium"},
 doronium_crystal:{name:"크리스탈 도로늄",icon:"🔮",price:3800,kind:"doronium"},
 doronium_resonant:{name:"공명 도로늄",icon:"🪄",price:4200,kind:"doronium"},
 doronium_prismatic:{name:"프리즈매틱 도로늄",icon:"🌈",price:4800,kind:"doronium"},
 doronium_void:{name:"보이드 도로늄",icon:"🌌",price:6000,kind:"doronium"},
 infinity:{name:"인피니티 도로늄",icon:"💠",price:1000000,kind:"final"}
};
const VARIANTS=[...CANONICAL_DORONIUM_IDS];
const BUILDINGS=[
{id:"belt",name:"기본 컨베이어 벨트",icon:"➜",cat:"logistics",cost:12,materials:{wood:1},desc:"구매한 공장 부지에 설치하는 표준 물류 벨트입니다. X 키로 방향을 바꾸세요.",unlock:null,kind:"belt",power:0,conveyorType:"straight",conveyorSpeed:1,conveyorCapacity:4},
{id:"beltAdaptive",name:"경사 대응 컨베이어",icon:"〰️",cat:"logistics",cost:55,materials:{wood:2,ironPlate:1},desc:"구매한 공장 부지의 높이 차에 대응하는 경사형 물류 벨트입니다.",unlock:"logistics",kind:"belt",power:0,conveyorType:"inclined",conveyorSpeed:.9,conveyorCapacity:4},
{id:"storage",name:"산업 창고",icon:"📦",cat:"logistics",cost:90,materials:{wood:6,stone:3},desc:"벨트로 전달된 아이템을 공용 창고에 보관합니다.",unlock:null,kind:"storage",power:0},
{id:"warehouse",name:"통합 물류 센터",icon:"🏬",cat:"logistics",cost:450,materials:{wood:12,ironPlate:5},desc:"인접 벨트의 생산품을 자동으로 회수하고 대량 보관합니다.",unlock:"logistics",kind:"warehouse",power:1},
{id:"pallet",name:"산업용 적재 팔레트",icon:"🪵",cat:"logistics",cost:55,materials:{wood:6,ironPlate:1},desc:"물리 화물 상자를 최대 8스택·5,000개까지 적재합니다. 화물을 들고 팔레트에 다가가 E를 누르면 적재하고, 빈손으로 E를 누르면 맨 위 화물을 하역합니다.",unlock:"logistics",kind:"pallet",power:0},
{id:"solar",name:"태양광 발전기",icon:"☀️",cat:"power",cost:140,materials:{wood:8,stone:4,copperOre:2},desc:"낮에 전력을 생산합니다. 밤에는 발전량이 감소합니다.",unlock:null,kind:"power",power:0,gen:8},
{id:"wind",name:"풍력 발전기",icon:"🌬️",cat:"power",cost:280,materials:{wood:10,stone:8,ironPlate:2},desc:"날씨에 영향을 받지만 밤에도 전력을 공급합니다.",unlock:"electricity",kind:"power",power:0,gen:7},
{id:"coalgen",name:"석탄 화력 발전소",icon:"♨️",cat:"power",cost:520,materials:{ironPlate:6,stone:10},desc:"석탄을 태워 안정적으로 대량의 전력을 생산합니다.",unlock:"metallurgy",kind:"power",power:0,gen:18},
{id:"pump",name:"정수 펌프",icon:"💧",cat:"resource",cost:150,materials:{wood:7,stone:5},desc:"수원지에서 물을 끌어올립니다. 물 타일 위에 설치하세요.",unlock:null,kind:"pump",power:1},
{id:"minerIron",name:"철광석 채굴기",icon:"⛏️",cat:"resource",cost:180,materials:{wood:8,stone:5,ironOre:2},desc:"철 광맥에서 철광석을 자동 채굴합니다.",unlock:null,kind:"miner",resource:"ironOre",power:2},
{id:"minerCopper",name:"구리 채굴기",icon:"🟠",cat:"resource",cost:205,materials:{wood:8,stone:5,copperOre:2},desc:"구리 광맥에서 구리 광석을 자동 채굴합니다.",unlock:"mining",kind:"miner",resource:"copperOre",power:2},
{id:"minerCoal",name:"심층 석탄 채굴기",icon:"⬛",cat:"resource",cost:240,materials:{wood:8,ironPlate:2},desc:"석탄 광맥을 자동 채굴합니다.",unlock:"mining",kind:"miner",resource:"coal",power:3},
{id:"doriFarm",name:"돌이고기 자동 수확기",icon:"🌳",cat:"resource",cost:290,materials:{wood:8,stone:6,ironPlate:2},desc:"중앙 고기가 자라는 나무에 연결해 60초마다 돌이고기 1개를 자동 수확합니다. 식량·물·생존 수치 없이 전력만 사용합니다.",unlock:"bio",kind:"doriFarm",power:2},
{id:"doriEnchanter",name:"돌이 인챈트 작업대",icon:"✨",cat:"process",cost:65,materials:{wood:4,stone:4},desc:"돌이고기 1개와 돌이 털 1개를 결합해 인챈트 돌이고기 1개를 만듭니다. 첫 도로늄 생산을 위한 무전력 기초 설비입니다.",unlock:null,kind:"machine",power:0,defaultRecipe:"dori_hair_enchantment"},
{id:"starterDoroniumPress",name:"초기 도로늄 압축기",icon:"🔷",cat:"process",cost:95,materials:{wood:6,stone:4,ironOre:2},desc:"인챈트 돌이고기 1개를 저압·저온 공정으로 압축해 일반 도로늄 1개를 만듭니다. 연구나 발전기 없이 첫 생산을 시작할 수 있습니다.",unlock:null,kind:"machine",power:0,defaultRecipe:"basic_doronium"},
{id:"smelter",name:"고온 제련로",icon:"🔥",cat:"process",cost:280,materials:{stone:10,ironOre:6},desc:"철광석 2개와 석탄 1개를 철판 1개로 제련합니다.",unlock:null,kind:"machine",power:4,recipe:"smelt"},
{id:"wiremill",name:"전선 압연기",icon:"〰️",cat:"process",cost:250,materials:{wood:8,stone:4},desc:"구리 광석 1개를 전선 2개로 가공합니다.",unlock:null,kind:"machine",power:3,recipe:"wire"},
{id:"assembler",name:"회로 조립기",icon:"▦",cat:"process",cost:430,materials:{ironPlate:4,wire:5},desc:"철판 1개와 전선 2개로 산업 회로를 조립합니다.",unlock:"mechanical",kind:"machine",power:5,recipe:"circuit"},
{id:"lab",name:"기술 연구소",icon:"🔬",cat:"advanced",cost:360,materials:{ironPlate:4,wire:3},desc:"산업 회로와 자금을 사용해 신기술을 연구합니다.",unlock:null,kind:"lab",power:4},
{id:"market",name:"산업 거래소",icon:"⚖️",cat:"logistics",cost:180,materials:{wood:8,ironPlate:2},desc:"인접한 벨트의 생산품을 자동 판매합니다. 일반 거래소 가격의 80%를 지급합니다.",unlock:null,kind:"market",power:0},
{id:"reactor",name:"도로늄 압력 반응로",icon:"🔷",cat:"advanced",cost:1450,materials:{ironPlate:12,circuit:8,wire:6},desc:"비합성 돌이고기 10개를 고온·고압 공명 공정으로 합성해 일반 도로늄 1개를 만듭니다.",unlock:"doronium",kind:"reactor",power:14,recipe:"doronium"},
{id:"variantLab",name:"결정 변환 연구로",icon:"💎",cat:"advanced",cost:2600,materials:{ironPlate:20,circuit:12,quartz:8},desc:"일반 도로늄을 14가지 특수 결정 계열로 변환합니다. 설비를 선택해 제조 레시피를 설정하세요.",unlock:"variant",kind:"variant",power:18},
{id:"cooling",name:"초전도 냉각탑",icon:"❄️",cat:"power",cost:950,materials:{ironPlate:10,circuit:4},desc:"고압 설비와 퓨전 반응로의 열을 안정화합니다.",unlock:"pressure",kind:"cooling",power:5},
{id:"fusion",name:"인피니티 퓨전 설비",icon:"🌌",cat:"advanced",cost:12000,materials:{ironPlate:100,circuit:50,quartz:30},desc:"15종의 정식 도로늄을 각 100개씩 투입해 7단계 퓨전을 수행합니다.",unlock:"fusion",kind:"fusion",power:40},


 {id:"fluidPipe",name:"산업용 유체 파이프",icon:"〰️",cat:"logistics",cost:18,materials:{ironPlate:1,wire:1},desc:"인접한 파이프·펌프·탱크를 연결해 물과 산업 유체를 운송합니다. 파이프 1개당 최대 12 L/s를 처리합니다.",unlock:"logistics",kind:"utility",power:0},
 {id:"fluidTank",name:"유체 저장 탱크",icon:"🛢️",cat:"logistics",cost:125,materials:{ironPlate:8,stone:6},desc:"연결된 유체망의 잉여 유체를 최대 500 L 저장합니다. 저장 탱크는 세이브에 보존됩니다.",unlock:"logistics",kind:"utility",power:0,fluidCapacityL:500},
 {id:"fluidValve",name:"유체 차단 밸브",icon:"🔧",cat:"logistics",cost:45,materials:{ironPlate:3,wire:1},desc:"유체망의 흐름을 차단하거나 다시 연결합니다. 기본 상태는 열림입니다.",unlock:"logistics",kind:"utility",power:0},
 {id:"fluidPump",name:"산업용 유체 펌프",icon:"💧",cat:"resource",cost:190,materials:{ironPlate:5,wire:3},desc:"수원 또는 유정에 설치해 물·원유를 최대 8 L/s로 배관망에 공급합니다. 가동에는 전력이 필요합니다.",unlock:"logistics",kind:"utility",power:2,fluidRateLps:8}
];
// Correct the relay's materials without relying on malformed external data.

const RECIPES={
smelt:{name:"철 제련",inputs:{ironOre:2,coal:1},output:"ironPlate",qty:1,time:12,temp:1538,pressure:100},
wire:{name:"구리 전선 압연",inputs:{copperOre:1},output:"wire",qty:2,time:8,temp:250,pressure:50},
circuit:{name:"산업 회로 조립",inputs:{ironPlate:1,wire:2},output:"circuit",qty:1,time:14,temp:120,pressure:20},
doronium:{name:"도로늄 공명 합성",inputs:{doriMeat:10},output:"doronium_normal",qty:1,time:42,temp:1800,pressure:1000}
};
const VARIANT_RECIPE_IDS=Object.freeze({
 doronium_yellow:"yellow_doronium",
 doronium_ultra:"ultra_doronium",
 doronium_blue:"blue_doronium",
 doronium_red:"red_doronium",
 doronium_iron:"iron_doronium",
 doronium_orange:"orange_doronium",
 doronium_slightly_rusted:"slightly_rusted_doronium",
 doronium_rusted:"rusted_doronium",
 doronium_translucent:"translucent_doronium",
 doronium_thermal_crystal:"thermal_doronium_crystal",
 doronium_cold_crystal:"cold_doronium_crystal",
 doronium_black:"black_doronium_coal",
 doronium_special_edition:"special_edition",
 doronium_limited_edition:"limited_edition"
});
const VARIANT_RECIPES=Object.fromEntries(Object.entries(VARIANT_RECIPE_IDS).map(([itemID,recipeID])=>{
 const recipe=CATALOG_RECIPES[recipeID];
 if(!recipe)throw new Error("Missing canonical Doronium recipe: "+recipeID);
 return [itemID,recipe];
}));

const RESEARCH=[
{id:"survey",name:"정밀 광맥 탐사",icon:"🛰️",tier:0,cost:120,need:{wood:5,stone:5},time:30,desc:"광맥 탐지 효율 향상. 채굴기 설치 해금."},
{id:"mining",name:"기계식 채굴",icon:"⛏️",tier:0,cost:240,need:{ironOre:4,copperOre:2},time:45,desc:"구리·석탄 자동 채굴을 해금합니다." ,requires:["survey"]},
{id:"logistics",name:"산업 물류망",icon:"➜",tier:0,cost:300,need:{ironPlate:2},time:50,desc:"대형 창고와 고속 물류 장비를 해금합니다.",requires:["mining"]},
{id:"mechanical",name:"정밀 기계 공학",icon:"⚙️",tier:1,cost:500,need:{ironPlate:5,wire:4},time:60,desc:"회로 조립기와 연구소를 해금합니다.",requires:["logistics"]},
{id:"electricity",name:"풍력 발전 기술",icon:"🌬️",tier:1,cost:650,need:{ironPlate:5,circuit:1},time:65,desc:"풍력 발전기를 해금합니다.",requires:["mechanical"]},
{id:"metallurgy",name:"고급 야금술",icon:"🔥",tier:1,cost:850,need:{ironPlate:8,coal:10},time:75,desc:"고성능 화력 발전소를 해금합니다.",requires:["mechanical"]},
{id:"bio",name:"돌이 생체 에너지 연구",icon:"🌳",tier:2,cost:1000,need:{circuit:3,water:10},time:90,desc:"돌이 나무 재배기를 해금합니다.",requires:["electricity"]},
{id:"chemistry",name:"분자 촉매 공학",icon:"🧪",tier:2,cost:1250,need:{circuit:4,quartz:4},time:100,desc:"가공 공정의 품질을 높입니다.",requires:["metallurgy"]},
{id:"pressure",name:"초고압 공정",icon:"⏣",tier:2,cost:1800,need:{ironPlate:15,circuit:5},time:120,desc:"안전 압력 용기와 고압 냉각 설비를 해금합니다.",requires:["chemistry"]},
{id:"doronium",name:"도로늄 공명 이론",icon:"🔷",tier:3,cost:2600,need:{doriMeat:5,circuit:8},time:150,desc:"도로늄 압력 반응로의 설계도를 해금합니다.",requires:["bio","pressure"]},
{id:"resonance",name:"공명 주파수 제어",icon:"〽️",tier:3,cost:3200,need:{doronium_normal:2,circuit:8},time:160,desc:"공명 반응의 안정성을 높입니다.",requires:["doronium"]},
{id:"variant",name:"결정 변환 기술",icon:"💎",tier:4,cost:4800,need:{doronium_normal:3,circuit:10},time:180,desc:"특수 도로늄 변환 연구로를 해금합니다.",requires:["resonance"]},
{id:"purity",name:"초고순도 정제",icon:"✨",tier:4,cost:6200,need:{doronium_blue:2,circuit:12},time:190,desc:"고순도 도로늄 생산 보정 연구.",requires:["variant"]},
{id:"automation",name:"완전 자동화 프로토콜",icon:"🤖",tier:4,cost:7600,need:{circuit:20,ironPlate:25},time:200,sampleReductionAllowed:true,desc:"자동 공급 및 기계 효율 +15%.",requires:["variant"]},
{id:"fusion",name:"인피니티 퓨전 이론",icon:"🌌",tier:5,cost:12000,need:{doronium_special_edition:5,circuit:30},time:240,desc:"인피니티 퓨전 설비의 설계도를 해금합니다.",requires:["purity","automation"]},
{id:"relay",name:"고속 물류 자동화",icon:"📦",tier:5,cost:16000,need:{doronium_limited_edition:5,circuit:35},time:260,desc:"고속 컨베이어와 자동 분류 공정을 해금합니다.",requires:["fusion"]},
{id:"infinity",name:"무한 결정 구조",icon:"♾️",tier:6,cost:25000,need:{doronium_ultra:10,doronium_translucent:3},time:300,desc:"인피니티 퓨전과 최고 등급 결정 가공 공정을 해금합니다.",requires:["relay"]},
{id:"planet",name:"최종 산업 통합",icon:"🏭",tier:7,cost:40000,need:{doronium_limited_edition:3,doronium_ultra:2,circuit:30},time:360,desc:"인피니티 퓨전·대량 출하·고급 공장 운영을 통합 최적화합니다.",requires:["infinity"]}
];
// Fix canonical ingredient keys for a few research entries.




/* Expand the live runtime while retaining every legacy save identifier. */
Object.assign(RESOURCE,CATALOG_ITEMS);
Object.assign(RECIPES,CATALOG_RECIPES);
const skippedCatalogMachineItems=new Set(["machine_wiremill","machine_storage","machine_conveyor","machine_doronium_fusion"]);
for(const machine of CATALOG_MACHINES){
 if(skippedCatalogMachineItems.has(machine.itemId))continue;
 const definition={...machine};
 if(machine.itemId==="machine_transformer")definition.kind="utility";
 if(machine.itemId==="machine_auto_miner")definition.kind="utility";
 if(machine.itemId==="machine_auto_furnace")definition.catalogStation="furnace";
 if(machine.itemId==="machine_auto_electric_furnace")definition.catalogStation="electric_furnace";
 if(machine.itemId==="machine_solar_panel"){definition.kind="power";definition.generation="solar";definition.gen=10}
 if(machine.itemId==="machine_wind_turbine"){definition.kind="power";definition.generation="wind";definition.gen=13}
 if(machine.itemId==="machine_thermal_generator"){definition.kind="power";definition.generation="coal";definition.gen=28}
 if(machine.itemId==="machine_doronium_generator"){definition.kind="power";definition.generation="doronium";definition.gen=1000}
 if(machine.itemId==="machine_energy_battery"){definition.kind="powerStorage";definition.power=0;definition.batteryStorage={capacityKJ:200000,maxInputKW:250,maxOutputKW:500}}
 if(machine.itemId==="machine_large_energy_battery"){definition.kind="powerStorage";definition.power=0;definition.batteryStorage={capacityKJ:500000,maxInputKW:1000,maxOutputKW:5000}}
 definition.defaultRecipe=Object.values(CATALOG_RECIPES).find(recipe=>recipe.station===definition.catalogStation)?.id||null;
 BUILDINGS.push(definition);
}
const INDUSTRIAL_BELT_BUILDINGS = Object.freeze({
 industrialBeltFast: Object.freeze({profile:"fast",cost:65,materials:{wood:2,ironPlate:2},unlock:"logistics"}),
 industrialBeltUltra: Object.freeze({profile:"ultra",cost:190,materials:{ironPlate:5,circuit:2},unlock:"mechanical"}),
 industrialBeltCurved: Object.freeze({profile:"curved",cost:48,materials:{wood:2,ironPlate:1},unlock:"logistics"}),
 industrialBeltInclined: Object.freeze({profile:"inclined",cost:72,materials:{ironPlate:2,wire:1},unlock:"logistics"}),
 industrialBeltVertical: Object.freeze({profile:"vertical",cost:125,materials:{ironPlate:4,circuit:1},unlock:"mechanical"}),
 industrialBeltHighCapacity: Object.freeze({profile:"highCapacity",cost:180,materials:{ironPlate:5,circuit:2},unlock:"mechanical"})
});
for(const [id,config] of Object.entries(INDUSTRIAL_BELT_BUILDINGS)){
 const spec=INDUSTRIAL_CONVEYORS[config.profile];
 BUILDINGS.push({
  id,name:spec.label,icon:"➜",cat:"logistics",cost:config.cost,materials:config.materials,
  desc:spec.label+" · 이동 속도 "+spec.speed+"× · 적재 등급 "+spec.capacity+". 방향 키로 연결 방향을 설정합니다.",
  unlock:config.unlock,kind:"belt",power:spec.power,conveyorType:config.profile,
  conveyorSpeed:spec.speed,conveyorCapacity:spec.capacity
 });
}
for(const definition of BUILDINGS){
 if(definition.id==="assembler")definition.catalogStation="crafting";
 if(definition.id==="smelter")definition.catalogStation="furnace";
 if(definition.id==="wiremill"){definition.catalogStation="wiremill";definition.catalogItemId="machine_wiremill"}
 if(definition.id==="storage")definition.catalogItemId="machine_storage";
 if(definition.id==="belt")definition.catalogItemId="machine_conveyor";
}
const catalogFusion=BUILDINGS.find(definition=>definition.id==="fusion");
if(catalogFusion){catalogFusion.catalogItemId="machine_doronium_fusion";catalogFusion.power=50;catalogFusion.powerPriority=1}
const CATALOG_VALIDATION=validateCatalog();
if(!CATALOG_VALIDATION.valid)console.error("Doronium catalogue validation failed",CATALOG_VALIDATION.errors);
const DATA_VALIDATION=validateGameData({resources:RESOURCE,recipes:RECIPES,variantRecipes:VARIANT_RECIPES,buildings:BUILDINGS,research:RESEARCH});
if(!DATA_VALIDATION.valid)console.error("Doronium Factory data validation failed",DATA_VALIDATION.errors);
const CAMPAIGN_CHAPTERS=["첫 원료와 첫 도로늄","첫 판매와 생산 공간","전력과 자동화","생체 원료 연구","고급 도로늄 생산","인피니티 연구","인피니티 퓨전","대형 산업단지"];
const QUESTS=[
{id:"q1",chapter:0,title:"생산의 두 가지 시작 원료",desc:"돌이에게서 돌이 털 1개를 얻고, 고기가 자라는 나무에서 바닥에 생성된 돌이고기 1개를 직접 수집하세요.",reward:250,check:s=>(s.stats.gathered.doriFur||0)>=1&&(s.stats.gathered.doriMeat||0)>=1,progress:s=>Math.min(1,s.stats.gathered.doriFur||0)+Math.min(1,s.stats.gathered.doriMeat||0),max:2,orbit:"“첫 원료 공급이 확인되었습니다. 이제 두 자원을 하나의 생산 공정으로 연결하세요.”"},
{id:"q2",chapter:0,title:"돌이 인챈트 생산 라인",desc:"돌이 인챈트 작업대를 설치하고, 돌이 털과 돌이고기를 결합해 인챈트 돌이고기를 생산한 뒤 출력물을 회수하세요.",reward:400,check:s=>hasBuilding(s,"doriEnchanter")&&(s.stats.produced.enchantedDoriMeat||0)>=1&&(s.campaign?.firstEnchantedIngredientCollected||(s.inventory.enchantedDoriMeat||0)>=1),progress:s=>Math.min(1,s.stats.built.doriEnchanter||0)+Math.min(1,s.stats.produced.enchantedDoriMeat||0)+Math.min(1,(s.campaign?.firstEnchantedIngredientCollected||(s.inventory.enchantedDoriMeat||0)>=1)?1:0),max:3,orbit:"“인챈트 원료가 준비되었습니다. 이 원료를 압축하면 첫 도로늄을 얻을 수 있습니다.”"},
{id:"q3",chapter:0,title:"최초의 일반 도로늄",desc:"초기 도로늄 압축기를 설치하고 인챈트 원료를 투입해 일반 도로늄을 생산한 다음 출력물을 회수하세요.",reward:650,check:s=>hasBuilding(s,"starterDoroniumPress")&&(s.stats.produced.doronium_normal||0)>=1&&(s.inventory.doronium_normal||0)>=1,progress:s=>Math.min(1,s.stats.built.starterDoroniumPress||0)+Math.min(1,s.stats.produced.doronium_normal||0)+Math.min(1,s.inventory.doronium_normal||0),max:3,orbit:"“첫 도로늄 생산에 성공했습니다. 이제 생산품을 판매하고 공장에 투자할 차례입니다.”"},
{id:"q4",chapter:1,title:"첫 판매와 생산 공간 확보",desc:"산업 판매소에서 제품을 1개 이상 판매하고, 공장 부지 1칸을 추가로 해금한 뒤 산업 창고를 설치하세요.",reward:400,check:s=>(s.stats.sold||0)>=1&&(s.industrial?.ownedPlots?.length||0)>=7&&hasBuilding(s,"storage"),progress:s=>Math.min(1,s.stats.sold||0)+Math.min(1,Math.max(0,(s.industrial?.ownedPlots?.length||0)-6))+(hasBuilding(s,"storage")?1:0),max:3,orbit:"“첫 판매 수익과 저장 공간이 확보되었습니다. 다음은 전력과 자동화 생산 라인입니다.”"},
{id:"q5",chapter:2,title:"전력·컨베이어·제련 자동화",desc:"태양광 발전기, 컨베이어, 제련로를 설치하고 실제 생산 라인에서 철판 5개를 생산하세요.",reward:650,check:s=>hasBuilding(s,"solar")&&s.buildings.some(b=>isBeltType(b.type))&&hasBuilding(s,"smelter")&&(s.stats.produced.ironPlate||0)>=5,progress:s=>Math.min(1,s.stats.built.solar||0)+Math.min(1,s.buildings.some(b=>isBeltType(b.type))?1:0)+Math.min(1,s.stats.built.smelter||0)+Math.min(5,s.stats.produced.ironPlate||0),max:8,orbit:"“전력과 물류가 연결되었습니다. 이제 생체 원료 공급을 연구하고 자동화할 수 있습니다.”"},
{id:"q6",chapter:3,title:"생체 원료 연구와 자동 수확",desc:"연구소에서 돌이 생체 에너지 연구를 완료하고 돌이고기 자동 수확기를 설치해 돌이고기 10개를 생산하세요.",reward:900,check:s=>s.research.includes("bio")&&hasBuilding(s,"doriFarm")&&(s.stats.produced.doriMeat||0)>=10,progress:s=>Math.min(1,s.research.includes("bio")?1:0)+Math.min(1,s.stats.built.doriFarm||0)+Math.min(10,s.stats.produced.doriMeat||0),max:12,orbit:"“생체 원료의 자동 공급이 안정화되었습니다. 이제 고압 공명 기술을 연구할 수 있습니다.”"},
{id:"q7",chapter:4,title:"고압 도로늄 공명",desc:"도로늄 공명 이론을 연구하고 고급 도로늄 압력 반응로를 설치해 일반 도로늄을 누적 2개 이상 생산하세요.",reward:1600,check:s=>s.research.includes("doronium")&&hasBuilding(s,"reactor")&&(s.stats.produced.doronium_normal||0)>=2,progress:s=>(s.research.includes("doronium")?1:0)+(hasBuilding(s,"reactor")?1:0)+Math.min(1,Math.max(0,(s.stats.produced.doronium_normal||0)-1)),max:3,orbit:"“고압 공명 반응로가 가동됩니다. 다음은 도로늄 결정 계열의 확장입니다.”"},
{id:"q8",chapter:4,title:"도로늄 결정 계열 확장",desc:"결정 변환 연구로를 건설하고 일반 도로늄 외의 특수 도로늄 3종을 실제 생산하세요.",reward:2600,check:s=>hasBuilding(s,"variantLab")&&VARIANTS.filter(id=>id!=="doronium_normal"&&(s.stats.produced[id]||0)>0).length>=3,progress:s=>Math.min(3,VARIANTS.filter(id=>id!=="doronium_normal"&&(s.stats.produced[id]||0)>0).length)+(hasBuilding(s,"variantLab")?1:0),max:4,orbit:"“여러 결정 계열이 확인되었습니다. 이제 최종 프로젝트에 필요한 기술과 재료를 준비하세요.”"},
{id:"q9",chapter:5,title:"인피니티 프로젝트 연구",desc:"인피니티 퓨전 이론을 연구하고 인피니티 퓨전 설비를 건설하세요.",reward:6000,check:s=>s.research.includes("fusion")&&hasBuilding(s,"fusion"),progress:s=>(s.research.includes("fusion")?1:0)+(hasBuilding(s,"fusion")?1:0),max:2,orbit:"“INFINITY PROJECT가 승인되었습니다. 마지막 결정 재료를 모아 퓨전을 준비하세요.”"},
{id:"q10",chapter:5,title:"15종 정식 도로늄 확보",desc:"정식 도로늄 15종을 각각 100개씩 확보하세요. 모든 재료는 품질과 순도 90 이상이며 비합성 원료여야 합니다.",reward:12000,check:s=>VARIANTS.every(id=>(s.inventory[id]||0)>=100&&quality(s,id)>=90&&purity(s,id)>=90&&!synthetic(s,id)),progress:s=>VARIANTS.filter(id=>(s.inventory[id]||0)>=100&&quality(s,id)>=90&&purity(s,id)>=90&&!synthetic(s,id)).length,max:15,orbit:"“15종의 원료가 품질·순도 기준을 통과했습니다. 인피니티 퓨전을 시작할 수 있습니다.”"},
{id:"q11",chapter:6,title:"인피니티 퓨전 완성",desc:"7단계 퓨전 공정을 완료해 인피니티 도로늄을 제작하세요.",reward:25000,check:s=>(s.inventory.infinity||0)>=1||s.fusionDone,progress:s=>s.fusionDone?1:0,max:1,orbit:"“인피니티 도로늄이 완성되었습니다. 마지막으로 산업단지를 확장해 대형 생산 체계를 완성하세요.”"},
{id:"q12",chapter:7,title:"위대한 산업단지 완성",desc:"인피니티 퓨전을 완료하고 공장 부지를 12칸 이상 확보해 대형 생산 시설을 확장하세요.",reward:100000,check:s=>s.fusionDone===true&&(s.industrial?.ownedPlots?.length||0)>=12,progress:s=>(s.fusionDone?1:0)+Math.min(1,Math.floor((s.industrial?.ownedPlots?.length||0)/12)),max:2,orbit:"“THE GREAT FACTORY COMPLETE. 원료 확보부터 연구·생산·확장까지 모든 캠페인 목표를 달성했습니다.”"}
];
function migrateMainCampaignProgress(state,incoming){
 state.campaign??={};
 if(Number(incoming.campaign?.mainCampaignVersion||0)<2){
  const previousQuestIndex=Math.min(QUESTS.length,Math.max(0,Math.floor(Number(state.questIndex)||0)));
  state.questIndex=previousQuestIndex;
  if(previousQuestIndex>=4&&previousQuestIndex<QUESTS.length&&Number(state.stats?.sold||0)<1)state.questIndex=3;
  state.campaign.mainCampaignVersion=2;
  if(previousQuestIndex>=2||incoming.campaign?.doroniumTutorialEnchantedCollected||Number(state.inventory?.enchantedDoriMeat||0)>0)state.campaign.firstEnchantedIngredientCollected=true;
  state.campaign.doroniumTutorialVersion=1;
  state.campaign.doroniumTutorialComplete=true;
 }else if(incoming.campaign?.doroniumTutorialEnchantedCollected||Number(state.inventory?.enchantedDoriMeat||0)>0){
  state.campaign.firstEnchantedIngredientCollected=true;
 }
 return state;
}
function hasBuilding(s,id){return s.buildings.some(b=>b.type===id)}
function isBeltType(type){return type==="belt"||type==="beltAdaptive"||type==="catalog_maglev_conveyor"||Object.prototype.hasOwnProperty.call(INDUSTRIAL_BELT_BUILDINGS,type)}
function surfaceKey(x,y){return x+","+y}
function activeFactoryFloor(){return Math.max(0,Math.min((Number(S.industrial?.unlockedFloors)||1)-1,Math.floor(Number(S.industrial?.activeFloor)||0)))}
function buildingIndexKey(x,y,floor=activeFactoryFloor()){return String(Math.max(0,Math.floor(Number(floor)||0)))+":"+surfaceKey(x,y)}
function surfaceElevation(x,y){const v=S.flattened?.[surfaceKey(Math.floor(x+.5),Math.floor(y+.5))];return v&&Number.isFinite(v.height)?v.height:terrainHeightAt(x,y)}
function hasFoundation(x,y){const k=surfaceKey(x,y);return !!S.flattened?.[k]&&!!S.foundation?.[k]}
function notifyNewMission(q){
 if(!q||E2E_MODE)return;
 const hud=$("active-mission-hud");if(!hud)return;
 hud.innerHTML='<small>메인 캠페인 · 챕터 '+String(q.chapter+1).padStart(2,"0")+'/08 · 미션 '+String(S.questIndex+1).padStart(2,"0")+'/12</small><strong>'+q.title+'</strong><span>'+q.desc+'</span>';
 hud.classList.remove("mission-hud-visible");void hud.offsetWidth;hud.classList.add("mission-hud-visible");
}
let storySceneIndex=0;
let storyCinematic3D=null,storyCinematicActivationTimer=0,storyCinematicActivationPending=false;
let factoryTitleScene=null;
let factoryTitleScenePromise=null;
let factoryTitleSceneActivationTimer=0;
function syncFactoryTitleScene(visible){
 if(!visible){
  if(factoryTitleSceneActivationTimer){clearTimeout(factoryTitleSceneActivationTimer);factoryTitleSceneActivationTimer=0;}
  if(factoryTitleScene){factoryTitleScene.dispose?.();factoryTitleScene=null;}
  return;
 }
 if(factoryTitleScene||factoryTitleScenePromise||factoryTitleSceneActivationTimer)return;
 const host=$("main-menu-backdrop");
 if(!host)return;
 // The static title artwork and controls become interactive first. Building the
 // full Three.js showcase creates many meshes synchronously, so defer it until
 // the title screen has remained idle; leaving the menu cancels this timer.
 factoryTitleSceneActivationTimer=window.setTimeout(()=>{
  factoryTitleSceneActivationTimer=0;
  if($("main-menu")?.hidden||factoryTitleScene||factoryTitleScenePromise)return;
  factoryTitleScenePromise=import("./title-scene.js?v=1")
   .then(({createFactoryTitleScene})=>{
    if($("main-menu")?.hidden)return null;
    return createFactoryTitleScene(host);
   })
   .then(scene=>{
    if(!scene)return;
    if($("main-menu")?.hidden){scene.dispose?.();return;}
    factoryTitleScene=scene;
   })
   .catch(error=>console.warn("Factory title showcase failed; the artwork fallback remains active.",error))
   .finally(()=>{factoryTitleScenePromise=null;});
 },6000);
}
const DORONIUM_PROLOGUE=[
 {art:1,icon:"🏭",eyebrow:"THE FACTORY AWAKENS",title:"버려진 생산 기지가 다시 깨어났습니다",text:"오랫동안 멈춰 있던 산업 단지가 새로운 운영자를 기다리고 있었습니다. 설비와 전력망을 다시 연결하면 도로늄 생산을 시작할 수 있습니다.",speaker:"산업 기록",line:"“시설을 복구하고 생산 라인을 연결하세요. 이곳을 가장 정교한 공장으로 만들어 봅시다.”"},
 {art:2,icon:"🐕",eyebrow:"DORI · THE ORIGINAL SOURCE",title:"돌이가 공장의 첫 생산 파트너가 되었습니다",text:"돌이는 공장 부지 한쪽에서 사람들을 기다리고 있었습니다. 돌이에게서 얻는 특별한 털은 도로늄을 만드는 데 필요한 핵심 원료입니다.",speaker:"운영 매뉴얼",line:"돌이에게 인사하면 돌이 털을 얻을 수 있습니다. 털은 창고에 쌓이고 생산 공정에서 사용됩니다."},
 {art:3,icon:"🌳",eyebrow:"THE MEAT-GROWING TREE",title:"고기가 자라는 나무가 발견되었습니다",text:"중앙 생산 구역에는 특별한 나무가 자라고 있습니다. 일정한 시간이 지나면 나무에서 돌이고기를 수확할 수 있습니다. 물이나 생존 수치는 필요하지 않습니다.",speaker:"생산 기록",line:"고기가 자라는 나무 → 돌이고기 수확 → 원료 창고 보관."},
 {art:4,icon:"✨",eyebrow:"ENCHANTED MATERIAL",title:"돌이 털과 돌이고기를 결합합니다",text:"돌이고기와 돌이 털을 정밀하게 조합하면 인챈트 원료가 만들어집니다. 이 재료가 도로늄 제조의 첫 번째 생산 단계입니다.",speaker:"공정 설명서",line:"돌이고기 1개 + 돌이 털 1개 → 인챈트 돌이고기 1개."},
 {art:5,icon:"🔷",eyebrow:"THE FIRST DORONIUM",title:"압축 공정에서 일반 도로늄이 탄생합니다",text:"인챈트 원료를 압축 설비에 투입하고 온도와 압력을 맞추면 일반 도로늄이 만들어집니다. 생산 설비와 전력, 물류를 연결해 공정을 자동화하세요.",speaker:"연구 기록",line:"첫 생산: 인챈트 돌이고기 1개 → 초기 압축기 → 일반 도로늄 1개. 고급 반응로는 비합성 돌이고기 10개를 고온·고압으로 공명 합성합니다."},
 {art:6,icon:"💎",eyebrow:"FIFTEEN CRYSTAL FAMILIES",title:"도로늄은 여러 가지 결정으로 확장됩니다",text:"일반 도로늄은 열, 냉각, 압력, 광학, 합금과 공명 공정을 거쳐 서로 다른 성질의 결정으로 변환됩니다. 각 공정에는 전용 설비와 레시피가 필요합니다.",speaker:"결정 도감",line:"15종의 도로늄 계열을 연구하고 품질과 생산 효율을 높이세요."},
 {art:7,icon:"📦",eyebrow:"AUTOMATION & SHIPPING",title:"컨테이너 벨트와 포장 설비가 공장을 연결합니다",text:"생산품을 벨트로 운송하고 저장 창고에 모은 뒤 세 단계 포장 설비를 거쳐 항구로 보낼 수 있습니다. 산업 판매소에서는 필요한 기본 자재를 확보할 수 있습니다.",speaker:"물류 운영실",line:"생산 → 운송 → 저장 → 1·2·3차 포장 → 항구 출하."},
 {art:8,icon:"♾️",eyebrow:"YOUR INFINITE INDUSTRY",title:"이제 당신만의 도로늄 공장을 완성하세요",text:"중앙 부지에서 시작해 8×8 공장 부지를 하나씩 구매하고 설비를 확장하세요. 전력과 컨베이어를 최적화하고 15종의 도로늄을 각 100개씩 모아 인피니티 퓨전에 도전하세요.",speaker:"공장 설립 선언",line:"무한히 확장되는 공장. 정밀한 자동화. 최종 목표는 인피니티 도로늄입니다."}
];
function storySeenKey(){return LOCAL_KEY+STORY_SEEN_SUFFIX}
function hasViewedStory(){
 const saved=!!S.campaign?.introSeen||!!S.campaign?.storySeenEver||Number(S.campaign?.prologueVersion||0)>=2;
 if(saved){try{localStorage.setItem(storySeenKey(),"1")}catch{};return true}
 try{return localStorage.getItem(storySeenKey())==="1"}catch{return false}
}
function saveHasProgress(){
 const baseline={wood:85,stone:55,ironOre:24,copperOre:18,coal:24,water:32,quartz:2};
 const inventoryChanged=Object.entries(S.inventory||{}).some(([id,qty])=>Number(qty)!==(baseline[id]||0));
 return !!(S.campaign?.started||S.campaign?.introSeen||S.campaign?.storySeenEver||Number(S.campaign?.prologueVersion||0)>=2||
  (Array.isArray(S.buildings)&&S.buildings.length>0)||Number(S.day||1)>1||Number(S.tick||0)>0||Number(S.money??1100)!==1100||
  Number(S.player?.x??72)!==72||Number(S.player?.y??52)!==52||inventoryChanged);
}
function markStoryViewed(){S.campaign??={};S.campaign.storySeenEver=true;try{localStorage.setItem(storySeenKey(),"1")}catch{}}
function localKeyForSlot(slot=activeSaveSlot){
 const base=authSession?.user?.id?LOCAL_KEY+"_"+authSession.user.id:LOCAL_KEY;
 return saveSlotKey(base,slot);
}
function cloudKeyForSlot(slot=activeSaveSlot){return saveSlotKey(CLOUD_KEY,slot)}
function updateSaveSlotMenu(){
 const select=$("save-slot-select"),status=$("save-slot-info");
 if(!select)return;
 select.value=String(activeSaveSlot);
 select.disabled=!cloudBootReady||saveSlotSwitchBusy;
 try{
  const slots=inspectSaveSlots(localStorage,authSession?.user?.id?LOCAL_KEY+"_"+authSession.user.id:LOCAL_KEY,SAVE_SLOT_COUNT);
  for(const option of select.options){
   const slot=slots[Number(option.value)-1];
   option.textContent="슬롯 "+option.value+(slot?.blocked?" · 최신 버전 저장":slot?.hasSave?" · 저장 있음":" · 비어 있음");
  }
  const active=slots[activeSaveSlot-1];
  if(status)status.textContent=active?.blocked?"최신 버전 저장 데이터가 있습니다. 읽기 전용으로 보호됩니다.":active?.hasSave?(active.savedAt?"저장 · "+active.savedAt:"저장된 공장이 있습니다."):"빈 슬롯입니다. 새로 시작하면 이 슬롯에 저장됩니다.";
 }catch(error){if(status)status.textContent="저장 슬롯 목록을 읽을 수 없습니다.";console.warn("Save slot listing failed",error)}
}
async function activateSaveSlot(value){
 const next=Number(value);
 if(!Number.isInteger(next)||next<1||next>SAVE_SLOT_COUNT){updateMainMenu();return}
 if(next===activeSaveSlot)return;
 if(gameSessionStarted&&!E2E_MODE){toast("메인 메뉴에서 저장 슬롯을 바꿀 수 있습니다.","warn");updateMainMenu();return}
 if(!cloudBootReady&&!E2E_MODE){toast("계정 저장 데이터를 확인한 뒤 슬롯을 바꿀 수 있습니다.","warn");updateMainMenu();return}
 if(cloudBusy){setSaveMessage("클라우드 저장 중에는 슬롯을 변경할 수 없습니다.");updateMainMenu();return}
 saveSlotSwitchBusy=true;updateMainMenu();
 try{
  if(!saveBlockedForFutureSchema&&(hasExistingSave||dirty))await saveGame(true,true);
  activeSaveSlot=next;activeLocalKey=localKeyForSlot(next);activeCloudKey=cloudKeyForSlot(next);
  persistActiveSaveSlotPreference(next);
  cloudUpdatedAt=null;saveBlockedForFutureSchema=false;S=freshState();hasExistingSave=false;dirty=false;savedPauseStateBeforeMenu=false;
  const localResult=loadLocal();
  if(localResult!=="future-schema-blocked"&&authSession)await loadCloudForUser(authSession);
  renderAll();setViewMode(S.player.viewMode);updateMainMenu();
  toast("저장 슬롯 "+next+"을 선택했습니다.");
 }catch(error){
  console.error("Save slot switch failed",error);toast("저장 슬롯을 바꾸지 못했습니다.","warn");
  updateMainMenu();
 }finally{saveSlotSwitchBusy=false;updateMainMenu()}
}
function updateMainMenu(){
 const continueButton=$("continue-game-button"),newGameButton=$("new-game-button"),storyButton=$("main-menu-story-button");
 if(!continueButton)return;
 continueButton.disabled=!hasExistingSave||saveBlockedForFutureSchema||!cloudBootReady;
 if(newGameButton)newGameButton.disabled=!!saveBlockedForFutureSchema;
 if(storyButton)storyButton.hidden=!hasViewedStory();
 updateSaveSlotMenu();
 const detail=$("continue-game-detail"),status=$("main-menu-status");
 if(detail)detail.textContent=!cloudBootReady?"계정 저장 데이터를 확인하고 있습니다.":saveBlockedForFutureSchema?"최신 게임 버전에서 저장 데이터를 열어 주세요.":hasExistingSave?(S.lastSavedAt?"슬롯 "+activeSaveSlot+"의 공장으로 돌아갑니다.":"슬롯 "+activeSaveSlot+"에 저장된 게임이 있습니다."):"슬롯 "+activeSaveSlot+"은 비어 있습니다.";
 if(status)status.textContent=!cloudBootReady?"계정 저장 데이터를 확인하고 있습니다.":saveBlockedForFutureSchema?"더 최신 버전의 저장 데이터가 발견되어 덮어쓰기를 잠갔습니다.":hasExistingSave?"슬롯 "+activeSaveSlot+"의 공장 저장 데이터를 사용할 수 있습니다.":"슬롯 "+activeSaveSlot+"에서 새로운 산업 여정을 시작할 수 있습니다.";
}
function showMainMenu(options={}){
 if(gameSessionStarted)savedPauseStateBeforeMenu=!!S.paused;
 gameSessionStarted=false;
 clearAdventureInput();
 if(document.pointerLockElement===canvas)document.exitPointerLock();
 document.documentElement.classList.remove("factory-pointer-locked");
 // Keep mobile fullscreen/orientation while returning to the title menu.
 if(!isCoarsePointer()&&document.fullscreenElement){try{const exit=document.exitFullscreen?.();exit?.catch?.(()=>{})}catch{}}
 else if(isCoarsePointer())tryRelockMobileLandscape();
 syncMobileLandscapeGate();
 $("main-menu").hidden=false;
 syncFactoryTitleScene(true);
 $("story-intro").hidden=true;
 storyCinematic3D?.setVisible(false);
 updateMainMenu();
}
function renderPrologueScene(){
 const scene=DORONIUM_PROLOGUE[storySceneIndex];if(!scene)return;
 const art=$("story-scene-art");
 if(art){
  art.dataset.scene=String(scene.art);
  art.setAttribute("aria-label",scene.title+" 실시간 3D 시네마틱 장면");
  // Show the bundled storyboard immediately. Heavy 3D scene construction is
  // deferred until the player explicitly starts the cinematic, so New Game
  // stays responsive even while cloud-session lookup is stalled.
  if(storyCinematic3D){
   storyCinematic3D.setScene(storySceneIndex);
   if(!storyCinematicActivationPending)storyCinematic3D.setVisible(true);
  }
 }
 $("story-scene-eyebrow").textContent=scene.eyebrow;
 $("story-scene-count").textContent="PROLOGUE · "+String(storySceneIndex+1).padStart(2,"0")+" / "+String(DORONIUM_PROLOGUE.length).padStart(2,"0");
 $("story-scene-title").textContent=scene.title;
 $("story-scene-text").textContent=scene.text;
 $("story-transmission-title").textContent=scene.speaker;
 $("story-transmission-text").textContent=scene.line;
 $("story-progress-fill").style.width=((storySceneIndex+1)/DORONIUM_PROLOGUE.length*100)+"%";
 $("story-next-button").textContent=storySceneIndex===DORONIUM_PROLOGUE.length-1?"공장 시작 →":"다음 장면 →";
 $("story-skip-button").textContent=pendingStoryAction==="menu"?"메뉴로 돌아가기":"스토리 건너뛰기";
}
function showStoryIntro(action="new"){
 pendingStoryAction=action;
 gameSessionStarted=false;clearAdventureInput();
 $("main-menu").hidden=true;
 syncFactoryTitleScene(false);
 const el=$("story-intro");if(el){el.hidden=false;el.style.display=""}
 storySceneIndex=0;renderPrologueScene();
 $("story-start-button").hidden=false;
 $("story-next-button").hidden=true;
 $("story-skip-button").hidden=false;
}
function startCampaign(){
 storySceneIndex=0;renderPrologueScene();
 $("story-start-button").hidden=true;
 $("story-next-button").hidden=false;
 $("story-skip-button").hidden=false;
 const art=$("story-scene-art");
 if(art&&!storyCinematic3D)storyCinematic3D=createDoroniumStoryCinematic(art);
 if(storyCinematic3D&&!storyCinematicActivationPending){
  storyCinematicActivationPending=true;
  storyCinematicActivationTimer=window.setTimeout(()=>{
   storyCinematicActivationTimer=0;
   storyCinematicActivationPending=false;
   if(!$("story-intro")?.hidden&&storyCinematic3D){
    storyCinematic3D.setScene(storySceneIndex);
    storyCinematic3D.setVisible(true);
   }
  },1400);
 }
 playTone(560,.16,"sine");
}
function advancePrologue(){
 storySceneIndex++;
 if(storySceneIndex>=DORONIUM_PROLOGUE.length){finishCampaignIntro();return}
 renderPrologueScene();
}
function startGameSession(options={}){
 requestMobileLandscapeMode();
 $("main-menu").hidden=true;$("story-intro").hidden=true;
 syncFactoryTitleScene(false);
 gameSessionStarted=true;
 factoryMusic.start(resolveFactoryMusicTier(S.research));
 syncMobileLandscapeGate();
 S.paused=options.preservePause?!!savedPauseStateBeforeMenu:false;
 S.campaign??={};if(hasViewedStory())S.campaign.storySeenEver=true;S.campaign.started=true;markDirty();
 hasExistingSave=saveHasProgress();
 renderHud();renderQuickObjectives();
 if(!S.paused&&getQuest())setTimeout(()=>notifyNewMission(getQuest()),350);
 // Starting a session must not seize the mouse or force fullscreen. The player
 // can enter immersive camera mode later by interacting with the 3D world.
 if(!E2E_MODE)saveGame(true);
 scheduleWorldFrame();
}
function finishCampaignIntro(){
 const storyOverlay=$("story-intro");
 if(storyOverlay){storyOverlay.hidden=true;storyOverlay.style.display="none";}
 if(storyCinematicActivationTimer){clearTimeout(storyCinematicActivationTimer);storyCinematicActivationTimer=0;storyCinematicActivationPending=false;}
 storyCinematic3D?.setVisible(false);
 S.campaign??={};S.campaign.introSeen=true;S.campaign.prologueVersion=2;
 markStoryViewed();markDirty();
 const action=pendingStoryAction;pendingStoryAction="none";
 if(action==="menu"){
  S.paused=savedPauseStateBeforeMenu;
  showMainMenu({preservePause:true});
  saveGame(true);
  return;
 }
 startGameSession({preservePause:action==="continue"});
 toast("돌이의 발견 기록 완료 · 도로늄 공장 여정 시작");
}
function resetGameForNewCampaign(){
 closeModal();
 const storyWasSeen=hasViewedStory();
 S=freshState();S.campaign.storySeenEver=storyWasSeen;
 savedPauseStateBeforeMenu=false;
 hasExistingSave=false;
 gameSessionStarted=false;
 selectedBuild=null;selectedBuilding=null;activeCategory="all";
 playerMotion={x:S.player.x,z:S.player.y,y:0,velocityY:0,grounded:true,yaw:0,pitch:-.12,path:[],moving:false,facing:0,onArrive:null};
 camera.x=S.player.x;camera.y=S.player.y;camera.zoom=1;
 restorePlayerToSafePosition();revealAround();markSceneDirty();markDirty();
 // Do not synchronously render every panel and the full 3D world from the title-button click.
 // The animation loop will rebuild the scene; visible HUD/panels are rendered on session/panel entry.
 world3d.setViewMode?.(S.player.viewMode);world3d.center?.(S.player.x,S.player.y);
 if(hasViewedStory())startGameSession({preservePause:false});
 else showStoryIntro("new");
}
function startNewGame(){
 if(!cloudBootReady&&!E2E_MODE&&hasExistingSave){toast("계정 저장 데이터 확인 중입니다. 기존 저장 데이터 보호를 위해 잠시만 기다려 주세요.","warn");return}
 if(saveBlockedForFutureSchema){toast("더 최신 버전의 저장 데이터는 현재 버전에서 덮어쓸 수 없습니다.","warn");return}
 const begin=()=>resetGameForNewCampaign();
 if(hasExistingSave){
  showModal("새 게임을 시작할까요?","<p>새 게임을 시작하면 현재 공장 진행도가 새 월드로 교체됩니다.</p><p>기존 이 기기 저장 데이터는 안전 백업 슬롯에 보관됩니다.</p>",[{label:"취소",cls:"secondary"},{label:"새 게임 시작",cls:"gold-button",action:begin}]);
 }else begin();
}
function continueSavedGame(){
 if(!cloudBootReady&&!E2E_MODE){toast("계정 저장 데이터를 확인하고 있습니다.","warn");return}
 if(!hasExistingSave){toast("이어갈 저장 데이터가 없습니다. 새로 시작하기를 선택하세요.","warn");return}
 savedPauseStateBeforeMenu=!!S.paused;
 if(!hasViewedStory()&&Number(S.campaign?.prologueVersion||0)<2)showStoryIntro("continue");
 else startGameSession({preservePause:true});
}
function replayStoryFromMenu(){showStoryIntro("menu");}
function focusActivePanelTab(){const tab=document.querySelector('.main-tab[data-panel="'+activePanel+'"]');if(tab)requestAnimationFrame(()=>tab.focus({preventScroll:true}));}
function toggleControlPanel(name=activePanel){
 const wasOpen=controlPanelOpen,previous=activePanel;
 if(name)changePanel(name);
 controlPanelOpen=!(wasOpen&&previous===name);
 $("control-column")?.classList.toggle("panel-open",controlPanelOpen);
 $("game-menu-toggle")?.classList.toggle("active",controlPanelOpen);
 if(controlPanelOpen){
  clearAdventureInput();
  if(document.pointerLockElement===canvas)document.exitPointerLock();
  focusActivePanelTab();
 }else $("game-menu-toggle")?.focus({preventScroll:true});
}
function closeControlPanel(){
 controlPanelOpen=false;
 $("control-column")?.classList.remove("panel-open");
 $("game-menu-toggle")?.classList.remove("active");
 $("game-menu-toggle")?.focus({preventScroll:true});
}
let fullscreenRequestPending=false;
function isCoarsePointer(){return window.matchMedia?.("(pointer:coarse)").matches||("ontouchstart" in window&&navigator.maxTouchPoints>0);}
function syncMobileLandscapeGate(){
 const gate=$("mobile-landscape-gate");
 if(!gate)return;
 // Keep the title screen and story in landscape too, not only active gameplay.
 const portrait=!E2E_MODE&&isCoarsePointer()&&window.innerHeight>window.innerWidth;
 gate.hidden=!portrait;
 document.documentElement.classList.toggle("factory-mobile-portrait-gate",portrait);
}
function tryRelockMobileLandscape(){
 if(E2E_MODE||!isCoarsePointer()||document.hidden)return;
 try{
  const pending=screen.orientation?.lock?.("landscape");
  pending?.catch?.(()=>{});
 }catch{}
 syncMobileLandscapeGate();
}
function requestMobileLandscapeMode(){
 if(E2E_MODE||!isCoarsePointer())return;
 try{
  const fullscreen=document.fullscreenElement
   ?Promise.resolve()
   :typeof document.documentElement.requestFullscreen==="function"
    ?document.documentElement.requestFullscreen()
    :Promise.resolve();
  Promise.resolve(fullscreen)
   .then(()=>screen.orientation?.lock?.("landscape"))
   .catch(error=>console.info("Landscape orientation lock unavailable; showing manual rotation guidance.",error))
   .finally(syncMobileLandscapeGate);
 }catch(error){
  console.info("Landscape orientation request unavailable.",error);
  syncMobileLandscapeGate();
 }
}
function requestDesktopImmersion(){if(E2E_MODE||isCoarsePointer()||document.fullscreenElement||fullscreenRequestPending)return;try{const request=document.documentElement.requestFullscreen?.();if(!request||typeof request.then!=="function")return;fullscreenRequestPending=true;request.catch(()=>{}).finally(()=>{fullscreenRequestPending=false;});}catch{fullscreenRequestPending=false;}}
async function toggleFullscreen(){try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen?.();if(isCoarsePointer()){try{await screen.orientation?.lock?.("landscape")}catch{}}else{try{await canvas.requestPointerLock?.()}catch{}}}else{if(document.pointerLockElement===canvas)document.exitPointerLock();await document.exitFullscreen?.();if(isCoarsePointer())tryRelockMobileLandscape()}}catch{toast("브라우저에서 전체 화면 전환을 허용하지 않았습니다. F 키 또는 전체 화면 버튼으로 다시 시도하세요.","warn")}}
function quality(s,id){return s.meta?.[id]?.quality??(s.inventory?.[id]>0?90:0)}
function purity(s,id){return s.meta?.[id]?.purity??(s.inventory?.[id]>0?90:0)}
function synthetic(s,id){return s.meta?.[id]?.synthetic??false}
function seedRand(seed){let x=seed>>>0;return()=>{x+=0x6D2B79F5;let t=x;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function makeWorld(seed=827142){
 const worldSeed=(Number(seed)>>>0)||827142,nodes={};
 const put=(x,z,type,amount=1,extra={})=>{nodes[x+","+z]={type,amount,max:amount,cooldown:0,seed:(worldSeed^Math.imul(x+1,73856093)^Math.imul(z+1,19349663))>>>0,...extra};};
 // Fixed industrial estate: the old free-form wilderness is no longer generated.
 // New estates start inside six contiguous south-edge parcels beside the main gate.
 put(INDUSTRIAL_OUTDOOR_SITES.dori.x,INDUSTRIAL_OUTDOOR_SITES.dori.z,"wildDori",1,{hostile:false,roamSeed:.3,attackCooldown:0,producerId:"dori"});
 put(INDUSTRIAL_OUTDOOR_SITES.meatTree.x,INDUSTRIAL_OUTDOOR_SITES.meatTree.z,"meatTree",999999,{producerId:"meatTree",meatDrops:[],meatDropCounter:0,nextMeatDropAt:8*3600+MEAT_TREE_INITIAL_DROP_DELAY_SECONDS});
 put(INDUSTRIAL_OUTDOOR_SITES.salesShop.x,INDUSTRIAL_OUTDOOR_SITES.salesShop.z,"salesShop",1);
 put(INDUSTRIAL_OUTDOOR_SITES.mineEntrance.x,INDUSTRIAL_OUTDOOR_SITES.mineEntrance.z,"mineEntrance",1);
 put(INDUSTRIAL_OUTDOOR_SITES.harbor.x,INDUSTRIAL_OUTDOOR_SITES.harbor.z,"harbor",1);
 return {nodes,sites:{},mineDeposits:makeMineDeposits(worldSeed)};
}
function freshState(seed=827142){
 const worldSeed=(Number(seed)>>>0)||827142,world=makeWorld(worldSeed);
 const state={runtime:createRuntimeState(),version:1,worldVersion:WORLD_GENERATION_VERSION,seed:worldSeed,player:{x:INDUSTRIAL_START_POSITION.x,y:INDUSTRIAL_START_POSITION.z,viewMode:"first",yaw:0,pitch:-0.12,layer:"surface",mineLevel:1,floor:0,surfacePosition:null},industrialWorldEnabled:true,industrial:createIndustrialState(),tools:{pickaxe:true},activeTool:"pickaxe",mineDeposits:world.mineDeposits,flattened:{},foundation:{},campaign:{introSeen:false,started:false,storySeenEver:false,mainCampaignVersion:2,firstEnchantedIngredientCollected:false,mainCampaignCompleted:false},factoryAutomationPaused:false,mineElevatorBuffers:{},warehouseStorage:createWarehouseStorageState(),pallets:[],blueprints:[],selectedBlueprintID:null,money:1100,inventory:{wood:85,stone:55,ironOre:24,copperOre:18,coal:24,water:32,quartz:2},meta:{},buildings:[],nextBuildingID:1,nodes:world.nodes,sites:world.sites,seen:Object.fromEntries(Object.values(INDUSTRIAL_OUTDOOR_SITES).map(({x,z})=>[x+","+z,true])),research:[],activeResearch:null,researchProgress:0,questIndex:0,day:1,seconds:8*3600,tick:0,simSpeed:1,paused:false,logs:[],stats:{gathered:{},built:{},produced:{},sold:0,delivered:0,deliveryRevenue:0,deliveryLosses:0,deliveryInsuranceSpend:0,deliveryInsuranceClaims:0,deliveryCompensation:0,energyProduced:0},deliveryClaims:[],deliveryLedger:[],fusionJob:null,fusionDone:false,fusionDiagnostics:null,fusionMigrationNotice:false,victory:false,skills:createSkillState(),settings:{sound:true,reducedMotion:false},lastSavedAt:null};
 ensureMeatTreeProductionState(state.nodes,state.seconds);ensureItemStacks(state);ensureCustodyLedger(state.runtime);return state;
}
function nextBuildingUID(){
 const existingMax=(S.buildings||[]).reduce((max,building)=>{
  const match=/^BID-(\\d+)$/.exec(String(building?.uid||""));
  return match?Math.max(max,Number(match[1])||0):max;
 },0);
 const stored=Number(S.nextBuildingID);
 const id=Math.max(existingMax+1,Number.isSafeInteger(stored)&&stored>0?stored:1);
 S.nextBuildingID=id+1;
 return "BID-"+id;
}
let S=freshState(), dirty=false, sceneRevision=1, visibilityRevision=1, frameRenderAccumulator=0, worldFrameHandle=0, selectedBuild=null, selectedBuilding=null, activeCategory="all", activePanel="build", controlPanelOpen=false, camera={x:INDUSTRIAL_START_POSITION.x,y:INDUSTRIAL_START_POSITION.z,zoom:1}, hoverCell=null, canvasRect=null, dpr=1, cloudClient=null, authSession=null, cloudUpdatedAt=null, cloudBusy=false, saveTimer=null, pollTimer=null, lastFrame=0, accumulator=0, drawTime=0, soundCtx=null, crystalViewer=null;
let factoryOverviewFilter="all",factoryOverviewIssuesOnly=false,lastFactoryOverview=null,mergerTestPreviousState=null,mergerTestPreviousUi=null,lastPerformanceUiUpdate=0,lastMachineTelemetryUpdate=0,hoveredIndustrialTarget=null;
let activeCooldownKeys=new Set(),cooldownNodeSource=null,fluidNetworkSnapshot={networks:[],deliveries:[],sourceDraws:[],connectorNetworks:{},consumerNetworks:{},totals:{producedLiters:0,deliveredLiters:0,storedLiters:0,overflowLiters:0}};
let buildingIndex=new Map(),buildingIndexSource=null,buildingIndexRevision=-1,buildingIndexLength=-1;
let playerMotion={x:S.player.x,z:S.player.y,y:0,velocityY:0,grounded:true,yaw:Number(S.player.yaw)||0,pitch:Number(S.player.pitch??-.12),path:[],moving:false,facing:0,onArrive:null};
const adventureKeys=new Set();
let mobileMoveVector={x:0,y:0},mobileMapMoveCooldown=0;
let mineHeld=false,mineCooldown=0,lookPointer=null,adventureHudClock=0,adventureTarget=null;
function resetMobileJoystick(){
 mobileMoveVector.x=0;mobileMoveVector.y=0;mobileMapMoveCooldown=0;
 const thumb=$("move-stick-thumb"),pad=$("mobile-joystick");
 if(thumb)thumb.style.transform="translate(-50%,-50%)";
 if(pad){pad.classList.remove("is-active");pad.dataset.moving="false";}
}
function clearAdventureInput(){adventureKeys.clear();mineHeld=false;resetMobileJoystick();playerMotion.moving=false;playerMotion.speed=0;}
const canvas=$("world-canvas"),world3d=createWorld3D(canvas,()=>S);
const toast=(message,type="")=>{const el=document.createElement("div");el.className="toast "+type;el.textContent=message;$("toast-stack").append(el);setTimeout(()=>el.remove(),2800)};
function log(message,type="info"){S.logs.unshift({message,type,time:S.seconds});S.logs=S.logs.slice(0,18);if(!E2E_MODE)renderEvents();dirty=true}
function markDirty(){dirty=true;if(!E2E_MODE)$("save-message").textContent="변경 사항 저장 대기"}
function markSceneDirty(){sceneRevision++;buildingIndexRevision=-1}
function markVisibilityDirty(){visibilityRevision++}
function rebuildCooldownIndex(){
 activeCooldownKeys.clear();
 const nodes=S.nodes||{};
 for(const key of Object.keys(nodes))if(Number(nodes[key]?.cooldown)>0)activeCooldownKeys.add(key);
 cooldownNodeSource=nodes;
}
function ensureCooldownIndex(){if(cooldownNodeSource!==S.nodes)rebuildCooldownIndex()}
function startNodeCooldown(x,y,node,seconds){
 ensureCooldownIndex();
 const key=surfaceKey(x,y),value=Math.max(0,Number(seconds)||0);
 node.cooldown=value;
 if(value>0)activeCooldownKeys.add(key);else activeCooldownKeys.delete(key);
}
function findNearbyDoriNode(x,y){
 const ownKey=surfaceKey(x,y),own=S.nodes?.[ownKey];
 if(own?.type==="meatTree")return {key:ownKey,x,y,node:own};
 let best=null,bestCooldown=Infinity;
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
  if(dx*dx+dy*dy>4)continue;
  const nx=x+dx,ny=y+dy;
  if(nx<0||ny<0||nx>=WORLD_W||ny>=WORLD_H)continue;
  const key=surfaceKey(nx,ny),node=S.nodes?.[key];
  if(node?.type!=="meatTree")continue;
  const cooldown=Math.max(0,Number(node.cooldown)||0);
  if(cooldown<bestCooldown){best={key,x:nx,y:ny,node};bestCooldown=cooldown;}
 }
 return best;
}
function advanceMeatTreeProductionInGame(nowSeconds=S.seconds){
 const result=advanceMeatTreeProduction(S.nodes,nowSeconds);
 if(result.count>0){
  S.stats.produced.doriMeat=(S.stats.produced.doriMeat||0)+result.count;
  markDirty();
 }
 return result;
}
function collectMeatDrop(dropId,collector="player"){
 const found=findMeatDropById(S.nodes,dropId);
 if(!found){if(collector==="player")toast("이미 수집했거나 사라진 돌이고기입니다.","warn");return false}
 if(collector==="player"){
  if(S.player.layer!=="surface"){toast("지상 공장으로 올라와 돌이고기를 수집하세요.","warn");return false}
  const px=Number(playerMotion.x??S.player.x),pz=Number(playerMotion.z??S.player.y);
  if(Math.hypot(found.drop.x-px,found.drop.z-pz)>MEAT_TREE_PICKUP_RADIUS){
   toast("돌이고기에 더 가까이 다가가 상호작용하세요.","warn");return false;
  }
 }
 const quantity=Math.max(1,Math.floor(Number(found.drop.qty)||1));
 const fromOwner="MEAT_TREE:"+found.treeKey;
 if(!canRecordCustodyTransfer(S.runtime,{itemID:"doriMeat",quantity,fromOwner,toOwner:"INVENTORY"}))return false;
 const runtimeBefore=structuredClone(S.runtime);
 if(!addItem("doriMeat",quantity,{quality:found.drop.quality,purity:found.drop.purity,synthetic:false,sourceStackIDs:found.drop.sourceStackIDs||[]},false,fromOwner))return false;
 const drop=removeMeatDrop(S.nodes,dropId);
 if(!drop){
  S.runtime=runtimeBefore;syncLegacyInventory(S);markDirty();return false;
 }
 if(collector==="player")S.stats.gathered.doriMeat=(S.stats.gathered.doriMeat||0)+quantity;
 log((collector==="player"?"돌이고기 수집":"자동 수확기 회수")+" · "+quantity+"개 · "+drop.id,"good");
 if(collector==="player"){
  toast("돌이고기 +"+quantity+" · 수집 완료");
  playTone(760,.12,"sine");
  questCheck();
 }
 markDirty();renderInventory();renderHud();drawWorld();
 return true;
}
function collectNearestMeatDrop(x,y,collector="player"){
 const nearest=findNearestMeatDrop(S.nodes,x,y,MEAT_TREE_PICKUP_RADIUS);
 return nearest?collectMeatDrop(nearest.drop.id,collector):false;
}
function renderMeatTreeStatus(target){
 const root=$("meat-tree-status");if(!root)return;
 const isAimedAtTree=S.player.layer==="surface"&&target?.kind==="resource"&&target?.type==="meatTree";
 if(!isAimedAtTree){root.hidden=true;root.classList.remove("is-ready");return;}
 const treeX=Math.floor(Number(target.x)),treeZ=Math.floor(Number(target.z));
 if(!Number.isFinite(treeX)||!Number.isFinite(treeZ)){root.hidden=true;return;}
 const tree=S.nodes?.[surfaceKey(treeX,treeZ)];
 if(tree?.type!=="meatTree"){root.hidden=true;return;}
 const groundY=S.industrialWorldEnabled?0:surfaceElevation(treeX,treeZ);
 const projected=world3d.projectWorldPoint(treeX*32,groundY+76,treeZ*32);
 if(!projected||!Number.isFinite(projected.x)||!Number.isFinite(projected.y)){root.hidden=true;return;}
 root.hidden=false;
 root.style.left=Math.round(projected.x)+"px";
 root.style.top=Math.round(projected.y)+"px";
 const drops=Array.isArray(tree.meatDrops)?tree.meatDrops.length:0;
 const nextAt=Math.max(0,Number(tree.nextMeatDropAt)||S.seconds+MEAT_TREE_DROP_INTERVAL_SECONDS);
 const remaining=Math.max(0,Math.ceil(nextAt-S.seconds));
 const productionInterval=Number(tree.meatDropCounter)>0?MEAT_TREE_DROP_INTERVAL_SECONDS:MEAT_TREE_INITIAL_DROP_DELAY_SECONDS;
 const progress=drops>=MEAT_TREE_DROP_CAPACITY?1:clamp(1-(nextAt-S.seconds)/productionInterval,0,1);
 $("meat-tree-status-count").textContent=drops+" / "+MEAT_TREE_DROP_CAPACITY+"개 바닥에 생성됨";
 $("meat-tree-status-next").textContent=drops>=MEAT_TREE_DROP_CAPACITY?"생산 한도 도달 · 수집하면 다시 생성 · 창고 "+fmt(itemCount("doriMeat"))+"개":"다음 생성까지 "+remaining+"초 · 창고 "+fmt(itemCount("doriMeat"))+"개";
 $("meat-tree-status-progress").style.width=Math.round(progress*100)+"%";
 root.classList.toggle("is-ready",drops>0);
}
function ensureBuildingIndex(){
 const buildings=S.buildings||[];
 if(buildingIndexSource===buildings&&buildingIndexRevision===sceneRevision&&buildingIndexLength===buildings.length)return;
 buildingIndex.clear();
 for(const b of buildings)buildingIndex.set(buildingIndexKey(b.x,b.y,Math.max(0,Math.floor(Number(b.floor)||0))),b);
 buildingIndexSource=buildings;buildingIndexRevision=sceneRevision;buildingIndexLength=buildings.length;
}
function playTone(freq=520,duration=.08,kind="sine"){if(!S.settings.sound)return;try{soundCtx??=new AudioContext();const osc=soundCtx.createOscillator(),gain=soundCtx.createGain();osc.type=kind;osc.frequency.value=freq;gain.gain.setValueAtTime(.035,soundCtx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,soundCtx.currentTime+duration);osc.connect(gain);gain.connect(soundCtx.destination);osc.start();osc.stop(soundCtx.currentTime+duration)}catch{}}
function setCloud(state,label){const el=$("cloud-state");el.className="cloud-state "+state;el.querySelector("span").textContent=label}
function itemCount(id){return Math.max(0,Number(S.inventory[id]||0))}
function captureItemTransaction(building=null){
 return {
  runtime:structuredClone(S.runtime),
  warehouseStorage:structuredClone(S.warehouseStorage||createWarehouseStorageState()),
  inventory:structuredClone(S.inventory||{}),
  meta:structuredClone(S.meta||{}),
  building:building?{
   input:structuredClone(building.input||{}),
   inputMeta:structuredClone(building.inputMeta||{}),
   inputStackIDs:structuredClone(building.inputStackIDs||{})
  }:null
 };
}
function restoreItemTransaction(snapshot,building=null){
 S.runtime=snapshot.runtime;
 S.warehouseStorage=snapshot.warehouseStorage;
 S.inventory=snapshot.inventory;
 S.meta=snapshot.meta;
 if(building&&snapshot.building){
  building.input=snapshot.building.input;
  building.inputMeta=snapshot.building.inputMeta;
  building.inputStackIDs=snapshot.building.inputStackIDs;
 }
 markDirty();
}
function withdrawWarehouseToInventory(warehouseID,itemID,qty,quiet=false,allowStack=null){
 const sourceOwner="WAREHOUSE:"+String(warehouseID);
 const moved=transferOwnershipAtomically({
  runtime:S.runtime,itemID,quantity:qty,fromOwner:sourceOwner,toOwner:"INVENTORY",
  reason:"WAREHOUSE_WITHDRAWAL",tick:S.tick,
  snapshot:()=>captureItemTransaction(),
  restore:before=>restoreItemTransaction(before),
  withdraw:()=>withdrawWarehouseItems(S,warehouseID,itemID,qty,allowStack?{allowStack}:{}),
  deposit:stack=>{
   addItemStack(S,stack.itemID,stack.quantity,{
    quality:stack.quality,purity:stack.purity,synthetic:stack.synthetic,
    packaging:stack.packaging||null,sourceStackIDs:stack.sourceStackIDs||[]
   });
   syncLegacyInventory(S);
   return true;
  }
 });
 if(!moved.ok){
  if(!quiet)toast(moved.reason==="INSUFFICIENT_STOCK"?"창고 재고가 부족합니다.": "창고 출고를 원자적으로 완료하지 못해 이동을 취소했습니다.","warn");
  return false;
 }
 if(!quiet)toast((RESOURCE[itemID]?.name||CATALOG_ITEMS[itemID]?.name||itemID)+" "+fmt(moved.transferred)+"개를 창고에서 회수했습니다.");
 markDirty();return {ok:true,withdrawn:moved.transferred,stacks:moved.stacks,transfer:moved};
}
function supplyWarehouseItemsForMachine(building,requirements){
 const deficits={};
 for(const [id,required] of Object.entries(requirements||{})){
  const missing=Math.max(0,Math.floor(Number(required)||0)-Math.max(0,Number(building.input?.[id])||0)-availableItemCount(S,id));
  if(missing>0)deficits[id]=missing;
 }
 const allWarehouseTotals=warehouseTotals(S);
 const shortages=Object.entries(deficits).filter(([id,qty])=>(allWarehouseTotals[id]||0)<qty);
 if(shortages.length)return {ok:false,shortages};
 const before=captureItemTransaction();
 for(const [id,needed] of Object.entries(deficits)){
  let remaining=needed;
  for(const warehouse of S.buildings.filter(row=>row&&["storage","warehouse"].includes(row.type))){
   if(remaining<=0)break;
   const warehouseID=String(warehouse.uid||warehouse.type);
   const available=warehouseItemCount(S,warehouseID,id);
   const amount=Math.min(remaining,available);
   if(amount<=0)continue;
   const moved=withdrawWarehouseToInventory(warehouseID,id,amount,true);
   if(!moved){restoreItemTransaction(before);return {ok:false,shortages:[{itemID:id,quantity:remaining}],reason:"WAREHOUSE_TRANSFER_FAILED"}}
   remaining-=amount;
  }
  if(remaining>0){restoreItemTransaction(before);return {ok:false,shortages:[{itemID:id,quantity:remaining}],reason:"WAREHOUSE_STOCK_CHANGED"}}
 }
 return {ok:true,items:Object.keys(deficits)};
}
function supplyFusionWarehouseInputs(){
 const audit=inspectFusionInputAvailability(S,VARIANTS);
 if(!audit.validManifest||!audit.ready)return {ok:false,reason:"INSUFFICIENT_QUALIFIED_STOCK",audit,moved:[]};
 const moved=[];
 for(const row of audit.rows){
  let remaining=Math.max(0,100-row.inventoryEligibleQuantity);
  if(remaining<=0)continue;
  const eligible=stack=>stack?.itemID===row.itemID&&Number(stack.quality)>=90&&Number(stack.purity)>=90&&stack.synthetic!==true;
  for(const warehouse of (S.buildings||[]).filter(building=>building&&["storage","warehouse"].includes(building.type))){
   if(remaining<=0)break;
   const warehouseID=String(warehouse.uid||warehouse.type);
   const available=listWarehouseStacks(S,warehouseID).filter(eligible).reduce((sum,stack)=>sum+Math.max(0,Math.floor(Number(stack.quantity)||0)),0);
   const amount=Math.min(remaining,available);
   if(amount<=0)continue;
   const result=withdrawWarehouseToInventory(warehouseID,row.itemID,amount,true,eligible);
   if(!result){return {ok:false,reason:"WAREHOUSE_QUALIFIED_TRANSFER_FAILED",audit,moved};}
   moved.push({warehouseID,itemID:row.itemID,quantity:amount});
   remaining-=amount;
  }
  if(remaining>0)return {ok:false,reason:"WAREHOUSE_QUALIFIED_STOCK_CHANGED",audit,moved};
 }
 return {ok:true,reason:null,audit,moved};
}
function recordCustody(itemID,quantity,fromOwner,toOwner,reason,meta={},sourceStackIDs=[]){
 return recordCustodyTransfer(S.runtime,{itemID,quantity,fromOwner,toOwner,reason,tick:S.tick,quality:meta?.quality,purity:meta?.purity,synthetic:!!meta?.synthetic,sourceStackIDs});
}
function addItem(id,qty,meta={},record=true,custodyFrom=null){
 const quantity=Math.floor(Number(qty));
 if((!RESOURCE[id]&&!CATALOG_ITEMS[id])||!Number.isSafeInteger(quantity)||quantity<=0)return false;
 const fromOwner=String(custodyFrom||(record?"WORLD":"SYSTEM")),toOwner="INVENTORY";
 if(!canRecordCustodyTransfer(S.runtime,{itemID:id,quantity,fromOwner,toOwner}))return false;
 const runtimeBefore=structuredClone(S.runtime);
 ensureItemStacks(S);addItemStack(S,id,quantity,meta);syncLegacyInventory(S);
 const event=recordCustody(id,quantity,fromOwner,toOwner,record?"RESOURCE_ACQUISITION":(custodyFrom?"OWNER_TRANSFER":"SYSTEM_CREDIT"),meta,meta?.sourceStackIDs||meta?.lineageStackIDs||[]);
 if(!event){S.runtime=runtimeBefore;syncLegacyInventory(S);return false}
 if(record)S.stats.produced[id]=(S.stats.produced[id]||0)+quantity;
 markDirty();return true;
}
function takeItemDetailed(id,qty,ownerID="direct-consume"){
 const requested=Math.floor(Number(qty)),destination=String(ownerID);
 if(!Number.isSafeInteger(requested)||requested<=0||availableItemCount(S,id)<requested)return null;
 if(!canRecordCustodyTransfer(S.runtime,{itemID:id,quantity:requested,fromOwner:"INVENTORY",toOwner:destination}))return null;
 const runtimeBefore=structuredClone(S.runtime);
 const reservation=reserveItemStacks(S,id,requested,destination);if(!reservation)return null;
 const removed=commitItemReservations(S,[reservation]);
 if(!removed){S.runtime=runtimeBefore;return null}
 const quantity=removed.reduce((sum,stack)=>sum+stack.quantity,0);
 if(quantity!==requested){S.runtime=runtimeBefore;syncLegacyInventory(S);return null}
 const quality=removed.reduce((sum,stack)=>sum+stack.quality*stack.quantity,0)/quantity;
 const purity=removed.reduce((sum,stack)=>sum+stack.purity*stack.quantity,0)/quantity;
 const synthetic=removed.some(stack=>stack.synthetic);
 const sourceStackIDs=removed.flatMap(stack=>[stack.runtimeID,...(Array.isArray(stack.sourceStackIDs)?stack.sourceStackIDs:[])]);
 const event=recordCustody(id,quantity,"INVENTORY",destination,"INVENTORY_TRANSFER_OR_CONSUMPTION",{quality,purity,synthetic},sourceStackIDs);
 if(!event){S.runtime=runtimeBefore;syncLegacyInventory(S);return null}
 syncLegacyInventory(S);markDirty();
 return {quantity,quality,purity,synthetic,sourceStackIDs};
}
function takeItem(id,qty){return !!takeItemDetailed(id,qty)}
function hasItems(items){return Object.entries(items||{}).every(([id,n])=>availableItemCount(S,id)>=n)}
function takeItems(items,ownerID="MULTI_ITEM_CONSUMPTION",custodyOwnerForItem=null,returnDetails=false){
 const requirements=Object.fromEntries(Object.entries(items||{}).map(([id,qty])=>[id,Math.floor(Number(qty))]).filter(([,qty])=>Number.isSafeInteger(qty)&&qty>0));
 if(!Object.keys(requirements).length)return returnDetails?{}:true;
 if(!hasItems(requirements))return false;
 const runtimeBefore=structuredClone(S.runtime);
 const reservations=reserveItemBatch(S,requirements,String(ownerID));if(!reservations)return false;
 const removed=commitItemReservations(S,reservations);
 if(!removed){S.runtime=runtimeBefore;return false}
 const grouped=new Map();
 for(const stack of removed){
  const row=grouped.get(stack.itemID)||{quantity:0,quality:0,purity:0,synthetic:false,stackIDs:[]};
  row.quantity+=stack.quantity;row.quality+=stack.quality*stack.quantity;row.purity+=stack.purity*stack.quantity;
  row.synthetic=row.synthetic||stack.synthetic;row.stackIDs.push(stack.runtimeID,...(Array.isArray(stack.sourceStackIDs)?stack.sourceStackIDs:[]));grouped.set(stack.itemID,row);
 }
 const details={},pending=[];
 for(const [id,row] of grouped){
  const meta={quality:row.quality/row.quantity,purity:row.purity/row.quantity,synthetic:row.synthetic};
  const destination=typeof custodyOwnerForItem==="function"?String(custodyOwnerForItem(id,row)||ownerID):String(ownerID);
  if(!canRecordCustodyTransfer(S.runtime,{itemID:id,quantity:row.quantity,fromOwner:"INVENTORY",toOwner:destination})){
   S.runtime=runtimeBefore;syncLegacyInventory(S);return false;
  }
  pending.push({id,row,meta,destination});
  details[id]={quantity:row.quantity,...meta,sourceStackIDs:[...new Set(row.stackIDs)]};
 }
 for(const entry of pending){
  const event=recordCustody(entry.id,entry.row.quantity,"INVENTORY",entry.destination,"BULK_INVENTORY_TRANSFER",entry.meta,entry.row.stackIDs);
  if(!event){S.runtime=runtimeBefore;syncLegacyInventory(S);return false}
 }
 syncLegacyInventory(S);markDirty();return returnDetails?details:true;
}
function buildingMoneyCost(b){const discounted=["storage","warehouse"].includes(b.id)&&S.skills?.unlockedSkillIDs?.includes("BUFFER_ENGINEER");return discounted?Math.max(0,Math.floor(b.cost*.95)):b.cost}
function canAfford(b){const hasMachineItem=!!b.catalogItemId&&availableItemCount(S,b.catalogItemId)>=1;const hasBuildMaterials=Object.keys(b.materials||{}).length>0&&hasItems(b.materials);return S.money>=buildingMoneyCost(b)&&(b.catalogItemId?hasMachineItem||hasBuildMaterials:hasItems(b.materials))}
function unlockOk(b){return !b.unlock||S.research.includes(b.unlock)}
function buildingDef(id){return BUILDINGS.find(b=>b.id===id)}
function buildingAt(x,y,floor=activeFactoryFloor()){ensureBuildingIndex();return buildingIndex.get(buildingIndexKey(x,y,floor))||null}
function tileNode(x,y){return S.nodes[x+","+y]||null}
function currentPower(deltaSeconds=0,commitBattery=false){
 const activeStage=S.fusionJob?FUSION_STAGES[S.fusionJob.stage]:null;
 return resolveFactoryPower({
  buildings:S.buildings,
  getDefinition:buildingDef,
  seconds:S.seconds,
  weather:weatherNow(),
  deltaSeconds,
  commitBattery,
  fusionStagePowerKW:activeStage?.power??null
 });
}
function powerRatioForBuilding(building,power){
 const snapshot=power||currentPower();
 return building&&snapshot.localRatios&&Object.prototype.hasOwnProperty.call(snapshot.localRatios,building.uid)?snapshot.localRatios[building.uid]:snapshot.ratio;
}
function weatherNow(){const day=Math.floor(S.seconds/86400);return ["Clear","Clear","Rain","Clear","Storm","Clear","Snow"][day%7]}
function revealAround(){if(S.player.layer==="mine")return;let changed=false;const radius=11*calculateSkillBonuses(S.skills).scannerRangeMultiplier,limit=radius*radius;for(let y=-Math.ceil(radius);y<=Math.ceil(radius);y++)for(let x=-Math.ceil(radius);x<=Math.ceil(radius);x++){if(x*x+y*y>limit)continue;const xx=S.player.x+x,yy=S.player.y+y;if(xx>=0&&yy>=0&&xx<WORLD_W&&yy<WORLD_H){const key=xx+","+yy;if(!S.seen[key]){S.seen[key]=true;changed=true}}}if(biomeAt(S.player.x,S.player.y)==="crystal")claimSkillPoint("EXPLORATION_CRYSTAL_CAVERN");if(changed)markVisibilityDirty()}
function getQuest(){return S.questIndex>=QUESTS.length?null:QUESTS[S.questIndex]}
function questCheck(){
 const q=getQuest();if(!q||S.victory)return;
 if(!q.check(S))return;
 S.money+=q.reward;S.questIndex=Math.min(QUESTS.length,S.questIndex+1);
 const oldChapter=Math.max(0,Number(S.chapter)||0);S.chapter=Math.max(oldChapter,q.chapter);
 for(let chapter=oldChapter+1;chapter<=Math.min(4,S.chapter);chapter++)claimSkillPoint("STORY_CHAPTER_"+chapter);
 const finalMission=S.questIndex>=QUESTS.length;
 log(finalMission?"INFINITE INDUSTRY MILESTONE COMPLETE":"임무 완료: "+q.title,"good");
 toast("임무 완료 · "+q.title+"  +"+fmt(q.reward)+" D");
 $("orbit-dialogue").textContent=q.orbit;playTone(720,.18,"triangle");markDirty();
 $("active-mission-hud")?.classList.remove("mission-hud-visible");
 if(finalMission){S.campaign.mainCampaignCompleted=true;S.victory=true;showModal("DORONIUM FACTORY · INFINITE INDUSTRY",' <div class="ending-visual">♾️</div><h3>인피니티 공장이 완성되었습니다.</h3><p>부지 확장부터 생산·전력·물류·포장·퓨전까지 모든 핵심 산업 목표를 달성했습니다. 이제 원하는 방식으로 공장을 계속 확장하세요.</p>',[{label:"공장 계속 운영",cls:"gold",action:closeModal}]);}
 renderMissions();renderHud();renderQuickObjectives();
 if(!finalMission)setTimeout(()=>notifyNewMission(getQuest()),650);
}
function changePanel(name){activePanel=name;document.querySelectorAll(".main-tab").forEach(b=>b.classList.toggle("active",b.dataset.panel===name));document.querySelectorAll(".panel-view").forEach(p=>p.classList.toggle("active",p.id==="panel-"+name));if(name==="inventory")renderInventory();if(name==="catalog")renderCatalog();if(name==="research")renderResearch();if(name==="mission")renderMissions();if(name==="factory")renderFactory()}
function renderHud(){const p=currentPower();$("hud-money").textContent=short(S.money)+" D";$("hud-doronium").textContent=short(VARIANTS.reduce((a,id)=>a+itemCount(id),0));$("hud-power").textContent=(p.used?Math.round(p.ratio*100):Math.round(p.gen))+"%";const currentMusicTier=resolveFactoryMusicTier(S.research);$("hud-tier").textContent="TIER "+currentMusicTier;factoryMusic.setTier(currentMusicTier);$("build-count").textContent=S.buildings.length+" / "+BUILDING_LIMIT;$("active-machines").textContent="가동 기계 "+S.buildings.filter(b=>b.status==="RUNNING").length;$("world-population").textContent=(S.industrial?.ownedPlots?.filter(key=>key.startsWith("0:")).length||0)+" / 64 부지";$("system-state").textContent=p.ratio<.999?"전력 부족":S.victory?"인피니티 공장 완성":"시스템 정상";$("sim-speed").textContent="시뮬레이션 "+S.simSpeed+"×";$("pause-sim").textContent=S.paused?"▶ 재개":"Ⅱ 일시정지";$("speed-sim").textContent="속도 "+S.simSpeed+"×";const day=Math.floor(S.seconds/86400)+1,sec=S.seconds%86400,h=Math.floor(sec/3600),m=Math.floor(sec%3600/60);$("world-clock-text").textContent="DAY "+String(day).padStart(2,"0")+" · "+String(h).padStart(2,"0")+":"+String(m).padStart(2,"0");$("day-icon").textContent=h>=6&&h<18?"☀":"☾";$("weather-label").textContent=({Clear:"맑음",Rain:"비",Storm:"폭풍",Snow:"눈",Heat:"폭염"})[weatherNow()]||"맑음";$("world-coordinate").textContent="산업 공장 · 8 × 8 부지";$("region-title").innerHTML="외벽 시작 공장 <span>INDUSTRIAL ESTATE</span>";
 document.querySelectorAll("[data-view-mode]").forEach(b=>b.classList.toggle("active",b.dataset.viewMode===S.player.viewMode));document.querySelectorAll("[data-tool]").forEach(b=>b.classList.toggle("active",b.dataset.tool===S.activeTool));if($("equipped-tool-label"))$("equipped-tool-label").textContent=S.activeTool==="axe"?"도끼 장착":"곡괭이 장착";
}
function hasBlueprintTechnician(){return S.skills?.unlockedSkillIDs?.includes("BLUEPRINT_TECHNICIAN")===true}
function renderBlueprintManager(){
 const root=$("blueprint-manager");if(!root)return;
 S.blueprints??=[];
 const enabled=hasBlueprintTechnician();
 const selected=root.querySelector("#blueprint-select")?.value||S.selectedBlueprintID||S.blueprints[0]?.id||"";
 const options=S.blueprints.map(row=>'<option value="'+String(row.id).replace(/"/g,"&quot;")+'" '+(row.id===selected?"selected":"")+'>'+String(row.name||row.id).replace(/[&<>"']/g,"")+' · '+fmt(row.buildingCount||row.entries?.length||0)+'개</option>').join("");
 root.innerHTML='<div class="blueprint-manager-heading"><div><strong>공장 설계도</strong><small>'+S.blueprints.length+' / '+BLUEPRINT_MAX_COUNT+' 저장 · '+(enabled?"기술 해금 완료":"Blueprint Technician 스킬 필요")+'</small></div><span class="blueprint-manager-badge">BLUEPRINT</span></div><div class="blueprint-manager-controls"><input id="blueprint-name" type="text" maxlength="48" placeholder="설계도 이름" aria-label="설계도 이름"><button id="blueprint-save" type="button" '+(!enabled||S.buildings.filter(row=>Number(row.floor||0)===activeFactoryFloor()).length===0||S.blueprints.length>=BLUEPRINT_MAX_COUNT?"disabled":"")+'>현재 층 저장</button></div><div class="blueprint-manager-controls"><select id="blueprint-select" aria-label="저장된 설계도" '+(!enabled||!S.blueprints.length?"disabled":"")+'>'+ (options||'<option value="">저장된 설계도 없음</option>') +'</select><button id="blueprint-place" type="button" '+(!enabled||!selected?"disabled":"")+'>엔지니어 근처에 배치</button></div><small class="blueprint-manager-help">'+(enabled?"현재 층의 설비 상대 좌표와 방향·레시피 설정을 저장합니다. 배치 전 전체 부지와 자원 조건을 검사하며 실패하면 모든 비용을 되돌립니다.":"연구 센터에서 물류 전문화 3단계 Blueprint Technician을 해금하면 사용할 수 있습니다.")+'</small>';
 root.querySelector("#blueprint-save")?.addEventListener("click",saveCurrentFactoryBlueprint);
 root.querySelector("#blueprint-place")?.addEventListener("click",placeSelectedFactoryBlueprint);
 root.querySelector("#blueprint-select")?.addEventListener("change",event=>{S.selectedBlueprintID=event.target.value;markDirty()});
}
function saveCurrentFactoryBlueprint(){
 if(!hasBlueprintTechnician()){toast("Blueprint Technician 스킬을 먼저 해금하세요.","warn");return false}
 S.blueprints??=[];
 if(S.blueprints.length>=BLUEPRINT_MAX_COUNT){toast("설계도 저장 한도 "+BLUEPRINT_MAX_COUNT+"개에 도달했습니다.","warn");return false}
 const id="BP-"+String(S.tick)+"-"+String(S.blueprints.length+1);
 const name=$("blueprint-name")?.value?.trim()||("공장 설계도 "+(S.blueprints.length+1));
 const result=captureFactoryBlueprint({id,name,tick:S.tick,floor:activeFactoryFloor(),buildings:S.buildings});
 if(!result.ok){toast(result.reason==="NO_BUILDINGS_ON_SELECTED_FLOOR"?"현재 층에 저장할 설비가 없습니다.":"설계도를 생성하지 못했습니다. "+result.reason,"warn");return false}
 S.blueprints.push(result.blueprint);S.selectedBlueprintID=result.blueprint.id;
 markDirty();renderBlueprintManager();
 toast("설계도 저장 완료 · "+result.blueprint.name+" · "+result.blueprint.buildingCount+"개 설비");
 return true;
}
function placeSelectedFactoryBlueprint(){
 if(!hasBlueprintTechnician()){toast("Blueprint Technician 스킬을 먼저 해금하세요.","warn");return false}
 const blueprint=S.blueprints?.find(row=>row.id===($("blueprint-select")?.value||S.selectedBlueprintID));
 if(!blueprint){toast("배치할 설계도를 선택하세요.","warn");return false}
 const validation=validateFactoryBlueprint(blueprint);
 if(!validation.valid){toast("설계도 버전 또는 데이터가 올바르지 않습니다. 원본은 보존했습니다.","warn");return false}
 const floor=activeFactoryFloor(),originX=Math.floor(Number(S.player.x)||0)+2,originY=Math.floor(Number(S.player.y)||0)+2;
 const plan=planFactoryBlueprintPlacement({
  blueprint,originX,originY,floor,existingBuildings:S.buildings,maxBuildings:BUILDING_LIMIT,
  bounds:{minX:0,minY:0,maxX:WORLD_W-1,maxY:WORLD_H-1},
  canPlaceCell:(entry,point)=>canBuildOnIndustrialPlot(S.industrial,point.x,point.y,point.floor)&&!buildingAt(point.x,point.y,point.floor)
 });
 if(!plan.ok){toast("설계도를 배치할 수 없습니다. "+(plan.errors||[]).slice(0,3).join(" · "),"warn");return false}
 const before=structuredClone(S),previousSelectedBuild=selectedBuild,previousSelectedBuilding=selectedBuilding;
 const placed=[];
 for(const item of plan.placements){
  const countBefore=S.buildings.length;
  if(!placeBuilding(item.type,item.x,item.y)){
   restoreFullGameState(before);selectedBuild=previousSelectedBuild;selectedBuilding=previousSelectedBuilding;
   toast("설계도 배치가 중단되어 재료·자금·건설 내역을 모두 되돌렸습니다.","warn");
   return false;
  }
  const building=S.buildings.slice(countBefore).find(row=>row.type===item.type&&row.x===item.x&&row.y===item.y&&Number(row.floor||0)===item.floor);
  if(!building){
   restoreFullGameState(before);selectedBuild=previousSelectedBuild;selectedBuilding=previousSelectedBuilding;
   toast("설계도 생성물 검증에 실패해 전체 배치를 취소했습니다.","warn");return false;
  }
  building.dir=item.dir;
  for(const [key,value] of Object.entries(item.settings||{}))building[key]=value;
  placed.push(building.uid);
 }
 selectedBuild=null;selectedBuilding=placed.at(-1)||null;
 markDirty();markSceneDirty();renderBuildList();renderFactory();drawWorld();
 toast("설계도 배치 완료 · "+placed.length+"개 설비 · 부지와 자원 검증 통과");
 return true;
}
function renderBuildList(){const list=BUILDINGS.filter(b=>!["minerIron","minerCopper","minerCoal"].includes(b.id)&&(activeCategory==="all"||b.cat===activeCategory));$("build-list").innerHTML=list.map(b=>{const locked=!unlockOk(b),afford=canAfford(b);const material=b.catalogItemId?'<span class="build-cost-item">'+renderIndustrialItemIcon(b.catalogItemId,22)+'<small>'+(itemCount(b.catalogItemId)>0?"보유 "+fmt(itemCount(b.catalogItemId)):"설비 아이템 제작 필요")+'</small></span>':Object.entries(b.materials||{}).map(([id,n])=>'<span class="build-cost-item">'+renderIndustrialItemIcon(id,20)+'<small>×'+fmt(n)+'</small></span>').join("");return '<button class="build-card '+(selectedBuild===b.id?"selected ":"")+(locked?"locked":"")+'" data-build="'+b.id+'"><div class="build-top"><span class="build-icon">'+renderIndustrialItemIcon(b.catalogItemId||("machine_"+b.id),36)+'</span><div style="min-width:0"><div class="build-name">'+b.name+'</div><div class="build-kind">'+({resource:"자원 생산",power:"전력 시설",process:"가공 설비",logistics:"물류 시설",advanced:"첨단 산업"})[b.cat]+'</div></div></div><div class="build-cost"><b>'+fmt(buildingMoneyCost(b))+' D</b><em>'+material+'</em></div>'+(locked?'<span class="build-lock-label">🔒 연구 필요</span>':"")+'</button>'}).join("");renderBlueprintManager();renderBuildInspector()}
function renderBuildInspector(){
 const b=buildingDef(selectedBuild),el=$("build-inspector");
 $("build-mode-dot").classList.toggle("build",!!b);
 $("build-mode-text").textContent=b?"건설 모드 · "+b.name+" / 설치할 타일을 클릭":"선택 모드 · 시설을 선택하거나 자원을 채집하세요";
 if(!b){el.innerHTML='<div class="inspector-empty"><span>⌖</span><strong>건설 설비를 선택하세요</strong><p>시설을 선택하면 비용과 기능을 확인할 수 있습니다.</p></div>';return}
 const materialCost=Object.entries(b.materials||{}).map(([id,n])=>'<span><i class="buffer-item-art">'+renderIndustrialItemIcon(id,22)+'</i> '+fmt(n)+" "+(RESOURCE[id]?.name||id)+"</span>").join("");
 const itemCost=b.catalogItemId?'<span><i class="buffer-item-art">'+renderIndustrialItemIcon(b.catalogItemId,22)+'</i> '+(RESOURCE[b.catalogItemId]?.name||b.catalogItemId)+' × 1</span>':"";
 const cost='<span>'+fmt(buildingMoneyCost(b))+' D</span>'+itemCost+materialCost;
  el.innerHTML='<div class="inspector-title"><span class="build-icon">'+renderIndustrialItemIcon(b.catalogItemId||("machine_"+b.id),40)+'</span><div><strong>'+b.name+'</strong><small>'+b.desc+'</small></div></div><p class="inspector-desc">'+b.desc+'</p><div class="cost-line">'+cost+'</div><div class="inspector-actions"><button class="action-button" id="place-mode" '+(!canAfford(b)||!unlockOk(b)?"disabled":"")+'>설치할 위치 선택</button><button class="action-button secondary" id="cancel-build">취소</button></div>';
 $("place-mode").onclick=()=>{if(!canAfford(b)||!unlockOk(b)){toast("연구 또는 자원이 부족합니다.","warn");return}selectedBuild=b.id;renderBuildList();toast("월드에서 설치할 위치를 클릭하세요.")};
 $("cancel-build").onclick=()=>{selectedBuild=null;renderBuildList();drawWorld()};
}
function renderDeliveryContracts(){
 const root=$("delivery-contract-list");if(!root)return;
 const prior=new Map([...root.querySelectorAll("[data-delivery-contract-card]")].map(card=>[card.dataset.deliveryContractCard,{
  routeId:card.querySelector("[data-delivery-route]")?.value||"standard",
  insured:card.querySelector("[data-delivery-insurance]")?.checked===true
 }]));
 root.innerHTML=DELIVERY_CONTRACTS.map(contract=>{
  const shipmentState=deliveryContractStatus(S,contract.id,S.tick),shipment=shipmentState.shipment;
  const route=DELIVERY_ROUTES.find(item=>item.id===shipment?.routeId)||DELIVERY_ROUTES.find(item=>item.id==="standard");
  const inTransit=shipmentState.status==="IN_TRANSIT",arrivalPending=shipmentState.status==="ARRIVAL_PENDING";
  const done=["DELIVERED","LOST","INSURED_LOSS"].includes(shipmentState.status);
  const delivered=shipmentState.status==="DELIVERED",insuredLoss=shipmentState.status==="INSURED_LOSS",lost=shipmentState.status==="LOST";
  const enough=Object.entries(contract.requirements).every(([id,quantity])=>availableItemCount(S,id)>=quantity);
  const items=Object.entries(contract.requirements).map(([id,quantity])=>{
   const available=availableItemCount(S,id),label=RESOURCE[id]?.name||id;
   return '<span>'+label+' '+fmt(quantity)+'개 <small>('+fmt(available)+'개 사용 가능)</small></span>';
  }).join("");
  const selected=prior.get(contract.id)||{};
  const selectedRoute=DELIVERY_ROUTES.some(item=>item.id===selected.routeId)?selected.routeId:"standard";
  const routeChoice=DELIVERY_ROUTES.find(item=>item.id===selectedRoute)||DELIVERY_ROUTES[1];
  const insurancePremium=deliveryInsurancePremium(contract.id);
  const insured=selected.insured===true&&routeChoice.riskChance>0;
  const sufficientFunds=!insured||S.money>=insurancePremium;
  const controlsDisabled=done||inTransit||arrivalPending;
  const routeOptions=DELIVERY_ROUTES.map(item=>{
   const seconds=Math.ceil(contract.transitTicks*item.transitMultiplier*STEP);
   const optionLabel=item.title+" · "+seconds+"초 · 사고 "+Math.round(item.riskChance*100)+"%";
   return '<option value="'+item.id+'" '+(item.id===selectedRoute?"selected":"")+'>'+optionLabel+'</option>';
  }).join("");
  const routeControls=controlsDisabled
   ?'<div class="delivery-shipment-policy">'+(route?.title||"운송")+' · 사고 '+Math.round(Number(shipment?.riskChance??route?.riskChance??0)*100)+'%'+(shipment?.insured?" · 화물 보험 가입":"")+'</div>'
   :'<div class="delivery-route-controls"><label>운송 경로<select data-delivery-route aria-label="'+contract.title+' 운송 경로">'+routeOptions+'</select></label><label class="delivery-insurance-option"><span><input type="checkbox" data-delivery-insurance '+(insured?"checked ":"")+(routeChoice.riskChance===0?"disabled ":"")+'> 분실 보험</span><small>'+(routeChoice.riskChance===0?"안전 경로는 보험이 필요 없습니다.":"화물 원가 보상 · 보험료 "+fmt(insurancePremium)+" D")+'</small></label><small class="delivery-insurance-note">보험료는 출하 때 차감됩니다. 사고 시 계약 보상 대신 화물 기준액을 한 번 지급합니다.</small></div>';
  const label=delivered?"배송 완료":insuredLoss?"사고 · 보험 보상":lost?"사고 · 화물 손실":arrivalPending?"도착 처리 중":inTransit?"운송 중 · "+Math.ceil(shipmentState.remainingTicks*STEP)+"초":"포장 · 출하";
  const detail=delivered?"수령 보상 "+fmt(contract.reward)+" D":insuredLoss?"화물 손실 · 보험금 "+fmt(shipment?.insurancePayout||contract.cargoValue)+" D":lost?"운송 사고로 화물을 잃었습니다.":arrivalPending?"도착을 정산하고 있습니다.":inTransit?(route?.title||"운송")+" · 도착까지 약 "+Math.ceil(shipmentState.remainingTicks*STEP)+"초":contract.description;
  const progress=inTransit||arrivalPending?'<div class="delivery-progress"><i style="width:'+shipmentState.progress+'%"></i></div>':"";
  const disabled=done||inTransit||arrivalPending||!enough||!sufficientFunds;
  const rewardLine=insuredLoss?'<div class="mission-reward">보험 보상 · '+fmt(shipment?.insurancePayout||contract.cargoValue)+' D · 배송 보상 없음</div>':'<div class="mission-reward">배송 보상 · '+fmt(contract.reward)+' D</div>';
  return '<article class="mission-card delivery-contract-card '+(delivered?"completed":"")+'" data-delivery-contract-card="'+contract.id+'"><div class="mission-head"><strong>'+contract.title+'</strong><span>'+label+'</span></div><p>'+detail+'</p><div class="delivery-contract-items">'+items+'</div>'+routeControls+rewardLine+progress+'<button class="action-button '+(done||inTransit||arrivalPending?"secondary":"gold-button")+'" type="button" data-delivery-contract="'+contract.id+'" '+(disabled?"disabled":"")+'>'+(done?label:inTransit||arrivalPending?label:insured?"출하 · 보험료 "+fmt(insurancePremium)+" D":"포장 · 출하")+'</button>'+(insured&&!sufficientFunds?'<small class="delivery-funds-warning">보험료가 부족합니다.</small>':"")+'</article>';
 }).join("");
}
function startDeliveryContract(contractId,routeId="standard",insured=false){
 const contractDefinition=DELIVERY_CONTRACTS.find(row=>row.id===contractId);
 const result=startDeliveryShipment(S,contractId,{
  hasItems:requirements=>Object.entries(requirements).every(([id,quantity])=>availableItemCount(S,id)>=quantity),
  takeItems:(requirements,claimId)=>takeItems(requirements,claimId,
   itemID=>Object.prototype.hasOwnProperty.call(contractDefinition?.cargo||{},itemID)?"SHIPMENT:"+claimId:"DELIVERY_PACKAGING:"+claimId,true),
  tick:S.tick,routeId,insured
 });
 if(!result.ok){
  const message=result.reason==="INSUFFICIENT_ITEMS"?"포장에 필요한 화물이나 목재가 부족합니다.":result.reason==="INSUFFICIENT_FUNDS"?"보험료가 부족합니다.":result.reason==="ALREADY_DISPATCHED"?"이미 출하했거나 배송을 완료한 계약입니다.":result.reason==="UNKNOWN_ROUTE"?"운송 경로를 확인해 주세요.":"출하 스택을 예약하지 못했습니다. 물류 예약을 확인해 주세요.";
  toast(message,"warn");return result;
 }
 const contract=DELIVERY_CONTRACTS.find(row=>row.id===contractId),route=DELIVERY_ROUTES.find(row=>row.id===result.shipment.routeId);
 log("계약 출하 · "+(contract?.title||contractId)+" · "+(route?.title||"운송")+(result.shipment.insured?" · 보험료 "+fmt(result.shipment.insurancePremium)+" D":""));
 toast("포장 완료 · 화물이 배송 중입니다.");
 markDirty();renderAll();return result;
}
function renderInventory(){
 const items=Object.entries(S.inventory).filter(([id,n])=>n>0&&(RESOURCE[id]||CATALOG_ITEMS[id])&&!["treeNutrition","treeGrowthAccelerator","treePermanentGrowthCatalyst"].includes(id)).sort((a,b)=>((RESOURCE[a[0]]||CATALOG_ITEMS[a[0]])?.kind||"").localeCompare(((RESOURCE[b[0]]||CATALOG_ITEMS[b[0]])?.kind||"")));
 const kinds=items.length;$("inventory-slots").textContent=kinds+" 종류";
 $("inventory-summary").innerHTML='<div><small>아이템 종류</small><strong>'+kinds+'</strong></div><div><small>총 보유 수량</small><strong>'+short(items.reduce((a,[,n])=>a+n,0))+'</strong></div><div><small>특수 결정</small><strong>'+short(VARIANTS.reduce((a,id)=>a+itemCount(id),0))+'</strong></div>';
 $("inventory-grid").innerHTML=items.map(([id,n])=>{const item=RESOURCE[id]||CATALOG_ITEMS[id]||{name:id},available=availableItemCount(S,id);return '<div class="inventory-item"><span class="res-icon">'+renderIndustrialItemIcon(id,36)+'</span><div><strong>'+item.name+'</strong><small>Q '+Math.round(quality(S,id))+' · P '+Math.round(purity(S,id))+(synthetic(S,id)?" · 합성":" · 비합성")+' · 사용 가능 '+fmt(available)+' · 예약 '+fmt(Math.max(0,n-available))+'</small></div><b>'+fmt(n)+'</b><button type="button" class="inventory-pack-button" data-cargo-pack="'+id+'" '+(available>0?'':'disabled')+'>상자 포장</button></div>'}).join("")||'<div class="inspector-empty">창고가 비어 있습니다.</div>';
 $("crystal-codex").innerHTML=VARIANTS.map(id=>'<button class="crystal-codex-card" data-crystal="'+id+'"><span>'+renderIndustrialItemIcon(id,36)+'</span><strong>'+RESOURCE[id].name+'</strong><small>'+(itemCount(id)>0?"보유 "+fmt(itemCount(id)):"도감 미발견")+'</small></button>').join("")+'<button class="crystal-codex-card infinity-card" data-crystal="infinity"><span>💠</span><strong>인피니티 도로늄</strong><small>'+(itemCount("infinity")>0?"보유 "+fmt(itemCount("infinity")):"최종 결정")+'</small></button>';
 const sel=$("sell-resource");const old=sel.value;sel.innerHTML=items.filter(([id])=>id!=="infinity").map(([id,n])=>{const item=RESOURCE[id]||CATALOG_ITEMS[id];return '<option value="'+id+'">'+renderIndustrialItemIcon(id,36)+" "+(item?.name||id)+" ("+fmt(n)+")</option>"}).join("");if(items.some(([id])=>id===old))sel.value=old;updateMarketEstimate();renderDeliveryContracts();
}

function updateMarketEstimate(){const id=$("sell-resource").value,n=Math.max(0,Math.floor(Number($("sell-amount").value)||0)),item=RESOURCE[id]||CATALOG_ITEMS[id];$("market-estimate").textContent="투입 시 예상 수익 "+fmt(n*Math.max(0,Math.floor(Number(item?.price)||0)))+" D · 투입 전까지 판매되지 않습니다."}

function renderFactory(){
 const p=currentPower(),built=S.buildings.length;
 const activeFluidNetworks=fluidNetworkSnapshot.networks.filter(network=>["RUNNING","STORED","FLOWING"].includes(network.status)).length;
 const lines=[["⚡","전력 생산",fmt(p.gen)+" kW"],["ϟ","전력 요구",fmt(p.totalUsed||p.used)+" kW"],["💧","유체 네트워크",activeFluidNetworks+"개 · "+Number(fluidNetworkSnapshot.totals.deliveredLiters||0).toFixed(1)+" L 이송"],["🏭","설비 수",built+" 개"],["💎","도로늄 생산",fmt(S.stats.produced.doronium_normal||0)+" 개"]];
 $("operation-cards").innerHTML=lines.map(x=>'<div class="operation-card"><small>'+x[0]+" "+x[1]+'</small><strong>'+x[2]+'</strong><em>실시간 운영 지표</em></div>').join("");
 renderMachineDetails();renderEvents();renderFactoryOverview();
}

function factoryOverviewText(value){
 return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function focusFactoryBuilding(uid){
 const building=S.buildings.find(row=>String(row.uid)===String(uid));
 if(!building)return false;
 selectedBuilding=building.uid;selectedBuild=null;
 renderMachineDetails();world3d.center(building.x,building.y);drawWorld();
 toast((buildingDef(building.type)?.name||building.type)+" 위치로 이동했습니다.");
 return true;
}
function renderFactoryOverview(){
 const root=$("factory-overview");if(!root)return;
 const power=currentPower(),report=analyzeFactoryOverview({
  buildings:S.buildings,getDefinition:buildingDef,getRecipe:recipeFor,isBeltType,
  directions:DIRS,powerSnapshot:power,fluidSnapshot:fluidNetworkSnapshot,
  seconds:S.seconds,inventory:S.inventory||{},mergerQueueCapacity:MERGER_QUEUE_CAPACITY
 });
 lastFactoryOverview=report;
 const summary=report.summary,issueUIDs=new Set(report.bottlenecks.map(issue=>issue.uid));
 const categoryFilter=node=>factoryOverviewFilter==="all"||
  (factoryOverviewFilter==="production"&&node.isMachine)||
  (factoryOverviewFilter==="logistics"&&(node.isBelt||node.category==="logistics"))||
  (factoryOverviewFilter==="power"&&node.category==="power");
 const visibleNodes=report.nodes.filter(node=>categoryFilter(node)&&(!factoryOverviewIssuesOnly||issueUIDs.has(node.uid)));
 const visibleUIDs=new Set(visibleNodes.map(node=>node.uid));
 const visibleEdges=report.edges.filter(edge=>visibleUIDs.has(edge.from)&&visibleUIDs.has(edge.to));
 const quality=summary.averageQuality===null?"기록 대기":summary.averageQuality.toFixed(1);
 const purity=summary.averagePurity===null?"기록 대기":summary.averagePurity.toFixed(1);
 const kpis=[
  ["⚡","총 발전량",fmt(summary.totalGenerationKW)+" kW","발전기 합산"],
  ["ϟ","총 소비량",fmt(summary.totalConsumptionKW)+" kW","설비 요구량"],
  ["↗","예비 전력",(summary.reservePowerKW>=0?"+":"")+fmt(summary.reservePowerKW)+" kW",summary.reservePowerKW>=0?"사용 가능 여유":"전력 부하 초과"],
  ["◉","가동 설비",summary.runningMachineCount+" / "+summary.machineCount,Math.round(summary.activeMachinePercent)+"% 가동률"],
  ["▰","최근 60초 생산",fmt(summary.producedLastMinute)+" 개","완료 출력 기준"],
  ["◇","평균 품질 / 순도",quality+" / "+purity,"완료 생산 이력 기준"]
 ];
 $("factory-live-kpis").innerHTML=kpis.map(item=>'<article class="factory-kpi"><div class="factory-kpi-label"><span>'+item[0]+'</span>'+item[1]+'</div><strong>'+item[2]+'</strong><small>'+item[3]+'</small></article>').join("");
 $("factory-system-strip").innerHTML=[
  ["설비",summary.buildingCount+"개"],["연결 포트",summary.connectedFactoryLinks+"개"],["막힘",summary.blockedLinks+"개"],
  ["전력망",summary.connectedPowerNetworks+"개"],["유체망",summary.fluidNetworkCount+"개"],
  ["유체 이송",Number(summary.fluidDeliveredLiters||0).toFixed(1)+" L"],["보유 자원",summary.warehouseItemTypes+"종 · "+fmt(summary.warehouseItemCount)+"개"],
  ["오염 페널티",Number(summary.pollutionPenalty||0).toFixed(1)]
 ].map(item=>'<span class="factory-system-chip"><small>'+item[0]+'</small><b>'+item[1]+'</b></span>').join("");
 const filterLabels=[["all","전체"],["production","생산"],["logistics","물류"],["power","전력"]];
 $("factory-overview-filters").innerHTML=filterLabels.map(([id,label])=>'<button type="button" class="factory-filter-chip '+(factoryOverviewFilter===id?"active":"")+'" data-factory-filter="'+id+'">'+label+'</button>').join("")+
  '<button type="button" class="factory-filter-chip factory-issues-filter '+(factoryOverviewIssuesOnly?"active":"")+'" data-factory-issues-only="true">⚠ 문제만 보기</button>';
 if(!visibleNodes.length){
  $("factory-topology-map").innerHTML='<div class="factory-map-empty"><span>⌖</span><strong>'+(S.buildings.length?"현재 필터에 해당하는 설비가 없습니다.":"아직 설치된 공장이 없습니다.")+'</strong><p>건설 메뉴에서 채굴·가공·전력·컨베이어·창고를 설치하면 실제 연결 구조가 여기에 표시됩니다.</p></div>';
 }else{
  const minX=Math.min(...visibleNodes.map(node=>node.x)),maxX=Math.max(...visibleNodes.map(node=>node.x));
  const minY=Math.min(...visibleNodes.map(node=>node.y)),maxY=Math.max(...visibleNodes.map(node=>node.y));
  const spanX=maxX-minX+1,spanY=maxY-minY+1,cell=58,pad=44;
  const width=Math.max(520,spanX*cell+pad*2),height=Math.max(270,spanY*cell+pad*2);
  const pos=new Map(visibleNodes.map(node=>[node.uid,{x:pad+(node.x-minX)*cell+cell/2,y:pad+(node.y-minY)*cell+cell/2}]));
  const edgeMarkup=visibleEdges.map(edge=>{
   const a=pos.get(edge.from),b=pos.get(edge.to);if(!a||!b)return "";
   return '<line class="factory-map-edge '+edge.state+'" x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'"><title>'+factoryOverviewText(edge.itemID||"연결")+" · "+edge.quantity+"개"+(edge.blocked?" · 하류 정체":"")+'</title></line>';
  }).join("");
  const nodeMarkup=visibleNodes.map(node=>{
   const p=pos.get(node.uid),w=48,h=42;
   return '<g class="factory-map-node '+node.group+'" data-focus-factory-building="'+factoryOverviewText(node.uid)+'" role="button" tabindex="0" aria-label="기계 선택: '+factoryOverviewText(node.name)+'" transform="translate('+(p.x-w/2)+','+(p.y-h/2)+')"><title>'+factoryOverviewText(node.name)+' · '+factoryOverviewText(node.statusLabel)+' · '+node.x+','+node.y+'</title><rect width="'+w+'" height="'+h+'" rx="9"></rect><text class="factory-map-icon" x="'+(w/2)+'" y="17">'+factoryOverviewText(node.icon)+'</text><text class="factory-map-label" x="'+(w/2)+'" y="34">'+factoryOverviewText(node.name.length>7?node.name.slice(0,6)+"…":node.name)+'</text><circle class="factory-map-state-dot" cx="'+(w-5)+'" cy="5" r="4"></circle></g>';
  }).join("");
  $("factory-topology-map").innerHTML='<div class="factory-map-scroll"><svg class="factory-map-svg" role="img" aria-label="실제 설치 시설과 인접 물류 연결 지도" viewBox="0 0 '+width+' '+height+'" style="min-width:'+width+'px"><defs><pattern id="factory-map-grid" width="'+cell+'" height="'+cell+'" patternUnits="userSpaceOnUse"><path d="M '+cell+' 0 L 0 0 0 '+cell+'" fill="none" stroke="#9fb6c8" stroke-opacity=".10" stroke-width="1"/></pattern></defs><rect width="100%" height="100%" fill="url(#factory-map-grid)"></rect>'+edgeMarkup+nodeMarkup+'</svg></div>';
 }
 const issues=report.bottlenecks.slice(0,3);
 $("factory-bottlenecks").innerHTML=issues.length?issues.map((issue,index)=>'<button type="button" class="factory-bottleneck '+(issue.severity>=90?"critical":"warning")+'" data-focus-factory-building="'+factoryOverviewText(issue.uid)+'"><span class="factory-bottleneck-rank">'+(index+1)+'</span><span class="factory-bottleneck-copy"><strong>'+factoryOverviewText(issue.name)+' · '+factoryOverviewText(issue.code)+'</strong><small>'+factoryOverviewText(issue.reason)+'</small></span><span class="factory-bottleneck-arrow">↗</span></button>').join(""):'<div class="factory-clear-state"><span>✓</span><strong>현재 감지된 주요 병목이 없습니다.</strong><small>실제 생산 이력과 설비 상태를 기준으로 갱신됩니다.</small></div>';
 const listNodes=visibleNodes.slice().sort((a,b)=>{
  const rank={fault:0,blocked:1,power:2,starved:3,warning:4,running:5,idle:6};
  return (rank[a.group]??7)-(rank[b.group]??7)||a.name.localeCompare(b.name);
 });
 $("factory-alert-count").textContent=summary.bottleneckCount+"건";$("factory-list-count").textContent=listNodes.length+"개";
 $("factory-machine-list").innerHTML=listNodes.length?listNodes.map(node=>{
  const throughput=node.isMachine?fmt(node.producedLastMinute)+"개/분":"출력 "+fmt(node.outputQty)+"개";
  const powerLabel="전력 "+Math.round(node.powerRatio*100)+"%";
  return '<button type="button" class="factory-machine-row '+node.group+(String(selectedBuilding)===node.uid?" selected":"")+'" data-focus-factory-building="'+factoryOverviewText(node.uid)+'"><span class="factory-machine-icon">'+factoryOverviewText(node.icon)+'</span><span class="factory-machine-copy"><strong>'+factoryOverviewText(node.name)+'</strong><small>X '+node.x+' · Z '+node.y+' · '+factoryOverviewText(node.recipeName||"산업 설비")+'</small></span><span class="factory-machine-state"><b>'+factoryOverviewText(node.statusLabel)+'</b><small>'+throughput+' · '+powerLabel+'</small></span></button>';
 }).join(""):'<div class="factory-clear-state">표시할 설비가 없습니다.</div>'
}

function renderMachineDetails(){
 const el=$("machine-details"),b=S.buildings.find(x=>x.uid===selectedBuilding);
 if(!b){el.innerHTML='<div class="inspector-empty"><span>⌖</span><strong>월드에서 기계를 선택하세요</strong><p>기계를 선택하면 레시피, 온도·압력 조건, 입출력 버퍼와 상태를 확인할 수 있습니다.</p></div>';return}
 const d=buildingDef(b.type),recipe=recipeFor(b);
 const input=Object.entries(b.input||{}).map(([id,n])=>'<span class="buffer-item-line"><i class="buffer-item-art">'+renderIndustrialItemIcon(id,22)+'</i> '+fmt(n)+" "+(RESOURCE[id]?.name||id)+"</span>").join(" · ")||"없음";
 const output=b.output?'<span class="buffer-item-line"><i class="buffer-item-art">'+renderIndustrialItemIcon(b.output.id,22)+'</i> '+fmt(b.output.qty)+" "+(RESOURCE[b.output.id]?.name||b.output.id)+"</span>":"없음";
  const isWarehouseBuilding=b.type==="storage"||b.type==="warehouse",warehouseID=String(b.uid||b.type),warehouseRecord=S.warehouseStorage?.warehouses?.[warehouseID]||null;
  const warehouseStacks=isWarehouseBuilding?listWarehouseStacks(S,warehouseID):[];
  const warehouseCounts=isWarehouseBuilding?warehouseTotals(S,warehouseID):{};
  const warehouseUsed=isWarehouseBuilding?warehouseUsedCapacity(warehouseRecord):0;
  const warehouseCapacity=isWarehouseBuilding?Number(warehouseRecord?.capacity)||Number(b.storageCapacity)||(b.type==="warehouse"?50000:5000):0;
  const warehouseRows=isWarehouseBuilding?Object.entries(warehouseCounts).sort(([a],[z])=>a.localeCompare(z)).map(([id,count])=>{
   const rows=warehouseStacks.filter(row=>row.itemID===id),total=count||0;
   const avgQuality=total?Math.round(rows.reduce((sum,row)=>sum+row.quality*row.quantity,0)/total):90;
   const avgPurity=total?Math.round(rows.reduce((sum,row)=>sum+row.purity*row.quantity,0)/total):90;
   const syntheticRows=rows.some(row=>row.synthetic);
   return '<div class="warehouse-stock-row"><span class="warehouse-stock-icon">'+renderIndustrialItemIcon(id,26)+'</span><span class="warehouse-stock-copy"><strong>'+(RESOURCE[id]?.name||id)+'</strong><small>'+fmt(total)+'개 · '+rows.length+'개 스택 · Q '+avgQuality+' / P '+avgPurity+(syntheticRows?' · 합성 포함':' · 비합성')+'</small></span><button class="action-button secondary" type="button" data-warehouse-withdraw="'+id+'">전체 출고</button></div>';
  }).join(""):'';
  const warehouseMarkup=isWarehouseBuilding?'<section class="warehouse-stock-panel" aria-label="창고 보관 재고"><div class="warehouse-stock-heading"><strong>창고 재고</strong><span>'+fmt(warehouseUsed)+' / '+fmt(warehouseCapacity)+' 단위</span></div><div class="warehouse-stock-meter" role="progressbar" aria-valuemin="0" aria-valuemax="'+warehouseCapacity+'" aria-valuenow="'+warehouseUsed+'"><i style="width:'+clamp(warehouseUsed/Math.max(1,warehouseCapacity)*100,0,100)+'%"></i></div>'+(warehouseRows||'<p class="warehouse-stock-empty">보관 중인 아이템이 없습니다. 컨베이어를 연결하거나 실물 화물 상자를 이 창고에 넣으세요.</p>')+'</section>':'';
  const palletRecord=b.type==="pallet"?syncPalletBuildingProjection(b):null;
  const palletUsed=palletRecord?palletUsedUnits(palletRecord):0;
  const palletRows=palletRecord?palletRecord.stacks.map((stack,index)=>'<div class="warehouse-stock-row"><span class="warehouse-stock-icon">'+renderIndustrialItemIcon(stack.itemID,24)+'</span><span class="warehouse-stock-copy"><strong>'+(RESOURCE[stack.itemID]?.name||stack.itemID)+'</strong><small>'+fmt(stack.quantity)+'개 · Q '+Math.round(stack.quality)+' / P '+Math.round(stack.purity)+(stack.synthetic?' · 합성':' · 비합성')+(stack.packageStage?' · 포장 '+stack.packageStage+'/3':'')+'</small></span><b class="pallet-stack-index">'+String(index+1).padStart(2,"0")+'</b></div>').join(""):"";
  const palletMarkup=palletRecord?'<section class="warehouse-stock-panel pallet-stock-panel" aria-label="팔레트 적재 화물"><div class="warehouse-stock-heading"><strong>팔레트 화물</strong><span>'+fmt(palletUsed)+' / '+fmt(PALLET_MAX_UNITS)+'개 · '+palletRecord.stacks.length+' / '+PALLET_MAX_STACKS+' 스택</span></div><div class="warehouse-stock-meter" role="progressbar" aria-valuemin="0" aria-valuemax="'+PALLET_MAX_UNITS+'" aria-valuenow="'+palletUsed+'"><i style="width:'+clamp(palletUsed/PALLET_MAX_UNITS*100,0,100)+'%"></i></div>'+(palletRows||'<p class="warehouse-stock-empty">비어 있는 팔레트입니다. 화물 상자를 들고 E를 눌러 적재하세요.</p>')+'<small class="pallet-instructions">화물 들기 → 팔레트 조준 후 E: 적재 · 빈손으로 팔레트 조준 후 E: 맨 위 스택 하역</small><button class="action-button secondary pallet-interaction-button" id="machine-pallet-interact">'+(ensureCargoPhysicsState(S.runtime).carriedBodyId?"들고 있는 화물 적재":"맨 위 화물 상자 하역")+'</button></section>':'';

 const machinePowerSnapshot=currentPower();
 const machinePowerRatio=powerRatioForBuilding(b,machinePowerSnapshot);
 const powerRequired=Number(d?.power)>0;
 const presentation=resolveMachinePresentation({
  status:b.status,
  condition:b.condition??b.durability??100,
  requiresPower:powerRequired,
  powerRatio:machinePowerRatio
 });
 const status=presentation.label;
 const progressPercent=Math.round(clamp(b.type==="fusion"&&S.fusionJob?(S.fusionJob.progress/(FUSION_STAGES[S.fusionJob.stage]?.time||1))*100:(b.progress||0)/(recipe?.time||10)*100,0,100));
 const conditionPercent=clamp(Number(b.condition??b.durability??100),0,100);
 const normalizedPowerRatio=machinePowerRatio!==null&&machinePowerRatio!==undefined&&Number.isFinite(Number(machinePowerRatio))?clamp(Number(machinePowerRatio),0,1):null;
 const powerPercent=normalizedPowerRatio===null?null:Math.round(normalizedPowerRatio*100);
 const powerText=!powerRequired?"전력 불필요":powerPercent===null?"전력 정보 없음":powerPercent+"% 공급";
 const processName=recipe?.name||({miner:"자원 채굴",pump:"물 공급",doriFarm:"돌이고기 자동 수확",power:"전력 공급",fusion:"인피니티 퓨전"})[d?.kind]||"산업 설비";
 const operatingCard='<section class="machine-operating-card" aria-label="설비 운영 상태">'+
  '<div class="machine-operating-heading"><div class="machine-operating-state" data-machine-status data-signal="'+presentation.signal+'"><i aria-hidden="true"></i><b data-machine-status-label>'+status+'</b></div><small data-machine-detail>'+presentation.detail+'</small></div>'+
  '<div class="machine-operating-process"><div><small>생산 공정</small><strong data-machine-process>'+processName+'</strong></div><b data-machine-progress-value>'+progressPercent+'%</b></div>'+
  '<div class="machine-operating-progress" data-machine-progress role="progressbar" aria-label="공정 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+progressPercent+'"><i data-machine-progress-fill style="width:'+progressPercent+'%"></i></div>'+
  '<div class="machine-operating-metrics">'+
   '<div class="machine-operating-metric"><div><span>설비 내구도</span><b data-machine-condition-value>'+Math.round(conditionPercent)+'%</b></div><div class="machine-operating-meter"><i class="condition-meter" data-machine-condition-fill style="width:'+conditionPercent+'%"></i></div></div>'+
   '<div class="machine-operating-metric"><div><span>전력 상태</span><b data-machine-power-value>'+powerText+'</b></div><div class="machine-operating-meter"><i class="power-meter" data-machine-power-fill style="width:'+(!powerRequired?100:(powerPercent??0))+'%"></i></div></div>'+
  '</div></section>';

 const compatible=d?.catalogStation?Object.values(CATALOG_RECIPES).filter(r=>recipeSupportsStation(r,d.catalogStation)):[];
 const recipeSelect=compatible.length?'<div class="catalog-machine-recipe"><label for="machine-recipe-select">설비 레시피 선택</label><select id="machine-recipe-select">'+compatible.map(r=>'<option value="'+r.id+'" '+((b.recipeId||d.defaultRecipe||"")===r.id?"selected":"")+'>'+r.name+'</option>').join("")+'</select><small>'+compatible.length+'개 공정 지원 · 생산 중이거나 출력이 남아 있으면 변경할 수 없습니다.</small></div>':"";
 const isCopier=b.type==="catalog_resource_copier"||b.type==="catalog_item_copier";
 const copyable=Object.entries(RESOURCE).filter(([id,item])=>b.type!=="catalog_resource_copier"||["raw","material","rare","special","doronium","final"].includes(item.kind));
 const copyControl=isCopier?'<div class="catalog-machine-recipe"><label for="machine-copy-item-select">복제할 '+(b.type==="catalog_resource_copier"?"자원":"아이템")+' 선택</label><select id="machine-copy-item-select"><option value="">복제 대상 선택</option>'+copyable.map(([id,item])=>'<option value="'+id+'" '+(b.copyItemId===id?"selected":"")+'>'+item.name+'</option>').join("")+'</select><small>선택한 원본을 창고에 1개 이상 보유해야 합니다. 복제품은 합성 아이템으로 표시되어 비합성 도로늄 제조에는 사용할 수 없습니다.</small><b>누적 복제 '+fmt(b.copyCount||0)+'개 · 기준 원본 보유 '+(b.copyItemId?fmt(availableItemCount(S,b.copyItemId)):"—")+'</b></div>':"";
 const sorterRule=normalizeSorterRule(b.sorterRule||{itemID:b.filterItemId||""});
 const sorterDirectionOptions=selected=>DIRS.map((direction,index)=>'<option value="'+index+'" '+(Number(selected)===index?"selected":"")+'>'+direction.name+'</option>').join("");
 const sorterCategoryOptions=[["all","전체 종류"],...([...new Set(Object.values(RESOURCE).map(item=>item.kind).filter(Boolean))].sort().map(kind=>[kind,({raw:"원자재",material:"재료",part:"부품",rare:"희귀 자원",fluid:"유체",doronium:"도로늄",final:"최종 결정",machine:"설비",packaged:"포장품",special:"특수"}[kind]||kind)]))];
 const filterControl=b.type==="catalog_sorter"?'<div class="catalog-machine-recipe factory-sorter-settings"><strong>분류 규칙 · 1개 규칙</strong><label for="machine-filter-select">아이템 ID</label><select id="machine-filter-select"><option value="">모든 아이템</option>'+Object.entries(RESOURCE).map(([id,item])=>'<option value="'+id+'" '+(sorterRule.itemID===id?"selected":"")+'>'+item.name+'</option>').join("")+'</select><label for="machine-sort-category">아이템 종류</label><select id="machine-sort-category">'+sorterCategoryOptions.map(([id,label])=>'<option value="'+id+'" '+(sorterRule.category===id?"selected":"")+'>'+label+'</option>').join("")+'</select><div class="factory-sorter-thresholds"><label>최소 품질<input id="machine-sort-min-quality" type="number" min="0" max="100" step="1" value="'+sorterRule.minimumQuality+'"></label><label>최소 순도<input id="machine-sort-min-purity" type="number" min="0" max="100" step="1" value="'+sorterRule.minimumPurity+'"></label></div><label for="machine-sort-synthetic">합성 여부</label><select id="machine-sort-synthetic"><option value="any" '+(sorterRule.syntheticMode==="any"?"selected":"")+'>전체</option><option value="natural" '+(sorterRule.syntheticMode==="natural"?"selected":"")+'>비합성만</option><option value="synthetic" '+(sorterRule.syntheticMode==="synthetic"?"selected":"")+'>합성만</option></select><label for="machine-sort-material-grade">소재 등급</label><input id="machine-sort-material-grade" type="text" maxlength="24" placeholder="전체 등급" value="'+(sorterRule.materialGrade||"")+'"><label for="machine-sort-packaging">포장 상태</label><select id="machine-sort-packaging"><option value="any" '+(sorterRule.packagingMode==="any"?"selected":"")+'>전체</option><option value="packaged" '+(sorterRule.packagingMode==="packaged"?"selected":"")+'>포장된 아이템</option><option value="unpackaged" '+(sorterRule.packagingMode==="unpackaged"?"selected":"")+'>미포장 아이템</option></select><div class="factory-sorter-directions"><label>통과 방향<select id="machine-sort-pass-dir">'+sorterDirectionOptions(b.sorterPassDir??b.dir??1)+'</select></label><label>반려 방향<select id="machine-sort-reject-dir">'+sorterDirectionOptions(b.sorterRejectDir??(((Number(b.dir)||1)+1)%4))+'</select></label></div><small>규칙에 모두 일치하면 통과 방향, 하나라도 다르면 반려 방향으로 보냅니다. 하류가 막히면 출력 버퍼에서 대기합니다.</small></div>':"";
 
 const logisticsInfo=b.type==="catalog_merger"?'<div class="machine-buffer"><span>합류 입력 큐</span><b>'+(Array.isArray(b.mergeQueue)?b.mergeQueue.length:0)+' / '+MERGER_QUEUE_CAPACITY+'개 · FIFO 순서</b></div><div class="machine-buffer"><span>출력 버퍼</span><b>'+(b.output?((RESOURCE[b.output.id]?.name||b.output.id)+" × "+fmt(b.output.qty)):"비어 있음")+'</b></div>':b.type==="catalog_shipping_center"?'<div class="machine-buffer"><span>누적 출하</span><b>'+fmt(b.shipped||0)+'개 · 최근 '+(RESOURCE[b.lastShipment]?.name||"없음")+'</b></div>':b.type==="catalog_quality_checker"||b.type==="catalog_auto_quality_checker"?'<div class="machine-buffer"><span>검사 결과</span><b>통과 '+fmt(b.passed||0)+'개 · 반려 '+fmt(b.rejected||0)+'개</b></div>':"";
 
 const automationControl=b.type==="catalog_control_computer"?'<div class="machine-buffer"><span>공장 전체 자동화</span><b>'+(S.factoryAutomationPaused?"일시 정지 중":"가동 중")+'</b></div><button class="action-button '+(S.factoryAutomationPaused?"gold-button":"secondary")+'" id="machine-automation">'+(S.factoryAutomationPaused?"전체 생산 재개":"전체 생산 일시정지")+'</button>':"";
 const climateMarkup=["catalog_air_conditioner","catalog_fan","catalog_heater"].includes(b.type)?'<div class="machine-buffer"><span>환경 보호 범위</span><b>반경 7타일 · 전력 80% 이상에서 작동</b></div>':"";
 const isElevator=["catalog_item_elevator","catalog_water_elevator","catalog_maglev_elevator"].includes(b.type);
 const liftLevel=clamp(Number(b.liftLevel)||1,1,MINE_LEVELS),liftBuffer=elevatorBufferSummary(liftLevel);
 const liftItems=Object.entries(RESOURCE).filter(([id])=>b.type!=="catalog_water_elevator"||["water","waterBottle","waterBucket","lavaBucket","crudeOil","oil"].includes(id));
 const liftControl=isElevator?'<div class="catalog-machine-recipe"><label for="machine-lift-level">연결할 광산 층</label><select id="machine-lift-level">'+Array.from({length:MINE_LEVELS},(_,i)=>i+1).map(level=>'<option value="'+level+'" '+(liftLevel===level?"selected":"")+'>'+level+'층</option>').join("")+'</select><label for="machine-lift-direction">이송 방향</label><select id="machine-lift-direction"><option value="down" '+((b.liftDirection||"down")==="down"?"selected":"")+' >지상 창고 → 광산</option><option value="up" '+(b.liftDirection==="up"?"selected":"")+' >광산 → 지상 창고</option></select><label for="machine-lift-item">이송 아이템</label><select id="machine-lift-item">'+liftItems.map(([id,item])=>'<option value="'+id+'">'+item.name+' · 보유 '+fmt(availableItemCount(S,id))+'</option>').join("")+'</select><label for="machine-lift-quantity">이송 수량</label><input id="machine-lift-quantity" type="number" min="1" max="99999" value="1"><div class="machine-buffer"><span>'+liftLevel+'층 버퍼</span><b>'+fmt(liftBuffer.reduce((sum,x)=>sum+x.quantity,0))+'개 · '+liftBuffer.slice(0,4).map(x=>(RESOURCE[x.id]?.name||x.id)+" "+fmt(x.quantity)).join(" · ")+'</b></div><div class="lift-actions"><button class="action-button secondary" id="machine-lift-load">광산으로 적재</button><button class="action-button" id="machine-lift-unload">창고로 회수</button></div><small>벨트가 이 설비에 도달하면 설정한 방향과 층으로 자동 이송합니다. 물 엘리베이터는 액체 아이템만 처리합니다.</small></div>':"";
 const processWindow=recipe?.safeTemperatureMin!==undefined?"허용 범위 "+recipe.safeTemperatureMin+"–"+recipe.safeTemperatureMax+"°C · "+recipe.safePressureMin+"–"+recipe.safePressureMax+" MPa":"";
 const recipeDetail=recipe?'<div class="machine-buffer"><span>현재 레시피</span><b>'+recipe.name+'</b></div><div class="machine-buffer"><span>필요 원료</span><b>'+Object.entries(recipe.inputs||{}).map(([id,n])=>(RESOURCE[id]?.name||id)+" × "+n).join(" · ")+'</b></div><div class="machine-buffer"><span>생산 결과</span><b>'+(RESOURCE[recipe.output]?.name||recipe.output)+" × "+(recipe.qty||1)+'</b></div><div class="machine-buffer"><span>공정 목표</span><b>'+(recipe.temp===null||recipe.temp===undefined?"수동 혼합":Math.round(recipe.temp)+"°C · "+(recipe.pressure??0)+" MPa")+' · '+recipe.time+'초</b></div>'+(processWindow?'<div class="machine-buffer"><span>허용 공정 범위</span><b>'+processWindow+'</b></div>':"")+'<div class="machine-buffer"><span>자동 제어</span><b>기계가 목표 온도·압력으로 자동 조정</b></div>':"";
 const fusionStage=b.type==="fusion"&&S.fusionJob?FUSION_STAGES[S.fusionJob.stage]:null;
  const fusionInfo=fusionStage?'<div class="machine-buffer"><span>퓨전 단계</span><b>'+(S.fusionJob.stage+1)+'/7 · '+fusionStage.name+'</b></div><div class="machine-buffer"><span>단계 목표</span><b>'+fusionStage.temp+'°C · '+fusionStage.pressure+' MPa · '+fmt(fusionStage.power)+' kW · '+fusionStage.time+'초</b></div>':"";
 const fusionDiagnosticMarkup=b.type==="fusion"?'<div class="catalog-machine-recipe"><strong>안전 진단 · 사전 검사 3종</strong>'+(S.fusionDiagnostics?fusionDiagnosticsHTML(S.fusionDiagnostics):'<small>전력 안정성 · 압력 센서 교정 · 비상 냉각</small>')+'<button class="action-button secondary" id="machine-fusion-diagnostics">안전 진단 실행</button></div>':"";
 const powerStorageInfo=d?.batteryStorage?'<div class="machine-buffer"><span>축전 에너지</span><b>'+fmt(b.storedEnergyKJ||0)+' / '+fmt(d.batteryStorage.capacityKJ)+' kJ</b></div><div class="machine-buffer"><span>충전·방전 한도</span><b>'+fmt(d.batteryStorage.maxInputKW)+' / '+fmt(d.batteryStorage.maxOutputKW)+' kW</b></div>':"";
  const connectedFluidIDs=fluidNetworkSnapshot.connectorNetworks[String(b.uid)]?[fluidNetworkSnapshot.connectorNetworks[String(b.uid)]]:(fluidNetworkSnapshot.consumerNetworks[String(b.uid)]||[]);
  const connectedFluidNetworks=connectedFluidIDs.map(id=>fluidNetworkSnapshot.networks.find(network=>network.id===id)).filter(Boolean);
  const needsRepair=Number(b.condition??b.durability??100)<99.999||["PAUSED_FAILURE","BROKEN"].includes(b.status)||!!b.maintenanceJob;
 const repairCost=needsRepair?machineRepairCost(b):0;
 const machineMaintenancePlan=needsRepair?resolveMaintenancePlan(b):null;
 const maintenanceWarehouseTotals=needsRepair?warehouseTotals(S):{};
 const repairMissing=machineMaintenancePlan?Object.entries(machineMaintenancePlan.materials).map(([id,qty])=>({
  id,qty,available:availableItemCount(S,id)+Math.max(0,Number(maintenanceWarehouseTotals[id])||0)
 })).filter(row=>row.available<row.qty):[];
 const repairCanStart=!!machineMaintenancePlan&&!b.maintenanceJob&&S.money>=repairCost&&!repairMissing.length;
 const maintenanceJob=b.maintenanceJob||null;
 const maintenanceProgress=maintenanceJob?clamp((Number(maintenanceJob.elapsedSeconds)||0)/Math.max(1,Number(maintenanceJob.durationSeconds)||1)*100,0,100):0;
 const repairControl=maintenanceJob
  ?'<section class="machine-maintenance-panel" aria-label="설비 정비 진행"><div class="machine-buffer"><span>정비 진행</span><b>'+Math.floor(maintenanceProgress)+'% · '+Math.ceil(Math.max(0,maintenanceJob.durationSeconds-maintenanceJob.elapsedSeconds))+'초 남음</b></div><div class="maintenance-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.floor(maintenanceProgress)+'"><i style="width:'+maintenanceProgress+'%"></i></div><div class="maintenance-parts-list">'+maintenanceJob.materials.map(row=>'<span>'+(RESOURCE[row.itemID]?.name||row.itemID)+' × '+fmt(row.quantity)+'</span>').join("")+'</div><small>설비는 정비가 끝날 때까지 생산과 자동화를 멈춥니다. 정비 부품은 완료 시 소모됩니다.</small></section>'
  :needsRepair
   ?'<section class="machine-maintenance-panel" aria-label="설비 정비 요구 사항"><div class="machine-buffer"><span>정비 비용</span><b>'+fmt(repairCost)+' D</b></div><div class="machine-buffer"><span>예상 정비 시간</span><b>'+machineMaintenancePlan.durationSeconds+'초 · '+({standard:"표준",utility:"유틸리티",heavy:"중장비"}[machineMaintenancePlan.tier]||"표준")+'</b></div><div class="maintenance-parts-list">'+Object.entries(machineMaintenancePlan.materials).map(([id,qty])=>'<span class="'+((availableItemCount(S,id)+Math.max(0,Number(maintenanceWarehouseTotals[id])||0)>=qty)?"ready":"missing")+'">'+(RESOURCE[id]?.name||id)+' · '+fmt(availableItemCount(S,id)+Math.max(0,Number(maintenanceWarehouseTotals[id])||0))+'/'+fmt(qty)+'</span>').join("")+'</div>'+(repairMissing.length?'<small class="maintenance-warning">부족 부품: '+repairMissing.map(row=>(RESOURCE[row.id]?.name||row.id)+' '+fmt(row.qty-row.available)+'개').join(" · ")+'</small>':"")+'<button class="action-button gold-button" id="machine-repair" '+(!repairCanStart?"disabled":"")+'>부품 확보 및 정비 시작</button><small>창고에 있는 부품은 먼저 인벤토리로 회수합니다. 정비 중인 설비는 작동하지 않습니다.</small></section>'
   :"";
 const fluidNetworkInfo=connectedFluidNetworks.map(network=>'<div class="machine-buffer"><span>유체망 · '+network.id+'</span><b>'+(network.fluidID?(RESOURCE[network.fluidID]?.name||network.fluidID):"유체 미확정")+' · '+network.status+' · 파이프 '+network.pipeCount+'개 · 저장 '+Number(network.storedLiters||0).toFixed(1)+' L</b></div>').join("");
  const fluidSourceNode=b.type==="fluidPump"?tileNode(b.x,b.y):null;
  const fluidDeviceInfo=b.type==="fluidTank"?'<div class="machine-buffer"><span>탱크 저장량</span><b>'+(b.fluidType?(RESOURCE[b.fluidType]?.name||b.fluidType):"빈 탱크")+' · '+nonNegativeFluid(b.fluidAmount).toFixed(1)+' / '+nonNegativeFluid(b.fluidCapacityL??d?.fluidCapacityL??500).toFixed(0)+' L</b></div>':b.type==="fluidPump"?'<div class="machine-buffer"><span>펌프 공급 상태</span><b>'+(b.fluidStatus||"대기")+' · '+(fluidSourceNode?.type==="water"?"물":fluidSourceNode?.type==="oil"?"원유":"수원 없음")+' · 최대 '+fmt(b.fluidRateLps??d?.fluidRateLps??8)+' L/s · 전력 '+Math.round(powerRatioForBuilding(b,currentPower())*100)+'%</b></div>':b.type==="fluidValve"?'<div class="machine-buffer"><span>밸브 상태</span><b>'+(b.valveOpen===false?"닫힘 · 흐름 차단":"열림 · 흐름 허용")+'</b></div>':b.type==="fluidPipe"?'<div class="machine-buffer"><span>파이프 유량 한도</span><b>'+FLUID_PIPE_FLOW_LPS+' L/s</b></div>':"";
  const fluidValveControl=b.type==="fluidValve"?'<button class="action-button secondary" id="machine-fluid-valve">'+(b.valveOpen===false?"밸브 열기":"밸브 닫기")+'</button>':"";

 el.innerHTML='<div class="inspector-title"><span class="build-icon">'+(d?.icon||"⚙️")+'</span><div><strong>'+(d?.name||b.type)+'</strong><small>'+status+' · 방향 '+DIRS[b.dir||1].name+' · 내구도 '+Math.round(b.condition||100)+'%</small></div></div>'+operatingCard+recipeSelect+copyControl+filterControl+logisticsInfo+automationControl+climateMarkup+liftControl+fluidDeviceInfo+fluidNetworkInfo+recipeDetail+warehouseMarkup+palletMarkup+'<div class="machine-buffer"><span>투입 버퍼</span><b>'+input+'</b></div><div class="machine-buffer"><span>출력 버퍼</span><b>'+output+'</b></div>'+fusionInfo+fusionDiagnosticMarkup+powerStorageInfo+(d?.kind==="variant"||b.type==="variantLab"?'<div class="machine-buffer"><span>결정 레시피</span><b>'+(RESOURCE[b.variant||"doronium_blue"]?.name||b.variant)+'</b></div>':"")+'<div class="machine-controls"><button class="action-button" id="machine-collect" '+(!b.output?"disabled":"")+'>출력 회수</button><button class="action-button secondary" id="machine-supply">창고에서 투입</button><button class="action-button secondary" id="machine-rotate">방향 회전</button><button class="action-button danger" id="machine-remove">해체</button>'+(b.type==="variantLab"?'<button class="action-button secondary" id="machine-recipe">결정 레시피 변경</button>':"")+(b.type==="fusion"&&!S.fusionJob?'<button class="action-button gold-button" id="machine-fusion">퓨전 시작</button>':"")+(b.type==="fusion"&&S.fusionJob?.inputCustody==="reserved"?'<button class="action-button secondary" id="machine-fusion-cancel">퓨전 중단 · 원료 반환</button>':"")+(b.type==="core"?'<button class="action-button gold-button" id="machine-core">인피니티 설치</button>':"")+repairControl+fluidValveControl+'</div>';
 $("machine-collect").onclick=()=>collectOutput(b);
  el.querySelectorAll("[data-warehouse-withdraw]").forEach(button=>button.addEventListener("click",()=>{
   const itemID=button.dataset.warehouseWithdraw,qty=warehouseItemCount(S,warehouseID,itemID);
   if(qty>0&&withdrawWarehouseToInventory(warehouseID,itemID,qty)){log("창고 수동 출고 · "+(RESOURCE[itemID]?.name||itemID)+" × "+fmt(qty));renderMachineDetails();renderInventory()}
  }));
 if($("machine-pallet-interact"))$("machine-pallet-interact").onclick=()=>interactWithPallet(b);
 $("machine-supply").onclick=()=>supplyMachine(b);
 $("machine-rotate").onclick=()=>{b.dir=((b.dir||1)+1)%4;markDirty();renderMachineDetails();drawWorld()};
 $("machine-remove").onclick=()=>removeBuilding(b);
 if($("machine-repair"))$("machine-repair").onclick=()=>repairMachine(b);
 if($("machine-recipe"))$("machine-recipe").onclick=()=>chooseVariant(b);
 if($("machine-fusion"))$("machine-fusion").onclick=startFusion;
 if($("machine-fusion-diagnostics"))$("machine-fusion-diagnostics").onclick=runFusionDiagnostics;
  if($("machine-fluid-valve"))$("machine-fluid-valve").onclick=()=>{b.valveOpen=b.valveOpen===false;markDirty();renderMachineDetails();toast(b.valveOpen?"유체 밸브를 열었습니다.":"유체 밸브를 닫았습니다.")};
 if($("machine-fusion-cancel"))$("machine-fusion-cancel").onclick=()=>abortFusionJob("사용자가 퓨전을 중단했습니다.");
 if($("machine-core"))$("machine-core").onclick=()=>installCore(b);
 if($("machine-automation"))$("machine-automation").onclick=()=>{
  if(powerRatioForBuilding(b,currentPower())<.8){toast("통제 컴퓨터가 전력망에 연결되지 않았거나 전력이 부족합니다. 발전기 또는 변압기 연결을 확인하세요.","warn");return}
  S.factoryAutomationPaused=!S.factoryAutomationPaused;
  log(S.factoryAutomationPaused?"통제 컴퓨터 · 전체 생산 설비 일시 정지":"통제 컴퓨터 · 전체 생산 설비 재개");
  markDirty();renderMachineDetails();renderFactory();toast(S.factoryAutomationPaused?"전체 생산을 일시 정지했습니다.":"전체 생산을 재개했습니다.");
 };
 const liftLevelControl=$("machine-lift-level");
 if(liftLevelControl)liftLevelControl.onchange=()=>{b.liftLevel=clamp(Number(liftLevelControl.value)||1,1,MINE_LEVELS);markDirty();renderMachineDetails()};
 const liftDirectionControl=$("machine-lift-direction");
 if(liftDirectionControl)liftDirectionControl.onchange=()=>{b.liftDirection=liftDirectionControl.value==="up"?"up":"down";markDirty();renderMachineDetails()};
 if($("machine-lift-load"))$("machine-lift-load").onclick=()=>transferElevatorBuffer(b,"load");
 if($("machine-lift-unload"))$("machine-lift-unload").onclick=()=>transferElevatorBuffer(b,"unload");
 const copySelect=$("machine-copy-item-select");
 if(copySelect)copySelect.onchange=()=>{b.copyItemId=copySelect.value||null;b.progress=0;b.status="IDLE";markDirty();renderMachineDetails();toast("복제 대상 설정 완료")};
 const filterSelect=$("machine-filter-select");
 const saveSorterRule=patch=>{
  b.sorterRule=normalizeSorterRule({...sorterRule,...patch});
  b.filterItemId=b.sorterRule.itemID||null;
  markDirty();renderMachineDetails();renderFactoryOverview();
 };
 if(filterSelect)filterSelect.onchange=()=>saveSorterRule({itemID:filterSelect.value||""});
 const sortCategory=$("machine-sort-category");if(sortCategory)sortCategory.onchange=()=>saveSorterRule({category:sortCategory.value});
 const sortQuality=$("machine-sort-min-quality");if(sortQuality)sortQuality.onchange=()=>saveSorterRule({minimumQuality:clamp(Number(sortQuality.value)||0,0,100)});
 const sortPurity=$("machine-sort-min-purity");if(sortPurity)sortPurity.onchange=()=>saveSorterRule({minimumPurity:clamp(Number(sortPurity.value)||0,0,100)});
 const sortSynthetic=$("machine-sort-synthetic");if(sortSynthetic)sortSynthetic.onchange=()=>saveSorterRule({syntheticMode:sortSynthetic.value});
 const sortPackaging=$("machine-sort-packaging");if(sortPackaging)sortPackaging.onchange=()=>saveSorterRule({packagingMode:sortPackaging.value});
 const sortMaterialGrade=$("machine-sort-material-grade");if(sortMaterialGrade)sortMaterialGrade.onchange=()=>saveSorterRule({materialGrade:sortMaterialGrade.value.trim()});
 const sortPassDir=$("machine-sort-pass-dir");if(sortPassDir)sortPassDir.onchange=()=>{b.sorterPassDir=clamp(Number(sortPassDir.value)||0,0,3);markDirty();renderMachineDetails();renderFactoryOverview()};
 const sortRejectDir=$("machine-sort-reject-dir");if(sortRejectDir)sortRejectDir.onchange=()=>{b.sorterRejectDir=clamp(Number(sortRejectDir.value)||0,0,3);markDirty();renderMachineDetails();renderFactoryOverview()};
 
 const recipeControl=$("machine-recipe-select");
 if(recipeControl)recipeControl.onchange=()=>{
  const next=CATALOG_RECIPES[recipeControl.value];
  if(!recipeSupportsStation(next,d.catalogStation))return;
  if(b.activeMeta||b.output){toast("진행 중인 공정을 마치고 출력물을 회수한 뒤 변경하세요.","warn");recipeControl.value=b.recipeId||d.defaultRecipe||"";return}
  b.recipeId=next.id;b.progress=0;b.status="IDLE";b.errorCode=null;markDirty();renderMachineDetails();renderCatalog();toast("레시피 변경 · "+next.name);
 };
}
function updateSelectedMachineTelemetry(){
 if(!gameSessionStarted||document.hidden)return;
 const root=$("machine-details")?.querySelector(".machine-operating-card");
 if(!root||!selectedBuilding)return;
 const b=S.buildings.find(row=>row.uid===selectedBuilding);
 if(!b)return;
 const definition=buildingDef(b.type),recipe=recipeFor(b);
 const powerSnapshot=currentPower();
 const powerRatio=powerRatioForBuilding(b,powerSnapshot);
 const requiresPower=Number(definition?.power)>0;
 const presentation=resolveMachinePresentation({
  status:b.status,
  condition:b.condition??b.durability??100,
  requiresPower,
  powerRatio
 });
 const progress=Math.round(clamp(
  b.type==="fusion"&&S.fusionJob
   ?(S.fusionJob.progress/(FUSION_STAGES[S.fusionJob.stage]?.time||1))*100
   :(b.progress||0)/(recipe?.time||10)*100,
  0,100
 ));
 const condition=clamp(Number(b.condition??b.durability??100),0,100);
 const numericRatio=Number(powerRatio);
 const powerPercent=Number.isFinite(numericRatio)?Math.round(clamp(numericRatio,0,1)*100):null;
 const processName=recipe?.name||({miner:"자원 채굴",pump:"물 공급",doriFarm:"돌이고기 자동 수확",power:"전력 공급",fusion:"인피니티 퓨전"})[definition?.kind]||"산업 설비";
 const status=root.querySelector("[data-machine-status]");
 if(status)status.dataset.signal=presentation.signal;
 const label=root.querySelector("[data-machine-status-label]");
 if(label)label.textContent=presentation.label;
 const detail=root.querySelector("[data-machine-detail]");
 if(detail)detail.textContent=presentation.detail;
 const process=root.querySelector("[data-machine-process]");
 if(process)process.textContent=processName;
 const progressValue=root.querySelector("[data-machine-progress-value]");
 if(progressValue)progressValue.textContent=progress+"%";
 const progressBar=root.querySelector("[data-machine-progress]");
 if(progressBar)progressBar.setAttribute("aria-valuenow",String(progress));
 const progressFill=root.querySelector("[data-machine-progress-fill]");
 if(progressFill)progressFill.style.width=progress+"%";
 const conditionValue=root.querySelector("[data-machine-condition-value]");
 if(conditionValue)conditionValue.textContent=Math.round(condition)+"%";
 const conditionFill=root.querySelector("[data-machine-condition-fill]");
 if(conditionFill)conditionFill.style.width=condition+"%";
 const powerValue=root.querySelector("[data-machine-power-value]");
 if(powerValue)powerValue.textContent=!requiresPower?"전력 불필요":powerPercent===null?"전력 정보 없음":powerPercent+"% 공급";
 const powerFill=root.querySelector("[data-machine-power-fill]");
 if(powerFill)powerFill.style.width=(!requiresPower?100:(powerPercent??0))+"%";
}
function chooseCatalogRecipe(id){
 const recipe=CATALOG_RECIPES[id];if(!recipe)return;
 const candidates=S.buildings.filter(b=>recipeSupportsStation(recipe,buildingDef(b.type)?.catalogStation));
 if(!candidates.length){toast("먼저 이 공정을 지원하는 기계를 설치하세요.","warn");return}
 const machine=candidates.find(b=>!b.activeMeta&&!b.output)||candidates[0];
 if(machine.activeMeta||machine.output){toast("선택한 공정 기계가 가동 중이거나 출력 대기 중입니다.","warn");return}
 machine.recipeId=recipe.id;machine.progress=0;machine.status="IDLE";machine.errorCode=null;selectedBuilding=machine.uid;
 changePanel("factory");renderMachineDetails();markDirty();toast("공정 지정 완료 · "+recipe.name);
}
function renderCatalog(){
 const grid=$("catalog-grid");if(!grid)return;
 const query=String($("catalog-search")?.value||"").trim().toLowerCase();
 const mode=$("catalog-mode")?.value||"items",category=$("catalog-category")?.value||"all";
 let cards=[],count=0;
 if(mode==="items"){
  const rows=Object.entries(RESOURCE).filter(([id,item])=>{
   const text=(id+" "+item.name+" "+(item.kind||"")).toLowerCase();
   return (!query||text.includes(query))&&(category==="all"||item.kind===category);
  });
  count=rows.length;
  cards=rows.map(([id,item])=>'<article class="catalog-card"><span class="catalog-item-icon">'+renderIndustrialItemIcon(id,36)+'</span><div class="catalog-card-copy"><strong>'+item.name+'</strong><small>'+id+' · '+(item.kind||"기타")+'</small><small>기준 가치 '+fmt(item.price||0)+' D</small></div><b class="catalog-owned">보유 '+fmt(itemCount(id))+'</b></article>');
 }else if(mode==="recipes"){
  const rows=Object.entries(CATALOG_RECIPES).filter(([id,r])=>{
   const text=(id+" "+r.name+" "+r.station+" "+Object.keys(r.inputs||{}).join(" ")+" "+r.output).toLowerCase();
   const outputKind=RESOURCE[r.output]?.kind||"";return (!query||text.includes(query))&&(category==="all"||category==="packaged"&&r.output.startsWith("pack")||category==="doronium"&&(r.output.includes("doronium")||r.output==="infinity")||category===outputKind);
  });
  count=rows.length;
  cards=rows.map(([id,r])=>'<button type="button" class="catalog-card catalog-recipe-card" data-catalog-recipe="'+id+'"><span class="catalog-item-icon">'+renderIndustrialItemIcon(r.output,36)+'</span><div class="catalog-card-copy"><strong>'+r.name+'</strong><small>'+r.station+' · '+r.time+'초</small><small>투입 '+Object.entries(r.inputs||{}).map(([item,n])=>(RESOURCE[item]?.name||item)+" × "+n).join(" · ")+'</small><small>출력 '+(RESOURCE[r.output]?.name||r.output)+' × '+(r.qty||1)+'</small></div><span class="catalog-card-arrow">설비에 지정 →</span></button>');
 }else{
  const rows=CATALOG_MACHINES.filter(m=>(!query||(m.name+" "+m.itemId+" "+m.catalogStation).toLowerCase().includes(query))&&(category==="all"||m.cat===category||category==="machine"));
  count=rows.length;
  cards=rows.map(m=>{
   const target=m.itemId==="machine_wiremill"?"wiremill":m.itemId==="machine_storage"?"storage":m.itemId==="machine_conveyor"?"belt":m.itemId==="machine_doronium_fusion"?"fusion":m.id;
   return '<button type="button" class="catalog-card catalog-machine-card" data-machine-build="'+target+'"><span class="catalog-item-icon">'+renderIndustrialItemIcon(m.itemId,36)+'</span><div class="catalog-card-copy"><strong>'+m.name+'</strong><small>'+m.itemId+' · '+m.catalogStation+'</small><small>설비 아이템 보유 '+fmt(itemCount(m.itemId))+'</small></div><span class="catalog-card-arrow">건설 선택 →</span></button>';
  });
 }
 $("catalog-count").textContent=count+" 항목";
 $("catalog-summary").innerHTML='<span>'+Object.keys(RESOURCE).length+'개 아이템</span><span>'+Object.keys(CATALOG_RECIPES).length+'개 레시피</span><span>'+CATALOG_MACHINES.length+'개 기계 설계</span>';
 grid.innerHTML=cards.join("")||'<div class="inspector-empty catalog-empty">검색 결과가 없습니다. 다른 이름이나 분류로 찾아보세요.</div>';
}
function openBuildingManagement(b){
 const d=buildingDef(b.type);if(!d)return;
 const recipe=recipeFor(b);
 const isLab=b.type==="lab",activeResearch=S.activeResearch?RESEARCH.find(r=>r.id===S.activeResearch):null;
 const status=b.status==="RUNNING"?"가동 중":b.status==="PAUSED_POWER"?"전력 부족":b.status==="PAUSED_OUTPUT"?"출력 대기":b.status==="PAUSED_FAILURE"?"고장 · 정비 필요":b.status==="BROKEN"?"고장":b.status==="NO_INPUT"?"원료 부족":"대기";
 const body='<div class="building-modal-hero"><span class="build-icon">'+renderIndustrialItemIcon(d.catalogItemId||("machine_"+b.type),42)+'</span><div><b>'+d.name+'</b><small>'+status+' · 내구도 '+Math.round(b.condition||100)+'%</small></div></div>'+
 '<p>'+d.desc+'</p>'+
 (isLab?'<div class="building-modal-stat"><span>연구소 수</span><b>'+S.buildings.filter(x=>x.type==="lab").length+'개</b></div><div class="building-modal-stat"><span>연구 상태</span><b>'+(activeResearch?activeResearch.name+" · "+formatResearchTime(researchRemaining(activeResearch))+" 남음":"진행 중인 연구 없음")+'</b></div>'+(activeResearch?'<b class="research-countdown" id="building-research-countdown">남은 시간 '+formatResearchTime(researchRemaining(activeResearch))+'</b>':""):
 '<div class="building-modal-stat"><span>생산 공정</span><b>'+(recipe?.name||({miner:"자원 채굴",pump:"물 공급",doriFarm:"돌이고기 자동 수확",power:"전력 공급",fusion:"인피니티 퓨전"})[d.kind]||"산업 설비")+'</b></div><div class="building-modal-stat"><span>공정 진행률</span><b>'+Math.round((b.progress||0)/(recipe?.time||10)*100)+'%</b></div><div class="building-modal-stat"><span>투입 버퍼</span><b>'+Object.entries(b.input||{}).map(([id,n])=>(RESOURCE[id]?.name||id)+" "+fmt(n)+"개").join(" · ")+'</b></div><div class="building-modal-stat"><span>출력 버퍼</span><b>'+(b.output?(RESOURCE[b.output.id]?.name||b.output.id)+" "+fmt(b.output.qty)+"개":"없음")+'</b></div>')+
 '<div class="building-modal-actions" id="building-modal-actions"></div>';
 const buttons=[];
 if(isLab)buttons.push({label:"연구 관리 열기",cls:"primary",action:()=>{closeModal();if(controlPanelOpen)changePanel("research");else toggleControlPanel("research")}});
 else{
  if(b.output)buttons.push({label:"출력 회수",cls:"primary",action:()=>{collectOutput(b);closeModal();renderMachineDetails()}});
  if(recipe)buttons.push({label:"창고에서 원료 투입",cls:"secondary",action:()=>{supplyMachine(b);closeModal();renderMachineDetails()}});
  if(b.type==="variantLab")buttons.push({label:"레시피 변경",cls:"secondary",action:()=>chooseVariant(b)});
  if(b.type==="fusion"&&!S.fusionJob)buttons.push({label:"퓨전 시작",cls:"gold-button",action:()=>{startFusion();closeModal()}});
  if(b.type==="fusion"&&S.fusionJob?.inputCustody==="reserved")buttons.push({label:"퓨전 중단 · 원료 반환",cls:"secondary",action:()=>{abortFusionJob("사용자가 퓨전을 중단했습니다.");closeModal()}});
  if(b.type==="core")buttons.push({label:"인피니티 설치",cls:"gold-button",action:()=>{installCore(b);closeModal()}});
  if((Number(b.condition??b.durability??100)<99.999||["PAUSED_FAILURE","BROKEN"].includes(b.status))&&!b.maintenanceJob)buttons.push({label:"부품 확보 및 정비 시작 · "+fmt(machineRepairCost(b))+" D",cls:"gold-button",action:()=>{repairMachine(b);closeModal()}});
  buttons.push({label:"방향 회전",cls:"secondary",action:()=>{b.dir=((b.dir||1)+1)%4;markDirty();renderMachineDetails();drawWorld();closeModal();openBuildingManagement(b)}});
  buttons.push({label:"시설 해체",cls:"danger",action:()=>{removeBuilding(b);closeModal()}});
 }
 buttons.push({label:"닫기",cls:"secondary"});
 showModal(d.name,body,buttons);
}
function renderEvents(){const logs=S.logs||[];$("event-feed").innerHTML=logs.slice(0,7).map(e=>'<div class="event-row"><i></i><span>'+e.message+'</span><time>'+String(Math.floor(e.time%86400/3600)).padStart(2,"0")+":"+String(Math.floor(e.time%3600/60)).padStart(2,"0")+'</time></div>').join("")||'<div class="inspector-empty">아직 생산 기록이 없습니다.</div>'}

function claimSkillPoint(claimID){
 const result=awardSkillPoints(S.skills,claimID,1);
 S.skills=result.state;
 if(result.awarded){log("엔지니어 스킬 포인트 획득 · "+claimID,"good");markDirty();return true}
 return false;
}
function awardResearchTierSkillPoints(){
 const tiers=RESEARCH.filter(r=>S.research.includes(r.id)).map(r=>Number(r.tier)||0);
 const highest=Math.min(7,Math.max(0,...tiers));
 for(let tier=1;tier<=highest;tier++)claimSkillPoint("RESEARCH_TIER_"+tier);
}
function reconcileSkillMilestones(){
 const tiers=RESEARCH.filter(r=>S.research.includes(r.id)).map(r=>Number(r.tier)||0);
 for(let tier=1;tier<=Math.min(7,Math.max(0,...tiers));tier++)claimSkillPoint("RESEARCH_TIER_"+tier);
 for(let chapter=1;chapter<=Math.min(4,Number(S.chapter)||0);chapter++)claimSkillPoint("STORY_CHAPTER_"+chapter);
 if(Number(S.player?.mineLevel)>=3)claimSkillPoint("EXPLORATION_MINE_DEPTH_3");
 if(Number(S.player?.mineLevel)>=5)claimSkillPoint("EXPLORATION_MINE_DEPTH_5");
 if(Object.keys(S.seen||{}).some(key=>{if(!S.seen[key])return false;const [x,y]=key.split(",").map(Number);return biomeAt(x,y)==="crystal"}))claimSkillPoint("EXPLORATION_CRYSTAL_CAVERN");
}
function activateSkill(nodeID){
 const preview=unlockSkill(S.skills,nodeID);
 if(!preview.ok){toast(preview.reason==="INSUFFICIENT_POINTS"?"스킬 포인트가 부족합니다.":preview.reason==="PREREQUISITES_LOCKED"?"같은 분야의 이전 스킬을 먼저 습득하세요.":preview.reason==="ALREADY_UNLOCKED"?"이미 습득한 스킬입니다.":"유효하지 않은 스킬입니다.","warn");return false}
 const node=preview.node;
 showModal("전문화 습득 확인",'<p><strong>'+node.name+'</strong> 전문화를 습득할까요?</p><p>'+node.description+'</p><p>효과: '+node.effect+'</p><p>소모 포인트: 1 · 습득 후 남은 포인트: '+Math.max(0,S.skills.availablePoints-1)+'</p>',[
  {label:"취소",cls:"secondary"},
  {label:"1포인트 사용",cls:"gold",action:()=>{
   const committed=unlockSkill(S.skills,nodeID);
   if(!committed.ok){closeModal();toast("스킬 상태가 변경되어 습득을 취소했습니다.","warn");renderSkillTree();return}
   S.skills=committed.state;log("전문화 습득 · "+committed.node.name,"good");markDirty();closeModal();renderSkillTree();renderHud();toast(committed.node.name+" 전문화 습득 완료");
  }}
 ]);
 return true;
}
function renderSkillTree(){
 const host=$("skill-tree");if(!host)return;
 const skillState=validateSkillState(S.skills);
 $("skill-point-count").textContent=(S.skills?.availablePoints||0)+" / 15 포인트";
 $("skill-tree-progress").textContent=(S.skills?.unlockedSkillIDs?.length||0)+" / 20 습득";
 host.innerHTML=SKILL_GROUPS.map(group=>{
  const cards=SKILL_NODES.filter(node=>node.group===group.id).map(node=>{
   const status=skillNodeStatus(S.skills,node.id),unlocked=status==="UNLOCKED",available=status==="AVAILABLE";
   return '<article class="skill-node '+(unlocked?"unlocked":available?"available":"locked")+'"><div class="skill-node-top"><span>T'+node.tier+'</span><b>'+node.name+'</b><em>'+(unlocked?"습득 완료":available?"습득 가능":"잠김")+'</em></div><p>'+node.description+'</p><small>'+node.effect+'</small><button type="button" class="action-button '+(unlocked?"secondary":"")+'" data-skill="'+node.id+'" '+(!available?"disabled":"")+'>'+(unlocked?"습득 완료":available?"포인트 1 사용":"선행 스킬 필요")+'</button></article>';
  }).join("");
  return '<section class="skill-group"><header><strong>'+group.label+'</strong><small>'+group.name+'</small></header><div class="skill-group-nodes">'+cards+'</div></section>';
 }).join("");
 host.dataset.valid=String(skillState.valid);
}

function researchRemaining(r){return Math.max(0,(Number(r?.time)||0)-(S.researchProgress||0))}
function formatResearchTime(seconds){const total=Math.max(0,Math.ceil(seconds));const minutes=Math.floor(total/60),secs=total%60;return minutes?minutes+"분 "+String(secs).padStart(2,"0")+"초":secs+"초"}
function researchNeedsHTML(r){const needs=calculateResearchSampleRequirements(r.need,S.skills,r),bonusActive=r.sampleReductionAllowed===true&&calculateSkillBonuses(S.skills).allowedResearchSampleMultiplier<1;return (bonusActive?'<span class="research-sample-efficiency">Sample Efficiency · 허용 연구 샘플 소비량 −5%</span>':"")+Object.entries(needs).map(([id,n])=>{const item=RESOURCE[id],have=availableItemCount(S,id),ok=have>=n;return '<span class="research-resource '+(ok?"ready":"missing")+'"><b>'+'<i class="buffer-item-art">'+renderIndustrialItemIcon(id,22)+'</i> '+(item?.name||id)+'</b><small>필요 '+fmt(n)+'개 · 사용 가능 '+fmt(have)+'개'+(ok?"":" · 부족 "+fmt(n-have)+'개')+'</small></span>'}).join("")}
function updateResearchCountdownDisplays(){if(!S.activeResearch)return;const r=RESEARCH.find(x=>x.id===S.activeResearch);if(!r)return;const label="남은 시간 "+formatResearchTime(researchRemaining(r));const node=$("research-countdown");if(node)node.textContent=label;const modal=$("building-research-countdown");if(modal)modal.textContent=label}
function renderResearch(){const done=S.research.length;$("research-progress-label").textContent=done+" / "+RESEARCH.length;$("research-percent").textContent=Math.round(done/RESEARCH.length*100)+"%";$("research-progress-bar").style.width=done/RESEARCH.length*100+"%";$("research-tree").innerHTML=RESEARCH.map(r=>{const complete=S.research.includes(r.id),available=!complete&&(!r.requires||r.requires.every(id=>S.research.includes(id)));const active=S.activeResearch===r.id;return '<div class="research-node '+(complete?"complete":available?"available":"")+'"><span class="research-icon">'+r.icon+'</span><div class="research-info"><strong>'+r.name+'</strong><p>'+r.desc+'</p><div class="research-requirements">'+researchNeedsHTML(r)+'</div><small>연구 시간 '+r.time+'초 · 연구 비용 '+fmt(r.cost)+' D</small>'+(active?'<b class="research-countdown" id="research-countdown">남은 시간 '+formatResearchTime(researchRemaining(r))+'</b>':"")+'</div><button class="action-button '+(complete?"secondary":available?"":"secondary")+'" data-research="'+r.id+'" '+(!available||active?"disabled":"")+'>'+(complete?"완료":active?"연구 중":available?"연구 시작":"잠김")+'</button></div>'}).join("");document.querySelectorAll("[data-research]").forEach(btn=>btn.onclick=()=>startResearch(btn.dataset.research));renderSkillTree()}
function renderMissions(){
 const q=getQuest(),completed=Math.min(QUESTS.length,Math.max(0,S.questIndex||0)),percent=Math.round(completed/QUESTS.length*100),activeChapter=q?.chapter??7;
 const progressLabel=$("campaign-progress-label"),progressBar=$("campaign-progress-bar"),chapterLabel=$("campaign-chapter-label"),rewardLabel=$("campaign-next-reward");
 $("orbit-level").textContent=String(completed).padStart(2,"0")+" / "+QUESTS.length;
 if(progressLabel)progressLabel.textContent=completed+" / "+QUESTS.length+" 미션 · "+percent+"%";
 if(progressBar)progressBar.style.width=percent+"%";
 if(chapterLabel)chapterLabel.textContent=q?"CHAPTER "+String(q.chapter+1).padStart(2,"0")+" / 08 · "+CAMPAIGN_CHAPTERS[q.chapter]:"ALL CHAPTERS COMPLETE";
 if(rewardLabel)rewardLabel.textContent=q?"다음 보상 +"+fmt(q.reward)+" D":"캠페인 모든 보상 획득";
 $("story-chapters").innerHTML=CAMPAIGN_CHAPTERS.map((name,index)=>{const missions=QUESTS.filter(row=>row.chapter===index),done=missions.filter(row=>QUESTS.indexOf(row)<completed).length,status=done===missions.length?"complete":index===activeChapter?"active":"";return '<div class="chapter-chip '+status+'"><small>CHAPTER '+String(index+1).padStart(2,"0")+'</small><strong>'+name+'</strong><span>'+done+' / '+missions.length+'</span></div>'}).join("");
 const displayOrder=q?[q,...QUESTS.slice(0,completed),...QUESTS.slice(completed+1)]:QUESTS.slice();
 $("mission-list").innerHTML=displayOrder.map(m=>{const index=QUESTS.indexOf(m),isDone=index<completed,isActive=index===completed,progress=isActive?Math.min(m.max,Math.max(0,m.progress(S))):isDone?m.max:0,progressPercent=Math.round(progress/m.max*100),status=isDone?"완료":isActive?"진행 중":"잠김";return '<article class="mission-card '+(isDone?"completed":isActive?"active":"locked")+'" data-mission-id="'+m.id+'" data-mission-state="'+(isDone?"complete":isActive?"active":"locked")+'"><div class="mission-context">CHAPTER '+String(m.chapter+1).padStart(2,"0")+' · MISSION '+String(index+1).padStart(2,"0")+'</div><div class="mission-head"><strong><i class="mission-number">'+String(index+1).padStart(2,"0")+'</i>'+m.title+'</strong><span>'+status+'</span></div><p>'+m.desc+'</p><div class="mission-card-footer"><div class="mission-reward">완료 보상 · '+fmt(m.reward)+' D</div>'+(isActive?'<b class="mission-subprogress">'+progress+' / '+m.max+' 조건</b>':"")+'</div>'+(isActive?'<div class="mission-progress" aria-label="현재 미션 진행률"><i style="width:'+progressPercent+'%"></i></div>':"")+'</article>'}).join("");
 $("orbit-dialogue").textContent=q?q.orbit:"“모든 캠페인 목표가 달성되었습니다. 이제 원하는 방향으로 공장을 계속 발전시키세요.”";
}

function addInput(b,id,qty,meta={quality:90,purity:90,synthetic:false}){
 b.input??={};b.inputMeta??={};b.inputStackIDs??={};
 b.input[id]=(b.input[id]||0)+qty;
 const old=b.inputMeta[id]||{quality:90,purity:90,synthetic:false},before=b.input[id]-qty,total=b.input[id];
 b.inputMeta[id]={quality:(old.quality*before+meta.quality*qty)/total,purity:(old.purity*before+meta.purity*qty)/total,synthetic:old.synthetic||!!meta.synthetic};
 const lineage=meta.sourceStackIDs||meta.lineageStackIDs;
 if(Array.isArray(lineage)&&lineage.length)b.inputStackIDs[id]=[...new Set([...(b.inputStackIDs[id]||[]),...lineage])];
 markDirty();
}
function recipeFor(b){const d=buildingDef(b.type);if(b.recipeId&&CATALOG_RECIPES[b.recipeId])return CATALOG_RECIPES[b.recipeId];if(d?.defaultRecipe&&CATALOG_RECIPES[d.defaultRecipe])return CATALOG_RECIPES[d.defaultRecipe];if(d?.recipe)return RECIPES[d.recipe];if(b.type==="variantLab")return VARIANT_RECIPES[b.variant||"doronium_blue"];return null}
function recipeSupportsStation(recipe,station){return !!recipe&&(recipe.station===station||Array.isArray(recipe.stations)&&recipe.stations.includes(station))}
function canConsumeRecipe(b,r){return Object.entries(r.inputs).every(([id,n])=>(b.input?.[id]||0)+availableItemCount(S,id)>=n)}
function consumeRecipe(b,r){
 if(!canConsumeRecipe(b,r))return null;
 const inventoryNeed={},bufferNeed={};
 for(const[id,n]of Object.entries(r.inputs)){
  const buffered=Math.min(n,b.input?.[id]||0),remaining=n-buffered;
  if(buffered>0)bufferNeed[id]=buffered;
  if(remaining>0)inventoryNeed[id]=remaining;
 }
 const machineID=String(b.uid||b.type),buildingInputOwner="MACHINE_INPUT:"+machineID,processOwner="MACHINE_PROCESS:"+machineID;
 for(const[id,quantity]of Object.entries(bufferNeed)){
  if(!canRecordCustodyTransfer(S.runtime,{itemID:id,quantity,fromOwner:buildingInputOwner,toOwner:processOwner}))return null;
 }
 for(const[id,quantity]of Object.entries(inventoryNeed)){
  if(!canRecordCustodyTransfer(S.runtime,{itemID:id,quantity,fromOwner:"INVENTORY",toOwner:processOwner}))return null;
 }
 const transaction=captureItemTransaction(b);
 const ownerID="recipe:"+machineID;
 const reservations=reserveItemBatch(S,inventoryNeed,ownerID);
 if(!reservations)return null;
 const committed=reservations.length?commitItemReservations(S,reservations):[];
 if(!committed){restoreItemTransaction(transaction,b);return null}
 const committedByItem=new Map();
 for(const stack of committed){
  const row=committedByItem.get(stack.itemID)||{quantity:0,quality:0,purity:0,synthetic:false,stackIDs:[]};
  row.quantity+=stack.quantity;row.quality+=stack.quality*stack.quantity;row.purity+=stack.purity*stack.quantity;
  row.synthetic=row.synthetic||stack.synthetic;row.stackIDs.push(stack.runtimeID,...(Array.isArray(stack.sourceStackIDs)?stack.sourceStackIDs:[]));committedByItem.set(stack.itemID,row);
 }
 for(const[id,quantity]of Object.entries(inventoryNeed)){
  if((committedByItem.get(id)?.quantity||0)!==quantity){restoreItemTransaction(transaction,b);return null}
 }
 let qsum=0,psum=0,weight=0,hasSynthetic=false;
 const sourceStackIDs=[];
 const absorb=(meta,quantity,lineage=[])=>{
  const q=Number(meta?.quality??90),p=Number(meta?.purity??90);
  qsum+=q*quantity;psum+=p*quantity;weight+=quantity;hasSynthetic=hasSynthetic||!!meta?.synthetic;
  sourceStackIDs.push(...lineage);
 };
 const pending=[];
 for(const[id,quantity]of Object.entries(bufferNeed)){
  const meta=b.inputMeta?.[id]||{quality:90,purity:90,synthetic:false};
  const lineage=b.inputStackIDs?.[id]||[];
  pending.push({id,quantity,from:buildingInputOwner,to:processOwner,meta,lineage});
  absorb(meta,quantity,lineage);
 }
 for(const[id,row]of committedByItem){
  const meta={quality:row.quality/row.quantity,purity:row.purity/row.quantity,synthetic:row.synthetic};
  pending.push({id,quantity:row.quantity,from:"INVENTORY",to:processOwner,meta,lineage:row.stackIDs});
  absorb(meta,row.quantity,row.stackIDs);
 }
 for(const transfer of pending){
  if(!recordCustody(transfer.id,transfer.quantity,transfer.from,transfer.to,"RECIPE_CONSUMPTION",transfer.meta,transfer.lineage)){
   restoreItemTransaction(transaction,b);return null;
  }
 }
 for(const[id,quantity]of Object.entries(bufferNeed)){
  b.input[id]-=quantity;
  if(b.input[id]<=0){delete b.input[id];delete b.inputMeta[id];if(b.inputStackIDs)delete b.inputStackIDs[id]}
 }
 syncLegacyInventory(S);markDirty();
 return {quality:weight?qsum/weight:90,purity:weight?psum/weight:90,synthetic:hasSynthetic,sourceStackIDs:[...new Set(sourceStackIDs)]};
}
function createOutput(b,id,qty,meta,sourceOwner=null){
 const machineID=String(b.uid||b.type),fromOwner=sourceOwner?String(sourceOwner):"MACHINE_PROCESS:"+machineID,toOwner="MACHINE_OUTPUT:"+machineID;
 const quantity=Math.floor(Number(qty));
 if(!Number.isSafeInteger(quantity)||quantity<=0||(!RESOURCE[id]&&!CATALOG_ITEMS[id]))return false;
 if(!canRecordCustodyTransfer(S.runtime,{itemID:id,quantity,fromOwner,toOwner}))return false;
 const lineage=[...new Set(meta?.sourceStackIDs||[])],packageMatch=/^pack([123])_/.exec(String(id)),outputMeta={...meta,sourceStackIDs:lineage,...(packageMatch?{packaging:{...(meta?.packaging||{}),stage:Number(packageMatch[1])}}:{})};
 const payload={id,qty:quantity,meta:outputMeta,stackID:"CS-"+machineID+"-"+S.tick+"-"+id};
 const previous={output:structuredClone(b.output??null),completionBuffer:structuredClone(b.completionBuffer??null),status:b.status,outputDir:b.outputDir};
 if(!commitCompletionBuffer(b,payload)){b.status="PAUSED_OUTPUT";return false}
 const event=recordCustody(id,quantity,fromOwner,toOwner,"PRODUCTION_OUTPUT",outputMeta,lineage);
 if(!event){
  b.output=previous.output;b.completionBuffer=previous.completionBuffer;b.status=previous.status;b.outputDir=previous.outputDir;
  return false;
 }
 b.productionHistory=Array.isArray(b.productionHistory)?b.productionHistory:[];
 b.productionHistory.push({tick:S.tick,seconds:S.seconds,itemID:String(id),quantity,quality:Number(outputMeta.quality??90),purity:Number(outputMeta.purity??90)});
 if(b.productionHistory.length>120)b.productionHistory.splice(0,b.productionHistory.length-120);
 b.status="PAUSED_OUTPUT";S.stats.produced[id]=(S.stats.produced[id]||0)+quantity;
 log((RESOURCE[id]?.name||CATALOG_ITEMS[id]?.name||id)+" 생산 · "+fmt(quantity)+"개");markDirty();questCheck();return true;
}function isBridgeType(type){return ["catalog_wood_bridge","catalog_iron_bridge","catalog_concrete_bridge"].includes(type)}
function isBridgeBuilding(building){return !!building&&isBridgeType(building.type)}
function placeBuilding(type,x,y){const d=buildingDef(type);if(!d)return false;const floor=activeFactoryFloor();if(S.player.layer==="mine"){toast("지하 광산에서는 공장 시설을 설치할 수 없습니다.","warn");return false}if(!canBuildOnIndustrialPlot(S.industrial,x,y,floor)){toast("이곳은 아직 구매하지 않은 공장 부지입니다. 공장 확장에서 먼저 해금하세요.","warn");return false}if(S.buildings.length>=BUILDING_LIMIT){toast("현재 공장 설비 한도 "+BUILDING_LIMIT+"개에 도달했습니다.","warn");return false}if(buildingAt(x,y,floor)){toast("이미 시설이 설치된 타일입니다.","warn");return false}const node=floor===0?tileNode(x,y):null;if(isBridgeType(type)&&node?.type!=="water"){toast("다리는 강이나 수로의 물 타일 위에 설치해야 합니다.","warn");return false}if(type==="pump"&&node?.type!=="water"){toast("정수 펌프는 수원지 위에 설치해야 합니다.","warn");return false}if(type==="fluidPump"&&!["water","oil"].includes(node?.type)){toast("산업용 유체 펌프는 수원 또는 유정 위에 설치해야 합니다.","warn");return false}if(type==="catalog_oil_drill"&&node?.type!=="oil"){toast("원유 시추기는 석유 지대의 유정 위에 설치해야 합니다.","warn");return false}if(["minerIron","minerCopper","minerCoal"].includes(type)){toast("광물은 지하 광산에서 곡괭이로 직접 채굴하세요.","warn");return false}if(floor>0&&(type==="doriFarm"||type==="catalog_dori_harvester")){toast("고기가 자라는 나무 자동 수확기는 원료 공급원이 있는 1층에 설치하세요.","warn");return false}if((type==="doriFarm"||type==="catalog_dori_harvester")&&node?.type==="meatTree"){toast("자동 수확기는 고기가 자라는 나무 옆의 구매 부지에 설치하세요.","warn");return false}if((type==="doriFarm"||type==="catalog_dori_harvester")&&!findNearbyDoriNode(x,y)){toast("돌이고기 자동 수확기는 고기가 자라는 나무 주변에 설치해야 합니다.","warn");return false}if(node&&["water","wood","meatTree","birchTree","rubberTree","barkTree","frozenTree","fireTree","grassPatch","heatCrystalNode","coldCrystalNode","oil","mineEntrance"].includes(node.type)&&!["pump","fluidPump","doriFarm","catalog_dori_harvester","catalog_oil_drill","catalog_wood_bridge","catalog_iron_bridge","catalog_concrete_bridge"].includes(type)&&!(type==="beltAdaptive"&&node.type==="grassPatch")){toast("이 타일에는 해당 시설을 설치할 수 없습니다.","warn");return false}if(!unlockOk(d)){toast("필요한 기술 연구를 먼저 완료하세요.","warn");return false}if(!canAfford(d)){toast("건설 자원이 부족합니다.","warn");return false}const hasCatalogItem=!!d.catalogItemId&&availableItemCount(S,d.catalogItemId)>0;if(hasCatalogItem){if(!takeItem(d.catalogItemId,1)){toast("설비 아이템을 차감하지 못했습니다. 건설을 취소했습니다.","warn");return false}}else if(!takeItems(d.materials)){toast("건설 재료 또는 설비 아이템이 부족합니다. 자금은 사용하지 않았습니다.","warn");return false}S.money-=buildingMoneyCost(d);const b={uid:nextBuildingUID(),type,x,y,floor,dir:1,progress:0,elapsed:0,condition:100,input:{},inputMeta:{},output:null,outputDir:1,status:"IDLE",autoFeed:true,variant:"doronium_blue",recipeId:d.defaultRecipe||null,temp:25,pressure:0,fuelTimer:0,moveTimer:0,conveyorType:d.conveyorType||null,conveyorSpeed:d.conveyorSpeed||1,conveyorCapacity:d.conveyorCapacity||4,valveOpen:type==="fluidValve"?true:undefined,fluidAmount:type==="fluidTank"?0:undefined,fluidType:null,fluidCapacityL:d.fluidCapacityL,fluidRateLps:d.fluidRateLps};S.buildings.push(b);markSceneDirty();S.stats.built[type]=(S.stats.built[type]||0)+1;selectedBuilding=b.uid;selectedBuild=null;log(d.name+" 건설 완료");toast(d.name+" 설치 완료");playTone(580,.1,"triangle");markDirty();renderAll();questCheck();return true}
function isWalkable(x,y){
 if(x<0||y<0||x>=WORLD_W||y>=WORLD_H)return false;
 if(S.player.layer==="mine")return mineTunnelAt(x,y);
 if(S.industrialWorldEnabled){
  const inside=isIndustrialCellInsideEstate(x,y,S.industrial?.origin||INDUSTRIAL_ORIGIN);
  if(inside?isIndustrialPlotCellBlocked(S.industrial,x,y,activeFactoryFloor()):!isIndustrialServiceRoadCell(S.industrial,x,y))return false;
 }
 const building=buildingAt(x,y);if(building&&!isBridgeBuilding(building))return false;
 const node=tileNode(x,y);return !node||node.amount<=0||isBridgeBuilding(building);
}
function findPlayerPath(startX,startY,goalX,goalY){
 if(goalX===startX&&goalY===startY)return [];
 if(!isWalkable(goalX,goalY))return null;
 const start=startX+","+startY,goal=goalX+","+goalY,queue=[{x:startX,y:startY}],came=new Map([[start,null]]);let found=false;
 for(let head=0;head<queue.length&&head<1200;head++){
  const p=queue[head];
  for(const d of DIRS){
   const x=p.x+d.x,y=p.y+d.y,key=x+","+y;
   const doorBlocked=S.industrialWorldEnabled&&S.player.layer!=="mine"&&isIndustrialMovementBlocked(S.industrial,p.x,p.y,x,y,activeFactoryFloor());
   if(came.has(key)||!isWalkable(x,y)||doorBlocked)continue;
   came.set(key,p.x+","+p.y);if(key===goal){found=true;break}queue.push({x,y});
  }
  if(found)break;
 }
 if(!found)return null;
 const path=[];let key=goal;while(key!==start){const [x,y]=key.split(",").map(Number);path.push({x,y});key=came.get(key)}
 return path.reverse();
}
function movePlayerTo(x,y,onArrive=null){const origin=playerMotion.path.length?playerMotion.path[playerMotion.path.length-1]:{x:S.player.x,y:S.player.y};const path=findPlayerPath(origin.x,origin.y,x,y);if(path===null){toast("이동 경로가 막혀 있습니다.","warn");return false}playerMotion.path=playerMotion.path.concat(path);playerMotion.onArrive=onArrive;if(!playerMotion.path.length){playerMotion.moving=false;const fn=playerMotion.onArrive;playerMotion.onArrive=null;if(fn)fn()}return true}
function approachTile(x,y,onArrive=null){const origin=playerMotion.path.length?playerMotion.path[playerMotion.path.length-1]:{x:S.player.x,y:S.player.y},options=[];for(const d of DIRS){const nx=x+d.x,ny=y+d.y;if(!isWalkable(nx,ny))continue;const path=findPlayerPath(origin.x,origin.y,nx,ny);if(path!==null)options.push({path,nx,ny})}options.sort((a,b)=>a.path.length-b.path.length);if(!options.length){toast("대상 주변으로 접근할 경로가 없습니다.","warn");return false}const best=options[0];playerMotion.path=playerMotion.path.concat(best.path);playerMotion.onArrive=onArrive;if(!best.path.length){const fn=playerMotion.onArrive;playerMotion.onArrive=null;if(fn)fn()}return true}
function adventureMode(){return S.player.viewMode!=="map"}
function setViewMode(mode){
 clearAdventureInput();lookPointer=null;
 if(S.player.layer==="mine"&&mode==="map"){toast("광산 내부에서는 1인칭 또는 3인칭만 사용할 수 있습니다.","warn");return}
 let next=["first","third","map"].includes(mode)?mode:"first";
 if(next!=="map"&&world3d.backend!=="webgl"){toast("이 기기는 WebGL 3D 시점을 지원하지 않아 전략 지도를 사용합니다.","warn");next="map"}
 S.player.viewMode=next;playerMotion.path=[];playerMotion.onArrive=null;
 if(next==="map"){playerMotion.x=S.player.x;playerMotion.z=S.player.y;playerMotion.y=0;world3d.setViewMode?.("map");centerCamera()}
 else{world3d.setViewMode?.(next);world3d.center(S.player.x,S.player.y)}
 document.querySelectorAll("[data-view-mode]").forEach(b=>b.classList.toggle("active",b.dataset.viewMode===next));
 $("app-layout").classList.toggle("adventure-active",next!=="map");
 $("world-frame").classList.toggle("adventure-active",next!=="map");
 if($("adventure-crosshair"))$("adventure-crosshair").hidden=next==="map";
 syncCargoActionControls();
 if($("world-help"))$("world-help").innerHTML=next==="map"?"<b>키보드 조작</b><span>WASD 이동 · +/- 확대/축소</span><span>마우스 이동으로 시점 회전 · Esc 메뉴 닫기</span><span>B 건설 · O 운영 · I 창고 · C 도감 · T 연구 · J 임무</span>":"<b>공장 조작</b><span>WASD 이동 · Shift 달리기 · Space 점프 · E 상호작용</span><span>화물: E 집기/투입 · Z/Q/R 조작 (모바일은 화물 버튼 표시)</span><span>판매: 원료·비포장 → 판매소 / 1·2·3차 포장 → 항구 투입구</span><span>마우스 시점 회전 · 좌클릭 채집/사용 · V 시점 전환 · M 지도 · B/O/I/C/T/J 메뉴</span>";
 renderHud();drawWorld();markDirty();
}
function isAdventureCellFree(x,z,allowCurrentCell=true){
 const cx=Math.floor(x+.5),cz=Math.floor(z+.5);
 if(S.player.layer==="mine")return cx>=0&&cz>=0&&cx<MINE_W&&cz<MINE_H&&mineTunnelAt(cx,cz);
 if(cx<0||cz<0||cx>=WORLD_W||cz>=WORLD_H)return false;
 if(allowCurrentCell&&cx===Math.floor(playerMotion.x+.5)&&cz===Math.floor(playerMotion.z+.5))return true;
 if(S.industrialWorldEnabled&&S.player.layer!=="mine"){
  const inside=isIndustrialCellInsideEstate(cx,cz,S.industrial?.origin||INDUSTRIAL_ORIGIN);
  if(inside?isIndustrialPlotCellBlocked(S.industrial,cx,cz,activeFactoryFloor()):!isIndustrialServiceRoadCell(S.industrial,cx,cz))return false;
  const fromX=Math.floor(playerMotion.x+.5),fromZ=Math.floor(playerMotion.z+.5);
  if((fromX!==cx||fromZ!==cz)&&isIndustrialMovementBlocked(S.industrial,fromX,fromZ,cx,cz,activeFactoryFloor()))return false;
 }
 const node=tileNode(cx,cz);return !buildingAt(cx,cz)&&(!node||Number(node.amount)<=0);
}
// Model the player as a small circle instead of a point. Sampling its perimeter
// prevents clipping locked plot walls, building corners and mine tunnel edges.
const ADVENTURE_PLAYER_COLLISION_RADIUS = 0.28;
const ADVENTURE_PLAYER_COLLISION_SAMPLES = 12;
function isAdventurePlayerFootprintFree(x,z){
 const radius=ADVENTURE_PLAYER_COLLISION_RADIUS;
 if(!isAdventureCellFree(x,z,false))return false;
 for(let index=0;index<ADVENTURE_PLAYER_COLLISION_SAMPLES;index++){
  const angle=(Math.PI*2*index)/ADVENTURE_PLAYER_COLLISION_SAMPLES;
  const sampleX=x+Math.cos(angle)*radius;
  const sampleZ=z+Math.sin(angle)*radius;
  if(!isAdventureCellFree(sampleX,sampleZ,false))return false;
 }
 return true;
}
function findNearestSafeSurfacePosition(x,y){
 const startX=clamp(Math.round(Number(x)||0),0,WORLD_W-1),startY=clamp(Math.round(Number(y)||0),0,WORLD_H-1);
 const queue=[{x:startX,y:startY}],visited=new Set([startX+","+startY]);
 for(let head=0;head<queue.length;head++){
  const point=queue[head];
  if(isAdventureCellFree(point.x,point.y,false))return point;
  for(const direction of DIRS){
   const nx=point.x+direction.x,ny=point.y+direction.y,key=nx+","+ny;
   if(nx<0||ny<0||nx>=WORLD_W||ny>=WORLD_H||visited.has(key))continue;
   visited.add(key);queue.push({x:nx,y:ny});
  }
 }
 return null;
}
function restorePlayerToSafePosition({persist=true}={}){
 clearAdventureInput();lookPointer=null;
 const old={layer:S.player.layer,x:S.player.x,y:S.player.y};
 if(S.player.layer==="mine"){
  const x=clamp(Math.round(Number(S.player.x)||3),0,MINE_W-1),y=clamp(Math.round(Number(S.player.y)||12),0,MINE_H-1);
  const safe=mineTunnelAt(x,y)?{x,y}:{x:3,y:12};
  S.player.x=safe.x;S.player.y=safe.y;playerMotion.x=safe.x;playerMotion.z=safe.y;
 }else{
  S.player.layer="surface";
  const safe=findNearestSafeSurfacePosition(S.player.x,S.player.y)||findNearestSafeSurfacePosition(INDUSTRIAL_START_POSITION.x,INDUSTRIAL_START_POSITION.z);
  if(safe){S.player.x=safe.x;S.player.y=safe.y;playerMotion.x=safe.x;playerMotion.z=safe.y;}
 }
 playerMotion.y=0;playerMotion.velocityY=0;playerMotion.grounded=true;
 playerMotion.path=[];playerMotion.moving=false;playerMotion.onArrive=null;
 playerMotion.yaw=Number(S.player.yaw)||0;playerMotion.pitch=clamp(Number(S.player.pitch??-.12),-1.25,1.25);
 const changed=old.layer!==S.player.layer||old.x!==S.player.x||old.y!==S.player.y;
 if(changed&&persist)markDirty();
 if(changed){if(S.player.viewMode==="map")centerCamera();else world3d.center(playerMotion.x,playerMotion.z);}
 return changed;
}
function updatePlayerMotion(dt){
 if(S.paused){playerMotion.moving=false;playerMotion.speed=0;return}
 if(!adventureMode()){
  const stickStrength=Math.min(1,Math.hypot(mobileMoveVector.x,mobileMoveVector.y));
  if(stickStrength>.18){
   mobileMapMoveCooldown=Math.max(0,mobileMapMoveCooldown-Math.max(0,Number(dt)||0));
   if(!playerMotion.path.length&&mobileMapMoveCooldown<=0){
    const horizontal=Math.abs(mobileMoveVector.x)>=Math.abs(mobileMoveVector.y);
    const moveX=horizontal?Math.sign(mobileMoveVector.x):0;
    const moveY=horizontal?0:-Math.sign(mobileMoveVector.y);
    const nextX=clamp(S.player.x+moveX,0,WORLD_W-1),nextY=clamp(S.player.y+moveY,0,WORLD_H-1);
    if((moveX||moveY)&&isWalkable(nextX,nextY))movePlayer(moveX,moveY);
    mobileMapMoveCooldown=.2+(1-stickStrength)*.16;
   }
  }else mobileMapMoveCooldown=0;
  if(!playerMotion.path.length){playerMotion.moving=false;playerMotion.speed=0;return}
  const pathStartX=playerMotion.x,pathStartZ=playerMotion.z,pathElapsed=Math.max(0,Number(dt)||0);
  let remaining=pathElapsed*4.2;playerMotion.moving=true;
  while(remaining>0&&playerMotion.path.length){
   const target=playerMotion.path[0],dx=target.x-playerMotion.x,dz=target.y-playerMotion.z,dist=Math.hypot(dx,dz);
   if(dist<.0001||remaining>=dist){playerMotion.x=target.x;playerMotion.z=target.y;remaining-=dist;playerMotion.path.shift();S.player.x=target.x;S.player.y=target.y;revealAround();markDirty()}
   else{playerMotion.x+=dx/dist*remaining;playerMotion.z+=dz/dist*remaining;remaining=0}
   if(Math.abs(dx)+Math.abs(dz)>.0001)playerMotion.facing=Math.atan2(dx,dz)
  }
  playerMotion.speed=pathElapsed>0?Math.hypot(playerMotion.x-pathStartX,playerMotion.z-pathStartZ)/pathElapsed:0;
  playerMotion.moving=playerMotion.speed>0.005;
  if(!playerMotion.path.length){playerMotion.moving=false;playerMotion.speed=0;const fn=playerMotion.onArrive;playerMotion.onArrive=null;if(fn)fn()}
  return;
 }
 const forward=(adventureKeys.has("w")||adventureKeys.has("arrowup")?1:0)-(adventureKeys.has("s")||adventureKeys.has("arrowdown")?1:0)+mobileMoveVector.y;
 const side=(adventureKeys.has("d")||adventureKeys.has("arrowright")?1:0)-(adventureKeys.has("a")||adventureKeys.has("arrowleft")?1:0)+mobileMoveVector.x;
 const inputMagnitude=Math.hypot(forward,side),length=Math.max(1,inputMagnitude);
 const speed=(adventureKeys.has("shift")?7.1:4.6)*Math.min(1,inputMagnitude)*Math.max(0,Number(dt)||0);
 const fx=-Math.sin(playerMotion.yaw),fz=-Math.cos(playerMotion.yaw);
 const dx=(fx*forward+Math.cos(playerMotion.yaw)*side)/length*speed;
 const dz=(fz*forward-Math.sin(playerMotion.yaw)*side)/length*speed;
 let moved=false;
 const movementStartX=playerMotion.x,movementStartZ=playerMotion.z;
 const estateOrigin=S.industrial?.origin||INDUSTRIAL_ORIGIN,estateTiles=INDUSTRIAL_ESTATE_TILE_SIZE,gateRoadEnd=estateOrigin.z+estateTiles+18-.35;const minX=S.player.layer==="mine"?.35:S.industrialWorldEnabled?estateOrigin.x+.35:.35,maxX=S.player.layer==="mine"?MINE_W-.35:S.industrialWorldEnabled?estateOrigin.x+estateTiles-.35:WORLD_W-.35,minZ=S.player.layer==="mine"?.35:S.industrialWorldEnabled?estateOrigin.z+.35:.35,maxZ=S.player.layer==="mine"?MINE_H-.35:S.industrialWorldEnabled?gateRoadEnd:WORLD_H-.35;
 // Substep long frame deltas so a resumed or delayed frame cannot tunnel through an occupied tile.
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.2));
 const stepDx=dx/steps,stepDz=dz/steps;
 for(let i=0;i<steps;i++){
  const nextX=clamp(playerMotion.x+stepDx,minX,maxX);
  const stepX=S.player.layer==="mine"?0:Math.abs(surfaceElevation(nextX,playerMotion.z)-surfaceElevation(playerMotion.x,playerMotion.z));
  const blockedX=S.industrialWorldEnabled&&S.player.layer!=="mine"&&isIndustrialMovementBlocked(S.industrial,playerMotion.x,playerMotion.z,nextX,playerMotion.z,activeFactoryFloor());if(!blockedX&&isAdventurePlayerFootprintFree(nextX,playerMotion.z)&&stepX<=(playerMotion.y>7?18:12)&&Math.abs(nextX-playerMotion.x)>.0001){playerMotion.x=nextX;moved=true}
  const nextZ=clamp(playerMotion.z+stepDz,minZ,maxZ);
  const stepZ=S.player.layer==="mine"?0:Math.abs(surfaceElevation(playerMotion.x,nextZ)-surfaceElevation(playerMotion.x,playerMotion.z));
  const blockedZ=S.industrialWorldEnabled&&S.player.layer!=="mine"&&isIndustrialMovementBlocked(S.industrial,playerMotion.x,playerMotion.z,playerMotion.x,nextZ,activeFactoryFloor());if(!blockedZ&&isAdventurePlayerFootprintFree(playerMotion.x,nextZ)&&stepZ<=(playerMotion.y>7?18:12)&&Math.abs(nextZ-playerMotion.z)>.0001){playerMotion.z=nextZ;moved=true}
 }
 const movementElapsed=Math.max(0,Number(dt)||0);
 playerMotion.speed=movementElapsed>0?Math.hypot(playerMotion.x-movementStartX,playerMotion.z-movementStartZ)/movementElapsed:0;
 playerMotion.moving=playerMotion.speed>0.005;
 if(playerMotion.moving)playerMotion.facing=Math.atan2(dx,dz);
 if(adventureKeys.has(" ")&&playerMotion.grounded){playerMotion.velocityY=34;playerMotion.grounded=false}
 if(!playerMotion.grounded){playerMotion.velocityY-=72*dt;playerMotion.y+=playerMotion.velocityY*dt;if(playerMotion.y<=0){playerMotion.y=0;playerMotion.velocityY=0;playerMotion.grounded=true}}
 const tileX=clamp(Math.floor(playerMotion.x+.5),0,(S.player.layer==="mine"?MINE_W:WORLD_W)-1),tileZ=clamp(Math.floor(playerMotion.z+.5),0,(S.player.layer==="mine"?MINE_H:WORLD_H)-1);
 if(tileX!==S.player.x||tileZ!==S.player.y){S.player.x=tileX;S.player.y=tileZ;if(S.player.layer==="surface")revealAround();markDirty()}
 S.player.yaw=playerMotion.yaw;S.player.pitch=playerMotion.pitch;
 if(mineHeld){mineCooldown-=dt;if(mineCooldown<=0){mineCooldown=.62/calculateSkillBonuses(S.skills).miningSpeedMultiplier;performAdventureAction()}}
 adventureHudClock+=dt;if(adventureHudClock>.15){adventureHudClock=0;updateAdventureHud()}
}
function updateAdventureHud(){
 syncCargoActionControls();
 const target=world3d.pickTarget(190);adventureTarget=target;
 renderMeatTreeStatus(target);
 const geology=S.player.layer==="mine"?mineGeologyForLevel(S.player.mineLevel):null;
 const label=$("target-label");if(label){const targetText=target?(target.mine?(RESOURCE[target.type]?.name||target.type)+" · "+target.depthY+"m":target.kind==="meatDrop"?"돌이고기 · E 키로 수집":target.kind==="resource"&&target.type==="meatTree"?"돌이 나무 · 바닥 생산 확인":target.kind==="mineEntrance"?"지하 광산 입구":target.kind==="mineExit"?"지상 출구":target.kind==="mineDescend"?"더 깊은 광맥으로":target.kind==="salesShop"?"산업 판매소 · 원료 판매 투입구":target.kind==="harbor"?"항구 · 포장 제품 출하 투입구":target.kind==="resource"?(RESOURCE[target.type]?.name||target.type):buildingDef(target.type)?.name||"산업 시설"):"주변 탐색 중";label.textContent=geology?geology.name+" · "+targetText:targetText;label.classList.toggle("target-found",!!target)}
 const mode=S.player.viewMode;$("view-first")?.classList.toggle("active",mode==="first");$("view-third")?.classList.toggle("active",mode==="third");$("view-map")?.classList.toggle("active",mode==="map");
}
function enterMine(){if(S.player.layer==="mine")return;clearAdventureInput();lookPointer=null;S.player.surfacePosition={x:playerMotion.x,y:playerMotion.z,yaw:playerMotion.yaw,pitch:playerMotion.pitch,viewMode:S.player.viewMode};S.player.layer="mine";S.player.mineLevel=clamp(Number(S.player.mineLevel)||1,1,MINE_LEVELS);S.player.viewMode="first";playerMotion={...playerMotion,x:3,z:12,y:0,velocityY:0,grounded:true,path:[],moving:false,yaw:0,pitch:-.06};S.player.x=3;S.player.y=12;world3d.setViewMode("first");closeControlPanel();toast("광산 진입 · 심도 "+Math.abs(mineFloorY(S.player.mineLevel))+"m");log("지하 광산 진입 · "+S.player.mineLevel+"층");markDirty();updateAdventureHud();drawWorld()}
function exitMine(){
 if(S.player.layer!=="mine")return;
 const pos=S.player.surfacePosition||{x:INDUSTRIAL_START_POSITION.x,y:INDUSTRIAL_START_POSITION.z,yaw:0,pitch:-.12,viewMode:"first"};
 clearAdventureInput();lookPointer=null;
 S.player.layer="surface";S.player.surfacePosition=null;
 S.player.x=Number(pos.x)||INDUSTRIAL_START_POSITION.x;S.player.y=Number(pos.y)||INDUSTRIAL_START_POSITION.z;
 S.player.yaw=Number(pos.yaw)||0;S.player.pitch=Number(pos.pitch??-.12);
 S.player.viewMode=pos.viewMode||"first";
 playerMotion={...playerMotion,x:S.player.x,z:S.player.y,y:0,velocityY:0,grounded:true,path:[],moving:false,yaw:S.player.yaw,pitch:S.player.pitch};
 restorePlayerToSafePosition({persist:false});
 world3d.setViewMode(S.player.viewMode);toast("지상으로 귀환했습니다.");markDirty();renderAll()
}
function descendMine(){clearAdventureInput();lookPointer=null;if(S.player.mineLevel>=MINE_LEVELS){toast("현재 도달 가능한 최심부입니다.","warn");return}S.player.mineLevel++;if(S.player.mineLevel>=3)claimSkillPoint("EXPLORATION_MINE_DEPTH_3");if(S.player.mineLevel>=5)claimSkillPoint("EXPLORATION_MINE_DEPTH_5");S.player.x=3;S.player.y=12;playerMotion={...playerMotion,x:3,z:12,y:0,velocityY:0,grounded:true,path:[],moving:false};toast("광산 "+S.player.mineLevel+"층 · Y "+mineFloorY(S.player.mineLevel)+"m");log("광산 심층 진입 · "+S.player.mineLevel+"층 · Y="+mineFloorY(S.player.mineLevel)+"m");markDirty();drawWorld()}
function harvestMineDeposit(node){
 if(S.player.layer!=="mine"||S.activeTool!=="pickaxe"){toast("곡괭이를 장착해야 광물을 채굴할 수 있습니다.","warn");return false}
 if(node.amount<=0){toast("광맥이 고갈되었습니다.","warn");return false}
 const amount=Math.min(node.amount,node.type.startsWith("doronium_")?1:node.type==="diamond"?1:2),id=node.type;
 if(!RESOURCE[id])return false;
 const qualityValue=Number.isFinite(Number(node.quality))?clamp(Number(node.quality),0,100):clamp(82+Math.floor((node.seed%1700)/100)+Math.max(0,node.level-2),80,99);
 const purityValue=Number.isFinite(Number(node.purity))?clamp(Number(node.purity),0,100):Math.min(99,86+node.level*2);
 const fromOwner="MINE_DEPOSIT:"+String(node.level)+":"+String(node.x)+":"+String(node.z);
 if(!addItem(id,amount,{quality:qualityValue,purity:purityValue,synthetic:false},true,fromOwner)){toast("광물 소유권 기록에 실패해 광맥을 보존했습니다.","warn");return false}
 node.amount-=amount;if(node.amount<=0)markSceneDirty();
 S.stats.gathered[id]=(S.stats.gathered[id]||0)+amount;
 log(RESOURCE[id].name+" 채굴 · "+amount+"개 · Y="+node.depthY+"m");toast(RESOURCE[id].name+" +"+amount+" · Y="+node.depthY+"m");
 playTone(480+node.level*50,.08,"triangle");questCheck();renderInventory();renderHud();markDirty();drawWorld();return true;
}
function selectTool(tool){if(tool!=="pickaxe"){toast("산업 공장에서는 도끼를 사용하지 않습니다.");return}S.activeTool="pickaxe";document.querySelectorAll("[data-tool]").forEach(b=>b.classList.toggle("active",b.dataset.tool==="pickaxe"));const label=$("equipped-tool-label");if(label)label.textContent="곡괭이 장착";toast("곡괭이 장착")}
let rapierCargoEngine=null,rapierCargoLoadPromise=null,rapierCargoLoadError=null;
async function ensureRapierCargoEngine(){
 if(rapierCargoEngine)return rapierCargoEngine;
 if(!rapierCargoLoadPromise){
  rapierCargoLoadPromise=(async()=>{
   const RAPIER=await loadRapierSingleton();
   // A fresh save slot or a mobile test fixture may not have created cargo
   // physics state yet. Initialize it before the Rapier runtime synchronizes.
   ensureCargoPhysicsState(S.runtime);
   const engine=createRapierCargoEngine(RAPIER,S.runtime,{solverIterations:8});
   engine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
   rapierCargoEngine=engine;rapierCargoLoadError=null;
   return engine;
  })().catch(error=>{
   rapierCargoLoadError=String(error?.message||error);
   rapierCargoLoadPromise=null;
   console.warn("Rapier cargo runtime could not initialize; using the local cargo fallback.",error);
   return null;
  });
 }
 return rapierCargoLoadPromise;
}
function advanceCargoPhysics(deltaSeconds){
 const environment=cargoPhysicsEnvironment();
 if(rapierCargoEngine)return rapierCargoEngine.advance(S.runtime,deltaSeconds,environment);
 return stepCargoPhysics(S.runtime,deltaSeconds,environment);
}
function cargoPhysicsStatus(){
 return rapierCargoEngine?.inspect?.()||{backend:"aabb-fallback",rapierVersion:RAPIER_VERSION,loading:!!rapierCargoLoadPromise,error:rapierCargoLoadError};
}
function cargoPhysicsEnvironment(){
 const staticColliders=[],conveyorSurfaces=[];
 for(const building of S.buildings||[]){
  if(!building||Number(building.floor||0)!==0)continue;
  const x=Number(building.x)*32,z=Number(building.y)*32;
  if(!Number.isFinite(x)||!Number.isFinite(z))continue;
  if(isBeltType(building.type)){
   const direction=DIRS[clamp(Math.floor(Number(building.dir)||0),0,3)];
   const speed=clamp(Number(building.conveyorSpeed)||Number(buildingDef(building.type)?.conveyorSpeed)||1,.1,3);
   conveyorSurfaces.push({x,z,halfX:14.5,halfZ:14.5,surfaceY:8.5,velocityX:direction.x*speed*18,velocityZ:direction.y*speed*18,grip:.78});
   continue;
  }
  if(["fluidPipe","fluidValve"].includes(building.type))continue;
  staticColliders.push({x,y:20,z,halfX:14,halfY:19,halfZ:14,restitution:.05});
 }
 return {floorY:0,gravity:-9.81,bounds:{minX:0,maxX:(WORLD_W-1)*32,minZ:0,maxZ:(WORLD_H-1)*32},staticColliders,conveyorSurfaces};
}
function updateCarriedCargoAnchor(){
 const physics=ensureCargoPhysicsState(S.runtime),id=physics.carriedBodyId;
 if(!id)return false;
 const body=physics.bodies.find(row=>row.id===id);
 if(!body){physics.carriedBodyId=null;return false}
 const floor=S.player.layer==="mine"?mineFloorY(S.player.mineLevel):0;
 const forwardX=-Math.sin(playerMotion.yaw),forwardZ=-Math.cos(playerMotion.yaw);
 body.x=playerMotion.x*32+forwardX*39;
 body.y=floor+Math.max(0,Math.floor(Number(S.player.floor)||0))*38+42+(Number(playerMotion.y)||0);
 body.z=playerMotion.z*32+forwardZ*39;
 body.angleY=(Number(playerMotion.yaw)||0)+(Number(body.carryYawOffset)||0);
 const halfYaw=body.angleY*.5;body.rotationQuat={x:0,y:Math.sin(halfYaw),z:0,w:Math.cos(halfYaw)};
 body.vx=body.vy=body.vz=body.angularVelocityY=0;
 body.sleeping=false;body.sleepTime=0;
 return true;
}
const cargoOutputCreationInFlight=new WeakMap();
async function createCargoFromBuildingOutput(building){
 if(!building||typeof building!=="object"||!building.output)return false;
 const pending=cargoOutputCreationInFlight.get(building);
 if(pending)return pending;
 const outputSnapshot=JSON.stringify(building.output);
 const operation=createCargoFromBuildingOutputInternal(building,outputSnapshot);
 cargoOutputCreationInFlight.set(building,operation);
 try{return await operation}
 finally{if(cargoOutputCreationInFlight.get(building)===operation)cargoOutputCreationInFlight.delete(building)}
}
async function createCargoFromBuildingOutputInternal(building,outputSnapshot){
 if(!building?.output||JSON.stringify(building.output)!==outputSnapshot)return false;
 if(world3d.backend!=="webgl"){toast("실제 3D 화물 운반은 WebGL 3D 모드에서 사용할 수 있습니다.","warn");return false}
 toast("실물 화물 물리 엔진을 준비하고 있습니다…");
 await ensureRapierCargoEngine();
 if(!building.output||JSON.stringify(building.output)!==outputSnapshot){toast("출력 버퍼가 변경되어 화물 전환을 취소했습니다.","warn");return false}
 const output=building.output,uid=String(building.uid||building.type);
 const payload={id:output.id,qty:output.qty,meta:{...(output.meta||{})},stackID:output.stackID||null};
 const fromOwner="MACHINE_OUTPUT:"+uid;
 if(!canRecordCustodyTransfer(S.runtime,{itemID:payload.id,quantity:payload.qty,fromOwner,toOwner:"GROUND_DROP"}))return false;
 const playerX=playerMotion.x*32,playerZ=playerMotion.z*32,buildingX=Number(building.x)*32,buildingZ=Number(building.y)*32;
 let dx=playerX-buildingX,dz=playerZ-buildingZ,length=Math.hypot(dx,dz);
 if(length<1){dx=-Math.sin(playerMotion.yaw);dz=-Math.cos(playerMotion.yaw);length=1}
 const spawnX=buildingX+dx/length*28,spawnZ=buildingZ+dz/length*28;
 const created=createCargoCrate(S.runtime,payload,{x:spawnX,y:12,z:spawnZ},{mass:8,halfX:11,halfY:11,halfZ:11});
 if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
 if(!created.ok){
  toast(created.reason==="BODY_LIMIT"?"동시에 운반할 수 있는 화물 상자 수는 48개입니다. 기존 상자를 창고로 옮기세요.":"출력물을 화물 상자로 전환하지 못했습니다.","warn");
  return false;
 }
 if(!recordCustody(payload.id,payload.qty,fromOwner,"CRATE:"+created.id,"OUTPUT_CRATED",payload.meta,payload.meta.sourceStackIDs||[])){
  removeCargoCrate(S.runtime,created.id);if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());return false;
 }
 clearCompletionBuffer(building);building.status="IDLE";
 log("실물 화물 상자 생성 · "+(RESOURCE[payload.id]?.name||payload.id)+" × "+fmt(payload.qty));
 toast("화물 상자를 바닥에 내렸습니다. 가까이 조준하고 E 키로 들어 올리세요.");
 markDirty();renderMachineDetails();renderInventory();drawWorld();
 return true;
}
function physicalSalesStationPosition(station){
 const site=station==="harbor"?INDUSTRIAL_OUTDOOR_SITES.harbor:INDUSTRIAL_OUTDOOR_SITES.salesShop;
 return {x:site.x*32,z:site.z*32+34};
}
function completePhysicalCargoSale(body,station,fromOwner=null,{quiet=false}={}){
 if(!body||!["salesShop","harbor"].includes(station))return false;
 const sale=resolvePhysicalSale(body.itemID,body.quantity,station,{resources:RESOURCE,catalog:CATALOG_ITEMS});
 if(!sale.ok){
  if(!quiet)toast(sale.reason==="PACKAGED_REQUIRES_HARBOR"?"포장 제품은 항구의 전용 출하 투입구에 넣어 주세요.":sale.reason==="HARBOR_REQUIRES_PACKAGED"?"항구는 1·2·3차 포장 제품만 받습니다.":"이 판매 구역에서 받을 수 없는 품목입니다. 상자는 그대로 유지됩니다.","warn");
  return false;
 }
 const source=String(fromOwner||(body.carried?"CARRIED:"+body.id:"CRATE:"+body.id));
 const destination=station==="harbor"?"HARBOR_SOLD":"MARKET_SOLD";
 if(!canRecordCustodyTransfer(S.runtime,{itemID:body.itemID,quantity:body.quantity,fromOwner:source,toOwner:destination}))return false;
 const before=structuredClone(S);
 if(!recordCustody(body.itemID,body.quantity,source,destination,station==="harbor"?"PHYSICAL_HARBOR_SALE":"PHYSICAL_MARKET_SALE",body.payload?.meta||{},body.payload?.meta?.sourceStackIDs||[])){
  if(!quiet)toast("판매 소유권 기록에 실패했습니다. 화물과 재고를 보존했습니다.","warn");
  return false;
 }
 if(!removeCargoCrate(S.runtime,body.id)){
  S=before;if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
  if(!quiet)toast("화물 회수에 실패해 판매를 취소했습니다.","warn");
  return false;
 }
 S.money=Math.max(0,Number(S.money)||0)+sale.revenue;
 S.stats.sold=Math.max(0,Math.floor(Number(S.stats.sold)||0))+sale.quantity;
 if(station==="harbor")S.stats.deliveryRevenue=Math.max(0,Number(S.stats.deliveryRevenue)||0)+sale.revenue;
 const runtime=S.runtime;
 if(!runtime.physicalSalesLedger||typeof runtime.physicalSalesLedger!=="object")runtime.physicalSalesLedger={nextReceiptID:1,totalCount:0,totalRevenue:0,receipts:[]};
 const ledger=runtime.physicalSalesLedger;
 if(!Array.isArray(ledger.receipts))ledger.receipts=[];
 ledger.receipts.push({id:"SALE-"+String(ledger.nextReceiptID++).padStart(6,"0"),station,itemID:body.itemID,quantity:sale.quantity,unitPrice:sale.unitPrice,revenue:sale.revenue,tick:Math.max(0,Math.floor(Number(S.tick)||0))});
 if(ledger.receipts.length>100)ledger.receipts.splice(0,ledger.receipts.length-100);
 ledger.totalCount=Math.max(0,Math.floor(Number(ledger.totalCount)||0))+1;
 ledger.totalRevenue=Math.max(0,Number(ledger.totalRevenue)||0)+sale.revenue;
 if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
 const item=RESOURCE[body.itemID]||CATALOG_ITEMS[body.itemID];
 const label=station==="harbor"?"항구 출하":"산업 판매소 판매";
 log(label+" · "+(item?.name||body.itemID)+" × "+fmt(sale.quantity)+" · +"+fmt(sale.revenue)+" D","good");
 if(!quiet)toast((item?.name||body.itemID)+" "+fmt(sale.quantity)+"개 판매 완료 · +"+fmt(sale.revenue)+" D");
 questCheck();syncCargoActionControls();markDirty();renderInventory();renderHud();drawWorld();
 return {ok:true,...sale,station};
}
function sellCarriedCargoAtStation(station){
 const physics=ensureCargoPhysicsState(S.runtime),id=physics.carriedBodyId;
 const body=physics.bodies.find(row=>row.id===id);
 if(!body)return false;
 const intake=physicalSalesStationPosition(station);
 const distance=Math.hypot(intake.x-playerMotion.x*32,intake.z-playerMotion.z*32);
 if(distance>82){toast("출하 투입구 바로 앞까지 이동한 뒤 상자를 넣어 주세요.","warn");return false}
 const sale=resolvePhysicalSale(body.itemID,body.quantity,station,{resources:RESOURCE,catalog:CATALOG_ITEMS});
 if(!sale.ok){
  toast(sale.reason==="PACKAGED_REQUIRES_HARBOR"?"포장 제품은 항구의 전용 출하 투입구에 넣어 주세요.":sale.reason==="HARBOR_REQUIRES_PACKAGED"?"항구는 1·2·3차 포장 제품만 받습니다.":"이 투입구에서 받을 수 없는 품목입니다. 화물은 계속 들고 있습니다.","warn");
  return false;
 }
 // Do not snap carried cargo to the intake. The player must physically align
 // the held crate over the opening; then the released crate falls under Rapier
 // gravity and is sold only when its real body enters the intake volume.
 updateCarriedCargoAnchor();
 if(Math.hypot(body.x-intake.x,body.z-intake.z)>27){
  toast("상자 중심이 출하 투입구 위에 오도록 위치를 맞춰 주세요. Q로 던져 넣을 수도 있습니다.","warn");
  return false;
 }
 if(!releaseCarriedCargo(0))return false;
 if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
 toast("상자를 투입구 위에 내려놓았습니다. 실제로 떨어져 들어가면 자동 정산됩니다.","good");
 return true;
}
function processAutomaticSalesIntakes(){
 const bodies=[...(S.runtime?.physics?.bodies||[])];
 for(const body of bodies){
  if(!body||body.carried||Number(body.y)>26)continue;
  for(const station of ["salesShop","harbor"]){
   if(!isInsideSalesIntake(body,physicalSalesStationPosition(station)))continue;
   const result=completePhysicalCargoSale(body,station,"CRATE:"+body.id,{quiet:true});
   if(result?.ok)break;
   const last=Number(body.lastSalesRejectTick)||-99999;
   if(S.tick-last>30){
    const sale=resolvePhysicalSale(body.itemID,body.quantity,station,{resources:RESOURCE,catalog:CATALOG_ITEMS});
    if(!sale.ok){body.lastSalesRejectTick=S.tick;toast(station==="harbor"?"항구 투입구는 포장 제품만 받습니다.":"포장 제품은 항구로, 비포장 제품은 산업 판매소로 옮겨 주세요.","warn");}
   }
  }
 }
}
async function createCargoFromInventory(itemID,quantity){
 if(world3d.backend!=="webgl"){toast("실물 화물 포장은 3D 모드에서 사용할 수 있습니다.","warn");return false}
 const amount=Math.floor(Number(quantity)||0);
 if(!itemID||!Number.isSafeInteger(amount)||amount<1||availableItemCount(S,itemID)<amount){toast("포장할 수 있는 수량이 부족합니다.","warn");return false}
 if(ensureCargoPhysicsState(S.runtime).carriedBodyId){toast("먼저 들고 있는 화물 상자를 내려놓거나 투입하세요.","warn");return false}
 await ensureRapierCargoEngine();
 const before=structuredClone(S);
 const pendingOwner="CARGO_PACKING:"+String(ensureCargoPhysicsState(S.runtime).nextBodyId);
 const meta=takeItemDetailed(itemID,amount,pendingOwner);
 if(!meta){toast("인벤토리 재고를 화물로 옮기지 못했습니다.","warn");return false}
 const forwardX=-Math.sin(playerMotion.yaw),forwardZ=-Math.cos(playerMotion.yaw);
 const created=createCargoCrate(S.runtime,{id:itemID,qty:amount,stackID:meta.sourceStackIDs?.[0]||null,meta:{quality:meta.quality,purity:meta.purity,synthetic:meta.synthetic,sourceStackIDs:meta.sourceStackIDs||[]}},{x:playerMotion.x*32+forwardX*62,y:14,z:playerMotion.z*32+forwardZ*62},{mass:Math.max(5,Math.min(28,amount*.4)),halfX:11,halfY:11,halfZ:11,restitution:.08});
 if(!created.ok||!recordCustody(itemID,amount,pendingOwner,"CRATE:"+created.id,"INVENTORY_CARGO_PACKED",meta,meta.sourceStackIDs||[])){
  S=before;if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());syncLegacyInventory(S);renderInventory();toast("화물 상자 생성에 실패해 재고를 원상 복구했습니다.","warn");return false;
 }
 if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
 markDirty();renderInventory();drawWorld();toast((RESOURCE[itemID]?.name||CATALOG_ITEMS[itemID]?.name||itemID)+" "+fmt(amount)+"개를 화물 상자로 포장했습니다. 가까이 가서 E로 들 수 있습니다.");
 return true;
}
function syncCargoActionControls(){
 const root=$("cargo-action-controls"),status=$("cargo-action-status");
 if(!root)return;
 const physics=ensureCargoPhysicsState(S.runtime),id=physics.carriedBodyId;
 const body=id?physics.bodies.find(row=>row.id===id):null;
 const visible=!!body&&gameSessionStarted&&adventureMode()&&S.player.layer!=="mine";
 root.hidden=!visible;
 if(status)status.textContent=body?(RESOURCE[body.itemID]?.name||body.itemID)+" × "+fmt(body.quantity):"화물 운반 중";
 for(const [buttonID,label] of [["cargo-drop-button","화물 상자 내려놓기"],["cargo-throw-button","화물 상자 던지기"],["cargo-rotate-button","화물 상자 90도 회전"]]){
  const button=$(buttonID);if(!button)continue;
  button.disabled=!visible;
  button.setAttribute("aria-label",label);
 }
 return visible;
}
function pickUpCargoCrate(bodyId){
 const physics=ensureCargoPhysicsState(S.runtime),body=physics.bodies.find(row=>row.id===bodyId);
 if(!body)return false;
 if(physics.carriedBodyId){toast("이미 화물 상자를 들고 있습니다. Z 키로 내려놓거나 Q 키로 던지세요.","warn");return false}
 const fromOwner="CRATE:"+body.id,toOwner="CARRIED:"+body.id;
 if(!canRecordCustodyTransfer(S.runtime,{itemID:body.itemID,quantity:body.quantity,fromOwner,toOwner}))return false;
 const runtimeBefore=structuredClone(S.runtime);
 if(!setCargoCarried(S.runtime,bodyId,true))return false;
 body.carryYawOffset=(Number(body.angleY)||0)-(Number(playerMotion.yaw)||0);
 if(!recordCustody(body.itemID,body.quantity,fromOwner,toOwner,"CRATE_PICKUP",body.payload?.meta||{},body.payload?.meta?.sourceStackIDs||[])){
  S.runtime=runtimeBefore;if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());return false;
 }
 updateCarriedCargoAnchor();
 // Switch the Rapier body to kinematic immediately on pickup. Waiting for the
 // next animation frame can leave a just-picked crate in its old dynamic pose.
 if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
 syncCargoActionControls();markDirty();drawWorld();
 toast((RESOURCE[body.itemID]?.name||body.itemID)+" "+fmt(body.quantity)+"개 상자 운반 중 · Z 내려놓기 / Q 던지기 / R 회전");
 return true;
}
function releaseCarriedCargo(throwForce=0){
 const physics=ensureCargoPhysicsState(S.runtime),id=physics.carriedBodyId;
 if(!id)return false;
 const body=physics.bodies.find(row=>row.id===id);
 if(!body){physics.carriedBodyId=null;return false}
 const fromOwner="CARRIED:"+body.id,toOwner="CRATE:"+body.id;
 if(!canRecordCustodyTransfer(S.runtime,{itemID:body.itemID,quantity:body.quantity,fromOwner,toOwner}))return false;
 const runtimeBefore=structuredClone(S.runtime);
 updateCarriedCargoAnchor();
 const forwardX=-Math.sin(playerMotion.yaw),forwardZ=-Math.cos(playerMotion.yaw);
 if(!setCargoCarried(S.runtime,id,false))return false;
 body.carryYawOffset=0;
 body.owner="GROUND_DROP";
 // Restore the dynamic body at the exact held position before applying a
 // throw impulse or allowing gravity to act. This also prevents one-frame
 // stale-position releases when a player acts immediately after pickup.
 if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
 if(throwForce>0){
  applyCargoImpulse(S.runtime,id,{x:forwardX*throwForce,y:Math.min(420,throwForce*.28),z:forwardZ*throwForce,angularY:throwForce*.12});
 }else{
  body.vx=body.vy=body.vz=body.angularVelocityY=0;
 }
 if(!recordCustody(body.itemID,body.quantity,fromOwner,toOwner,throwForce>0?"CRATE_THROW":"CRATE_SET_DOWN",body.payload?.meta||{},body.payload?.meta?.sourceStackIDs||[])){
  S.runtime=runtimeBefore;if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());return false;
 }
 syncCargoActionControls();markDirty();drawWorld();
 toast(throwForce>0?"화물 상자를 던졌습니다.":"화물 상자를 바닥에 내려놓았습니다.");
 return true;
}
function syncPalletBuildingProjection(building){
 if(!building||building.type!=="pallet")return null;
 const pallet=ensurePalletRecord(S,building);
 building.palletContents=pallet.stacks.map(row=>({
  itemID:row.itemID,quantity:row.quantity,quality:row.quality,purity:row.purity,
  synthetic:!!row.synthetic,packageStage:row.packageStage??row.packaging?.stage??null
 }));
 return pallet;
}
function interactWithPallet(building){
 if(!building||building.type!=="pallet")return false;
 if(Math.hypot(Number(building.x)*32-playerMotion.x*32,Number(building.y)*32-playerMotion.z*32)>150){
  toast("팔레트 가까이 이동한 뒤 상호작용하세요.","warn");return false;
 }
 const physics=ensureCargoPhysicsState(S.runtime);
 if(physics.carriedBodyId){
  const body=physics.bodies.find(row=>row.id===physics.carriedBodyId);
  if(!body)return false;
  const pallet=syncPalletBuildingProjection(building);
  const capacity=canLoadPalletStack(pallet,{
   stackID:body.payload?.stackID||"CRATE-"+body.id,itemID:body.itemID,quantity:body.quantity
  });
  if(!capacity.ok){
   toast(capacity.reason==="PALLET_STACK_LIMIT"?"팔레트에 적재할 수 있는 스택이 가득 찼습니다.":capacity.reason==="PALLET_CAPACITY"?"팔레트 적재 용량 5,000개를 초과합니다.":"화물 적재 조건을 확인하세요.","warn");
   return false;
  }
  const bodyID=body.id,itemID=body.itemID,quantity=body.quantity,payloadMeta=body.payload?.meta||{};
  const fromOwner="CARRIED:"+bodyID,toOwner="PALLET:"+pallet.id;
  const moved=transferOwnershipAtomically({
   runtime:S.runtime,itemID,quantity,fromOwner,toOwner,
   reason:"PALLET_LOAD",tick:S.tick,
   snapshot:()=>structuredClone(S),
   restore:before=>{
    S=before;
    if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
    markSceneDirty();renderAll();drawWorld();
   },
   withdraw:()=>{
    const current=ensureCargoPhysicsState(S.runtime).bodies.find(row=>row.id===bodyID);
    if(!current||!current.carried||!removeCargoCrate(S.runtime,bodyID))return {ok:false,reason:"CARRIED_CRATE_MISSING"};
    return {ok:true,stacks:[{
     stackID:current.payload?.stackID||"CRATE-"+bodyID,itemID:current.itemID,quantity:current.quantity,
     quality:payloadMeta.quality??90,purity:payloadMeta.purity??90,synthetic:!!payloadMeta.synthetic,
     packaging:payloadMeta.packaging||null,packageStage:payloadMeta.packaging?.stage??null,
     sourceStackIDs:payloadMeta.sourceStackIDs||[]
    }]};
   },
   deposit:stack=>{
    const target=S.buildings.find(row=>row.uid===building.uid);
    if(!target)return false;
    const record=ensurePalletRecord(S,target);
    const pushed=pushPalletStack(record,stack,S.tick);
    if(!pushed.ok)return false;
    syncPalletBuildingProjection(target);
    return true;
   }
  });
  if(!moved.ok){
   toast("팔레트 적재를 완료하지 못했습니다. 화물 상자는 그대로 유지됩니다.","warn");return false;
  }
  syncCargoActionControls();markDirty();markSceneDirty();renderAll();drawWorld();
  toast((RESOURCE[itemID]?.name||itemID)+" "+fmt(quantity)+"개를 팔레트에 적재했습니다.");
  return true;
 }
 const pallet=syncPalletBuildingProjection(building);
 if(!pallet.stacks.length){toast("팔레트에 하역할 화물이 없습니다.","warn");return false}
 const top=pallet.stacks[pallet.stacks.length-1];
 const predictedCrateID="CR-"+String(ensureCargoPhysicsState(S.runtime).nextBodyId);
 const fromOwner="PALLET:"+pallet.id,toOwner="CRATE:"+predictedCrateID;
 const moved=transferOwnershipAtomically({
  runtime:S.runtime,itemID:top.itemID,quantity:top.quantity,fromOwner,toOwner,
  reason:"PALLET_UNLOAD",tick:S.tick,
  snapshot:()=>structuredClone(S),
  restore:before=>{
   S=before;
   if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
   markSceneDirty();renderAll();drawWorld();
  },
  withdraw:()=>{
   const currentBuilding=S.buildings.find(row=>row.uid===building.uid);
   if(!currentBuilding)return {ok:false,reason:"PALLET_NOT_FOUND"};
   const record=ensurePalletRecord(S,currentBuilding),taken=popPalletTopStack(record);
   if(!taken.ok)return {ok:false,reason:taken.reason};
   syncPalletBuildingProjection(currentBuilding);
   return {ok:true,stacks:[{
    stackID:taken.stack.stackID,itemID:taken.stack.itemID,quantity:taken.stack.quantity,
    quality:taken.stack.quality,purity:taken.stack.purity,synthetic:taken.stack.synthetic,
    packaging:taken.stack.packaging||null,packageStage:taken.stack.packageStage??null,
    sourceStackIDs:taken.stack.sourceStackIDs||[]
   }]};
  },
  deposit:stack=>{
   const created=createCargoCrate(S.runtime,{
    id:stack.itemID,qty:stack.quantity,stackID:stack.stackID,
    meta:{quality:stack.quality,purity:stack.purity,synthetic:stack.synthetic,
      packaging:stack.packaging||null,sourceStackIDs:stack.sourceStackIDs||[]}
   },{
    x:Number(building.x)*32+32,y:20,z:Number(building.y)*32
   },{mass:8,halfX:11,halfY:11,halfZ:11,restitution:.04});
   return created.ok?{ok:true,crateID:created.body.id}:false;
  }
 });
 if(!moved.ok){toast("팔레트 하역에 실패했습니다. 팔레트의 재고는 유지됩니다.","warn");return false}
 if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
 syncCargoActionControls();markDirty();markSceneDirty();renderAll();drawWorld();
 toast((RESOURCE[top.itemID]?.name||top.itemID)+" "+fmt(top.quantity)+"개를 물리 화물 상자로 하역했습니다.");
 return true;
}
function insertCarriedCargoIntoBuilding(building){
 if(building?.type==="pallet")return interactWithPallet(building);
 const physics=ensureCargoPhysicsState(S.runtime),id=physics.carriedBodyId;
 const body=physics.bodies.find(row=>row.id===id);
 if(!body||!building)return false;
 const payload={id:body.itemID,qty:body.quantity,meta:{...(body.payload?.meta||{})},stackID:body.payload?.stackID||null};
 if(Math.hypot(Number(building.x)*32-playerMotion.x*32,Number(building.y)*32-playerMotion.z*32)>140){toast("화물 상자를 시설 가까이 가져가세요.","warn");return false}
 const sourceOwner="CARRIED:"+body.id;
 const route=resolveFactoryLogisticsOwnership(building,payload,{uid:body.id,type:"carriedCargo",ownerID:sourceOwner});
 if(!canRecordCustodyTransfer(S.runtime,{itemID:body.itemID,quantity:body.quantity,fromOwner:route.fromOwner,toOwner:route.toOwner}))return false;
 // Cargo insertion is an infrequent player action. Snapshot the full game state
 // so failed destination writes or custody commits cannot consume the carried box.
 const stateBefore=structuredClone(S),bodyID=body.id;
 const accepted=acceptFactoryLogisticsItem(building,payload,{uid:body.id,type:"carriedCargo",ownerID:sourceOwner});
 if(!accepted){toast("이 시설은 현재 화물 상자의 품목이나 수량을 받을 수 없습니다.","warn");return false}
 if(!route.custodyRecorded&&!recordCustody(body.itemID,body.quantity,route.fromOwner,route.toOwner,"CARRIED_CRATE_INSERT",body.payload?.meta||{},body.payload?.meta?.sourceStackIDs||[])){
  S=stateBefore;if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());renderAll();drawWorld();toast("화물 소유권 기록에 실패해 투입을 되돌렸습니다.","warn");return false;
 }
 if(!removeCargoCrate(S.runtime,bodyID)){
  S=stateBefore;if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());renderAll();drawWorld();toast("화물 상자 회수에 실패해 시설 투입을 되돌렸습니다.","warn");return false;
 }
 syncCargoActionControls();markDirty();renderAll();drawWorld();
 toast((RESOURCE[payload.id]?.name||CATALOG_ITEMS[payload.id]?.name||payload.id)+" 상자 "+fmt(payload.qty)+"개 투입 완료");
 return true;
}
function performAdventureAction(){
 if(!adventureMode()||S.paused)return;
 const target=world3d.pickTarget(190);
 if(target?.kind==="physicsCrate"){if(ensureCargoPhysicsState(S.runtime).carriedBodyId){toast("이미 화물 상자를 들고 있습니다.");return}pickUpCargoCrate(target.bodyId);return}
 if(target?.kind==="building"&&target.type==="pallet"){interactWithPallet(S.buildings.find(row=>row.uid===target.uid));return}
 if(ensureCargoPhysicsState(S.runtime).carriedBodyId&&target?.kind==="building"&&insertCarriedCargoIntoBuilding(S.buildings.find(row=>row.uid===target.uid)))return;
 if(target?.kind==="meatDrop"){collectMeatDrop(target.dropId);return}
 if(target?.kind==="mineEntrance"){enterMine();return}
 if(target?.kind==="mineExit"){exitMine();return}
 if(target?.kind==="mineDescend"){descendMine();return}
 if(target?.kind==="wildDori"){
   const result=harvestIndustrialProducer(S.industrial,"dori",S.seconds);
   if(!result.ok){toast("돌이가 털을 다시 정리하고 있어요. "+Math.ceil(result.remainingSeconds||0)+"초 후 다시 얻을 수 있습니다.","warn");return}
   S.industrial=result.state;
   addItem(result.item.id,result.item.qty,{quality:result.item.quality,purity:result.item.purity,synthetic:false});
   S.stats.gathered.doriFur=(S.stats.gathered.doriFur||0)+1;S.stats.produced.doriFur=(S.stats.produced.doriFur||0)+1;
   log("돌이에게서 돌이 털 수집 · 비합성");toast("돌이 털 +1");playTone(690,.12,"triangle");questCheck();renderInventory();renderHud();markDirty();return;
  }
  if(target?.kind==="salesShop"){if(ensureCargoPhysicsState(S.runtime).carriedBodyId){sellCarriedCargoAtStation("salesShop");return}openSalesShop();return}
  if(target?.kind==="harbor"){if(ensureCargoPhysicsState(S.runtime).carriedBodyId){sellCarriedCargoAtStation("harbor");return}openHarborSales();return}
  if(target?.kind==="factoryDoor"){toggleFactoryGate();return}if(target?.kind==="lockedPlot"){purchaseIndustrialPlotFromWall(target);return}
 if(target?.kind==="resource"){
  if(target.mine){const deposit=S.mineDeposits?.[mineDepositKey(target.level,target.x,target.z)];if(deposit)harvestMineDeposit(deposit);return}
  const node=tileNode(target.x,target.z);if(!node)return;
  
  if(selectedBuild){placeBuilding(selectedBuild,target.x,target.z);return}
    harvestNode(target.x,target.z,node);return;
 }
 if(target?.kind==="building"){
  const b=S.buildings.find(v=>v.uid===target.uid);if(!b)return;
  if(b.output&&adventureKeys.has("e")){void createCargoFromBuildingOutput(b).catch(error=>{console.error(error);toast("화물 물리 엔진을 준비하지 못했습니다.","warn")});return}
  selectedBuilding=b.uid;selectedBuild=null;changePanel("factory");renderBuildList();renderMachineDetails();openBuildingManagement(b);toast((buildingDef(b.type)?.name||"시설")+" 선택");return;
 }
 const rect=canvas.getBoundingClientRect(),cell=world3d.pickTile(rect.left+rect.width/2,rect.top+rect.height/2);
 
 if(cell&&selectedBuild){if(placeBuilding(selectedBuild,cell.x,cell.z))toast("시설 설치 완료")}
 else if(cell&&adventureKeys.has("e")){const node=tileNode(cell.x,cell.z);if(node)harvestNode(cell.x,cell.z,node)}
}
function purchaseIndustrialPlotFromWall(target){
 if(!target||target.kind!=="lockedPlot")return false;
 const floor=Math.max(0,Math.floor(Number(target.floor)||0));
 const purchase=purchaseIndustrialPlot(S.industrial,target.x,target.z,floor,S.money);
 if(!purchase.ok){
  const message=purchase.reason==="INSUFFICIENT_FUNDS"?"부지 해금 자금이 부족합니다. 필요 금액: "+fmt(purchase.cost||calculateIndustrialPlotPrice(target.x,target.z,floor))+" D":purchase.reason==="FLOOR_LOCKED"?"먼저 "+(floor+1)+"층을 해금해야 합니다.":"이미 소유했거나 구매할 수 없는 부지입니다.";
  toast(message,"warn");return false;
 }
 S.industrial=purchase.state;S.money=purchase.money;markSceneDirty();questCheck();
 log("벽면 부지 해금 · "+String.fromCharCode(65+target.z)+(target.x+1)+" · "+fmt(purchase.cost)+" D","good");
 toast("공장 부지 해금 완료 · "+String.fromCharCode(65+target.z)+(target.x+1));markDirty();renderHud();drawWorld();
 if($("modal-overlay")?.classList.contains("show"))openIndustrialExpansion();
 return true;
}
function toggleFactoryGate(){
 const result=toggleIndustrialDoor(S.industrial,"factoryGate");if(!result.ok)return false;
 S.industrial=result.state;markDirty();drawWorld();
 toast(result.isOpen?"공장 정문을 열었습니다. 이제 통과할 수 있습니다.":"공장 정문을 닫았습니다. 출입이 차단됩니다.");
 log(result.isOpen?"공장 정문 열림":"공장 정문 닫힘",result.isOpen?"good":"info");renderHud();return true;
}
function updateIndustrialTargetHint(target,event=null){
 const hint=$("industrial-target-hint");if(!hint)return;hoveredIndustrialTarget=target||null;
 if(!target||!["lockedPlot","factoryDoor"].includes(target.kind)){hint.hidden=true;hint.classList.remove("visible");return;}
 if(target.kind==="lockedPlot"){
  const price=calculateIndustrialPlotPrice(target.x,target.z,target.floor||0);
  hint.innerHTML="<strong>🔒 잠금 · "+String.fromCharCode(65+target.z)+(target.x+1)+" 부지</strong><small>해금 가격 · "+fmt(price)+" D</small><small>벽을 클릭하거나 E 키를 눌러 해금</small>";
 }else{
  const opened=S.industrial?.doors?.factoryGateOpen===true;
  hint.innerHTML="<strong>공장 정문 · "+(opened?"열림":"닫힘")+"</strong><small>클릭 또는 E 키로 "+(opened?"닫기":"열기")+"</small>";
 }
 hint.hidden=false;hint.classList.add("visible");hint.style.transform="";
 const frame=$("world-frame"),rect=frame?.getBoundingClientRect();
 if(rect&&event&&Number.isFinite(event.clientX)){
  hint.style.left=Math.max(8,Math.min(rect.width-250,event.clientX-rect.left+16))+"px";
  hint.style.top=Math.max(58,Math.min(rect.height-90,event.clientY-rect.top+16))+"px";
 }else{hint.style.left="50%";hint.style.top="62%";hint.style.transform="translateX(-50%)";}
}
function showCrystalPreview(id){if(!RESOURCE[id]||(!id.startsWith("doronium_")&&id!=="infinity"))return;if(crystalViewer){crystalViewer.dispose();crystalViewer=null}const title=RESOURCE[id].name,body='<div class="crystal-preview-wrap"><canvas id="crystal-preview-canvas" class="crystal-preview-canvas" aria-label="'+title+' 3D 결정 모델"></canvas><div class="crystal-preview-info"><strong>'+title+'</strong><p>보유량 '+fmt(itemCount(id))+'개 · 품질 '+Math.round(quality(S,id))+' · 순도 '+Math.round(purity(S,id))+'</p><small>결정 계열마다 서로 다른 3D 형상·재질·발광 특성을 적용했습니다.</small></div></div>';showModal("도로늄 3D 결정 도감",body,[{label:"닫기",cls:"primary"}]);crystalViewer=createCrystalViewer($("crystal-preview-canvas"),id)}
function selectTile(x,y){
 if(S.player.layer==="mine")return;
 const building=buildingAt(x,y);
 if(building){selectedBuild=null;selectedBuilding=building.uid;changePanel("factory");renderBuildList();renderMachineDetails();approachTile(x,y);drawWorld();openBuildingManagement(building);return}
 if(selectedBuild){if(placeBuilding(selectedBuild,x,y))approachTile(x,y);return}
 const node=tileNode(x,y);
 if(node){approachTile(x,y,()=>{const current=tileNode(x,y);if(current)harvestNode(x,y,current)});return}
 selectedBuilding=null;renderMachineDetails();movePlayerTo(x,y);
}
function harvestNode(x,y,node){
 if(node?.type==="wildDori"){
  const result=harvestIndustrialProducer(S.industrial,"dori",S.seconds);
  if(!result.ok){toast("돌이가 털을 다시 정리하고 있어요. "+Math.ceil(result.remainingSeconds||0)+"초 후 다시 얻을 수 있습니다.","warn");return}
  if(!addItem(result.item.id,result.item.qty,{quality:result.item.quality,purity:result.item.purity,synthetic:false},true,"DORI_PRODUCER")){toast("돌이 털 소유권 기록에 실패해 수집을 취소했습니다.","warn");return}
  S.industrial=result.state;
  S.stats.gathered.doriFur=(S.stats.gathered.doriFur||0)+1;S.stats.produced.doriFur=(S.stats.produced.doriFur||0)+1;
  log("돌이에게서 돌이 털 수집 · 비합성");toast("돌이 털 +1");playTone(690,.12,"triangle");questCheck();renderInventory();renderHud();markDirty();return;
 }
 if(node?.type==="salesShop"){openSalesShop();return}
 if(node?.type==="harbor"){openHarborSales();return}
 if(node?.type==="factoryDoor"){toast("공장 출입문 · 외부 산업단지로 나갑니다.");return}
 if(node?.type==="mineEntrance"){enterMine();return}
 if(S.player.layer!=="surface"){toast("지하 광물은 광산 채굴 도구로 채취하세요.");return}
 if(node.amount<=0){toast("이 자원은 고갈되었습니다.","warn");return}
  if(node.type==="meatTree"){
  if(collectNearestMeatDrop(x,y,"player"))return;
  const secondsLeft=Math.max(0,Math.ceil((Number(node.nextMeatDropAt)||S.seconds+MEAT_TREE_DROP_INTERVAL_SECONDS)-S.seconds));
  toast("나무가 돌이고기를 만들고 있습니다. "+secondsLeft+"초 후 다시 확인하세요.","warn");
  renderMeatTreeStatus(adventureTarget);return;
 }
  const gatherSpec={
  wood:{drops:[["wood",3]],depletion:3},
  birchTree:{drops:[["birchWood",2]],depletion:1},
  rubberTree:{drops:[["rubberWood",2],["rubberSap",1]],depletion:1},
  barkTree:{drops:[["barkWood",2]],depletion:1},
  frozenTree:{drops:[["frozenWood",2]],depletion:1},
  fireTree:{drops:[["fireWood",2]],depletion:1},
  grassPatch:{drops:[["grass",3]],depletion:1},
  heatCrystalNode:{drops:[["heatCrystal",1]],depletion:1},
  coldCrystalNode:{drops:[["coldCrystal",1]],depletion:1},
  water:{drops:[["water",5]],depletion:5},
  stone:{drops:[["stone",2]],depletion:2}
 };
 const spec=gatherSpec[node.type];
 if(!spec){toast("이 자원은 현재 방식으로 채집할 수 없습니다. 원유는 시추기를 사용하세요.","warn");return}
 const drops=spec.drops,depletion=Math.min(node.amount,spec.depletion);
 const runtimeBefore=structuredClone(S.runtime),producedBefore=structuredClone(S.stats.produced||{});
 const sourceOwner="WORLD_RESOURCE:"+String(x)+":"+String(y);
 for(const[id,qty]of drops){
  if(!addItem(id,qty,{quality:node.type==="water"?100:86,purity:node.type==="water"?100:88,synthetic:false},true,sourceOwner)){
   S.runtime=runtimeBefore;S.stats.produced=producedBefore;syncLegacyInventory(S);
   toast("자원 소유권 기록에 실패해 채집을 취소했습니다.","warn");return;
  }
 }
 node.amount-=depletion;if(node.amount<=0)markVisibilityDirty();
 for(const[id,qty]of drops)S.stats.gathered[id]=(S.stats.gathered[id]||0)+qty;
 const message=drops.map(([id,qty])=>RESOURCE[id].name+" +"+qty).join(" · ");
 log(message+" 채집");toast(message);playTone(420,.07,"triangle");questCheck();renderAll();drawWorld();
}
function collectOutput(b){
 if(!b.output){toast("회수할 출력물이 없습니다.","warn");return false}
 const itemID=b.output.id,quantity=b.output.qty,name=RESOURCE[itemID]?.name||CATALOG_ITEMS[itemID]?.name||itemID;
 if(!addItem(itemID,quantity,b.output.meta,false,"MACHINE_OUTPUT:"+String(b.uid||b.type))){toast("소유권 기록 또는 인벤토리 추가에 실패했습니다. 출력 버퍼를 보존했습니다.","warn");return false}
 if(b.type==="doriEnchanter"&&itemID==="enchantedDoriMeat")S.campaign.firstEnchantedIngredientCollected=true;clearCompletionBuffer(b);b.status="IDLE";toast(name+" "+fmt(quantity)+"개 회수");log("출력 회수 · "+name);markDirty();questCheck();renderAll();return true;
}
function supplyMachine(b){
 const r=recipeFor(b);if(!r){toast("이 시설은 수동 투입을 지원하지 않습니다.");return false}
 const transaction=captureItemTransaction(b);
 const sourced=supplyWarehouseItemsForMachine(b,r.inputs);
 if(!sourced.ok){
  restoreItemTransaction(transaction,b);
  const detail=(sourced.shortages||[]).map(row=>(RESOURCE[row.itemID]?.name||row.itemID)+" "+fmt(row.quantity)+"개").join(" · ");
  toast("창고와 인벤토리에 필요한 원료가 부족하거나 이동 검증에 실패했습니다. "+detail,"warn");return false;
 }
 let moved=0;
 for(const[id,n]of Object.entries(r.inputs)){
  const need=Math.max(0,n-(b.input?.[id]||0)),amount=Math.min(need,availableItemCount(S,id));
  if(amount>0){
   const meta=takeItemDetailed(id,amount,"MACHINE_INPUT:"+String(b.uid||b.type));
   if(!meta){restoreItemTransaction(transaction,b);toast("원료 소유권 기록에 실패해 투입 작업을 모두 되돌렸습니다.","warn");return false}
   addInput(b,id,amount,meta);moved+=amount;
  }
 }
 if(moved){toast("창고·인벤토리에서 원료 "+moved+"개 투입 완료");markDirty()}
 else{restoreItemTransaction(transaction,b);toast("투입 가능한 미예약 원료가 없습니다.","warn")}
 renderMachineDetails();renderInventory();return moved>0;
}
function removeBuilding(b){if(b.type==="fusion"&&(S.fusionJob||b.output)){toast("인피니티 퓨전 진행 중이거나 미회수 출력이 있는 설비는 해체할 수 없습니다.","warn");return false}if(["storage","warehouse"].includes(b.type)&&warehouseUsedCapacity(S.warehouseStorage?.warehouses?.[String(b.uid||b.type)])>0){toast("창고에 보관 중인 자재가 있습니다. 먼저 재고를 모두 출고한 뒤 해체하세요.","warn");return false}markSceneDirty();const d=buildingDef(b.type);const refund=Math.floor(d.cost*.55);S.money+=refund;for(const[id,n]of Object.entries(d.materials||{})){addItem(id,Math.floor(n*.5),{},false)}S.buildings=S.buildings.filter(x=>x.uid!==b.uid);if(["storage","warehouse"].includes(b.type)&&S.warehouseStorage?.warehouses)delete S.warehouseStorage.warehouses[String(b.uid||b.type)];if(d.catalogItemId)addItem(d.catalogItemId,1,{quality:100,purity:100,synthetic:false},false);selectedBuilding=null;log(d.name+" 해체 · "+refund+" D 환급");toast("시설 해체 · "+refund+" D 환급");markDirty();renderAll()}
function chooseVariant(b){const choices=VARIANTS.filter(id=>id!=="doronium_normal");const body='<p>이 변환 연구로에서 제조할 결정 계열을 선택하세요. 레시피마다 원료와 처리 시간이 다릅니다.</p><select id="variant-select" class="modal-select">'+choices.map(id=>'<option value="'+id+'" '+(b.variant===id?"selected":"")+'>'+RESOURCE[id].name+'</option>').join("")+'</select>';showModal("결정 변환 레시피",body,[{label:"취소",cls:"secondary"},{label:"설정",cls:"primary",action:()=>{b.variant=$("variant-select").value;markDirty();renderMachineDetails();closeModal();toast("레시피 변경 완료")}}])}
function startResearch(id){const r=RESEARCH.find(x=>x.id===id);if(!r||S.research.includes(id))return;if(!hasBuilding(S,"lab")){toast("먼저 기술 연구소를 건설하세요.","warn");return}if(r.requires&&!r.requires.every(v=>S.research.includes(v))){toast("선행 연구가 완료되지 않았습니다.","warn");return}if(S.activeResearch){toast("다른 연구가 이미 진행 중입니다.","warn");return}const requiredNeed=calculateResearchSampleRequirements(r.need,S.skills,r);const missing=Object.entries(requiredNeed).filter(([item,qty])=>availableItemCount(S,item)<qty).map(([item,qty])=>{const have=availableItemCount(S,item);return (RESOURCE[item]?.name||item)+" "+fmt(qty)+"개 필요 (사용 가능 "+fmt(have)+"개, "+fmt(qty-have)+"개 부족)"});if(S.money<r.cost||missing.length){const details=missing.length?"필요 자원: "+missing.join(" / "):"필요 자원은 충분하지만 연구 자금 "+fmt(r.cost-S.money)+" D가 부족합니다.";toast("연구를 시작할 수 없습니다. "+details,"warn");showModal("연구 자원 부족",'<p>「'+r.name+'」 연구를 시작하려면 다음 조건이 필요합니다.</p><div class="research-requirements">'+researchNeedsHTML(r)+'</div><p>연구 비용 <b>'+fmt(r.cost)+' D</b> · 보유 자금 <b>'+fmt(S.money)+' D</b></p>',[{label:"확인",cls:"primary"}]);return}if(!takeItems(requiredNeed)){toast("연구 원료 차감에 실패했습니다. 연구를 시작하지 않았습니다.","warn");return}S.money-=r.cost;S.activeResearch=id;S.researchProgress=0;log("연구 시작 · "+r.name);toast(r.name+" 연구를 시작합니다.");markDirty();renderResearch();renderHud();updateResearchCountdownDisplays()}
function tickResearch(dt,power){
  if(!S.activeResearch)return;
  const r=RESEARCH.find(x=>x.id===S.activeResearch);if(!r){S.activeResearch=null;return}
  const labs=S.buildings.filter(b=>b.type==="lab");if(!labs.length){updateResearchCountdownDisplays();return}
  const ratios=labs.map(b=>clamp(power?.localRatios?.[b.uid]??0,0,1));
  const ratio=ratios.reduce((sum,value)=>sum+value,0)/ratios.length;
  if(ratio<.8){updateResearchCountdownDisplays();return}
  S.researchProgress+=dt*ratio*Math.min(2,1+(labs.length-1)*.35)*(S.research.includes("automation")?1.15:1);
  if(S.researchProgress>=r.time){
    S.research.push(r.id);factoryMusic.setTier(resolveFactoryMusicTier(S.research));awardResearchTierSkillPoints();S.activeResearch=null;S.researchProgress=0;
    log("연구 완료 · "+r.name,"good");toast("기술 연구 완료 · "+r.name);renderHud();
    $("orbit-dialogue").textContent="“"+r.name+" 연구 데이터가 연구소에 등록되었습니다.”";
    playTone(820,.22,"triangle");markDirty();renderResearch();renderBuildList();renderMissions();questCheck();
  }else updateResearchCountdownDisplays();
 }
function abortFusionJob(reason){const job=S.fusionJob;if(!job)return;let released=0;if(job.inputCustody==="reserved"){released=releaseFusionInputs(S,job.reservationIDs||[]);syncLegacyInventory(S)}S.fusionJob=null;const detail=released?reason+" · 예약 원료 1,500개를 인벤토리로 반환했습니다.":reason;log("퓨전 중단 · "+detail,"warn");toast(detail,"warn");markDirty();renderFactory();renderInventory()}
function getFusionReadiness(){
 const fusion=S.buildings.find(x=>x.type==="fusion");
 const cooling=S.buildings.find(x=>x.type==="cooling"||x.type==="catalog_rapid_cooler");
 const transformer=S.buildings.find(x=>x.type==="catalog_transformer");
 const controlComputer=S.buildings.find(x=>x.type==="catalog_control_computer");
 const batteries=S.buildings.filter(x=>buildingDef(x.type)?.batteryStorage).map(x=>{
  const config=buildingDef(x.type).batteryStorage;
  return {maxOutputKW:config.maxOutputKW,storedEnergyKJ:x.storedEnergyKJ||0};
 });
 return evaluateFusionReadiness({power:currentPower(),fusion,cooling,transformer,controlComputer,batteries});
}
function fusionDiagnosticsHTML(result){
 const rows=(result?.tests||[]).map(test=>'<div class="machine-buffer"><span>'+(test.passed?"✓ ":"! ")+test.name+'</span><b>'+test.detail+'</b></div>').join("");
 const errors=result?.failures?.length?'<p class="muted-small">미통과 조건 · '+result.failures.join(" / ")+'</p>':'<p class="muted-small">안전 진단이 모두 통과했습니다.</p>';
 const audit=result?.inputAudit?.length?result.inputAudit:inspectFusionInputAvailability(S,VARIANTS).rows;
 const enhanced=calculateSkillBonuses(S.skills).hasInfinitySafety;
 const materialReport=enhanced?'<section class="catalog-machine-recipe"><strong>INFINITY SAFETY · 입력 재료 정밀 검사</strong><div class="machine-buffer"><span>적격 원료</span><b>'+fmt(audit.reduce((sum,row)=>sum+row.eligibleQuantity,0))+' / 1,500</b></div>'+audit.map(row=>'<div class="machine-buffer"><span>'+(RESOURCE[row.itemID]?.name||row.itemID)+'</span><b>'+fmt(row.eligibleQuantity)+'/100 · 창고 '+fmt(row.warehouseEligibleQuantity)+' · Q '+(row.averageQuality===null?"—":Math.round(row.averageQuality))+' / P '+(row.averagePurity===null?"—":Math.round(row.averagePurity))+(row.syntheticQuantity>0?' · 합성 '+fmt(row.syntheticQuantity):'')+'</b></div>').join("")+'</section>':'';
 return rows+errors+materialReport;
}
function runFusionDiagnostics(){
 const result=getFusionReadiness(),inputAudit=inspectFusionInputAvailability(S,VARIANTS);
 S.fusionDiagnostics={passed:result.passed,tests:result.tests,failures:result.failures,inputAudit:inputAudit.rows,checkedAt:S.seconds};
 markDirty();renderMachineDetails();
 showModal("INFINITY FUSION · 안전 진단",fusionDiagnosticsHTML({...result,inputAudit:inputAudit.rows}),[{label:"확인",cls:"primary"}]);
 return {...result,inputAudit};
}
function updateFusion(dt,power=currentPower()){
 if(S.factoryAutomationPaused||!S.fusionJob)return;
 const job=S.fusionJob;
 if(job.pendingOutput)return;
 const b=S.buildings.find(x=>x.type==="fusion");
 if(!b){abortFusionJob("퓨전 설비를 찾을 수 없어 공정이 중단되었습니다.");return}
 if(job.inputCustody!=="reserved"||!validateFusionReservations(S,VARIANTS,job.reservationIDs)){
  abortFusionJob("퓨전 입력 예약 검증에 실패했습니다. 원료를 안전하게 반환했습니다.");return;
 }
 const stage=FUSION_STAGES[job.stage];
 if(!stage){abortFusionJob("퓨전 단계 데이터가 올바르지 않아 공정을 중단했습니다.");return}
 if(b.output){b.status="PAUSED_OUTPUT";return}
 const ratio=powerRatioForBuilding(b,power);
 b.temp+=(stage.temp-b.temp)*Math.min(1,dt*.045*ratio);
 b.pressure+=(stage.pressure-b.pressure)*Math.min(1,dt*.06*ratio);
 const tempOK=Math.abs(b.temp-stage.temp)<=Math.max(50,stage.temp*.1);
 const pressureOK=Math.abs(b.pressure-stage.pressure)<=Math.max(25,stage.pressure*.1);
 if(ratio>=.8&&tempOK&&pressureOK){
  job.progress+=dt*(ratio>=1?1:ratio);
  b.status=ratio>=1?"RUNNING":"BROWNOUT_RUNNING";
 }else b.status=ratio<.8?"PAUSED_POWER":"CALIBRATING";
 if(job.progress<stage.time)return;
 log("퓨전 단계 완료 · "+stage.name,"good");
 job.stage++;job.progress=0;
 if(job.stage>=FUSION_STAGES.length){
  const committed=commitFusionInputs(S,VARIANTS,job.reservationIDs);
  if(!committed.ok){abortFusionJob("퓨전 원료 확정에 실패했습니다. 출력 결정을 생성하지 않았습니다.");return}
  syncLegacyInventory(S);
  job.inputCustody="committed";
  job.pendingOutput=true;
  job.outputMeta={quality:100,purity:100,synthetic:false};
  job.outputQualityResolved=false;
  markDirty();
 }else toast("퓨전 "+(job.stage+1)+"/7 단계로 이동합니다.");
 markDirty();renderMissions();renderFactory();renderMachineDetails();renderInventory();
}
function commitPendingFusionOutput(){
 const job=S.fusionJob;
 if(!job?.pendingOutput||!job.outputQualityResolved)return false;
 const b=S.buildings.find(x=>x.type==="fusion");
 if(!b||b.output||b.status==="PAUSED_FAILURE"||b.status==="BROKEN")return false;
 const meta=job.outputMeta||{quality:100,purity:100,synthetic:false};
 if(!createOutput(b,"infinity",1,meta))return false;
 S.fusionJob=null;S.fusionDone=true;questCheck();
 log("인피니티 도로늄 결정화 성공 · 출력 버퍼에 정확히 1개 생성","good");
 toast("인피니티 도로늄 제작 성공 · 퓨전 설비의 출력 버퍼에서 회수하세요.");
 if(!E2E_MODE){
  const dialogue=$("orbit-dialogue");if(dialogue)dialogue.textContent="“Infinity Doronum secured. Three stabilization relays are still required.”";
  showModal("INFINITY DORONUM 생성 완료","<p>7단계 결정화 공정이 완료되었습니다. 인피니티 도로늄 정확히 1개가 퓨전 설비의 출력 버퍼에 생성되었습니다.</p><p>설비에서 출력물을 회수한 뒤 중앙 안정화 코어에 장착할 수 있습니다.</p>",[{label:"계속 진행",cls:"primary",action:closeModal}]);
 }
 markDirty();renderMissions();renderFactory();renderMachineDetails();renderInventory();
 return true;
}
function startFusion(){
 if(S.fusionJob){toast("이미 퓨전이 진행 중입니다.");return}
 if(S.fusionDone||itemCount("infinity")>0){toast("인피니티 도로늄은 1회만 생산할 수 있습니다. 기존 결과물을 사용하세요.","warn");return}
 const fusion=S.buildings.find(x=>x.type==="fusion");
 if(!fusion){toast("인피니티 퓨전 설비가 필요합니다.","warn");return}
 if(fusion.output){toast("퓨전 설비의 기존 출력물을 먼저 회수하세요.","warn");return}
 const readiness=getFusionReadiness(),inputAudit=inspectFusionInputAvailability(S,VARIANTS);
 S.fusionDiagnostics={passed:readiness.passed,tests:readiness.tests,failures:readiness.failures,inputAudit:inputAudit.rows,checkedAt:S.seconds};
 if(!readiness.passed){renderMachineDetails();showModal("퓨전 시작 불가 · 안전 조건 미충족",fusionDiagnosticsHTML({...readiness,inputAudit:inputAudit.rows}),[{label:"확인",cls:"primary"}]);markDirty();return;}
 const invalid=inputAudit.rows.filter(row=>!row.ready);
 if(invalid.length){
  const details=invalid.map(row=>(RESOURCE[row.itemID]?.name||row.itemID)+" · 적격 "+fmt(row.eligibleQuantity)+"/100 · 전체 "+fmt(row.totalAvailable)+" · 인벤토리 "+fmt(row.inventoryEligibleQuantity)+" · 창고 "+fmt(row.warehouseEligibleQuantity)+" · 낮은 품질 "+fmt(row.lowQualityQuantity)+" · 낮은 순도 "+fmt(row.lowPurityQuantity)+" · 합성 "+fmt(row.syntheticQuantity)).join("<br>");
  showModal("퓨전 입력 검증 실패","<p>인벤토리와 공장 창고에서 정식 도로늄 15종을 각각 적격 원료 100개씩 확보해야 합니다. 품질·순도 90 이상, 비합성 스택만 사용할 수 있습니다.</p><div class='research-requirements'>"+details+"</div>",[{label:"확인",cls:"primary"}]);
  return;
 }
 showModal("인피니티 퓨전 시작","<p>인벤토리와 공장 창고에서 정식 도로늄 15종 × 100개, 총 1,500개를 확보해 예약합니다.</p><p>창고 원료는 필요한 수량만 인벤토리로 원자적으로 출고합니다. 적격 스택이 아닌 원료는 출고하지 않습니다.</p><p>7단계 목표 전력은 500 / 1,000 / 1,500 / 2,500 / 3,500 / 4,500 / 5,000 kW이며, 이상적인 순수 가동 시간은 260초입니다.</p><p>예약이나 출고가 실패하면 창고·인벤토리·소유권 기록을 모두 원상 복구합니다. 입력은 공정 완료 시에만 소비됩니다.</p>",[{label:"취소",cls:"secondary"},{label:"퓨전 시작",cls:"gold",action:()=>{
  const transaction=captureItemTransaction();
  const sourced=supplyFusionWarehouseInputs();
  if(!sourced.ok){
   restoreItemTransaction(transaction);syncLegacyInventory(S);
   const detail=(sourced.audit?.rows||[]).filter(row=>!row.ready).map(row=>(RESOURCE[row.itemID]?.name||row.itemID)+" "+fmt(row.eligibleQuantity)+"/100").join(" · ");
   toast("적격 원료의 창고 출고에 실패했습니다. "+(detail||"재고를 다시 확인하세요."),"warn");closeModal();return;
  }
  const reserved=reserveFusionInputs(S,VARIANTS);
  if(!reserved.ok){
   restoreItemTransaction(transaction);syncLegacyInventory(S);
   const message=reserved.reason==="INPUT_QUALITY_OR_PROVENANCE_REJECTED"?"실제 투입 스택의 품질·순도·합성 여부 검증에 실패했습니다. 모든 출고를 되돌렸습니다.":"정식 15종 원료 예약에 실패했습니다. 모든 출고를 되돌렸습니다.";
   toast(message,"warn");closeModal();return;
  }
  S.fusionJob={stage:0,progress:0,startedAt:S.seconds,inputCustody:"reserved",reservationIDs:reserved.reservationIDs,manifestVersion:2,warehouseSourced:sourced.moved};
  syncLegacyInventory(S);fusion.temp=25;fusion.pressure=0;
  log("인피니티 퓨전 시작 · 인벤토리·창고의 적격 15종 × 100개 원료 예약 및 잠금");
  toast("INFINITY FUSION STARTED");closeModal();markDirty();renderFactory();renderMachineDetails();renderInventory();
 }}]);
}
function tickBuilding(b,dt,power,failureCandidates=[],pendingCompletions=[]){const d=buildingDef(b.type);if(!d)return;const localRatio=powerRatioForBuilding(b,power);
 if(b.maintenanceJob){advanceMachineMaintenance(b,dt);return}
 if(b.type==="catalog_control_computer"){b.status=localRatio>=.8?"RUNNING":"PAUSED_POWER";return}
 if(["catalog_air_conditioner","catalog_fan","catalog_heater"].includes(b.type)){b.status=localRatio>=.8?"RUNNING":"PAUSED_POWER";return}
 const automationControlled=d.kind==="machine"||d.kind==="reactor"||d.kind==="variant"||["catalog_resource_copier","catalog_item_copier","catalog_auto_miner","catalog_oil_drill","catalog_dori_harvester","doriFarm"].includes(b.type);
 if(S.factoryAutomationPaused&&automationControlled){b.status="PAUSED_CONTROL";return}
 if(b.type==="coalgen"){if(b.fuelTimer<=0){if(takeItem("coal",1)){b.fuelTimer=24;log("화력 발전소 석탄 투입")}else b.status="NO_INPUT"}else{b.fuelTimer=Math.max(0,b.fuelTimer-dt);b.status="RUNNING"}return}if(d.generation==="coal"||d.generation==="doronium"){if(b.fuelTimer<=0){const fuel=d.generation==="coal"?"coal":"doronium_normal";if(takeItem(fuel,1)){b.fuelTimer=d.generation==="coal"?28:45;log(d.name+" 연료 투입 · "+RESOURCE[fuel].name)}else b.status="NO_INPUT"}else{b.fuelTimer=Math.max(0,b.fuelTimer-dt);b.status="RUNNING"}return}
 if(b.type==="catalog_resource_copier"||b.type==="catalog_item_copier"){
  const ratio=localRatio,copyID=b.copyItemId,item=RESOURCE[copyID];
  if(b.output){b.status="PAUSED_OUTPUT";return}
  if(!item){b.status="CONFIG_REQUIRED";return}
  if(b.type==="catalog_resource_copier"&&!["raw","material","rare","special","doronium","final"].includes(item.kind)){b.status="INVALID_COPY_TARGET";return}
  if(availableItemCount(S,copyID)<1){b.status="NO_INPUT";return}
  if(ratio<.8){b.status="PAUSED_POWER";return}
  b.progress=(b.progress||0)+dt*(ratio>=1?1:ratio);b.status="RUNNING";
  const duration=b.type==="catalog_resource_copier"?30:45;
  if(b.progress>=duration){
   const sourceQuality=quality(S,copyID),sourcePurity=purity(S,copyID);
   queueOutputCompletion(pendingCompletions,b,copyID,1,{quality:Math.max(55,sourceQuality-5),purity:Math.max(50,sourcePurity-3),synthetic:true},null,()=>{b.progress=0;b.copyCount=(b.copyCount||0)+1;log((d.name||"복사기")+" 생산 · "+item.name+" · 합성 복제품")});
  }
  return;
 }
 if(d.kind==="power"||d.kind==="powerStorage"||d.kind==="utility"||b.type==="solar"||b.type==="wind"||b.type==="cooling"||b.type==="storage"||b.type==="warehouse"||b.type==="market"||isBeltType(b.type)||b.type==="relay"||b.type==="core"||b.type==="lab")return;
 const ratio=localRatio;
 if(b.output){b.status="PAUSED_OUTPUT";return}
 if(b.type==="minerIron"||b.type==="minerCopper"||b.type==="minerCoal"||d.kind==="miner"){if(ratio<.8){b.status="PAUSED_POWER";return}const node=tileNode(b.x,b.y);if(!node||node.amount-pendingSourceQuantity(pendingCompletions,node)<=0){b.status="DEPLETED";return}b.progress+=dt*(ratio>=1?1:ratio);b.status="RUNNING";if(b.progress>=8){const id=d.resource;queueOutputCompletion(pendingCompletions,b,id,1,{quality:86+(node.seed%12),purity:88,synthetic:false},null,()=>{b.progress=0;node.amount=Math.max(0,node.amount-1)},node,1);}return}
 if(b.type==="pump"){if(ratio<.8){b.status="PAUSED_POWER";return}const node=tileNode(b.x,b.y);const available=Math.max(0,node?.amount-pendingSourceQuantity(pendingCompletions,node));if(!node||available<=0){b.status="DEPLETED";return}b.progress+=dt*(ratio>=1?1:ratio);b.status="RUNNING";if(b.progress>=5){const quantity=Math.min(3,Math.floor(available));queueOutputCompletion(pendingCompletions,b,"water",quantity,{quality:100,purity:100,synthetic:false},null,()=>{b.progress=0;node.amount=Math.max(0,node.amount-quantity)},node,quantity);}return}
 if(b.type==="catalog_oil_drill"){if(ratio<.8){b.status="PAUSED_POWER";return}const node=tileNode(b.x,b.y);if(!node||node.type!=="oil"||node.amount-pendingSourceQuantity(pendingCompletions,node)<=0){b.status="NO_INPUT";return}b.progress+=dt*(ratio>=1?1:ratio);b.status="RUNNING";if(b.progress>=12){queueOutputCompletion(pendingCompletions,b,"crudeOil",1,{quality:90,purity:88,synthetic:false},null,()=>{b.progress=0;node.amount=Math.max(0,node.amount-1)},node,1);}return}if(b.type==="catalog_auto_miner"){if(ratio<.8){b.status="PAUSED_POWER";return}const deposits=Object.values(S.mineDeposits||{}).filter(node=>node.amount-pendingSourceQuantity(pendingCompletions,node)>0).sort((a,b)=>a.level-b.level||b.amount-a.amount);const deposit=deposits[0];if(!deposit){b.status="DEPLETED";return}b.progress+=dt*(ratio>=1?1:ratio);b.status="RUNNING";if(b.progress>=18){queueOutputCompletion(pendingCompletions,b,deposit.type,1,{quality:84+Math.min(14,deposit.level*2),purity:90,synthetic:false},null,()=>{b.progress=0;deposit.amount=Math.max(0,deposit.amount-1);log("자동 채굴 · "+RESOURCE[deposit.type].name+" · 광산 "+deposit.level+"층")},deposit,1);}return}if(b.type==="doriFarm"||b.type==="catalog_dori_harvester"){
  if(ratio<.8){b.status="PAUSED_POWER";return}
  const target=findNearbyDoriNode(b.x,b.y),tree=target?.node;
  if(!tree){b.status="NO_INPUT";return}
  const drop=findNearestMeatDrop(S.nodes,target.x,target.y,MEAT_TREE_PICKUP_RADIUS+0.35);
  if(!drop){b.status="GROWING";b.progress=0;return}
  if(b.output){b.status="PAUSED_OUTPUT";return}
  const harvested=drop.drop;
  if(pendingSourceQuantity(pendingCompletions,harvested)>0){b.status="WAITING_INPUT";return}
  queueOutputCompletion(pendingCompletions,b,"doriMeat",harvested.qty||1,{quality:harvested.quality,purity:harvested.purity,synthetic:false,sourceDropID:harvested.id},null,()=>{removeMeatDrop(S.nodes,harvested.id);b.progress=0;log((buildingDef(b.type)?.name||"돌이 고기 수확기")+" · 바닥 돌이고기 자동 회수");markDirty()},harvested,1,"MEAT_TREE:"+target.key);
  return
 }
 if(b.type==="fusion")return;
 if(d.kind==="machine"||d.kind==="reactor"||d.kind==="variant"){tickMachine(b,dt,ratio,failureCandidates,pendingCompletions);return}
}
function recipeHasSyntheticInput(b,r){
 const reservedByStack=new Map();
 for(const reservation of Object.values(ensureItemStacks(S).reservations||{})){
  if(reservation.status!=="reserved")continue;
  for(const allocation of reservation.allocations||[])reservedByStack.set(allocation.stackID,(reservedByStack.get(allocation.stackID)||0)+allocation.quantity);
 }
 for(const[id,n]of Object.entries(r.inputs)){
  let remaining=Math.max(0,Number(n)||0);
  const buffered=Math.min(remaining,Math.max(0,Number(b.input?.[id])||0));
  if(buffered>0&&b.inputMeta?.[id]?.synthetic)return true;
  remaining-=buffered;
  for(const stack of S.runtime.itemStacks){
   if(stack.itemID!==id||remaining<=0)continue;
   const free=Math.max(0,stack.quantity-(reservedByStack.get(stack.runtimeID)||0));
   const consumed=Math.min(free,remaining);
   if(consumed>0&&stack.synthetic)return true;
   remaining-=consumed;
  }
 }
 return false;
}
function machineRepairCost(b){
 const d=buildingDef(b?.type),condition=clamp(Number(b?.condition??b?.durability??100),0,100),damage=100-condition;
 return Math.max(10,Math.ceil(damage*1.25+Math.max(0,Number(d?.cost)||100)*.04));
}
function applyMachineFailure(b,event){
 if(!b||!event||event.applied)return false;
 const outcome=event.outcome||{},loss=clamp(Number(outcome.conditionLoss)||0,0,100);
 b.condition=clamp(Number(b.condition??b.durability??100)-loss,0,100);
 if("durability" in b)b.durability=b.condition;
 b.progress=Math.max(0,(Number(b.progress)||0)-Math.max(0,Number(outcome.progressLossSeconds)||0));
 b.status=b.condition<=0?"BROKEN":"PAUSED_FAILURE";
 b.maintenanceRecommended=true;b.activeFailureReason="MACHINE_FAILURE";b.activeFailureID=event.failureEventID;
 b.failureCount=Math.max(0,Math.floor(Number(b.failureCount)||0))+1;
 event.applied=true;event.resolvedTick=Math.max(0,Number(S.tick)||0);event.conditionAfter=b.condition;
 log((buildingDef(b.type)?.name||b.type)+" 고장 발생 · "+({minor:"경미",major:"중대",critical:"치명적"}[event.grade]||"일반")+" 등급 · 생산 원료와 진행 데이터 보존","warn");
 markDirty();return true;
}
function restoreFullGameState(snapshot){
 S=snapshot;
 if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
 markSceneDirty();renderAll();drawWorld();
}
function startMachineMaintenance(b){
 if(!b||!S.buildings.some(row=>row.uid===b.uid)||b.maintenanceJob)return false;
 const damaged=Number(b.condition??b.durability??100)<99.999;
 const failed=["PAUSED_FAILURE","BROKEN"].includes(b.status);
 if(!damaged&&!failed)return false;
 const plan=resolveMaintenancePlan(b);
 const cost=machineRepairCost(b);
 if(S.money<cost){toast("정비 자금이 부족합니다. 필요 금액 "+fmt(cost)+" D","warn");return false}
 const stateBefore=structuredClone(S);
 const sourced=supplyWarehouseItemsForMachine({...b,input:{}},plan.materials);
 if(!sourced.ok||!hasItems(plan.materials)){
  restoreFullGameState(stateBefore);
  const missing=Object.entries(plan.materials).filter(([id,qty])=>availableItemCount(S,id)<qty)
   .map(([id,qty])=>(RESOURCE[id]?.name||id)+" "+fmt(Math.max(0,qty-availableItemCount(S,id)))+"개");
  toast("정비 부품이 부족합니다. "+missing.join(" · "),"warn");return false;
 }
 const details=takeItems(plan.materials,"MAINTENANCE_BUFFER:"+String(b.uid),null,true);
 if(!details){
  restoreFullGameState(stateBefore);
  toast("정비 부품의 소유권을 확보하지 못했습니다. 부품 이동을 취소했습니다.","warn");return false;
 }
 const created=createMaintenanceJob({machineID:String(b.uid),tick:S.tick,plan,materials:details});
 if(!created.ok){
  restoreFullGameState(stateBefore);
  toast("정비 작업을 준비하지 못했습니다. 부품을 원상 복구했습니다.","warn");return false;
 }
 const failureEvent=S.runtime.failureEvents?.find(row=>row.failureEventID===b.activeFailureID);
 b.maintenanceJob=created.job;
 b.maintenanceJob.cost=cost;
 b.maintenanceJob.failureEventID=b.activeFailureID||null;
 S.money-=cost;
 b.status="MAINTENANCE";
 log((buildingDef(b.type)?.name||b.type)+" 정비 시작 · "+plan.tier+" 등급 · "+plan.durationSeconds+"초 · 예비 부품 예약");
 toast("정비 시작 · "+plan.durationSeconds+"초 동안 설비를 사용할 수 없습니다.");
 markDirty();renderMachineDetails();renderHud();return true;
}
function advanceMachineMaintenance(b,dt){
 const job=b?.maintenanceJob;
 if(!job)return false;
 const validity=validateMaintenanceJob(job);
 if(!validity.valid){b.status="MAINTENANCE_ERROR";b.maintenanceError=validity.errors.join(",");return false}
 const progress=advanceMaintenanceJob(job,dt);
 b.status=progress.completed?"MAINTENANCE_READY":"MAINTENANCE";
 if(!progress.completed){return true}
 const runtimeBefore=structuredClone(S.runtime);
 for(const part of job.materials){
  if(!canRecordCustodyTransfer(S.runtime,{
   itemID:part.itemID,quantity:part.quantity,
   fromOwner:"MAINTENANCE_BUFFER:"+String(b.uid),
   toOwner:"CONSUMED:MAINTENANCE"
  })){
   S.runtime=runtimeBefore;b.status="MAINTENANCE_READY";
   log("정비 부품 소유권 검증 실패 · 정비 완료를 보류했습니다.","warn");markDirty();return false;
  }
 }
 for(const part of job.materials){
  const event=recordCustody(part.itemID,part.quantity,
   "MAINTENANCE_BUFFER:"+String(b.uid),"CONSUMED:MAINTENANCE",
   "MAINTENANCE_PARTS_CONSUMED",part,part.sourceStackIDs||[]);
  if(!event){
   S.runtime=runtimeBefore;b.status="MAINTENANCE_READY";
   log("정비 부품 이력 기록 실패 · 정비 완료를 보류했습니다.","warn");markDirty();return false;
  }
 }
 const event=S.runtime.failureEvents?.find(row=>row.failureEventID===job.failureEventID||row.failureEventID===b.activeFailureID);
 if(event)event.repairedTick=S.tick;
 b.condition=100;if("durability" in b)b.durability=100;
 b.status="IDLE";b.maintenanceRecommended=false;b.activeFailureReason=null;b.activeFailureID=null;
 b.failureExposureSec=0;b.repairedAtTick=S.tick;b.lastMaintenanceTick=S.tick;
 b.lastMaintenanceParts=job.materials.map(row=>({itemID:row.itemID,quantity:row.quantity,quality:row.quality,purity:row.purity,synthetic:row.synthetic}));
 b.maintenanceJob=null;b.maintenanceError=null;
 log((buildingDef(b.type)?.name||b.type)+" 정비 완료 · 부품 "+job.materials.reduce((sum,row)=>sum+row.quantity,0)+"개 소모 · 내구도 100%","good");
 toast("정비 완료 · 설비 내구도가 100%로 복구되었습니다.");
 markDirty();renderHud();if(selectedBuilding===b.uid)renderMachineDetails();return true;
}
function repairMachine(b){
 return startMachineMaintenance(b);
}
function pendingSourceQuantity(queue,sourceRef){
 if(!Array.isArray(queue)||!sourceRef)return 0;
 return queue.reduce((sum,row)=>sum+(row.sourceRef===sourceRef?Math.max(0,Number(row.sourceQuantity)||0):0),0);
}
function queueOutputCompletion(queue,b,itemID,quantity,meta={},qualityInputs=null,afterCommit=null,sourceRef=null,sourceQuantity=0,sourceOwner=null){
 if(!Array.isArray(queue))return false;
 const qty=Math.floor(Number(quantity));
 if(!b||!itemID||!Number.isSafeInteger(qty)||qty<=0)return false;
 queue.push({machineID:String(b.uid||b.type),itemID:String(itemID),quantity:qty,meta:{...meta},qualityInputs:qualityInputs?{...qualityInputs}:null,afterCommit,sourceRef,sourceQuantity:Math.max(0,Number(sourceQuantity)||0),sourceOwner:sourceOwner?String(sourceOwner):null});
 return true;
}
function resolvePendingOutputQuality(queue=[]){
 const resolved=[];
 for(const completion of queue){
  const b=S.buildings.find(row=>String(row.uid||row.type)===completion.machineID);
  if(!b||b.output||b.status==="PAUSED_FAILURE"||b.status==="BROKEN"||Number(b.condition??b.durability??100)<=0)continue;
  const meta={...(completion.meta||{})},q=completion.qualityInputs;
  if(q){
   meta.quality=calculateOutputQuality({materialQuality:q.materialQuality,temperatureQuality:q.temperatureQuality,pressureQuality:q.pressureQuality,machineConditionQuality:Number(b.condition??b.durability??q.machineConditionQuality),powerStability:q.powerStability,recipeModifier:q.recipeModifier,pollutionPenalty:q.pollutionPenalty});
   meta.purity=calculateOutputPurity({inputPurity:q.inputPurity,processLoss:q.processLoss,purificationBonus:q.purificationBonus,modifier:q.modifier});
   meta.synthetic=!!q.synthetic;
  }else{
   meta.quality=clamp(meta.quality??90,0,100);
   meta.purity=clamp(meta.purity??90,0,100);
   meta.synthetic=!!meta.synthetic;
  }
  resolved.push({...completion,meta});
 }
 return resolved;
}
function commitPendingOutputCompletions(queue=[]){
 let committed=0;
 for(const completion of queue){
  const b=S.buildings.find(row=>String(row.uid||row.type)===completion.machineID);
  if(!b||b.output||b.status==="PAUSED_FAILURE"||b.status==="BROKEN"||Number(b.condition??b.durability??100)<=0)continue;
  if(!createOutput(b,completion.itemID,completion.quantity,completion.meta,completion.sourceOwner))continue;
  if(typeof completion.afterCommit==="function")completion.afterCommit(b);
  committed++;
 }
 return committed;
}
function tickMachine(b,dt,ratio,failureCandidates=[],pendingCompletions=[]){
 if(S.factoryAutomationPaused){b.status="PAUSED_CONTROL";return}
 const r=recipeFor(b);if(!r){b.status="ERROR";b.errorCode="NO_RECIPE";return}
 if(b.output){b.status="PAUSED_OUTPUT";return}
 if(b.status==="PAUSED_FAILURE"||b.status==="BROKEN"||Number(b.condition??b.durability??100)<=0){if(Number(b.condition??b.durability??100)<=0){b.condition=0;b.status="BROKEN"}return}
 const power=resolveMachinePower(ratio,buildingDef(b.type)?.power||0);
 if(!b.activeMeta){
  if(!canConsumeRecipe(b,r)){b.status="WAITING_INPUT";return}
  if((b.type==="reactor"||r.requiresNonSynthetic===true||r.allowSyntheticInput===false)&&recipeHasSyntheticInput(b,r)){b.status="ERROR";b.errorCode="SYNTHETIC_DORONUM_INPUT";return}
  if(!power.canProgress){b.status="PAUSED_POWER";return}
  const meta=consumeRecipe(b,r);if(!meta){b.status="WAITING_INPUT";return}
  b.activeMeta=meta;b.activeRecipe=r.name;b.temp=Number.isFinite(Number(b.temp))?b.temp:25;b.pressure=Number.isFinite(Number(b.pressure))?b.pressure:0;b.progress=0;
 }
 const environment=advanceMachineEnvironment(b,r,dt,ratio);
 if(!power.canProgress){b.status="PAUSED_POWER";return}
 if(!environment.safe){b.status="COOLING";return}
 const wear=applyMachineWear(b,r,dt,ratio);
 if(wear.broken){b.status="BROKEN";b.activeFailureReason="CONDITION_DEPLETED";return}
 if(wear.maintenanceRecommended)b.maintenanceRecommended=true;
 b.progress+=dt*power.progressMultiplier*wear.progressMultiplier;
 b.status=power.status;
 advanceFailureExposure(b,dt,true);
 if(Array.isArray(failureCandidates)){
  const risks=calculateFailureRisks({profile:MACHINE_FAILURE_PROFILE,temperature:b.temp,targetTemperature:environment.targetTemperature,safeTemperatureMin:environment.tempMin,safeTemperatureMax:environment.tempMax,pressure:b.pressure,targetPressure:environment.targetPressure,safePressureMin:environment.pressureMin,safePressureMax:environment.pressureMax,powerRatio:ratio,condition:b.condition,actualLoad:ratio,nominalLoad:1});
  failureCandidates.push({machineID:String(b.uid||b.type),deltaSeconds:dt,risks,profile:MACHINE_FAILURE_PROFILE});
 }
 if(b.progress<r.time)return;
 const id=b.type==="variantLab"?b.variant||"doronium_blue":r.output;
 const qualityInputs={materialQuality:b.activeMeta.quality,temperatureQuality:environment.temperatureQuality,pressureQuality:environment.pressureQuality,machineConditionQuality:wear.condition,powerStability:clamp(ratio*100,0,100),recipeModifier:(Number(r.qualityModifier)||0)+(r.allowSkillQualityBonus===true?calculateSkillBonuses(S.skills).recipeQualityModifier:0),pollutionPenalty:Number(b.pollutionPenalty)||0,inputPurity:b.activeMeta.purity,processLoss:Number(r.purityLoss??2),purificationBonus:S.research.includes("purity")?12:0,modifier:S.research.includes("chemistry")?2:0,synthetic:b.activeMeta.synthetic};
 queueOutputCompletion(pendingCompletions,b,id,r.qty||1,{sourceStackIDs:[...(b.activeMeta.sourceStackIDs||[])]},qualityInputs,()=>{b.progress=0;b.activeMeta=null;b.activeRecipe=null});
}
function logisticsDirection(b,item){
 if(b.type==="catalog_sorter"){
  const rule=b.sorterRule||{itemID:b.filterItemId||""};
  const passed=matchesSorterRule(item,rule,RESOURCE[item?.id]);
  const passDirection=Number.isInteger(b.sorterPassDir)?b.sorterPassDir:((Number(b.dir)||1)%4);
  const rejectDirection=Number.isInteger(b.sorterRejectDir)?b.sorterRejectDir:((passDirection+1)%4);
  return passed?passDirection:rejectDirection;
 }
 if(b.type==="catalog_distributor"){
  const choices=[0,1,2,3].map(offset=>((b.dir||1)+((b.distributionCursor||0)+offset))%4);
  const route=choices.find(dir=>{
   const vector=DIRS[dir],next=buildingAt(b.x+vector.x,b.y+vector.y);
   return !!next&&(isBeltType(next.type)||["storage","warehouse","market","catalog_shipping_center","catalog_quality_checker","catalog_auto_quality_checker"].includes(next.type)||["machine","reactor","variantLab"].includes(buildingDef(next.type)?.kind));
  });
  if(route!==undefined){b.distributionCursor=((choices.indexOf(route)+1)%4);return route}
 }
 return Number.isInteger(b.outputDir)?b.outputDir:(b.dir||1);
}

function ensureMineElevatorBuffer(level){
 S.mineElevatorBuffers??={};
 const key=String(clamp(Number(level)||1,1,MINE_LEVELS));
 S.mineElevatorBuffers[key]??={};
 return S.mineElevatorBuffers[key];
}
function elevatorBufferSummary(level){
 const buffer=ensureMineElevatorBuffer(level);
 return Object.entries(buffer).filter(([,stack])=>Number(stack?.quantity)>0).map(([id,stack])=>({id,quantity:Number(stack.quantity)||0,quality:Number(stack.quality)||90,purity:Number(stack.purity)||90,synthetic:!!stack.synthetic}));
}
function storeInMineElevator(level,id,quantity,meta={}){
 const buffer=ensureMineElevatorBuffer(level),existing=buffer[id]||{quantity:0,quality:90,purity:90,synthetic:false};
 const oldQuantity=Math.max(0,Number(existing.quantity)||0),incoming=Math.max(0,Number(quantity)||0),total=oldQuantity+incoming;
 if(total<=0)return false;
 buffer[id]={quantity:total,quality:(oldQuantity*existing.quality+incoming*(Number(meta.quality)||90))/total,purity:(oldQuantity*existing.purity+incoming*(Number(meta.purity)||90))/total,synthetic:!!existing.synthetic||!!meta.synthetic};
 markDirty();return true;
}
function transferElevatorBuffer(building,action){
 const level=clamp(Number($("machine-lift-level")?.value||building.liftLevel||1),1,MINE_LEVELS);
 const id=$("machine-lift-item")?.value||"";
 const qty=Math.max(1,Math.floor(Number($("machine-lift-quantity")?.value)||1));
 const buffer=ensureMineElevatorBuffer(level);
 if(action==="load"){
  if(!id||availableItemCount(S,id)<qty){toast("창고에 이 아이템의 사용 가능한 수량이 부족합니다.","warn");return}
  const meta=takeItemDetailed(id,qty,"mine-elevator:"+level);
  if(!meta){toast("아이템 이동 예약에 실패했습니다.","warn");return}
  storeInMineElevator(level,id,qty,meta);
  log("아이템 엘리베이터 · 광산 "+level+"층으로 "+(RESOURCE[id]?.name||id)+" × "+qty+" 이송");
  toast("광산 "+level+"층 물류 버퍼에 "+(RESOURCE[id]?.name||id)+" "+qty+"개 적재");
 }else{
  const stack=buffer[id],have=Math.max(0,Number(stack?.quantity)||0),amount=Math.min(qty,have);
  if(!amount){toast("선택한 광산 층에 가져올 아이템이 없습니다.","warn");return}
  addItem(id,amount,{quality:stack.quality,purity:stack.purity,synthetic:stack.synthetic},false);
  stack.quantity-=amount;if(stack.quantity<=0)delete buffer[id];
  log("아이템 엘리베이터 · 광산 "+level+"층에서 "+(RESOURCE[id]?.name||id)+" × "+amount+" 회수");
  toast("광산 "+level+"층에서 "+(RESOURCE[id]?.name||id)+" "+amount+"개 회수");
 }
 building.liftLevel=level;markDirty();renderMachineDetails();renderInventory();
}
function acceptFactoryLogisticsItem(target,item,source=null){
 const type=target.type,copy={id:item.id,qty:item.qty,meta:{...(item.meta||{})},stackID:item.stackID||null};
 if(type==="catalog_merger"){
  const sourceOwner=source?(isBeltType(source.type)?"BELT:":"MACHINE_OUTPUT:")+String(source.uid||source.type):"UNKNOWN";
  const queued=enqueueMergerPayload(sanitizeMergerQueue(target.mergeQueue,MERGER_QUEUE_CAPACITY),copy,sourceOwner,MERGER_QUEUE_CAPACITY);
  if(!queued.accepted){target.status="PAUSED_INPUT";return false}
  target.mergeQueue=queued.queue;target.status="MERGING";return true;
 }

 if(type==="storage"||type==="warehouse"){
  const warehouseID=String(target.uid||type);
  const fromOwner=String(source?.ownerID||((source&&isBeltType(source.type))?"BELT:":"MACHINE_OUTPUT:")+String(source?.uid||source?.type||"UNKNOWN"));
  const toOwner="WAREHOUSE:"+warehouseID;
  if(!canRecordCustodyTransfer(S.runtime,{itemID:copy.id,quantity:copy.qty,fromOwner,toOwner})){target.status="STORAGE_ERROR";target.lastStorageError="CUSTODY_PREFLIGHT_FAILED";return false}
  const warehouseBefore=structuredClone(S.warehouseStorage);
  const stored=depositWarehousePayload(S,warehouseID,copy,{buildingType:type,capacity:target.storageCapacity});
  if(!stored.ok){target.status=stored.reason==="WAREHOUSE_FULL"?"STORAGE_FULL":"STORAGE_ERROR";target.lastStorageError=stored.reason;markDirty();return false}
  if(!recordCustody(copy.id,copy.qty,fromOwner,toOwner,"WAREHOUSE_DEPOSIT",copy.meta,copy.meta?.sourceStackIDs||[])){
   S.warehouseStorage=warehouseBefore;target.status="STORAGE_ERROR";target.lastStorageError="CUSTODY_COMMIT_FAILED";markDirty();return false;
  }
  target.status="STORED";target.storedUnits=stored.used;target.lastStoredItem=copy.id;
  log("창고 입고 · "+(RESOURCE[copy.id]?.name||copy.id)+" × "+fmt(copy.qty)+" · "+fmt(stored.used)+"/"+fmt(stored.capacity));
  markDirty();return true;
 }
 if(type==="market"){
  const earned=Math.floor(copy.qty*(RESOURCE[copy.id]?.price||0)*.8);
  S.money+=earned;S.stats.sold+=copy.qty;questCheck();log("산업 거래소 자동 거래 · "+fmt(earned)+" D");return true;
 }
 if(type==="catalog_shipping_center"){
  const earned=Math.floor(copy.qty*(RESOURCE[copy.id]?.price||0)*.95);
  S.money+=earned;S.stats.sold+=copy.qty;questCheck();target.shipped=(target.shipped||0)+copy.qty;target.lastShipment=copy.id;
  target.status="SHIPPED";log("출하 센터 정산 · "+(RESOURCE[copy.id]?.name||copy.id)+" × "+fmt(copy.qty)+" · "+fmt(earned)+" D");return true;
 }
 if(type==="catalog_quality_checker"||type==="catalog_auto_quality_checker"){
  if(target.output)return false;
  const quality=Number(copy.meta.quality??90),purity=Number(copy.meta.purity??90);
  const threshold=type==="catalog_auto_quality_checker"?92:80;
  if(quality>=threshold&&purity>=threshold){
   target.output=copy;target.outputDir=target.dir??1;target.status="QUALITY_PASS";target.passed=(target.passed||0)+copy.qty;
   log("품질 검사 통과 · "+(RESOURCE[copy.id]?.name||copy.id)+" · 품질 "+Math.round(quality)+" / 순도 "+Math.round(purity));
  }else{
   const sourceOwner=String(source?.ownerID||((source&&isBeltType(source.type))?"BELT:"+String(source.uid||source.type):"MACHINE_OUTPUT:"+String(source?.uid||source?.type||"UNKNOWN")));
   if(!addItem(copy.id,copy.qty,copy.meta,false,sourceOwner))return false;
   target.rejected=(target.rejected||0)+copy.qty;target.status="QUALITY_REJECTED";
   log("품질 검사 반려 · 창고 반환 · "+(RESOURCE[copy.id]?.name||copy.id)+" · 품질 "+Math.round(quality)+" / 순도 "+Math.round(purity),"warn");
  }
  return true;
 }
 const elevatorTypes=["catalog_item_elevator","catalog_water_elevator","catalog_maglev_elevator"];
 if(elevatorTypes.includes(type)){
  const fluidItems=new Set(["water","waterBottle","waterBucket","lavaBucket","crudeOil","oil"]);
  if(type==="catalog_water_elevator"&&!fluidItems.has(copy.id))return false;
  const level=clamp(Number(target.liftLevel)||1,1,MINE_LEVELS);
  if((target.liftDirection||"down")==="up"){
   const sourceOwner=String(source?.ownerID||((source&&isBeltType(source.type))?"BELT:"+String(source.uid||source.type):"MACHINE_OUTPUT:"+String(source?.uid||source?.type||"UNKNOWN")));
   if(!addItem(copy.id,copy.qty,copy.meta,false,sourceOwner))return false;
   target.liftedUp=(target.liftedUp||0)+copy.qty;
   log("수직 엘리베이터 · 창고 방향 "+(RESOURCE[copy.id]?.name||copy.id)+" × "+copy.qty);
  }else{
   if(!storeInMineElevator(level,copy.id,copy.qty,copy.meta))return false;
   target.liftedDown=(target.liftedDown||0)+copy.qty;
   log("수직 엘리베이터 · 광산 "+level+"층 "+(RESOURCE[copy.id]?.name||copy.id)+" × "+copy.qty);
  }
  target.status="ELEVATING";return true;
 }
 const routed=["catalog_sorter","catalog_merger","catalog_distributor","catalog_magnetic_inserter"];
 if(routed.includes(type)){
  if(target.output)return false;
  target.output=copy;
  target.outputDir=logisticsDirection(target,copy);
  target.status=type==="catalog_sorter"?"SORTING":type==="catalog_distributor"?"DISTRIBUTING":type==="catalog_merger"?"MERGING":type.includes("elevator")?"ELEVATING":"INSERTING";
  return true;
 }
 const kind=buildingDef(type)?.kind;
 if(["machine","reactor","variantLab"].includes(kind)||["machine","reactor","variantLab"].includes(type)){
  addInput(target,copy.id,copy.qty,copy.meta);target.status="WAITING_INPUT";return true;
 }
 return false;
}
function bufferedFluidAmount(building,fluidID){
 return nonNegativeFluid(building.input?.[fluidID])+nonNegativeFluid(building.fluidRemainders?.[fluidID]);
}
function acceptFluidDelivery(building,fluidID,quantity){
 building.fluidRemainders??={};
 const accumulated=nonNegativeFluid(building.fluidRemainders[fluidID])+nonNegativeFluid(quantity);
 const whole=Math.floor(accumulated+1e-9),remainder=Math.max(0,accumulated-whole);
 if(remainder>1e-8)building.fluidRemainders[fluidID]=remainder;
 else delete building.fluidRemainders[fluidID];
 if(whole>0)addInput(building,fluidID,whole,{quality:98,purity:98,synthetic:false});
}
function tickFluids(dt,power){
 const result=resolveFluidNetworks({
  buildings:S.buildings,directions:DIRS,deltaSeconds:dt,
  getFluidSource:pump=>{
   const node=tileNode(pump.x,pump.y);
   if(!node||node.amount<=0)return null;
   const fluidID=node.type==="water"?"water":node.type==="oil"?"crudeOil":null;
   return fluidID?{fluidID,available:node.amount,rateLps:Number(pump.fluidRateLps)||Number(buildingDef(pump.type)?.fluidRateLps)||8}:null;
  },
  getFluidDemand:building=>{
   const recipe=recipeFor(building);if(!recipe)return [];
   return Object.entries(recipe.inputs||{}).filter(([id])=>isFluidResource(id,RESOURCE[id])).map(([fluidID,required])=>({fluidID,required}));
  },
  getFluidBuffered:(building,fluidID)=>bufferedFluidAmount(building,fluidID),
  getPowerRatio:pump=>powerRatioForBuilding(pump,power),
  onSourceWithdraw:(pump,quantity)=>{
   const node=tileNode(pump.x,pump.y);if(!node)return;
   node.amount=Math.max(0,node.amount-quantity);
   if(node.amount<=1e-9){node.amount=0;markSceneDirty()}
   markDirty();
  },
  onDeliver:(building,fluidID,quantity)=>acceptFluidDelivery(building,fluidID,quantity)
 });
 fluidNetworkSnapshot=result;
 for(const pump of S.buildings.filter(building=>building.type==="fluidPump")){
  const networkID=result.connectorNetworks[String(pump.uid)],network=result.networks.find(row=>row.id===networkID);
  const node=tileNode(pump.x,pump.y),powerRatio=powerRatioForBuilding(pump,power);
  if(powerRatio<.8)pump.fluidStatus="PAUSED_POWER";
  else if(!node||node.amount<=0)pump.fluidStatus="DEPLETED";
  else if(!network)pump.fluidStatus="DISCONNECTED";
  else if(["MIXED_FLUID","UNKNOWN_TANK_FLUID","PIPE_REQUIRED"].includes(network.status))pump.fluidStatus=network.status;
  else if(["RUNNING","STORED","FLOWING"].includes(network.status))pump.fluidStatus="RUNNING";
  else pump.fluidStatus="IDLE";
 }
 if(result.deliveries.length||result.sourceDraws.length)markDirty();
 return result;
}
function tickMergerBuffers(){
 for(const building of S.buildings){
  if(building.type!=="catalog_merger")continue;
  const before=Array.isArray(building.mergeQueue)?building.mergeQueue:[];
  const safe=sanitizeMergerQueue(before,MERGER_QUEUE_CAPACITY);
  if(!Array.isArray(building.mergeQueue)||safe.length!==before.length){building.mergeQueue=safe;markDirty()}
  if(building.output||!building.mergeQueue.length)continue;
  const next=dequeueMergerPayload(building.mergeQueue);
  if(!next.entry)continue;
  const item=next.entry.payload,uid=String(building.uid||building.type);
  const fromOwner="MERGER_QUEUE:"+uid,toOwner="MACHINE_OUTPUT:"+uid;
  if(!canRecordCustodyTransfer(S.runtime,{itemID:item.id,quantity:item.qty,fromOwner,toOwner}))continue;
  const output={...item,meta:{...(item.meta||{})},stackID:item.stackID||("MERGE-"+uid+"-"+String(S.tick))};
  const event=recordCustody(item.id,item.qty,fromOwner,toOwner,"MERGER_RELEASE",item.meta||{},item.meta?.sourceStackIDs||[]);
  if(!event)continue;
  building.mergeQueue=next.queue;
  building.output=output;
  building.outputDir=Number.isInteger(building.mergerOutputDir)?building.mergerOutputDir:((Number(building.dir)||1)%4);
  building.status="MERGING";
  markDirty();
 }
}
function resolveFactoryLogisticsOwnership(target,item,source){
 const type=String(target?.type||""),uid=String(target?.uid||type);
 const fromOwner=String(source?.ownerID||((source&&isBeltType(source.type))?"BELT:"+String(source.uid||source.type):"MACHINE_OUTPUT:"+String(source?.uid||source?.type||"UNKNOWN")));
 let toOwner="MACHINE_INPUT:"+uid,custodyRecorded=false,reason="CONVEYOR_TRANSFER";
 if(type==="storage"||type==="warehouse"){toOwner="WAREHOUSE:"+uid;custodyRecorded=true;reason="WAREHOUSE_DEPOSIT"}
 else if(type==="catalog_merger"){toOwner="MERGER_QUEUE:"+uid;reason="MERGER_ENQUEUE"}
 else if(type==="market"){toOwner="MARKET_SETTLEMENT:"+uid;reason="MARKET_SETTLEMENT"}
 else if(type==="catalog_shipping_center"){toOwner="SHIPPING_CENTER:"+uid;reason="SHIPPING_CENTER_ACCEPT"}
 else if(type==="catalog_quality_checker"||type==="catalog_auto_quality_checker"){
  const threshold=type==="catalog_auto_quality_checker"?92:80;
  const passes=Number(item?.meta?.quality??90)>=threshold&&Number(item?.meta?.purity??90)>=threshold;
  if(passes){toOwner="MACHINE_OUTPUT:"+uid;reason="QUALITY_PASS"}
  else{toOwner="INVENTORY";custodyRecorded=true;reason="QUALITY_REJECT"}
 }else if(["catalog_item_elevator","catalog_water_elevator","catalog_maglev_elevator"].includes(type)){
  if((target.liftDirection||"down")==="up"){toOwner="INVENTORY";custodyRecorded=true;reason="ELEVATOR_TO_INVENTORY"}
  else{toOwner="MINE_ELEVATOR:"+String(clamp(Number(target.liftLevel)||1,1,MINE_LEVELS));reason="ELEVATOR_TO_MINE_BUFFER"}
 }else if(["catalog_sorter","catalog_distributor","catalog_magnetic_inserter"].includes(type)){
  toOwner="MACHINE_OUTPUT:"+uid;reason="LOGISTICS_ROUTING_BUFFER"
 }
 return {fromOwner,toOwner,custodyRecorded,reason};
}
function tickBelts(dt){
 // Audit once at the simulation boundary; every transfer below uses the
 // constant-time preflight against this verified journal for this tick.
 const audit=validateCustodyLedger(S.runtime);
 const ledger=S.runtime?.custodyLedger;
 if(!audit.valid||!ledger||!Number.isSafeInteger(ledger.nextEventID)||ledger.nextEventID>=Number.MAX_SAFE_INTEGER-Math.max(1,S.buildings.length*2)){
  if(!S.runtime.custodyTransferBlockedAt||S.tick-S.runtime.custodyTransferBlockedAt>=50){
   S.runtime.custodyTransferBlockedAt=S.tick;
   console.error("Conveyor transfer halted: custody journal is invalid or exhausted.",audit.errors);
   if(!E2E_MODE)toast("아이템 이동 기록을 검증하지 못해 컨베이어를 안전 정지했습니다.","warn");
  }
  return {beltMoves:0,outputMoves:0,transfers:[],blocked:true};
 }
 const canTransfer=({item,fromOwner,toOwner})=>canRecordCustodyTransfer(S.runtime,{
  itemID:item?.id,quantity:item?.qty,fromOwner,toOwner,journalKnownValid:true
 });
 const acceptItem=(target,item,source)=>{
  const route=resolveFactoryLogisticsOwnership(target,item,source);
  if(!canRecordCustodyTransfer(S.runtime,{
   itemID:item?.id,quantity:item?.qty,fromOwner:route.fromOwner,toOwner:route.toOwner,journalKnownValid:true
  }))return false;
  const accepted=acceptFactoryLogisticsItem(target,item,source);
  return accepted?route:false;
 };
 const moved=transferConveyorItems({
  buildings:S.buildings,
  getBuildingAt:(x,y,floor)=>buildingAt(x,y,floor??activeFactoryFloor()),
  isBelt:isBeltType,
  directions:DIRS,
  deltaSeconds:dt,
  getBeltSpeed:b=>Number(b.conveyorSpeed)||Number(buildingDef(b.type)?.conveyorSpeed)||1,
  getOutputDirection:(source,item)=>source.type==="catalog_distributor"?logisticsDirection(source,item):undefined,
  canTransfer,
  acceptItem
 });
 for(const transfer of moved.transfers||[]){
  if(transfer.custodyRecorded)continue;
  if(!recordCustody(transfer.itemID,transfer.quantity,transfer.fromOwner,transfer.toOwner,transfer.reason,transfer.meta||{},transfer.sourceStackIDs||[])){
   console.error("Committed conveyor transfer is missing a custody event.",transfer);
   S.runtime.custodyTransferIntegrityError=true;
   markDirty();
   return {...moved,integrityError:true};
  }
 }
 if(moved.beltMoves||moved.outputMoves)markDirty();
 return moved;
}

function tick(dt){
 if(S.paused||S.victory)return;
 const context={state:S,dt,power:null,failureCandidates:[],pendingFailures:[],pendingCompletions:[],resolvedCompletions:[]};
 runCanonicalTick(context,{
  STATE_READ(){S.seconds+=dt;S.tick++;ensureCooldownIndex();for(const key of activeCooldownKeys){const node=S.nodes?.[key];if(!node||!(node.cooldown>0)){activeCooldownKeys.delete(key);continue}node.cooldown=Math.max(0,node.cooldown-dt);if(node.cooldown<=0)activeCooldownKeys.delete(key)}advanceMeatTreeProductionInGame(S.seconds);},
  RESERVATION_RESOLVE(){const audit=validateReservationLedger(S);if(!audit.valid){S.runtime.reservationIntegrityError=true;markDirty();throw new Error("RESERVATION_LEDGER_INTEGRITY_FAILED:"+audit.errors.join("|"))}if(S.runtime.reservationIntegrityError)delete S.runtime.reservationIntegrityError},
  PRODUCTION_STATE(){for(const b of S.buildings){if(b.type==="coalgen"&&b.fuelTimer<=0&&availableItemCount(S,"coal")>0&&takeItem("coal",1)){b.fuelTimer=24;b.status="RUNNING"}}},
  POWER_RESOLVE(){context.power=currentPower(dt,true)},
  PRODUCTION_PROGRESS(){tickFluids(dt,context.power||currentPower());for(const b of S.buildings)tickBuilding(b,dt,context.power||currentPower(),context.failureCandidates,context.pendingCompletions);if(S.fusionJob)updateFusion(dt,context.power||currentPower())},
  FAILURE_CHECK(){for(const candidate of context.failureCandidates){const machine=S.buildings.find(row=>String(row.uid||row.type)===candidate.machineID);if(!machine)continue;machine.tick=S.tick;const hazard=calculateFailureHazard(candidate.profile,candidate.risks,candidate.deltaSeconds);const event=rollMachineFailure(S.runtime,machine,candidate.profile,hazard);if(event)context.pendingFailures.push(event)}},
  FAILURE_RESOLUTION(){for(const event of context.pendingFailures){const machine=S.buildings.find(row=>String(row.uid||row.type)===event.machineID);if(machine)applyMachineFailure(machine,event)}},
  POWER_STABILITY(){const snapshot=context.power;if(!snapshot||!Number.isFinite(Number(snapshot.ratio))||!Number.isFinite(Number(snapshot.used))||!Number.isFinite(Number(snapshot.gen)))throw new Error("POWER_SNAPSHOT_INVALID");context.powerStabilityValidated=true},
  OUTPUT_QUALITY_PURITY(){context.resolvedCompletions=resolvePendingOutputQuality(context.pendingCompletions);if(S.fusionJob?.pendingOutput){const meta=S.fusionJob.outputMeta||{};S.fusionJob.outputMeta={quality:clamp(meta.quality??100,0,100),purity:clamp(meta.purity??100,0,100),synthetic:false};S.fusionJob.outputQualityResolved=true}},
  COMPLETION_BUFFER(){commitPendingOutputCompletions(context.resolvedCompletions);commitPendingFusionOutput()},
  CONVEYOR_TRANSFER(){tickMergerBuffers();tickBelts(dt)},
  METRICS(){const completedDeliveries=advanceDeliveryShipments(S,S.tick);for(const shipment of completedDeliveries){for(const [itemID,quantity] of Object.entries(shipment.cargo||{}))recordCustody(itemID,quantity,"SHIPMENT:"+String(shipment.claimId||""),shipment.status==="DELIVERED"?"DELIVERY_DELIVERED":"DELIVERY_LOST","DELIVERY_"+shipment.status,shipment.cargoMeta?.[itemID]||{},shipment.cargoMeta?.[itemID]?.sourceStackIDs||[]);const contract=DELIVERY_CONTRACTS.find(row=>row.id===shipment.contractId);if(shipment.status==="DELIVERED")log("배송 완료 · "+(contract?.title||shipment.contractId)+" · +"+fmt(shipment.reward)+" D");else if(shipment.status==="INSURED_LOSS")log("배송 사고 · 보험 보상 +"+fmt(shipment.insurancePayout||0)+" D","warn");else log("배송 사고 · 화물 손실","warn")}if(completedDeliveries.length){markDirty();if(!E2E_MODE)toast(completedDeliveries.every(row=>row.status==="DELIVERED")?"배송 계약이 도착해 보상을 받았습니다.":"배송 정산 완료 · 운송 결과를 확인하세요.")}tickResearch(dt,context.power||currentPower());if(S.tick%10===0){questCheck();if(!E2E_MODE){renderHud();if(activePanel==="factory")renderFactory();if(activePanel==="inventory")renderInventory();if(activePanel==="mission")renderMissions();if(activePanel==="research")renderResearch()}}},
  SAVE_SNAPSHOT_REQUEST(){if(S.tick%5===0){S.runtime.saveSnapshotRequested=true;markDirty()}else S.runtime.saveSnapshotRequested=false}
 },{
  requireAllHandlers:true,
  delegations:{
   SPEED_RESOLVE:"PRODUCTION_PROGRESS",
   TEMPERATURE_UPDATE:"PRODUCTION_PROGRESS",
   PRESSURE_UPDATE:"PRODUCTION_PROGRESS",
   QUALITY:"PRODUCTION_PROGRESS",
   WEAR:"PRODUCTION_PROGRESS",

  }
 });
 if(E2E_MODE)lastTickStageCoverage=context.stageResults.map(row=>({stage:row.stage,status:row.status,delegatedTo:row.delegatedTo||null,failureStage:row.failureStage||null}));
}
function renderEventsSafe(){try{renderEvents()}catch{}}
function startMiningClick(x,y){const node=tileNode(x,y);if(node){harvestNode(x,y,node);return}S.player.x=x;S.player.y=y;revealAround();world3d.center(x,y);markDirty();drawWorld()}
function canvasSize(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;dpr=Math.min(2,window.devicePixelRatio||1);const w=Math.floor(r.width*dpr),h=Math.floor(r.height*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}ctx.setTransform(dpr,0,0,dpr,0,0);return {w:r.width,h:r.height}}
function tileScreen(x,y,w,h){const size=TILE*camera.zoom;return {x:(x-camera.x)*size+w/2,y:(y-camera.y)*size+h/2,size}}
function screenTile(px,py){return world3d.pickTile(px,py)||{x:-1,y:-1,z:-1}}
function rounded(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function drawTile(x,y,w,h){const p=tileScreen(x,y,w,h),s=p.size,node=tileNode(x,y),seed=(x*928371+y*192811)%17;ctx.fillStyle=seed%3===0?"#193d43":seed%3===1?"#17383c":"#183a3d";ctx.fillRect(p.x,p.y,s,s);ctx.strokeStyle="#244a4b";ctx.lineWidth=.8;ctx.strokeRect(p.x,p.y,s,s);
 if((x+y)%4===0){ctx.fillStyle="#39635a66";ctx.fillRect(p.x+s*.15,p.y+s*.22,2,2)}
 if(node?.type==="water"){ctx.fillStyle="#124b66";ctx.fillRect(p.x+2,p.y+2,s-4,s-4);ctx.fillStyle="#257c93";ctx.fillRect(p.x+7,p.y+8,s-14,s-17);ctx.fillStyle="#63c9d066";ctx.fillRect(p.x+10,p.y+12,s*.42,2)}
 if(node&&S.seen[x+","+y])drawNode(node,p.x,p.y,s);
 const b=buildingAt(x,y);if(b)drawBuilding(b,p.x,p.y,s);
 if(!S.seen[x+","+y]){ctx.fillStyle="#061320d8";ctx.fillRect(p.x,p.y,s,s)}
 if(x===S.player.x&&y===S.player.y){ctx.save();ctx.shadowColor="#f2d28a";ctx.shadowBlur=18;ctx.fillStyle="#f3d99e";ctx.beginPath();ctx.arc(p.x+s/2,p.y+s/2,8,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle="#16364a";ctx.beginPath();ctx.arc(p.x+s/2,p.y+s/2,5,0,Math.PI*2);ctx.fill();ctx.font="13px sans-serif";ctx.textAlign="center";ctx.fillText("👷",p.x+s/2,p.y+s/2+4);ctx.restore()}
 if(selectedBuilding&&b?.uid===selectedBuilding){ctx.strokeStyle="#7de5e7";ctx.lineWidth=2;ctx.strokeRect(p.x+2,p.y+2,s-4,s-4)}
 if(selectedBuild&&hoverCell?.x===x&&hoverCell?.y===y){ctx.strokeStyle="#f2d17d";ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.strokeRect(p.x+2,p.y+2,s-4,s-4);ctx.setLineDash([])}
}
function drawNode(node,x,y,s){let icon="",label="";switch(node.type){case"wood":icon="🌲";label="목재";break;case"stone":icon="🪨";label="석재";break;case"ironOre":icon="⛏️";label="철";break;case"copperOre":icon="🟠";label="구리";break;case"coal":icon="⬛";label="석탄";break;case"water":icon="";label="수원";break;case"quartz":icon="🔹";label="석영";break;case"goldOre":icon="🟡";label="금";break;case"diamond":icon="💠";label="희귀";break;case"meatTree":icon="🌳";label="고기가 자라는 나무";break;}
 if(!icon)return;ctx.save();ctx.textAlign="center";ctx.shadowColor=node.type==="meatTree"?"#63e4bb":"#a6e6df";ctx.shadowBlur=node.type==="meatTree"?12:5;ctx.font=Math.round(s*.42)+"px sans-serif";ctx.fillText(icon,x+s/2,y+s*.58);ctx.shadowBlur=0;ctx.font="8px Inter, sans-serif";ctx.fillStyle="#d3e8e6";ctx.fillText(label,x+s/2,y+s*.82);if(node.cooldown>0&&node.type==="meatTree"){ctx.fillStyle="#081a2caa";rounded(ctx,x+s*.18,y+s*.15,s*.64,s*.18,4);ctx.fill();ctx.fillStyle="#d2b879";ctx.font="7px sans-serif";ctx.fillText(Math.ceil(node.cooldown)+"s",x+s/2,y+s*.28)}if(node.type==="meatTree"&&(node.meatDrops?.length||0)>0){ctx.fillStyle="#e8b36b";rounded(ctx,x+s*.58,y+s*.06,s*.34,s*.2,4);ctx.fill();ctx.fillStyle="#203b42";ctx.font="bold 8px sans-serif";ctx.fillText("🍖 "+node.meatDrops.length,x+s*.75,y+s*.2)}ctx.restore()}
function drawBuilding(b,x,y,s){const d=buildingDef(b.type);if(!d)return;ctx.save();const active=b.status==="RUNNING";ctx.shadowColor=active?"#4dd9e8aa":"#0008";ctx.shadowBlur=active?13:6;const grad=ctx.createLinearGradient(x,y,x+s,y+s);grad.addColorStop(0,b.type==="fusion"?"#365d78":b.type==="reactor"?"#24596a":"#29485c");grad.addColorStop(1,"#0d2235");ctx.fillStyle=grad;rounded(ctx,x+4,y+4,s-8,s-8,8);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=active?"#63d6d7":"#54748a";ctx.lineWidth=active?1.7:1;ctx.stroke();ctx.fillStyle="#cbe2eb";ctx.font=Math.round(s*.4)+"px sans-serif";ctx.textAlign="center";ctx.fillText(d.icon,x+s/2,y+s*.57);ctx.fillStyle="#d8e9ed";ctx.font="7px Inter,sans-serif";ctx.fillText(d.name.slice(0,8),x+s/2,y+s*.86);if(b.output){ctx.fillStyle="#f1c66d";ctx.beginPath();ctx.arc(x+s*.83,y+s*.18,4,0,Math.PI*2);ctx.fill()}if(active){ctx.strokeStyle="#68e3cc";ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(x+s/2,y+s/2,s*.37+Math.sin(drawTime/240)*2,0,Math.PI*2);ctx.stroke()}if(b.type==="belt"){ctx.strokeStyle="#a4d5df";ctx.lineWidth=2.5;const dir=DIRS[b.dir||1];ctx.beginPath();ctx.moveTo(x+s/2-dir.x*s*.2-dir.y*s*.2,y+s/2-dir.y*s*.2+dir.x*s*.2);ctx.lineTo(x+s/2+dir.x*s*.2+dir.y*s*.2,y+s/2+dir.y*s*.2-dir.x*s*.2);ctx.stroke();if(b.item){ctx.fillStyle="#f2cc76";ctx.beginPath();ctx.arc(x+s/2,y+s/2,5,0,Math.PI*2);ctx.fill()}}ctx.restore()}
function drawWorld(){if(adventureMode()&&selectedBuild){const r=canvas.getBoundingClientRect();hoverCell=world3d.pickTile(r.left+r.width/2,r.top+r.height/2)||hoverCell}const node=hoverCell?tileNode(hoverCell.x,hoverCell.y):null;let canBuildPreview=false;if(hoverCell&&selectedBuild){const bridge=isBridgeType(selectedBuild);canBuildPreview=canBuildOnIndustrialPlot(S.industrial,hoverCell.x,hoverCell.y,activeFactoryFloor())&&!buildingAt(hoverCell.x,hoverCell.y,activeFactoryFloor())&&(bridge?node?.type==="water":!node||Number(node.amount)<=0);}world3d.render({...S,physicsBodies:S.runtime?.physics?.bodies||[],sceneRevision,visibilityRevision,playerMotion:{...playerMotion,mining:mineHeld},selectedBuilding,selectedBuild,hoverCell,canBuildPreview,buildingDefs:BUILDINGS});}
function centerCamera(){camera.x=S.player.x+.5;camera.y=S.player.y+.5;world3d.center(S.player.x,S.player.y);if(S.player.viewMode!=="map")world3d.setViewMode(S.player.viewMode);drawWorld()}
function setZoom(z){camera.zoom=clamp(z,.55,1.8);world3d.setZoom(camera.zoom);$("zoom-value").textContent=Math.round(camera.zoom*100)+"%";drawWorld()}
function bindModalActionDelegation(){
 if(modalActionsBound)return;
 window.addEventListener("click",event=>{
  const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
  const button=target?.closest?.("#modal-card [data-modal-action]")||null;
  const modalOpen=!!$("modal-overlay")?.classList.contains("show");
  if(!button||!modalOpen)return;
  event.preventDefault();event.stopImmediatePropagation();
  const action=activeModalActions[Number(button.dataset.modalAction)];
  if(action?.action)action.action();
  else closeModal();
 },true);
 modalActionsBound=true;
}
function buyShopItem(itemID){
 const item=RESOURCE[itemID];if(!item||item.kind==="packaged"||item.kind==="machine")return false;
 const price=Math.max(1,Math.floor(Number(item.price)||0));
 if(S.money<price){toast("구매 자금이 부족합니다.","warn");return false}
 if(!addItem(itemID,1,{quality:item.kind==="doronium"?90:100,purity:item.kind==="doronium"?90:100,synthetic:false},false,"INDUSTRIAL_SHOP")){toast("구매 아이템의 소유권 기록에 실패했습니다. 자금은 차감되지 않았습니다.","warn");return false}
 S.money-=price;
 log("판매소 구매 · "+item.name+" × 1");toast(item.name+" 구매 완료 · -"+fmt(price)+" D");markDirty();renderInventory();renderHud();return true;
}
function openSalesShop(){
 const ids=[...Object.keys(RESOURCE).filter(id=>!["treeNutrition","treeGrowthAccelerator","treePermanentGrowthCatalyst"].includes(id)&&!id.startsWith("pack")&&!["infinity","doriFur","doriMeat"].includes(id)&&!["machine","packaged","equipment","armor","ammo","tool"].includes(RESOURCE[id]?.kind)),...VARIANTS];
 const unique=[...new Set(ids)].filter(id=>RESOURCE[id]);
 const cards=unique.map(id=>{const item=RESOURCE[id],price=Math.max(1,Math.floor(Number(item.price)||0));return '<button type="button" class="industrial-shop-item" data-shop-buy="'+id+'"><span class="industrial-shop-icon">'+renderIndustrialItemIcon(id,34)+'</span><span><strong>'+item.name+'</strong><small>'+(item.kind==="doronium"?"비포장 도로늄":"공장 원료 및 물품")+'</small></span><b>'+fmt(price)+' D</b></button>'}).join("");
 showModal("산업 판매소",' <p>공장 운영에 필요한 각종 원료와 부품, 비포장 도로늄을 구매할 수 있습니다.</p><div class="industrial-shop-grid">'+cards+'</div>',[{label:"닫기",cls:"primary"}]);
}
function sellHarborProduct(itemID){
 const item=CATALOG_ITEMS[itemID]||RESOURCE[itemID],quantity=availableItemCount(S,itemID);
 if(!item||quantity<=0){toast("판매 가능한 포장 제품이 없습니다.","warn");return false}
 const unitPrice=Math.max(1,Math.floor(Number(item.price)||0)),revenue=unitPrice*quantity;
 if(!takeItem(itemID,quantity)){toast("제품 차감에 실패했습니다. 판매를 취소했습니다.","warn");return false}
 S.money+=revenue;S.stats.sold=(S.stats.sold||0)+quantity;questCheck();S.stats.deliveryRevenue=(S.stats.deliveryRevenue||0)+revenue;
 log("항구 출하 · "+item.name+" × "+fmt(quantity)+" · +"+fmt(revenue)+" D","good");
 toast(item.name+" "+fmt(quantity)+"개 출하 완료 · +"+fmt(revenue)+" D");markDirty();renderInventory();renderHud();return true;
}
function openHarborSales(){
 const stages=[1,2,3].map(stage=>{
  const prefix="pack"+stage+"_";
  const rows=Object.entries(CATALOG_ITEMS).filter(([id])=>id.startsWith(prefix)).map(([id,item])=>{
   const qty=availableItemCount(S,id),price=Math.max(1,Math.floor(Number(item.price)||0));
   return '<div class="industrial-harbor-item"><span class="industrial-shop-icon">'+renderIndustrialItemIcon(id,34)+'</span><span><strong>'+item.name+'</strong><small>보유 '+fmt(qty)+'개 · 개당 '+fmt(price)+' D</small></span><b class="harbor-pack-status">'+(qty>0?"상자 포장 후 투입":"재고 없음")+'</b></div>';
  }).join("");
  return '<section class="industrial-harbor-stage"><header><strong>'+stage+'차 포장 제품</strong><small>PACKAGE TIER 0'+stage+'</small></header>'+(rows||'<p class="muted-small">등록된 제품이 없습니다.</p>')+'</section>';
 }).join("");
 showModal("항구 · 제품 출하",'<p>1·2·3차 포장 제품만 받습니다. 인벤토리에서 제품을 화물 상자로 포장한 뒤, 상자를 직접 들어 이 항구의 빛나는 투입구에 던지거나 넣어 주세요.</p><div class="industrial-harbor-list">'+stages+'</div>',[{label:"닫기",cls:"primary"}]);
}
function openIndustrialExpansion(){
 const floor=activeFactoryFloor(),unlockedFloors=Math.max(1,Math.floor(Number(S.industrial?.unlockedFloors)||1)),nextFloorCost=calculateIndustrialFloorPrice(unlockedFloors);
 const floorTabs=Array.from({length:unlockedFloors},(_,index)=>'<button type="button" class="industrial-floor-tab '+(floor===index?'active':'')+'" data-industrial-floor-select="'+index+'">'+(index+1)+'층</button>').join("");
 const plots=Array.from({length:INDUSTRIAL_GRID_SIZE*INDUSTRIAL_GRID_SIZE},(_,index)=>{
  const x=index%INDUSTRIAL_GRID_SIZE,z=Math.floor(index/INDUSTRIAL_GRID_SIZE),owned=isIndustrialPlotOwned(S.industrial,x,z,floor);
  const price=calculateIndustrialPlotPrice(x,z,floor);
  const starter=INDUSTRIAL_STARTER_PLOTS.some(plot=>plot.x===x&&plot.z===z);
  return '<button type="button" class="industrial-plot '+(owned?"owned":"locked")+(starter?" starter":"")+'" data-industrial-plot="'+x+','+z+'" '+(owned?"disabled":"")+'><strong>'+String.fromCharCode(65+z)+(x+1)+'</strong><span>'+(owned?(starter?"시작 구역":"보유"):"잠금")+'</span><small>'+(owned?"소유 완료":"해금 "+fmt(price)+" D")+'</small></button>';
 }).join("");
 showModal("공장 부지 확장 · 8×8 대형 부지",'<div class="industrial-expansion-summary"><strong>'+S.industrial.ownedPlots.filter(key=>key.startsWith(floor+":")).length+' / 64</strong><span>층 '+(floor+1)+' · 개별 정육면체 부지</span><span>보유 층수 '+unlockedFloors+'</span><span>보유 자금 '+fmt(S.money)+' D</span></div><div class="industrial-floor-controls">'+floorTabs+'<button type="button" class="industrial-floor-buy" data-industrial-floor-buy>+ 새 층 해금 · '+fmt(nextFloorCost)+' D</button></div><p>공장 부지는 총 8×8개입니다. 부지 한 칸은 8×8 월드 타일(256m×256m) 크기이며, 잠긴 부지는 공장 벽으로 막혀 있습니다. 전략 지도에서 잠긴 벽에 마우스를 올리면 가격을 확인하고 클릭해 바로 해금할 수 있습니다. 층을 해금한 뒤 해당 층의 부지도 개별 구매하세요.</p><div class="industrial-plot-grid">'+plots+'</div>',[{label:"닫기",cls:"primary"}]);
}
function showModal(title,body,buttons=[]){
 activeModalActions=buttons;
 bindModalActionDelegation();
 $("modal-card").innerHTML='<div class="modal-head"><h2>'+title+'</h2><button class="modal-close" id="modal-x">×</button></div><div class="modal-body">'+body+'</div><div class="modal-foot">'+buttons.map((b,i)=>'<button class="action-button '+(b.cls||"secondary")+'" data-modal-action="'+i+'">'+b.label+'</button>').join("")+'</div>';
 $("modal-overlay").classList.add("show");
 $("modal-x").onclick=closeModal;
}
function closeModal(){
 if(crystalViewer){crystalViewer.dispose();crystalViewer=null}
 $("modal-overlay").classList.remove("show");
 activeModalActions=[];
}
function applyMotionPreference(){const root=$("game-root");if(root)root.classList.toggle("reduce-motion",!!S.settings?.reducedMotion)}
function updatePerformanceSettingsUI(){
 const stats=world3d.getPerformanceStatus?.();if(!stats)return;
 const profile=stats.deviceProfile||{};
 const deviceLabel=profile.compactDevice?"모바일 기기":profile.highEndDevice?"고성능 PC":"일반 PC";
 const cpuLabel=profile.cpuCores?String(profile.cpuCores)+"코어":"미확인";
 const memoryLabel=profile.memoryGB?Number(profile.memoryGB).toFixed(0)+" GB":"미확인";
 const gpuLabel=profile.maxTextureSize?String(profile.maxTextureSize)+"px GPU":"GPU 정보 미확인";
 const set=(id,value)=>{const element=$(id);if(element)element.textContent=String(value)};
 set("performance-device",deviceLabel);
 set("performance-hardware",cpuLabel+" CPU · "+memoryLabel+" RAM · "+gpuLabel);
 const visualProfile=stats.visualProfile||{};
 set("performance-target-fps",String(visualProfile.targetFps||stats.targetFps||60)+" FPS");
 set("performance-fps",stats.fps>0?stats.fps+" FPS":"측정 중");
 set("performance-tier",visualProfile.tierLabel||"기기 기본 프로필");
 set("performance-render-scale",Number(stats.pixelRatio||0).toFixed(2)+"×");
 const worstP95=Math.max(Number(stats.frameP95Ms)||0,Number(stats.renderFrameP95Ms)||0);
 set("performance-frame-latency",worstP95>0?worstP95.toFixed(1)+" ms":"측정 중");
 set("performance-simulation-cost",Number(stats.lastSimulationCostMs||0).toFixed(1)+" ms");
 set("performance-draw-calls",Number(stats.drawCalls||0).toLocaleString("ko-KR"));
 const stateLabel=stats.state==="부하 감지"?"부하 감지 · 화면 품질 유지":stats.state==="안정"?"안정":"성능 상태 관찰 중";
 set("performance-state",stateLabel);
 const status=$("performance-state");if(status)status.className="performance-state "+(stats.state==="부하 감지"?"warning":stats.state==="안정"?"stable":"");
}
function settingsModal(){
 const musicState=factoryMusic.getState();
 const body='<div class="setting-row"><div><strong>효과음</strong><small>건설·채집·연구 알림 소리</small></div><button class="toggle '+(S.settings.sound?"on":"")+'" id="setting-sound"><i></i></button></div>'+
 '<div class="setting-row"><div><strong>배경 음악</strong><small>게임 플레이 중 항상 자동 재생 · 연구 단계별 5곡 순환</small></div><strong>자동 재생</strong></div>'+
 '<div class="setting-row"><div><strong>음악 음량</strong><small>배경 음악 전용 음량 · 최소 5%</small></div><input id="setting-music-volume" type="range" min="5" max="100" step="1" value="'+Math.round(musicState.volume*100)+'" aria-label="배경 음악 음량"><strong id="setting-music-volume-value">'+Math.round(musicState.volume*100)+'%</strong></div>'+
 '<div class="setting-row"><div><strong>모션 감소</strong><small>UI 전환과 장식 애니메이션을 줄입니다.</small></div><button class="toggle '+(S.settings.reducedMotion?"on":"")+'" id="setting-motion"><i></i></button></div>'+
 '<section class="performance-monitor" id="performance-monitor"><header><div><strong>기기 기본 화질 유지 · 성능 실시간 감시</strong><small>처음 선택된 픽셀 비율·그림자·렌더 거리·애니메이션 프로필을 플레이 중 자동 하향하지 않습니다.</small></div><span class="performance-auto-badge">LOCK</span></header>'+
 '<div class="performance-metrics"><div><small>기기</small><b id="performance-device">분석 중</b></div><div><small>장치 사양</small><b id="performance-hardware">분석 중</b></div><div><small>현재 FPS</small><b id="performance-fps">측정 중</b></div><div><small>목표 FPS</small><b id="performance-target-fps">60 FPS</b></div><div><small>그래픽 품질</small><b id="performance-tier">자동</b></div><div><small>렌더 배율</small><b id="performance-render-scale">—</b></div><div><small>프레임 지연 P95</small><b id="performance-frame-latency">측정 중</b></div><div><small>시뮬레이션 비용</small><b id="performance-simulation-cost">—</b></div><div><small>Draw calls</small><b id="performance-draw-calls">—</b></div></div>'+
 '<div id="performance-state" class="performance-state">성능 상태 관찰 중</div>'+
 '<p>프레임 부하가 감지되어도 시작 시 선택한 그래픽 프로필은 유지됩니다. 렌더러는 시야 밖 애니메이션과 중복 리소스 작업을 줄이며, 생산·물류 시뮬레이션 틱은 건너뛰지 않습니다.</p></section>'+
 '<p>저장 방식: 로그인 상태에서는 돌이사이트 계정의 개인 클라우드에 저장됩니다. 로그아웃 상태에서는 이 브라우저에만 저장됩니다. 오프라인 생산은 진행되지 않습니다.</p><p id="account-line">계정 연결 상태 확인 중…</p>';
 showModal("게임 설정",body,[{label:"닫기",cls:"primary"}]);
 applyMotionPreference();updatePerformanceSettingsUI();
 $("setting-sound").onclick=()=>{S.settings.sound=!S.settings.sound;settingsModal();markDirty()};
 $("setting-music-volume").oninput=event=>factoryMusic.setVolume(Number(event.currentTarget.value)/100);
 $("setting-motion").onclick=()=>{S.settings.reducedMotion=!S.settings.reducedMotion;applyMotionPreference();settingsModal();markDirty()};
 $("account-line").textContent=authSession?"돌이사이트 계정 클라우드 연결됨":"로그인이 필요합니다. 돌이사이트에서 로그인 후 다시 접속하세요.";
}
function sellItems(){const id=$("sell-resource").value,qty=Math.floor(Number($("sell-amount").value)||0);if(!id||qty<1||availableItemCount(S,id)<qty){toast(itemCount(id)>=qty?"판매 가능한 물량이 다른 공정에 예약되어 있습니다.":"포장 수량이 부족합니다.","warn");return}void createCargoFromInventory(id,qty).catch(error=>{console.error(error);toast("화물 상자 포장을 완료하지 못했습니다.","warn")})}
function setTabFromKey(key){const map={b:"build",o:"factory",i:"inventory",c:"catalog",t:"research",j:"mission"};if(map[key])toggleControlPanel(map[key])}
function keyboardFocusScope(){
 if($("modal-overlay")?.classList.contains("show"))return $("modal-card");
 if($("story-intro")&&!$("story-intro").hidden)return $("story-intro").querySelector(".story-intro-content");
 if($("main-menu")&&!$("main-menu").hidden)return $("main-menu");
 if(controlPanelOpen)return $("control-column");
 return null;
}
function moveKeyboardFocus(direction){
 const scope=keyboardFocusScope();if(!scope)return;
 const items=[...scope.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])')]
  .filter(el=>el.getClientRects().length&&!el.hidden&&el.getAttribute("aria-hidden")!=="true");
 if(!items.length)return;
 const active=document.activeElement,current=items.includes(active)?active:null;
 if(!current){items[0].focus();return}
 const a=current.getBoundingClientRect(),ax=a.left+a.width/2,ay=a.top+a.height/2;
 const vectors={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]},[dx,dy]=vectors[direction];
 let best=null,bestScore=Infinity;
 for(const item of items){if(item===current)continue;const r=item.getBoundingClientRect(),x=r.left+r.width/2-ax,y=r.top+r.height/2-ay,primary=x*dx+y*dy;if(primary<=2)continue;const secondary=Math.abs(x*dy-y*dx);const score=primary+secondary*1.65;if(score<bestScore){best=item;bestScore=score}}
 if(!best){const index=items.indexOf(current);best=items[(index+(direction==="arrowup"||direction==="arrowleft"?items.length-1:1))%items.length]}
 best.focus({preventScroll:false});
}
function movePlayer(dx,dy){const origin=playerMotion.path.length?playerMotion.path[playerMotion.path.length-1]:{x:S.player.x,y:S.player.y};const x=clamp(origin.x+dx,0,WORLD_W-1),y=clamp(origin.y+dy,0,WORLD_H-1);if(!isWalkable(x,y)){toast("시설 또는 지형에 막혀 있습니다.","warn");return}movePlayerTo(x,y)}
function wireControls(){
 if(!storyActionsBound){
  document.addEventListener("click",event=>{
   const target=event.target instanceof Element?event.target.closest("#story-start-button,#story-next-button,#story-skip-button"):null;
   if(!target)return;
   event.preventDefault();event.stopPropagation();
   if(target.id==="story-start-button")startCampaign();
   else if(target.id==="story-next-button")advancePrologue();
   else if(target.id==="story-skip-button")finishCampaignIntro();
  },true);
  storyActionsBound=true;
 }
 $("main-tabs").addEventListener("click",e=>{const b=e.target.closest("[data-panel]");if(b)changePanel(b.dataset.panel)});

  $("factory-expansion-open")?.addEventListener("click",openIndustrialExpansion);
  $("modal-card").addEventListener("click",event=>{
   const shop=event.target.closest("[data-shop-buy]");
   if(shop){if(buyShopItem(shop.dataset.shopBuy))openSalesShop();return}
   const harbor=event.target.closest("[data-harbor-sell]");
   if(harbor){sellHarborProduct(harbor.dataset.harborSell);openHarborSales();return}
   const floorSelect=event.target.closest("[data-industrial-floor-select]");
   if(floorSelect){
    const next=Math.max(0,Math.floor(Number(floorSelect.dataset.industrialFloorSelect)||0));
    if(next>=(Number(S.industrial.unlockedFloors)||1))return;
    S.industrial.activeFloor=next;S.player.floor=next;markDirty();drawWorld();openIndustrialExpansion();return;
   }
   const floorBuy=event.target.closest("[data-industrial-floor-buy]");
   if(floorBuy){
    const result=purchaseIndustrialFloor(S.industrial,S.money);
    if(!result.ok){toast("새 층을 해금할 자금이 부족합니다. 필요 금액: "+fmt(result.cost)+" D","warn");return}
    S.industrial=result.state;S.money=result.money;S.player.floor=result.floor;markDirty();markSceneDirty();log("공장 수직 증축 · "+(result.floor+1)+"층 해금 · "+fmt(result.cost)+" D","good");toast((result.floor+1)+"층을 해금했습니다.");renderHud();drawWorld();openIndustrialExpansion();return;
   }
   const plot=event.target.closest("[data-industrial-plot]");
   if(plot){
    const [x,z]=plot.dataset.industrialPlot.split(",").map(Number),floor=Math.max(0,Math.floor(Number(S.industrial.activeFloor)||0));
    purchaseIndustrialPlotFromWall({kind:"lockedPlot",x,z,floor});
   }
  });
 $("skill-tree").addEventListener("click",e=>{const b=e.target.closest("[data-skill]");if(b)activateSkill(b.dataset.skill)});
 $("build-category").addEventListener("click",e=>{const b=e.target.closest("[data-cat]");if(!b)return;activeCategory=b.dataset.cat;document.querySelectorAll(".category-chip").forEach(x=>x.classList.toggle("active",x===b));renderBuildList()});
 $("build-list").addEventListener("click",e=>{const b=e.target.closest("[data-build]");if(!b)return;selectedBuild=selectedBuild===b.dataset.build?null:b.dataset.build;selectedBuilding=null;renderBuildList();drawWorld();if(selectedBuild)toast(buildingDef(selectedBuild).name+" 선택 · 월드에서 위치를 클릭")});
 $("factory-overview")?.addEventListener("click",event=>{
  const filter=event.target.closest("[data-factory-filter]");
  if(filter){factoryOverviewFilter=filter.dataset.factoryFilter||"all";renderFactoryOverview();return}
  const onlyIssues=event.target.closest("[data-factory-issues-only]");
  if(onlyIssues){factoryOverviewIssuesOnly=!factoryOverviewIssuesOnly;renderFactoryOverview();return}
  const focus=event.target.closest("[data-focus-factory-building]");
  if(focus)focusFactoryBuilding(focus.dataset.focusFactoryBuilding);
 });
 $("sell-button").onclick=sellItems;$("sell-resource").onchange=updateMarketEstimate;$("sell-amount").oninput=updateMarketEstimate;
 $("panel-inventory").addEventListener("click",e=>{const pack=e.target.closest("[data-cargo-pack]");if(pack){const id=pack.dataset.cargoPack,available=availableItemCount(S,id),item=RESOURCE[id]||CATALOG_ITEMS[id];if(!item||available<1)return;showModal("화물 상자 포장",'<p>'+item.name+'을(를) 몇 개 담을까요? 포장 후 상자를 직접 들고 옮길 수 있습니다.</p><label class="cargo-pack-label" for="cargo-pack-amount">포장 수량</label><input id="cargo-pack-amount" class="modal-input" type="number" min="1" max="'+available+'" step="1" value="1" inputmode="numeric"><small>사용 가능 재고 '+fmt(available)+'개</small>',[{label:"취소",cls:"secondary"},{label:"상자 만들기",cls:"primary",action:()=>{const amount=Math.floor(Number($("cargo-pack-amount")?.value)||0);if(amount<1||amount>available){toast("포장 수량을 다시 확인하세요.","warn");return}closeModal();void createCargoFromInventory(id,amount).catch(error=>{console.error(error);toast("화물 상자 포장을 완료하지 못했습니다.","warn")})}}]);return}const delivery=e.target.closest("[data-delivery-contract]");if(delivery){const card=delivery.closest("[data-delivery-contract-card]"),routeId=card?.querySelector("[data-delivery-route]")?.value||"standard",insured=card?.querySelector("[data-delivery-insurance]")?.checked===true;startDeliveryContract(delivery.dataset.deliveryContract,routeId,insured);return}const card=e.target.closest("[data-crystal]");if(card)showCrystalPreview(card.dataset.crystal)});
 $("panel-inventory").addEventListener("change",e=>{const input=e.target.closest("[data-delivery-route],[data-delivery-insurance]");if(!input)return;const card=input.closest("[data-delivery-contract-card]"),id=card?.dataset.deliveryContractCard,selector=input.matches("[data-delivery-route]")?"[data-delivery-route]":"[data-delivery-insurance]";renderDeliveryContracts();if(id)document.querySelector('[data-delivery-contract-card="'+id+'"] '+selector)?.focus()});
 $("catalog-search")?.addEventListener("input",renderCatalog);
 $("catalog-mode")?.addEventListener("change",renderCatalog);
 $("catalog-category")?.addEventListener("change",renderCatalog);
 $("panel-catalog")?.addEventListener("click",e=>{
  const recipe=e.target.closest("[data-catalog-recipe]");
  if(recipe){chooseCatalogRecipe(recipe.dataset.catalogRecipe);return}
  const machine=e.target.closest("[data-machine-build]");
  if(machine){
   const id=machine.dataset.machineBuild;
   if(!buildingDef(id)){toast("이 설비는 아직 건설 목록에 연결되지 않았습니다.","warn");return}
   selectedBuild=id;selectedBuilding=null;changePanel("build");renderBuildList();drawWorld();toast(buildingDef(id).name+" 선택 · 설치할 부지를 지정하세요.");
  }
 });



 $("zoom-in").onclick=()=>setZoom(camera.zoom+.1);$("zoom-out").onclick=()=>setZoom(camera.zoom-.1);$("center-view").onclick=centerCamera;
 $("overview-toggle").onclick=()=>toggleControlPanel("factory");$("clear-selection").onclick=()=>{selectedBuilding=null;renderMachineDetails();drawWorld()};
 $("pause-sim").onclick=()=>{S.paused=!S.paused;renderHud();markDirty();toast(S.paused?"시뮬레이션 일시정지":"시뮬레이션 재개")};
 $("speed-sim").onclick=()=>{S.simSpeed=S.simSpeed===1?2:S.simSpeed===2?3:1;renderHud();markDirty()};
 $("save-now").onclick=()=>saveGame(true);$("save-slot-select")?.addEventListener("change",event=>activateSaveSlot(event.currentTarget.value));$("sound-toggle").onclick=()=>{S.settings.sound=!S.settings.sound;$("sound-toggle").style.color=S.settings.sound?"var(--cyan)":"var(--muted)";markDirty();toast(S.settings.sound?"효과음 켜짐":"효과음 꺼짐")};$("settings-open").onclick=settingsModal;$("game-settings-open").onclick=settingsModal;
 $("help-toggle").onclick=()=>$("world-help").classList.toggle("hidden");$("map-toggle").onclick=()=>showModal("돌돌행성 지도","<p>현재 탐험 구역은 Factory Valley입니다. 숲·수원지·광맥·돌이 고기 숲을 탐험하고, 지도 위에 생산 시설을 직접 배치하세요.</p><p>지도 좌표는 타일당 32m입니다. 이동은 WASD 또는 빈 타일 클릭, 화면 이동은 드래그, 확대는 휠 또는 +/− 버튼입니다.</p>",[{label:"확인",cls:"primary"}]);
 const card=canvas;
 let pointer=null,mapPointer=null;const activePointers=new Map();
 const touchGeometry=()=>{const p=[...activePointers.values()];if(p.length<2)return null;return {x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,distance:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)}};
 const directionKey=(value)=>{const [dx,dy]=value.split(",").map(Number);return dx<0?"a":dx>0?"d":dy<0?"w":"s"};
 card.addEventListener("contextmenu",e=>e.preventDefault());
 card.addEventListener("pointerdown",e=>{
  activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(card.setPointerCapture)card.setPointerCapture(e.pointerId);
  if(adventureMode()){
   if(e.pointerType==="touch"){
    if(e.clientX>card.getBoundingClientRect().left+card.getBoundingClientRect().width*.38)lookPointer={id:e.pointerId,x:e.clientX,y:e.clientY};
   }else{
    requestDesktopImmersion();
    if(e.button===2||e.shiftKey){lookPointer={id:e.pointerId,x:e.clientX,y:e.clientY}}
    else if(e.button===0){
     try{if(document.pointerLockElement!==card)card.requestPointerLock?.()?.catch?.(()=>{})}catch{}
     mineHeld=true;mineCooldown=0;performAdventureAction()
    }
   }
   return;
  }
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:0,rotate:e.button===2||e.shiftKey};
 });
 card.addEventListener("pointermove",e=>{
   if(activePointers.has(e.pointerId))activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(adventureMode()){
    const r=card.getBoundingClientRect();hoverCell=world3d.pickTile(r.left+r.width/2,r.top+r.height/2);
    updateIndustrialTargetHint(world3d.pickTarget(190),e);
    if(lookPointer?.id===e.pointerId){
     const dx=e.clientX-lookPointer.x,dy=e.clientY-lookPointer.y;playerMotion.yaw-=dx*.006;playerMotion.pitch=clamp(playerMotion.pitch-dy*.005,-1.25,1.12);lookPointer.x=e.clientX;lookPointer.y=e.clientY;
    }
    return;
   }
   updateIndustrialTargetHint(world3d.pickTargetAt?.(e.clientX,e.clientY)||null,e);
   if(!pointer||pointer.id!==e.pointerId)return;
   hoverCell=screenTile(e.clientX,e.clientY);const dx=e.clientX-pointer.lastX,dy=e.clientY-pointer.lastY;pointer.moved+=Math.abs(dx)+Math.abs(dy);
   if(pointer.rotate)world3d.orbit(dx,dy);else world3d.pan(dx,dy);
   pointer.lastX=e.clientX;pointer.lastY=e.clientY;drawWorld();
  });
  card.addEventListener("pointerup",e=>{
  activePointers.delete(e.pointerId);
  if(adventureMode()){
   if(lookPointer?.id===e.pointerId)lookPointer=null;
   if(e.pointerType!=="touch")mineHeld=false;
   return;
  }
  if(!pointer||pointer.id!==e.pointerId){pointer=null;return}
  if(pointer.moved<8&&!pointer.rotate){
    const target=world3d.pickTargetAt?.(e.clientX,e.clientY);
    if(target?.kind==="lockedPlot")purchaseIndustrialPlotFromWall(target);
    else if(target?.kind==="factoryDoor")toggleFactoryGate();
    else{const t=screenTile(e.clientX,e.clientY);if(t.x>=0&&t.y>=0&&t.x<WORLD_W&&t.y<WORLD_H)selectTile(t.x,t.y)}
   }
  pointer=null;
 });
 card.addEventListener("pointerleave",()=>{if(!adventureMode())hoverCell=null;updateIndustrialTargetHint(null);drawWorld()});
 card.addEventListener("pointercancel",e=>{activePointers.delete(e.pointerId);if(pointer?.id===e.pointerId)pointer=null;if(lookPointer?.id===e.pointerId)lookPointer=null;mineHeld=false});
 card.addEventListener("wheel",e=>{e.preventDefault();if(adventureMode())setZoom(camera.zoom+(e.deltaY<0?.06:-.06));else setZoom(camera.zoom+(e.deltaY<0?.06:-.06))},{passive:false});
 document.addEventListener("mousemove",e=>{
  if(document.pointerLockElement!==card||controlPanelOpen)return;
  if(adventureMode()){
   playerMotion.yaw-=e.movementX*.0028;
   playerMotion.pitch=clamp(playerMotion.pitch-e.movementY*.0025,-1.25,1.12);
   updateIndustrialTargetHint(world3d.pickTarget(190));
  }else world3d.orbit(e.movementX,e.movementY);
 });
 document.addEventListener("pointerlockchange",()=>{const locked=document.pointerLockElement===card;card.classList.toggle("pointer-locked",locked);document.documentElement.classList.toggle("factory-pointer-locked",locked)});
 document.addEventListener("pointerlockerror",()=>toast("마우스 잠금이 지원되지 않습니다. 드래그로 시점을 조작하세요.","warn"));
 window.addEventListener("keydown",e=>{
  const k=e.key.toLowerCase(),isJumpKey=e.code==="Space"||k===" ";
  if(!gameSessionStarted&&!E2E_MODE&&!keyboardFocusScope())return;
  const editing=e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement;
  if(k==="escape"){
   e.preventDefault();
   if(document.pointerLockElement===card)document.exitPointerLock();
   if($("modal-overlay").classList.contains("show")){closeModal();return}
   if(controlPanelOpen){closeControlPanel();return}
   if($("story-intro")&&!$("story-intro").hidden){$("story-skip-button")?.focus();return}
   selectedBuild=null;drawWorld();return;
  }
  if(editing)return;
  const scope=keyboardFocusScope();
  if(scope&&["arrowup","arrowdown","arrowleft","arrowright"].includes(k)){e.preventDefault();moveKeyboardFocus(k);return}
  if(k==="enter"||isJumpKey){
   if(scope&&e.target===document.body){e.preventDefault();scope.querySelector("button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled)")?.focus();return}
  }
  if(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright","shift"].includes(k)||isJumpKey)e.preventDefault();
  if(!scope&&k!=="f")requestDesktopImmersion();
  if(k==="v"){setViewMode(S.player.viewMode==="first"?"third":"first");return}
  if(k==="m"){if(S.player.layer==="mine"){toast("광산 내부에서는 지도를 열 수 없습니다.");return}setViewMode(S.player.viewMode==="map"?"first":"map");return}
  if(k==="4"){selectTool("pickaxe");return}
  if(k==="f"){toggleFullscreen();return}
  if(k==="e"&&adventureMode()){adventureKeys.add("e");performAdventureAction();return}
  if(k==="z"&&adventureMode()&&ensureCargoPhysicsState(S.runtime).carriedBodyId){e.preventDefault();releaseCarriedCargo(0);return}
  if(k==="q"&&adventureMode()&&ensureCargoPhysicsState(S.runtime).carriedBodyId){e.preventDefault();releaseCarriedCargo(1100);return}
  if(k==="r"&&adventureMode()&&ensureCargoPhysicsState(S.runtime).carriedBodyId){e.preventDefault();rotateCargoCrate(S.runtime,ensureCargoPhysicsState(S.runtime).carriedBodyId,Math.PI/2);updateCarriedCargoAnchor();markDirty();drawWorld();return}
  if(k==="x"){if(selectedBuilding){const b=S.buildings.find(x=>x.uid===selectedBuilding);if(b){b.dir=(b.dir+1)%4;renderMachineDetails();drawWorld();markDirty()}}else toast("시설을 선택한 뒤 X 키로 방향을 회전하세요.");return}
  if(k==="b"||k==="o"||k==="i"||k==="c"||k==="t"||k==="j"){setTabFromKey(k);return}
  if(isJumpKey&&adventureMode())adventureKeys.add(" ");
  else if(adventureMode()&&["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright","shift"].includes(k))adventureKeys.add(k);
  else if(!adventureMode()&&(k==="w"||k==="arrowup"))movePlayer(0,-1);
  else if(!adventureMode()&&(k==="s"||k==="arrowdown"))movePlayer(0,1);
  else if(!adventureMode()&&(k==="a"||k==="arrowleft"))movePlayer(-1,0);
  else if(!adventureMode()&&(k==="d"||k==="arrowright"))movePlayer(1,0);
  if(isJumpKey&&!adventureMode()){S.paused=!S.paused;renderHud()}
 });
 window.addEventListener("keyup",e=>{const k=e.key.toLowerCase();adventureKeys.delete(k);if(e.code==="Space"||k===" ")adventureKeys.delete(" ")});
 // Browsers may not deliver keyup after focus changes. Never leave movement,
 // jump, or continuous mining held when the game loses focus.
 window.addEventListener("blur",clearAdventureInput);
 document.addEventListener("fullscreenchange",()=>{document.documentElement.classList.toggle("factory-fullscreen",!!document.fullscreenElement);if(isCoarsePointer())tryRelockMobileLandscape();syncMobileLandscapeGate();drawWorld()});
 window.addEventListener("resize",syncMobileLandscapeGate,{passive:true});
 window.addEventListener("orientationchange",()=>{tryRelockMobileLandscape();syncMobileLandscapeGate()},{passive:true});
 window.addEventListener("pageshow",()=>{tryRelockMobileLandscape();syncMobileLandscapeGate()});
 window.addEventListener("focus",tryRelockMobileLandscape);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)clearAdventureInput();else{tryRelockMobileLandscape();syncMobileLandscapeGate()}});
 screen.orientation?.addEventListener?.("change",()=>{tryRelockMobileLandscape();syncMobileLandscapeGate()});
 // Native mouse clicks are enabled for desktop menus, dialogs, and game controls.
 document.querySelectorAll("[data-view-mode]").forEach(b=>b.addEventListener("click",()=>setViewMode(b.dataset.viewMode)));
 document.querySelectorAll("[data-tool]").forEach(b=>b.addEventListener("click",()=>selectTool(b.dataset.tool)));
 $("game-menu-toggle")?.addEventListener("click",()=>toggleControlPanel("build"));
 $("continue-game-button")?.addEventListener("click",continueSavedGame);
 $("new-game-button")?.addEventListener("click",startNewGame);
 $("main-menu-story-button")?.addEventListener("click",replayStoryFromMenu);
 $("panel-close")?.addEventListener("click",closeControlPanel);
 $("mobile-hud-toggle")?.addEventListener("click",()=>{
  const root=$("game-root"),button=$("mobile-hud-toggle");
  if(!root||!button)return;
  const expanded=root.classList.toggle("mobile-hud-expanded");
  button.classList.toggle("active",expanded);
  button.setAttribute("aria-pressed",String(expanded));
  const label=expanded?"상태 정보 숨기기":"상태 정보 표시";
  button.setAttribute("aria-label",label);button.title=label;
  const text=button.querySelector("span");if(text)text.textContent=expanded?"닫기":"정보";
 });
 $("fullscreen-button")?.addEventListener("click",toggleFullscreen);
 $("mobile-landscape-retry")?.addEventListener("click",requestMobileLandscapeMode);
 if(isCoarsePointer()){$("fullscreen-button")?.setAttribute("title","전체 화면 · 가로 화면 (F)");}
 const bindAdventureButton=(id,action)=>{
  const button=$(id);if(!button)return;
  button.addEventListener("click",event=>{
   event.preventDefault();event.stopPropagation();
   if(document.pointerLockElement===card)document.exitPointerLock();
   action();
  });
 };
 bindAdventureButton("action-button",performAdventureAction);
 const bindCargoButton=(id,action)=>{
  const button=$(id);if(!button)return;
  button.addEventListener("click",event=>{
   event.preventDefault();event.stopPropagation();
   if(!ensureCargoPhysicsState(S.runtime).carriedBodyId)return;
   if(document.pointerLockElement===canvas)document.exitPointerLock();
   action();
   syncCargoActionControls();
  });
 };
 bindCargoButton("cargo-drop-button",()=>releaseCarriedCargo(0));
 bindCargoButton("cargo-throw-button",()=>releaseCarriedCargo(1100));
 bindCargoButton("cargo-rotate-button",()=>{
  const id=ensureCargoPhysicsState(S.runtime).carriedBodyId;
  if(!id)return;
  rotateCargoCrate(S.runtime,id,Math.PI/2);
  updateCarriedCargoAnchor();markDirty();drawWorld();
 });
 syncCargoActionControls();
 $("jump-button").addEventListener("pointerdown",e=>{e.preventDefault();adventureKeys.add(" ")});
 $("jump-button").addEventListener("pointerup",()=>adventureKeys.delete(" "));
 $("jump-button").addEventListener("pointercancel",()=>adventureKeys.delete(" "));
 const joystickBase=$("move-stick-base"),joystick=$("mobile-joystick"),joystickThumb=$("move-stick-thumb");
 if(joystickBase&&joystick&&joystickThumb){
  let activePointer=null;
  const reset=()=>{activePointer=null;resetMobileJoystick()};
  const update=e=>{
   const rect=joystickBase.getBoundingClientRect();
   const radius=Math.max(12,Math.min(rect.width,rect.height)/2-joystickThumb.offsetWidth/2-7);
   const rawX=e.clientX-(rect.left+rect.width/2),rawY=e.clientY-(rect.top+rect.height/2);
   const distance=Math.hypot(rawX,rawY),clamped=Math.min(radius,distance);
   const offsetX=distance?rawX/distance*clamped:0,offsetY=distance?rawY/distance*clamped:0;
   const amount=radius?clamped/radius:0,deadZone=.1;
   const strength=amount<=deadZone?0:(amount-deadZone)/(1-deadZone);
   mobileMoveVector.x=distance?rawX/distance*strength:0;
   mobileMoveVector.y=distance?-rawY/distance*strength:0;
   joystickThumb.style.transform="translate(-50%,-50%) translate("+offsetX+"px,"+offsetY+"px)";
   joystick.classList.toggle("is-active",strength>0);
   joystick.dataset.moving=String(strength>0);
  };
  joystickBase.addEventListener("pointerdown",e=>{
   if(activePointer!==null)return;
   e.preventDefault();e.stopPropagation();activePointer=e.pointerId;
   try{joystickBase.setPointerCapture(e.pointerId)}catch{}
   update(e);
  });
  joystickBase.addEventListener("pointermove",e=>{
   if(activePointer!==e.pointerId)return;
   e.preventDefault();update(e);
  });
  const release=e=>{
   if(activePointer===null||(e.pointerId!==undefined&&e.pointerId!==activePointer))return;
   e.preventDefault?.();reset();
  };
  joystickBase.addEventListener("pointerup",release);
  joystickBase.addEventListener("pointercancel",release);
  joystickBase.addEventListener("lostpointercapture",release);
 }
 window.addEventListener("resize",drawWorld);
}

function renderQuickObjectives(){
 const q=getQuest(),index=Math.min(QUESTS.length,Math.max(0,S.questIndex||0)),chapter=q?.chapter??7,progress=q?Math.min(q.max,Math.max(0,q.progress(S))):1,percent=q?Math.round(progress/q.max*100):100;
 if($("active-mission-hud"))$("active-mission-hud").innerHTML=q?'<small>메인 캠페인 · 챕터 '+String(chapter+1).padStart(2,"0")+'/08 · 미션 '+String(index+1).padStart(2,"0")+'/12</small><strong>'+q.title+'</strong><span>'+q.desc+'</span>':'<small>MAIN CAMPAIGN · COMPLETE</small><strong>위대한 공장 완성</strong><span>원료 확보부터 연구와 산업단지 확장까지 모든 목표를 달성했습니다.</span>';
 $("quick-objectives").innerHTML=q?'<div class="objective-mini campaign-mini"><small>현재 미션 진행 · '+CAMPAIGN_CHAPTERS[chapter]+'</small><strong>'+progress+' / '+q.max+'개 세부 조건 달성</strong><div class="mini-progress"><i style="width:'+percent+'%"></i></div><span>완료 보상 · +'+fmt(q.reward)+' D</span></div>':'<div class="objective-mini campaign-mini campaign-complete"><small>MAIN CAMPAIGN · 08 / 08 CHAPTERS</small><strong>위대한 공장 완성 · 12 / 12 미션 완료</strong><div class="mini-progress"><i style="width:100%"></i></div><span>이제 자유롭게 공장을 확장하세요.</span></div>';
}
function renderAll(){renderHud();renderBuildList();renderFactory();renderInventory();if(activePanel==="catalog")renderCatalog();renderResearch();renderMissions();renderQuickObjectives();drawWorld()}
function hydrateState(input){markSceneDirty();const incoming=input&&typeof input==="object"?input:{},base=freshState(incoming.seed),industrialWorldMigration=![1,2].includes(Number(incoming.industrial?.version||0)),migrate=Number(incoming.worldVersion||0)<3,expandSurface=Number(incoming.worldVersion||0)<5,expandMine=Number(incoming.worldVersion||0)<WORLD_GENERATION_VERSION;
 S={...base,...incoming,worldVersion:WORLD_GENERATION_VERSION,seed:(Number(incoming.seed??base.seed)>>>0)||base.seed,player:industrialWorldMigration?{...base.player}:{...base.player,...incoming.player},industrialWorldEnabled:true,pallets:Array.isArray(incoming.pallets)?incoming.pallets:[],blueprints:Array.isArray(incoming.blueprints)?incoming.blueprints:[],selectedBlueprintID:typeof incoming.selectedBlueprintID==="string"?incoming.selectedBlueprintID:null,industrial:normalizeIndustrialState(incoming.industrial),inventory:{...base.inventory,...incoming.inventory},meta:{...incoming.meta},tools:{pickaxe:true},activeTool:"pickaxe",campaign:{...base.campaign,...incoming.campaign},flattened:industrialWorldMigration?{}:{...incoming.flattened},foundation:industrialWorldMigration?{}:{...incoming.foundation},mineDeposits:expandMine?{...base.mineDeposits,...(incoming.mineDeposits&&typeof incoming.mineDeposits==="object"?incoming.mineDeposits:{})}:(incoming.mineDeposits&&Object.keys(incoming.mineDeposits).length?incoming.mineDeposits:base.mineDeposits),buildings:industrialWorldMigration?[]:(Array.isArray(incoming.buildings)?incoming.buildings:[]),nodes:industrialWorldMigration?base.nodes:(migrate?base.nodes:(expandSurface?{...base.nodes,...(incoming.nodes&&typeof incoming.nodes==="object"?incoming.nodes:{})}:(incoming.nodes&&typeof incoming.nodes==="object"?incoming.nodes:base.nodes))),sites:{},mineElevatorBuffers:incoming.mineElevatorBuffers&&typeof incoming.mineElevatorBuffers==="object"?incoming.mineElevatorBuffers:{},seen:industrialWorldMigration?{...base.seen}:(incoming.seen||{}),research:Array.isArray(incoming.research)?incoming.research:[],stats:{...base.stats,...incoming.stats,gathered:{...base.stats.gathered,...incoming.stats?.gathered},built:{...base.stats.built,...incoming.stats?.built},produced:{...base.stats.produced,...incoming.stats?.produced}},deliveryClaims:Array.isArray(incoming.deliveryClaims)?incoming.deliveryClaims:[],deliveryLedger:Array.isArray(incoming.deliveryLedger)?incoming.deliveryLedger:[],settings:{...base.settings,...incoming.settings},skills:normalizeSkillState(incoming.skills),legacyFactoryArchive:incoming.legacyFactoryArchive||(industrialWorldMigration?{migratedAt:nowISO(),legacyBuildingCount:Array.isArray(incoming.buildings)?incoming.buildings.length:0,legacyWorldVersion:Number(incoming.worldVersion)||0}:null)};
 const outdoorRelocation=relocateIndustrialOutdoorSupplierNodes(S.nodes,S.seen);
 invalidateMeatTreeIndex(S.nodes);
 if(outdoorRelocation.changed){markSceneDirty();markVisibilityDirty();markDirty();}
 migrateMainCampaignProgress(S,incoming);
 if(!incoming.runtime)S.runtime=createRuntimeState();
 ensureItemStacks(S);ensureCustodyLedger(S.runtime);ensureWarehouseStorageState(S);const meatTreeMigration=ensureMeatTreeProductionState(S.nodes,S.seconds);if(meatTreeMigration.changed)markDirty();
 const retiredLegacyItemIDs=["treeNutrition","treeGrowthAccelerator","treePermanentGrowthCatalyst","bread","steak","woodSword","ironSword","steelSword","titaniumSword","obsidianSword","doroniumSword","woodAxe","ironAxe","steelAxe","doroniumAxe","oldAxe","woodShovel","ironShovel","steelShovel","doroniumShovel","bow","woodArrow","ironArrow","doroniumArrow","ironHelmet","titaniumHelmet","doroniumHelmet","ironChestplate","titaniumChestplate","doroniumChestplate","ironLeggings","titaniumLeggings","doroniumLeggings","ironBoots","titaniumBoots","doroniumBoots","woodShield","ironShield","titaniumShield","doroniumShield"];
 for(const [reservationID,reservation] of Object.entries(S.runtime.reservations||{})){
  if(retiredLegacyItemIDs.includes(reservation.itemID))releaseItemReservation(S,reservationID);
 }
 for(const itemID of retiredLegacyItemIDs){
  const quantity=(S.runtime.itemStacks||[]).filter(stack=>stack.itemID===itemID).reduce((total,stack)=>total+stack.quantity,0);
  if(quantity>0)removeItemStacks(S,itemID,quantity);
  delete S.inventory?.[itemID];delete S.meta?.[itemID];
 }
 syncLegacyInventory(S);
 const doroniumMigration=migrateDoroniumSave(S);
 if(doroniumMigration.migrated)syncLegacyInventory(S);
 if(doroniumMigration.unmappedIDs?.length)console.warn("[Doronium save compatibility] Unmapped IDs were preserved:",doroniumMigration.unmappedIDs);
 if(S.fusionJob&&Number(S.fusionJob.manifestVersion||0)<2){
  if(S.fusionJob.inputCustody==="reserved")releaseFusionInputs(S,S.fusionJob.reservationIDs||[]);
  syncLegacyInventory(S);S.fusionJob=null;S.fusionMigrationNotice=true;
 }
 reconcileSkillMilestones();
 if(migrate){const ox=38,oz=32;S.player.x=clamp(Number(incoming.player?.x??18)+ox,0,WORLD_W-1);S.player.y=clamp(Number(incoming.player?.y??14)+oz,0,WORLD_H-1);S.player.layer="surface";S.player.mineLevel=1;S.player.surfacePosition=null;for(const b of S.buildings){b.x=clamp((Number(b.x)||0)+ox,0,WORLD_W-1);b.y=clamp((Number(b.y)||0)+oz,0,WORLD_H-1);const k=surfaceKey(b.x,b.y);delete S.nodes[k];S.flattened[k]={height:terrainHeightAt(b.x,b.y)};S.foundation[k]=true}S.player.x=clamp(S.player.x,1,WORLD_W-2);S.player.y=clamp(S.player.y,1,WORLD_H-2)}
 S.simSpeed=[1,2,3].includes(S.simSpeed)?S.simSpeed:1;S.player.x=clamp(Number(S.player.x??64),0,S.player.layer==="mine"?MINE_W-1:WORLD_W-1);S.player.y=clamp(Number(S.player.y??52),0,S.player.layer==="mine"?MINE_H-1:WORLD_H-1);S.paused=!!S.paused;S.tick=Number(S.tick)||0;S.seconds=Number(S.seconds)||8*3600;S.player.viewMode=["first","third","map"].includes(S.player.viewMode)?S.player.viewMode:"first";if(S.player.layer==="mine"&&S.player.viewMode==="map")S.player.viewMode="first";S.player.mineLevel=clamp(Number(S.player.mineLevel)||1,1,MINE_LEVELS);S.player.yaw=Number(S.player.yaw)||0;S.player.pitch=clamp(Number(S.player.pitch??-.12),-1.25,1.25);S.industrial=normalizeIndustrialState(S.industrial);S.player.floor=clamp(Math.floor(Number(S.player.floor??S.industrial.activeFloor)||0),0,Math.max(0,S.industrial.unlockedFloors-1));S.industrial.activeFloor=S.player.floor;for(const node of Object.values(S.nodes||{}))if(node?.type==="dori"&&node.producerId==="meatTree")node.type="meatTree";delete S.survival;delete S.treeGrowthKeys;delete S.relaySites;delete S.coreInstalled;delete S.corePlaced;delete S.sites;playerMotion={x:S.player.x,z:S.player.y,y:0,velocityY:0,grounded:true,yaw:S.player.yaw,pitch:S.player.pitch,path:[],moving:false,facing:0,onArrive:null};rebuildCooldownIndex();applyMotionPreference();}
function loadLocal(){
 const candidate=readBestSave(localStorage,activeLocalKey);
 if(!candidate){hasExistingSave=false;updateMainMenu();return null}
 if(candidate.reason==="UNSUPPORTED_FUTURE_SCHEMA"){
  saveBlockedForFutureSchema=true;hasExistingSave=true;
  setSaveMessage("더 최신 버전의 저장 데이터입니다. 최신 게임 버전에서 열어 주세요.");
  if(!E2E_MODE)showModal("저장 데이터 버전 확인 필요","<p>이 저장 데이터는 현재 게임보다 새로운 버전에서 만들어졌습니다.</p><p>데이터를 덮어쓰지 않도록 저장을 잠갔습니다. 최신 게임 버전에서 다시 열어 주세요.</p>",[{label:"확인",cls:"primary"}]);
  updateMainMenu();return "future-schema-blocked";
 }
 if(!candidate.valid){hasExistingSave=false;updateMainMenu();return null}
 try{
  hydrateState(candidate.state);hasExistingSave=saveHasProgress();savedPauseStateBeforeMenu=!!S.paused;
  if(candidate.source!==activeLocalKey){
   restoreSaveCandidate(localStorage,activeLocalKey,candidate);
   if(!E2E_MODE)toast(candidate.source.includes("_backup_")?"이전 백업 저장 데이터에서 복구했습니다.":"임시 저장 데이터에서 복구했습니다.");
  }
  updateMainMenu();
  return candidate.savedAt||S.lastSavedAt||null;
 }catch(error){
  console.warn("Local save candidate rejected",candidate.source,error);
  hasExistingSave=false;updateMainMenu();return null;
 }
}
function setSaveMessage(value){$("save-message").textContent=value}
function saveLocal(){if(saveBlockedForFutureSchema){setSaveMessage("최신 버전에서 생성된 저장 데이터는 이 버전에서 덮어쓸 수 없습니다.");return null}const savedAt=nowISO();S.lastSavedAt=savedAt;try{const audit=validateRuntimeState(S);if(!audit.valid)throw new Error("저장 전 인벤토리 검증 실패: "+audit.errors.join(", "));const skills=validateSkillState(S.skills);if(!skills.valid)throw new Error("저장 전 스킬 검증 실패: "+skills.errors.join(", "));const custody=validateCustodyLedger(S.runtime);if(!custody.valid)throw new Error("저장 전 소유권 원장 검증 실패: "+custody.errors.join(", "));const cargo=validateCargoPhysicsState(S.runtime);if(!cargo.valid)throw new Error("저장 전 화물 물리 상태 검증 실패: "+cargo.errors.join(", "));const warehouse=validateWarehouseStorage(S);if(!warehouse.valid)throw new Error("저장 전 창고 재고 검증 실패: "+warehouse.errors.join(", "));const ownership=validateOwnershipSnapshot(snapshotOwnershipByDomain(S));if(!ownership.valid)throw new Error("저장 전 아이템 소유권 스냅샷 검증 실패: "+ownership.errors.join(", "));const snapshot=requestSaveSnapshot(S);S.runtime.saveSnapshotRequested=false;writeSaveEnvelope(localStorage,activeLocalKey,snapshot,savedAt);return savedAt}catch(e){setSaveMessage("저장 검증 또는 저장 공간 오류");console.error(e);return null}}
async function loadCloudForUser(session){if(!cloudClient||!session?.user?.id)return null;setCloud("syncing","클라우드 확인");try{const {data,error}=await withTimeout(cloudClient.from("dori_cloud_storage").select("storage_value,updated_at").eq("storage_key",activeCloudKey).eq("is_deleted",false).maybeSingle(),6000,"Cloud save read");if(error)throw error;if(!data){cloudUpdatedAt=null;setCloud("online","계정 연결됨");updateMainMenu();return false}const envelope=data.storage_value||{};if(!envelope.state)throw new Error("저장 형식이 올바르지 않습니다.");const remoteValidation=validateSaveEnvelope(envelope);if(!remoteValidation.valid)throw new Error("클라우드 저장 데이터 검증 실패: "+remoteValidation.reason);const remoteTime=Date.parse(data.updated_at||envelope.savedAt||0),localTime=Date.parse(S.lastSavedAt||0);cloudUpdatedAt=data.updated_at||envelope.savedAt||null;if(gameSessionStarted||dirty){setCloud("online","클라우드 저장 데이터 보존");updateMainMenu();return true}if(remoteTime>localTime){hydrateState(envelope.state);S.lastSavedAt=cloudUpdatedAt;hasExistingSave=saveHasProgress();savedPauseStateBeforeMenu=!!S.paused;writeSaveEnvelope(localStorage,activeLocalKey,S,cloudUpdatedAt);renderAll();setViewMode(S.player.viewMode);setCloud("online","클라우드 동기화")}else{hasExistingSave=true;updateMainMenu();setCloud("online","클라우드 연결됨");if(localTime>remoteTime)await saveGame(true)}return true}catch(e){if(String(e).includes("UNSUPPORTED_FUTURE_SCHEMA")){saveBlockedForFutureSchema=true;setCloud("error","최신 버전 필요");setSaveMessage("클라우드 저장 데이터가 더 최신 버전입니다. 덮어쓰기를 차단했습니다.");;return true}console.error("Cloud load failed; preserving local and remote saves",e);setCloud("error","로컬 저장 사용 중");setSaveMessage("클라우드 응답 지연 · 이 기기 저장 사용");return null}}
async function initCloud(){
 try{
  const mod=await withTimeout(import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm"),7000,"Supabase module load");
  createClient=mod.createClient;
  cloudClient=createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:"sb-scttowfhygcpdirrekqm-auth-token"}});
  const {data,error}=await withTimeout(cloudClient.auth.getSession(),5000,"Supabase session lookup");if(error)throw error;
  authSession=data.session;
  if(authSession){
   activeSaveSlot=readActiveSaveSlotPreference();activeLocalKey=localKeyForSlot(activeSaveSlot);activeCloudKey=cloudKeyForSlot(activeSaveSlot);saveBlockedForFutureSchema=false;
   const accountLocal=loadLocal();
   if(!accountLocal){S=freshState();savedPauseStateBeforeMenu=false}else savedPauseStateBeforeMenu=!!S.paused;
   const found=await loadCloudForUser(authSession);
   if(found===false){renderAll();await saveGame(true)}else if(found===null){setCloud("error","로컬 저장 사용");setSaveMessage("클라우드 조회 실패 · 기존 데이터 보존")}
  }else{setCloud("","로그인 필요")}
  cloudBootReady=true;updateMainMenu();
  cloudClient.auth.onAuthStateChange((event,session)=>{
   queueMicrotask(async()=>{
    const previous=authSession?.user?.id;authSession=session;
    if(session?.user?.id&&session.user.id!==previous){
     activeSaveSlot=readActiveSaveSlotPreference();activeLocalKey=localKeyForSlot(activeSaveSlot);activeCloudKey=cloudKeyForSlot(activeSaveSlot);saveBlockedForFutureSchema=false;
     const accountLocal=loadLocal();
     if(!accountLocal){S=freshState();savedPauseStateBeforeMenu=false}else savedPauseStateBeforeMenu=!!S.paused;
     dirty=false;const found=await loadCloudForUser(session);
     if(found===false){renderAll();await saveGame(true)}else if(found===null){setCloud("error","로컬 저장 사용");setSaveMessage("클라우드 조회 실패 · 기존 데이터 보존")}
     updateMainMenu();
    }else if(!session){
     activeSaveSlot=readActiveSaveSlotPreference();activeLocalKey=localKeyForSlot(activeSaveSlot);activeCloudKey=cloudKeyForSlot(activeSaveSlot);saveBlockedForFutureSchema=false;
     const guestLocal=loadLocal();
     if(!guestLocal){S=freshState();savedPauseStateBeforeMenu=false}else savedPauseStateBeforeMenu=!!S.paused;
     renderAll();setCloud("","로그인 필요");saveLocal();updateMainMenu();
    }else if(event==="TOKEN_REFRESHED"){setCloud("online","클라우드 연결됨")}
   });
  });
  return true;
 }catch(e){
  console.warn("Supabase client unavailable; using local save",e);
  cloudClient=null;authSession=null;setCloud("error","로컬 저장");
  cloudBootReady=true;updateMainMenu();return false;
 }
}
async function saveGame(force=false,allowSlotSwitch=false){if(saveSlotSwitchBusy&&!allowSlotSwitch)return;if(!force&&!dirty)return;if(!cloudBootReady){saveLocal();return}if(cloudBusy){saveLocal();return}const savedAt=saveLocal();if(!savedAt)return;dirty=false;setSaveMessage("이 기기 저장 완료");if(!cloudClient||!authSession?.user?.id){setCloud("","로그인 필요");return}cloudBusy=true;setCloud("syncing","클라우드 저장");try{const envelope=createSaveEnvelope(requestSaveSnapshot(S),savedAt);const {error}=await cloudClient.from("dori_cloud_storage").upsert({user_id:authSession.user.id,storage_key:activeCloudKey,storage_value:envelope,is_deleted:false,updated_at:savedAt},{onConflict:"user_id,storage_key"});if(error)throw error;cloudUpdatedAt=savedAt;setCloud("online","모든 기기 동기화");setSaveMessage("계정 클라우드 저장 완료")}catch(e){console.error("Cloud save failed",e);setCloud("error","로컬 저장됨");setSaveMessage("클라우드 오류 · 로컬 보존");}finally{cloudBusy=false}}
async function pollCloud(){if(!cloudClient||!authSession?.user?.id||cloudBusy||saveSlotSwitchBusy)return;try{const {data,error}=await cloudClient.from("dori_cloud_storage").select("storage_value,updated_at").eq("storage_key",activeCloudKey).eq("is_deleted",false).maybeSingle();if(error)throw error;if(!data)return;const remote=data.updated_at||data.storage_value?.savedAt;if(!remote||remote===cloudUpdatedAt)return;if(dirty){setCloud("syncing","다른 기기 변경 감지");;return}const envelope=data.storage_value;if(envelope?.state){const validation=validateSaveEnvelope(envelope);if(validation.reason==="UNSUPPORTED_FUTURE_SCHEMA"){saveBlockedForFutureSchema=true;setCloud("error","최신 버전 필요");setSaveMessage("더 최신 클라우드 저장 데이터가 있어 저장을 잠갔습니다.");;return}if(validation.valid){hydrateState(envelope.state);S.lastSavedAt=remote;cloudUpdatedAt=remote;hasExistingSave=saveHasProgress();if(!gameSessionStarted)savedPauseStateBeforeMenu=!!S.paused;writeSaveEnvelope(localStorage,activeLocalKey,S,remote);renderAll();setViewMode(S.player.viewMode);updateMainMenu();setCloud("online","다른 기기와 동기화");}}}catch(e){console.warn("Cloud polling error",e)}}
function scheduleWorldFrame(){
 if(worldFrameHandle||document.hidden)return;
 worldFrameHandle=requestAnimationFrame(animationFrame);
}
function onFactoryVisibilityChange(){
 if(document.hidden){
  clearAdventureInput();
  if(worldFrameHandle)cancelAnimationFrame(worldFrameHandle);
  worldFrameHandle=0;
  frameRenderAccumulator=0;
  if(!E2E_MODE){saveLocal();setSaveMessage("이 기기 저장 완료");}
  return;
 }
 lastFrame=performance.now();
 frameRenderAccumulator=0;
 if(!E2E_MODE)pollCloud();
 scheduleWorldFrame();
}
document.addEventListener("visibilitychange",onFactoryVisibilityChange);
function animationFrame(time){
 worldFrameHandle=0;
 if(document.hidden)return;
 const rawFrameMs=Math.max(0,time-lastFrame);lastFrame=time;drawTime=time;
 world3d.adaptPerformanceFrame?.(rawFrameMs);
 const frameMs=Math.min(80,rawFrameMs),elapsed=frameMs/1000;
 if(gameSessionStarted)updatePlayerMotion(elapsed);
 if(gameSessionStarted&&!S.paused&&S.player.layer!=="mine"){
  updateCarriedCargoAnchor();
  const cargoAdvance=advanceCargoPhysics(elapsed);
  if(cargoAdvance.steps&&S.runtime.physics?.bodies?.some(body=>!body.carried&&!body.sleeping))markDirty();
  processAutomaticSalesIntakes();
 }
 const simulationStart=performance.now();
 if(gameSessionStarted&&!S.paused&&!S.victory){accumulator+=elapsed*S.simSpeed;while(accumulator>=STEP){tick(STEP);accumulator-=STEP}}
 world3d.recordSimulationCost?.(performance.now()-simulationStart);
 const renderInterval=Math.max(1000/60,Number(world3d.getRenderIntervalMs?.())||1000/60);
 frameRenderAccumulator=Math.min(renderInterval*3,frameRenderAccumulator+frameMs);
 if(frameRenderAccumulator>=renderInterval){frameRenderAccumulator=Math.min(renderInterval*2,frameRenderAccumulator-renderInterval);drawWorld()}
 if(time-lastMachineTelemetryUpdate>=500){lastMachineTelemetryUpdate=time;updateSelectedMachineTelemetry()}
 if(time-lastPerformanceUiUpdate>=500&&$("performance-monitor")&&$("modal-overlay")?.classList.contains("show")){lastPerformanceUiUpdate=time;updatePerformanceSettingsUI()}
 scheduleWorldFrame();
}
function boot(){
 const localTime=loadLocal();
 savedPauseStateBeforeMenu=!!S.paused;
 gameSessionStarted=E2E_MODE;
 playerMotion={x:S.player.x,z:S.player.y,y:0,velocityY:0,grounded:true,yaw:Number(S.player.yaw)||0,pitch:Number(S.player.pitch??-.12),path:[],moving:false,facing:0,onArrive:null};
 restorePlayerToSafePosition();camera.x=S.player.x;camera.y=S.player.y;revealAround();wireControls();renderAll();setViewMode(S.player.viewMode);
 if(!E2E_MODE){
  cloudBootReady=false;showMainMenu();
  initCloud().finally(()=>{cloudBootReady=true;updateMainMenu()});
  setInterval(()=>saveGame(false),12000);setInterval(()=>pollCloud(),25000);
  window.addEventListener("beforeunload",()=>{try{saveLocal()}catch{}});
 }else setCloud("online","테스트 모드");
 lastFrame=performance.now();
 if(S.fusionMigrationNotice){toast("기존 퓨전 예약은 새 정식 원료 규격으로 이전할 수 없어 예약 원료를 안전하게 반환했습니다.","warn");S.fusionMigrationNotice=false;markDirty()}
 scheduleWorldFrame();
 if(!E2E_MODE&&!localTime)log("공장 복구 프로토콜 시작 · ORBIT 온라인 대기");
}

boot();
if(E2E_MODE){
 window.__doroniumFactoryTest={
  setupMergerBackpressureTest(){
    if(mergerTestPreviousState)throw new Error("Merger regression fixture is already active");
    mergerTestPreviousState=S;
    mergerTestPreviousUi={selectedBuilding,selectedBuild,activePanel,camera:{...camera},playerMotion:{...playerMotion}};
    S=freshState();S.paused=false;S.victory=false;
    const merger={uid:"E2E-MERGER",type:"catalog_merger",x:70,y:50,dir:1,output:null,outputDir:1,mergeQueue:[],status:"IDLE",condition:100,input:{}};
    const belts=[0,1,2].map(index=>({uid:"E2E-MERGER-BELT-"+index,type:"belt",x:71+index,y:50,dir:1,item:null,moveTimer:0,condition:100}));
    S.buildings=[merger,...belts];markSceneDirty();markDirty();
    const accepted=[];
    for(let index=0;index<MERGER_QUEUE_CAPACITY;index++){
      accepted.push(acceptFactoryLogisticsItem(merger,{id:"ironPlate",qty:1,meta:{quality:90+index,purity:92,synthetic:false,sourceStackIDs:["E2E-MERGER-STACK-"+index]}},{uid:"E2E-FEEDER-"+index,type:"belt"}));
    }
    const overflowAccepted=acceptFactoryLogisticsItem(merger,{id:"ironPlate",qty:1,meta:{quality:90,purity:90,synthetic:false}},{uid:"E2E-OVERFLOW",type:"belt"});
    renderAll();
    return {accepted,overflowAccepted,queue:merger.mergeQueue.length};
  },
  runMergerBackpressureTest(seconds=12){
    const ticks=Math.ceil(Math.max(0,Number(seconds)||0)/STEP);
    for(let index=0;index<ticks;index++)tick(STEP);
    const merger=S.buildings.find(row=>row.type==="catalog_merger");
    const belts=S.buildings.filter(row=>isBeltType(row.type));
    const queued=merger?.mergeQueue||[];
    const payloads=[...(merger?.output?[merger.output]:[]),...queued.map(row=>row.payload),...belts.filter(row=>row.item).map(row=>row.item)];
    const total=payloads.reduce((sum,item)=>sum+Math.max(0,Math.floor(Number(item?.qty)||0)),0);
    const lineage=payloads.flatMap(item=>item?.meta?.sourceStackIDs||[]);
    return {ticks,total,queue:queued.length,output:merger?.output?.qty||0,beltItems:belts.filter(row=>row.item).length,uniqueLineage:new Set(lineage).size,valid:total===MERGER_QUEUE_CAPACITY&&new Set(lineage).size===MERGER_QUEUE_CAPACITY};
  },
  restoreMergerBackpressureTest(){
    if(!mergerTestPreviousState)return false;
    S=mergerTestPreviousState;mergerTestPreviousState=null;
    if(mergerTestPreviousUi){
      selectedBuilding=mergerTestPreviousUi.selectedBuilding;selectedBuild=mergerTestPreviousUi.selectedBuild;
      activePanel=mergerTestPreviousUi.activePanel;
      camera={...mergerTestPreviousUi.camera};playerMotion={...mergerTestPreviousUi.playerMotion};
      mergerTestPreviousUi=null;
    }
    markSceneDirty();renderAll();return true;
  },
  sorterRuleMatches:(payload,rule)=>matchesSorterRule(payload,rule,RESOURCE[payload?.id]),
  campaignSnapshot:()=>({missionCount:QUESTS.length,chapterCount:CAMPAIGN_CHAPTERS.length,completed:Math.min(QUESTS.length,S.questIndex),activeMissionId:getQuest()?.id||null,activeChapter:getQuest()?.chapter??null,mainCampaignVersion:S.campaign?.mainCampaignVersion||0}),
  campaignMigrationTest:()=>{
   const notYetSold={questIndex:4,stats:{sold:0},inventory:{},campaign:{doroniumTutorialVersion:1,doroniumTutorialEnchantedCollected:true}};
   const alreadySold={questIndex:4,stats:{sold:1},inventory:{},campaign:{doroniumTutorialVersion:1}};
   const starterProgress={questIndex:2,stats:{sold:0},inventory:{},campaign:{doroniumTutorialVersion:1,doroniumTutorialEnchantedCollected:true}};
   const completed={questIndex:QUESTS.length,stats:{sold:4},inventory:{},campaign:{doroniumTutorialVersion:1}};
   migrateMainCampaignProgress(notYetSold,notYetSold);
   migrateMainCampaignProgress(alreadySold,alreadySold);
   migrateMainCampaignProgress(starterProgress,starterProgress);
   migrateMainCampaignProgress(completed,completed);
   return {notYetSoldQuestIndex:notYetSold.questIndex,alreadySoldQuestIndex:alreadySold.questIndex,starterQuestIndex:starterProgress.questIndex,starterIngredientPreserved:starterProgress.campaign.firstEnchantedIngredientCollected===true,completedQuestIndex:completed.questIndex,versions:[notYetSold,alreadySold,starterProgress,completed].map(state=>state.campaign.mainCampaignVersion)};
  },
  snapshot:()=>structuredClone(S),
  tickStageCoverage:()=>structuredClone(lastTickStageCoverage),
  wholeGameReplayTest(){
    const previousState=S,previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
    const previousSelectedBuilding=selectedBuilding,previousSelectedBuild=selectedBuild,previousDirty=dirty;
    const previousCoverage=structuredClone(lastTickStageCoverage),previousCamera={...camera};
    const originalRandom=Math.random;
    const canonical=value=>{
      if(value===null||typeof value!=="object")return typeof value==="number"&&!Number.isFinite(value)?null:value;
      if(Array.isArray(value))return value.map(canonical);
      const out={};for(const key of Object.keys(value).sort())if(value[key]!==undefined)out[key]=canonical(value[key]);return out;
    };
    const hash=()=>checksumText(JSON.stringify(canonical(S)));
    const collectDiff=(a,b,path="",out=[])=>{
      if(out.length>=24||JSON.stringify(a)===JSON.stringify(b))return out;
      if(Array.isArray(a)&&Array.isArray(b)){
        if(a.length!==b.length)out.push({path:path+"#length",first:a.length,second:b.length});
        for(let index=0;index<Math.min(a.length,b.length)&&out.length<24;index++)collectDiff(a[index],b[index],path+"["+index+"]",out);
        return out;
      }
      if(a&&b&&typeof a==="object"&&typeof b==="object"){
        for(const key of [...new Set([...Object.keys(a),...Object.keys(b)])].sort()){
          if(out.length>=24)break;
          collectDiff(a[key],b[key],path?path+"."+key:key,out);
        }
        return out;
      }
      out.push({path,first:a,second:b});return out;
    };
    const runReplay=()=>{
      Math.random=()=>0.5;
      S=freshState(20270102);
      S.money=100000;S.runtime.failureRngState=0x2468ace1;S.runtime.failureRngIndex=0;S.runtime.nextFailureEventId=1;
      playerMotion={x:S.player.x,z:S.player.y,y:0,velocityY:0,grounded:true,yaw:0,pitch:-.12,path:[],moving:false,facing:0,onArrive:null};
      selectedBuilding=null;selectedBuild=null;markSceneDirty();
      const checkpoints=[],record=()=>checkpoints.push(hash());
      if(!addItem("ironPlate",4,{quality:97,purity:95,synthetic:false},false))throw new Error("Replay could not seed cargo plates");
      if(!addItem("doriMeat",4,{quality:96,purity:95,synthetic:false},false))throw new Error("Replay could not seed Dori meat");
      if(!addItem("doriFur",4,{quality:98,purity:97,synthetic:false},false))throw new Error("Replay could not seed Dori fur");
      const start=INDUSTRIAL_START_POSITION;
      if(!placeBuilding("doriEnchanter",start.x+1,start.z+1))throw new Error("Replay could not place the Dori enchanter");
      if(!placeBuilding("starterDoroniumPress",start.x+2,start.z+1))throw new Error("Replay could not place the starter Doronium press");
      selectedBuilding=null;selectedBuild=null;markSceneDirty();
      const enchanter=S.buildings.find(row=>row.type==="doriEnchanter");
      const starterPress=S.buildings.find(row=>row.type==="starterDoroniumPress");
      if(!enchanter||!starterPress)throw new Error("Replay Dori starter production chain is incomplete");
      record();
      const cargoMeta=takeItemDetailed("ironPlate",2,"CARGO_REPLAY");
      if(!cargoMeta)throw new Error("Replay could not reserve and withdraw cargo stock");
      const cargo=createCargoCrate(S.runtime,{id:"ironPlate",qty:2,stackID:cargoMeta.sourceStackIDs?.[0]||null,meta:{quality:cargoMeta.quality,purity:cargoMeta.purity,synthetic:cargoMeta.synthetic,sourceStackIDs:cargoMeta.sourceStackIDs||[]}},{x:(start.x+12)*32,y:24,z:(start.z+12)*32},{mass:8,halfX:11,halfY:11,halfZ:11});
      if(!cargo.ok)throw new Error("Replay could not create physical cargo");
      if(!recordCustody("ironPlate",2,"CARGO_REPLAY","CRATE:"+cargo.body.id,"G2_REPLAY_CARGO",cargoMeta,cargoMeta.sourceStackIDs||[]))throw new Error("Replay cargo custody commit failed");
      if(!applyCargoImpulse(S.runtime,cargo.body.id,{x:12,y:8,z:6,angularY:1}))throw new Error("Replay cargo impulse failed");
      record();
      for(let index=0;index<1200;index++){
        tick(STEP);
        if(enchanter.output&&!collectOutput(enchanter))throw new Error("Replay could not collect enchanted Dori meat");
        if(starterPress.output&&!collectOutput(starterPress))throw new Error("Replay could not collect normal Doronium");
        stepCargoPhysics(S.runtime,STEP,cargoPhysicsEnvironment());
        if(index%10===9)record();
      }
      const ownership=reconcileWorldOwnership(S);
      const doroniumChain={
        enchantedProduced:S.stats.produced.enchantedDoriMeat||0,
        doroniumProduced:S.stats.produced.doronium_normal||0,
        enchanter:{uid:enchanter.uid,status:enchanter.status,progress:enchanter.progress,output:enchanter.output?{...enchanter.output}:null},
        starterPress:{uid:starterPress.uid,status:starterPress.status,progress:starterPress.progress,temp:starterPress.temp,pressure:starterPress.pressure,output:starterPress.output?{...starterPress.output}:null},
        enchantedInventory:availableItemCount(S,"enchantedDoriMeat"),
        doroniumInventory:availableItemCount(S,"doronium_normal")
      };
      return {
        hashes:checkpoints,finalHash:hash(),ticks:1200,produced:doroniumChain.doroniumProduced,doroniumChain,
        rngIndex:S.runtime.failureRngIndex,failureCount:S.runtime.failureEvents.length,
        runtimeValid:validateRuntimeState(S).valid,
        custodyValid:validateCustodyLedger(S.runtime).valid,
        cargoValid:validateCargoPhysicsState(S.runtime).valid,
        ownershipValid:ownership.valid,
        ownershipErrors:ownership.errors.slice(0,12),
        machineStates:S.buildings.map(row=>({uid:row.uid,type:row.type,status:row.status,progress:row.progress,temp:row.temp,pressure:row.pressure,condition:row.condition,input:row.input,output:row.output,activeMeta:row.activeMeta})),
        finalState:canonical(S)
      };
    };
    try{
      const first=runReplay(),second=runReplay();
      let mismatchIndex=-1;
      for(let index=0;index<Math.min(first.hashes.length,second.hashes.length);index++){
        if(first.hashes[index]!==second.hashes[index]){mismatchIndex=index;break}
      }
      const {finalState:firstState,...firstSummary}=first,{finalState:secondState,...secondSummary}=second;
      return {
        deterministic:mismatchIndex===-1&&first.hashes.length===second.hashes.length&&first.finalHash===second.finalHash,
        mismatchIndex,checkpoints:first.hashes.length,
        first:firstSummary,second:secondSummary,differences:collectDiff(firstState,secondState)
      };
    }finally{
      Math.random=originalRandom;S=previousState;playerMotion=previousMotion;
      selectedBuilding=previousSelectedBuilding;selectedBuild=previousSelectedBuild;dirty=previousDirty;
      lastTickStageCoverage=previousCoverage;camera=previousCamera;markSceneDirty();renderAll();
    }
  },
  musicStatus:()=>factoryMusic.getState(),
  performanceAudit:()=>world3d.getPerformanceStatus?.()||null,
  performancePressureTest:(frameMs,samples)=>world3d.simulatePerformancePressureForTest?.(frameMs,samples)||null,
  backend:world3d.backend,
  cargoAudit:()=>validateCargoPhysicsState(S.runtime),
  rapierStatus:()=>cargoPhysicsStatus(),
  ownershipAudit:()=>reconcileWorldOwnership(S),
  motion:()=>({x:playerMotion.x,z:playerMotion.z,y:playerMotion.y,velocityY:playerMotion.velocityY,grounded:playerMotion.grounded,path:playerMotion.path.length,moving:playerMotion.moving,speed:Number(playerMotion.speed)||0,yaw:playerMotion.yaw,pitch:playerMotion.pitch}),
  heldKeys:()=>[...adventureKeys],
  holdKeyForTest:key=>adventureKeys.add(String(key).toLowerCase()),
  viewMode:()=>S.player.viewMode,
  setViewMode:(mode)=>setViewMode(mode),
  move3D(key,seconds=.3){adventureKeys.add(key);updatePlayerMotion(seconds);adventureKeys.delete(key);return {x:playerMotion.x,z:playerMotion.z,viewMode:S.player.viewMode}},
  prepareSaveReloadTest(){
    S.money=123456;
    const savedPlot=purchaseIndustrialPlot(S.industrial,5,5,0,S.money);
    if(!savedPlot.ok)throw new Error("Could not prepare the persistence test parcel");
    S.industrial=savedPlot.state;S.money=savedPlot.money;
    S.player.x=81;S.player.y=67;playerMotion.x=81;playerMotion.z=67;
    const cargo=createCargoCrate(S.runtime,{id:"ironPlate",qty:2,meta:{quality:97,purity:96,synthetic:false}},{x:81*32,y:13,z:67*32});
    if(!cargo.ok)throw new Error("Could not prepare physical cargo persistence fixture");
    const savedAt=saveLocal();
    return {saved:!!savedAt,money:S.money,x:S.player.x,y:S.player.y,ironOre:itemCount("ironOre"),ownedPlot:isIndustrialPlotOwned(S.industrial,5,5,0),cargoID:cargo.body.id,cargoValid:validateCargoPhysicsState(S.runtime).valid};
  },
  setupMovementTest(){
    const start=INDUSTRIAL_START_POSITION;
    // A real-input fixture must restore the same active-session invariant as a
    // player entering gameplay from the title screen, not rely on earlier tests.
    gameSessionStarted=true;
    S=freshState();S.player={...S.player,x:start.x,y:start.z,layer:"surface",mineLevel:1,viewMode:"first",yaw:0,pitch:-.12};S.paused=false;
    for(let y=start.z-6;y<=start.z+6;y++)for(let x=start.x-6;x<=start.x+6;x++)delete S.nodes[x+","+y];
    playerMotion={x:start.x,z:start.z,y:0,velocityY:0,grounded:true,yaw:0,pitch:-.12,path:[],moving:false,facing:0,onArrive:null};
    selectedBuild=null;selectedBuilding=null;clearAdventureInput();world3d.center(start.x,start.z);setViewMode("first");renderAll();
    lastFrame=performance.now();
    scheduleWorldFrame();
    return {x:playerMotion.x,z:playerMotion.z,viewMode:S.player.viewMode,paused:S.paused};
  },
  move3DKeys(keys,seconds=.3){
    const values=(Array.isArray(keys)?keys:[keys]).map(key=>String(key).toLowerCase());
    for(const key of values)adventureKeys.add(key);
    updatePlayerMotion(seconds);
    for(const key of values)adventureKeys.delete(key);
    return {x:playerMotion.x,z:playerMotion.z};
  },
  setupGatePassageTest(openGate=false){
    const previousState=S,previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
    try{
      S=freshState();S.paused=false;
      S.player={...S.player,x:68,y:83,layer:"surface",viewMode:"first",yaw:Math.PI};
      playerMotion={x:68,z:83,y:0,velocityY:0,grounded:true,yaw:Math.PI,pitch:-.12,path:[],moving:false,facing:0,onArrive:null};
      if(openGate)S.industrial=toggleIndustrialDoor(S.industrial).state;
      const beforeOut=playerMotion.z;
      const afterOut=this.move3DKeys("w",1.25);
      const outward=afterOut.z>beforeOut+.5;
      const outsideWallBlocked=isIndustrialMovementBlocked(S.industrial,90,83,90,84);
      const serviceRoadEndBlocked=!isAdventureCellFree(68,110,false);
      playerMotion={...playerMotion,x:68,z:84,yaw:0,path:[],moving:false};
      S.player.x=68;S.player.y=84;S.player.yaw=0;
      const beforeIn=playerMotion.z;
      const afterIn=this.move3DKeys("w",1.25);
      const inward=afterIn.z<beforeIn-.5;
      return {openGate,outward,inward,outsideWallBlocked,serviceRoadEndBlocked};
    }finally{S=previousState;playerMotion=previousMotion;}
  },
  setupBlockedSpawnTest(){
    this.setupMovementTest();
    const start=INDUSTRIAL_START_POSITION,key=start.x+","+start.z;
    S.nodes[key]={type:"wood",amount:1,max:1,cooldown:0,seed:19};
    const changed=restorePlayerToSafePosition({persist:false});renderAll();
    return {changed,player:{x:S.player.x,y:S.player.y},start:{x:start.x,y:start.z},free:isAdventureCellFree(S.player.x,S.player.y,false)};
  },
  setupMovementCollisionTest(){
    this.setupMovementTest();
    const start=INDUSTRIAL_START_POSITION,blocked={x:start.x,z:start.z-1};
    S.nodes[blocked.x+","+blocked.z]={type:"wood",amount:1,max:1,cooldown:0,seed:21};
    const before={x:playerMotion.x,z:playerMotion.z},after=this.move3DKeys(["w","d"],1.5);
    return {before,after,blocked,blockedTileOccupied:!isAdventureCellFree(blocked.x,blocked.z,false)};
  },
  setupPlayerFootprintCollisionTest(){
    this.setupMovementTest();
    const start=INDUSTRIAL_START_POSITION,blocked={x:start.x,z:start.z-1};
    S.nodes[blocked.x+","+blocked.z]={type:"wood",amount:1,max:1,cooldown:0,seed:31};
    playerMotion.x=start.x;playerMotion.z=start.z-.2;playerMotion.yaw=0;
    S.player.x=start.x;S.player.y=start.z;
    const nearWallCandidateBlocked=!isAdventurePlayerFootprintFree(start.x,start.z-.35);
    const before={x:playerMotion.x,z:playerMotion.z};
    const after=this.move3DKeys("w",.5);
    const wallBoundary=blocked.z+.5;
    const clearance=after.z-wallBoundary;
    return {before,after,blocked,nearWallCandidateBlocked,playerRadius:ADVENTURE_PLAYER_COLLISION_RADIUS,clearance,footprintFreeAtStop:isAdventurePlayerFootprintFree(after.x,after.z)};
  },
  setupBoundaryTest(){
    this.setupMovementTest();
    const westPlot=purchaseIndustrialPlot(S.industrial,0,4,0,100000);
    if(!westPlot.ok)throw new Error("Could not prepare west-edge owned test parcel");
    S.industrial=westPlot.state;markSceneDirty();
    playerMotion.x=36.9;playerMotion.z=52;playerMotion.yaw=Math.PI/2;S.player.x=37;S.player.y=52;
    const after=this.move3DKeys("w",2);
    return {after,width:WORLD_W,height:WORLD_H,westPlotOwned:isIndustrialPlotOwned(S.industrial,0,4)};
  },
  setupCameraCollisionTest(){
    this.setupMovementTest();setViewMode("third");drawWorld();
    const clear=world3d.inspect().cameraCollision;
    const cameraObstacle={x:INDUSTRIAL_START_POSITION.x,y:INDUSTRIAL_START_POSITION.z+1},cameraKey=cameraObstacle.x+","+cameraObstacle.y;
    S.nodes[cameraKey]={type:"wood",amount:1,max:1,cooldown:0,seed:29};S.seen[cameraKey]=true;
    markVisibilityDirty();drawWorld();
    const blockedByResource=world3d.inspect().cameraCollision;
    delete S.nodes[cameraKey];
    S.buildings=[{uid:"e2e-camera-obstacle",type:"fusion",x:cameraObstacle.x,y:cameraObstacle.y,dir:1,progress:0,elapsed:0,condition:100,input:{},inputMeta:{},output:null,status:"IDLE",temp:25,pressure:0,fuelTimer:0,moveTimer:0,autoFeed:false}];
    markSceneDirty();drawWorld();
    const blockedByMachine=world3d.inspect().cameraCollision;
    return {clear,blockedByResource,blockedByMachine};
  },
  setupMiningTest(){
   S=freshState();S.player={...S.player,x:8,y:14,viewMode:"first",layer:"mine",mineLevel:1,yaw:0,pitch:.06};
   const deposit=S.mineDeposits["1:8:12"];deposit.amount=12;S.activeTool="pickaxe";
   playerMotion={x:8,z:14,y:0,velocityY:0,grounded:true,yaw:0,pitch:.06,path:[],moving:false,facing:0,onArrive:null};
   selectedBuild=null;selectedBuilding=null;world3d.center(8,14);renderAll();return structuredClone(S)
  },
  mineTarget(){const before=itemCount("stone"),target=world3d.pickTarget(190);performAdventureAction();return {target,before,after:itemCount("stone"),node:S.mineDeposits["1:8:12"]?.amount}},
  selectTool:(tool)=>selectTool(tool),
  toolGuard(){this.setupMiningTest();selectTool("axe");const before=itemCount("stone");return {before,after:itemCount("stone"),tool:S.activeTool}},
  constructionRules(){
   S=freshState();S.player={...S.player,viewMode:"map"};S.money=1000000;
   S.inventory={wood:200,stone:200,ironPlate:200,ironOre:100,coal:100,water:50};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);S.research.push("logistics");
   const deniedX=INDUSTRIAL_ORIGIN.x+2*INDUSTRIAL_PLOT_TILE_SIZE+1;
   const deniedZ=INDUSTRIAL_ORIGIN.z+4*INDUSTRIAL_PLOT_TILE_SIZE+1;
   const plotX=INDUSTRIAL_ORIGIN.x+2*INDUSTRIAL_PLOT_TILE_SIZE+1;
   const plotZ=INDUSTRIAL_ORIGIN.z+2*INDUSTRIAL_PLOT_TILE_SIZE+1;
   const deniedUnowned=placeBuilding("belt",deniedX,deniedZ);
   const purchase=purchaseIndustrialPlot(S.industrial,2,2,0,S.money);
   if(!purchase.ok)throw new Error("Unable to purchase the industrial test plot");
   S.industrial=purchase.state;S.money=purchase.money;
   const purchasedPlotPlaced=placeBuilding("beltAdaptive",plotX,plotZ);
   const outsideEstateBuild=placeBuilding("belt",INDUSTRIAL_ORIGIN.x+INDUSTRIAL_ESTATE_TILE_SIZE+4,60);
   drawWorld();
   return {unownedPlotBlocked:deniedUnowned===false,purchasedPlotPlaced:purchasedPlotPlaced===true,outsideEstateBlocked:outsideEstateBuild===false,plotOwned:isIndustrialPlotOwned(S.industrial,2,2,0),placed:S.buildings.map(b=>b.type)};
  },
move:(dx,dy)=>movePlayer(dx,dy),
  machineReliabilityTest(){
   const previous=structuredClone(S),previousSelected=selectedBuilding,previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
   try{
    S=freshState();S.money=10000;S.inventory={};S.meta={};ensureItemStacks(S);
    const seededParts=[
     addItem("ironPlate",2,{quality:98,purity:97,synthetic:false},false),
     addItem("bearing",1,{quality:96,purity:95,synthetic:false},false),
     addItem("wire",1,{quality:94,purity:93,synthetic:false},false)
    ];
    if(seededParts.some(value=>!value))throw new Error("Maintenance fixture could not seed spare parts");
    const machine={uid:"phase5-reliability-fixture",type:"smelter",x:20,y:20,condition:100,progress:12,activeMeta:{quality:92,purity:95,synthetic:false},status:"RUNNING",tick:S.tick,input:{},inputMeta:{},inputStackIDs:{},output:null};
    S.buildings=[machine];selectedBuilding=machine.uid;markSceneDirty();
    const forcedProfile={...MACHINE_FAILURE_PROFILE,baseFailureProbability:.999999,referenceDurationSec:1};
    const hazard=calculateFailureHazard(forcedProfile,{temperature:0,pressure:0,powerInstability:0,wear:0,load:0,safetyFault:false},1);
    machine.tick=S.tick;const event=rollMachineFailure(S.runtime,machine,forcedProfile,hazard);
    if(!event)throw new Error("Deterministic failure fixture did not produce an event");
    applyMachineFailure(machine,event);
    const failed={status:machine.status,condition:machine.condition,activeMetaPreserved:!!machine.activeMeta,progress:machine.progress,eventID:event.failureEventID};
    const repairCost=machineRepairCost(machine),repairStarted=repairMachine(machine);
    if(!repairStarted||!machine.maintenanceJob)throw new Error("Material-consuming maintenance job did not start");
    const initialJob=structuredClone(machine.maintenanceJob);
    const reservedOwnership=validateOwnershipSnapshot(snapshotOwnershipByDomain(S));
    const reservedQuantity=reservedOwnership.quantityByDomainAndItem?.MAINTENANCE_BUFFER?.ironPlate||0;
    const reservedBearing=reservedOwnership.quantityByDomainAndItem?.MAINTENANCE_BUFFER?.bearing||0;
    const duration=machine.maintenanceJob.durationSeconds;
    for(let step=0;step<Math.ceil(duration/STEP)+2&&machine.maintenanceJob;step++)tickBuilding(machine,STEP,currentPower());
    const custody=validateCustodyLedger(S.runtime);
    const finalOwnership=validateOwnershipSnapshot(snapshotOwnershipByDomain(S));
    const consumedParts=S.runtime.custodyLedger.events.filter(row=>row.reason==="MAINTENANCE_PARTS_CONSUMED");
    return {
     failed,repairCost,repairStarted,
     startedStatus:initialJob.status,startedCondition:failed.condition,
     startedProgress:initialJob.elapsedSeconds,startedDuration:duration,
     startedMaterialCount:initialJob.materials.reduce((sum,row)=>sum+row.quantity,0),
     reservedOwnershipValid:reservedOwnership.valid,reservedQuantity,reservedBearing,
     completed:!machine.maintenanceJob,repairedStatus:machine.status,repairedCondition:machine.condition,
     activeMetaPreserved:!!machine.activeMeta,
     inventoryIronPlate:itemCount("ironPlate"),inventoryBearing:itemCount("bearing"),inventoryWire:itemCount("wire"),
     consumedPartQuantity:consumedParts.reduce((sum,row)=>sum+row.quantity,0),
     consumedPartEvents:consumedParts.length,
     custodyValid:custody.valid,ownershipValid:finalOwnership.valid,
     finalMaintenanceBufferQuantity:finalOwnership.quantityByDomainAndItem?.MAINTENANCE_BUFFER?.ironPlate||0,
     failureEventRepaired:Number.isInteger(S.runtime.failureEvents.find(row=>row.failureEventID===event.failureEventID)?.repairedTick)
    };
   }finally{S=previous;selectedBuilding=previousSelected;playerMotion=previousMotion;markSceneDirty();renderAll()}
  },
  custodyLedgerTest(){
   const previous=structuredClone(S),previousSelected=selectedBuilding,previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
   try{
    S=freshState();S.inventory={};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);ensureCustodyLedger(S.runtime);
    const machine={uid:"phase5-custody-fixture",type:"smelter",x:20,y:20,dir:1,condition:100,progress:0,input:{},inputMeta:{},inputStackIDs:{},output:null,status:"IDLE"};
    S.buildings=[machine];selectedBuilding=machine.uid;markSceneDirty();
    if(!addItem("ironOre",1,{quality:90,purity:90,synthetic:false},false))throw new Error("Phase 5 custody fixture system credit failed");
    addItem("ironOre",2,{quality:94,purity:96,synthetic:false});
    addItem("coal",1,{quality:90,purity:91,synthetic:false});
    supplyMachine(machine);
    const consumed=consumeRecipe(machine,recipeFor(machine));
    if(!consumed)throw new Error("Phase 5 custody fixture recipe did not consume");
    if(!createOutput(machine,"ironPlate",1,{quality:consumed.quality,purity:consumed.purity,synthetic:consumed.synthetic,sourceStackIDs:consumed.sourceStackIDs}))throw new Error("Phase 5 custody fixture output did not commit");
    collectOutput(machine);
    const validation=validateCustodyLedger(S.runtime);
    return {validation,events:structuredClone(S.runtime.custodyLedger.events),inventory:{...S.inventory}};
   }finally{S=previous;selectedBuilding=previousSelected;playerMotion=previousMotion;markSceneDirty();renderAll()}
  },
  meatTreeDropFlowTest(){
   const previous=S,previousMotion={...playerMotion,path:[...(playerMotion.path||[])]},previousSelected=selectedBuilding,originalPicker=world3d.pickTarget;
   try{
    S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);S.paused=false;S.victory=false;
    const site=INDUSTRIAL_OUTDOOR_SITES.meatTree,siteKey=surfaceKey(site.x,site.z);
    playerMotion={...playerMotion,x:site.x,z:site.z,y:0,path:[],moving:false};
    const tree=S.nodes[siteKey],scheduled=tree.nextMeatDropAt;
    const early=advanceMeatTreeProductionInGame(scheduled-1);
    S.seconds=scheduled;
    const produced=advanceMeatTreeProductionInGame(S.seconds);
    drawWorld();
    const visual=world3d.inspect(),drop=tree.meatDrops[0];
    const savedTree=JSON.parse(JSON.stringify(tree));
    const persisted=!!findMeatDropById({[siteKey]:savedTree},drop?.id);
    world3d.pickTarget=()=>({kind:"meatDrop",dropId:drop.id});
    playerMotion.x=drop.x+8;playerMotion.z=drop.z;S.player.x=playerMotion.x;S.player.y=playerMotion.z;
    adventureKeys.add("e");performAdventureAction();adventureKeys.delete("e");
    const rangeRejected=itemCount("doriMeat")===0&&tree.meatDrops.some(item=>item.id===drop.id);
    playerMotion.x=drop.x;playerMotion.z=drop.z;S.player.x=drop.x;S.player.y=drop.z;
    adventureKeys.add("e");performAdventureAction();adventureKeys.delete("e");
    const collected=itemCount("doriMeat")===1&&tree.meatDrops.length===0;
    const inventoryCount=itemCount("doriMeat"),gathered=S.stats.gathered.doriMeat||0,producedCount=S.stats.produced.doriMeat||0;
    const remaining=tree.meatDrops.length;
    const secondSchedule=tree.nextMeatDropAt;
    S.seconds=secondSchedule;
    const automatedSpawn=advanceMeatTreeProductionInGame(S.seconds);
    const farm={uid:"E2E-DORI-HARVESTER",type:"doriFarm",x:site.x,y:site.z,progress:0,condition:100,status:"IDLE",input:{},output:null};
    S.buildings.push(farm);
    const pending=[];tickBuilding(farm,.1,{ratio:1},[],pending);
    const resolved=resolvePendingOutputQuality(pending);
    commitPendingOutputCompletions(resolved);
    const automaticOutput=farm.output?.id==="doriMeat"&&farm.output?.qty===1;
    const custodyValid=validateCustodyLedger(S.runtime).valid;
    const ownershipValid=reconcileWorldOwnership(S).valid;
    const automaticDropRemoved=!tree.meatDrops.some(item=>item.id===automatedSpawn.spawned[0]?.drop.id);
    return {earlySpawn:early.count,spawned:produced.count,pickupMeshCount:visual.groundMeatPickupCount,pickupIDs:visual.groundMeatPickupIDs,persisted,rangeRejected,collected,inventoryCount,gathered,producedCount,remaining,automatedSpawn:automatedSpawn.count,automaticOutput,automaticDropRemoved,runtimeValid:validateRuntimeState(S).valid,custodyValid,ownershipValid};
   }finally{world3d.pickTarget=originalPicker;adventureKeys.delete("e");S=previous;selectedBuilding=previousSelected;playerMotion=previousMotion;markSceneDirty();renderAll()}
  },
  meatTreeTargetHudTest(){
   const previous=S,previousMotion={...playerMotion,path:[...(playerMotion.path||[])]},previousTarget=adventureTarget;
   const originalPicker=world3d.pickTarget,originalProjector=world3d.projectWorldPoint;
   const root=$("meat-tree-status");
   const previousHud={hidden:root.hidden,style:root.getAttribute("style"),className:root.className,html:root.innerHTML};
   try{
    S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);
    const site=INDUSTRIAL_OUTDOOR_SITES.meatTree,treeKey=surfaceKey(site.x,site.z),tree=S.nodes[treeKey];
    tree.meatDropCounter=1;
    tree.meatDrops=[
     {id:"E2E-MEAT-1",itemID:"doriMeat",qty:1,x:site.x,z:site.z,createdAt:S.seconds,quality:90,purity:90,synthetic:false},
     {id:"E2E-MEAT-2",itemID:"doriMeat",qty:1,x:site.x,z:site.z,createdAt:S.seconds,quality:90,purity:90,synthetic:false}
    ];
    tree.nextMeatDropAt=S.seconds+30;
    let projectedAnchor=null;
    world3d.pickTarget=()=>({kind:"resource",type:"meatTree",x:site.x,z:site.z,distance:12});
    world3d.projectWorldPoint=(x,y,z)=>{projectedAnchor={x,y,z};return {x:123,y:145};};
    updateAdventureHud();
    const aimedVisible=!root.hidden&&root.style.left==="123px"&&root.style.top==="145px";
    const countText=$("meat-tree-status-count").textContent;
    const timerText=$("meat-tree-status-next").textContent;
    world3d.pickTarget=()=>({kind:"resource",type:"wood",x:site.x,z:site.z,distance:12});
    updateAdventureHud();
    const hiddenForOtherTarget=root.hidden;
    return {aimedVisible,hiddenForOtherTarget,countText,timerText,projectedAnchor};
   }finally{
    world3d.pickTarget=originalPicker;world3d.projectWorldPoint=originalProjector;
    S=previous;playerMotion=previousMotion;adventureTarget=previousTarget;
    renderAll();
    root.hidden=previousHud.hidden;
    if(previousHud.style===null)root.removeAttribute("style");else root.setAttribute("style",previousHud.style);
    root.className=previousHud.className;root.innerHTML=previousHud.html;
   }
  },
  industrialSourcesTest(){
   const previous=S,previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
   try{
    S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);S.activeTool="pickaxe";
    const doriSite=INDUSTRIAL_OUTDOOR_SITES.dori,treeSite=INDUSTRIAL_OUTDOOR_SITES.meatTree;
    playerMotion={...playerMotion,x:treeSite.x,z:treeSite.z,path:[],moving:false};
    const waterBefore=itemCount("water");
    const doriNode=S.nodes[surfaceKey(doriSite.x,doriSite.z)],treeNode=S.nodes[surfaceKey(treeSite.x,treeSite.z)];
    harvestNode(doriSite.x,doriSite.z,doriNode);harvestNode(treeSite.x,treeSite.z,treeNode);
    const firstFur=itemCount("doriFur"),meatBeforeSpawn=itemCount("doriMeat");
    harvestNode(doriSite.x,doriSite.z,doriNode);
    const repeatDoriBlocked=itemCount("doriFur")===firstFur;
    S.seconds=treeNode.nextMeatDropAt;
    const produced=advanceMeatTreeProductionInGame(S.seconds);
    drawWorld();
    const pickupMeshCount=world3d.inspect().groundMeatPickupCount;
    const dropID=treeNode.meatDrops[0]?.id||null;
    const collected=dropID?collectMeatDrop(dropID):false;
    const firstMeat=itemCount("doriMeat");
    harvestNode(treeSite.x,treeSite.z,treeNode);
    return {doriFur:firstFur,doriMeat:firstMeat,meatBeforeSpawn,spawned:produced.count,pickupMeshCount,collected,repeatDoriBlocked,repeatTreeBlocked:itemCount("doriMeat")===firstMeat,furSynthetic:synthetic(S,"doriFur"),meatSynthetic:synthetic(S,"doriMeat"),waterBefore,waterAfter:itemCount("water"),doriCooldown:S.industrial.producers.dori.cooldownUntil,meatCooldown:Math.max(0,treeNode.nextMeatDropAt-S.seconds)};
   }finally{S=previous;playerMotion=previousMotion;markSceneDirty();renderAll()}
  },
  firstDoroniumCampaignFlowTest(){
   const previous=S,previousSelected=selectedBuilding,previousBuild=selectedBuild,previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
   try{
    S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);S.paused=false;S.victory=false;
    const doriSite=INDUSTRIAL_OUTDOOR_SITES.dori,treeSite=INDUSTRIAL_OUTDOOR_SITES.meatTree;
    playerMotion={...playerMotion,x:doriSite.x,z:doriSite.z,y:0,path:[],moving:false};
    const dori=S.nodes[surfaceKey(doriSite.x,doriSite.z)],tree=S.nodes[surfaceKey(treeSite.x,treeSite.z)];
    if(dori?.type!=="wildDori"||tree?.type!=="meatTree")throw new Error("Starter outdoor Dori source nodes are missing");
    harvestNode(doriSite.x,doriSite.z,dori);
    S.seconds=Number(tree.nextMeatDropAt)||S.seconds+MEAT_TREE_DROP_INTERVAL_SECONDS;
    const spawn=advanceMeatTreeProductionInGame(S.seconds);
    const drop=tree.meatDrops?.[0];
    if(!spawn.count||!drop)throw new Error("The meat tree did not create a physical starter meat drop");
    playerMotion.x=drop.x;playerMotion.z=drop.z;S.player.x=drop.x;S.player.y=drop.z;
    if(!collectMeatDrop(drop.id))throw new Error("The player could not collect the starter meat drop");
    const reserved=new Set();
    const findBuildSpot=()=>{
     for(let z=76;z<84;z++)for(let x=44;x<92;x++){
      const key=x+","+z;
      if(reserved.has(key)||tileNode(x,z)||buildingAt(x,z))continue;
      if(canBuildOnIndustrialPlot(S.industrial,x,z,0))return {x,y:z};
     }
     return null;
    };
    const buildAt=type=>{
     const spot=findBuildSpot();if(!spot)throw new Error("No empty cell exists on the owned starter plots for "+type);
     if(!placeBuilding(type,spot.x,spot.y))throw new Error("Could not build the starter "+type+" on an owned plot");
     reserved.add(spot.x+","+spot.y);
     return S.buildings.find(building=>building.type===type);
    };
    const runUntilOutput=machine=>{
     for(let n=0;n<2400&&!machine.output;n++){
      S.tick++;const pending=[];tickMachine(machine,.1,1,[],pending);
      commitPendingOutputCompletions(resolvePendingOutputQuality(pending));
     }
     if(!machine.output)throw new Error(machine.type+" did not produce an output from its actual recipe");
     return machine.output;
    };
    const bench=buildAt("doriEnchanter");
    const benchOutput=runUntilOutput(bench);
    if(benchOutput.id!=="enchantedDoriMeat"||benchOutput.qty!==1)throw new Error("The Dori enchantment station produced the wrong item");
    collectOutput(bench);
    const press=buildAt("starterDoroniumPress");
    const pressOutput=runUntilOutput(press);
    if(pressOutput.id!=="doronium_normal"||pressOutput.qty!==1)throw new Error("The starter press produced the wrong Doronium");
    collectOutput(press);
    for(let step=0;step<3;step++)questCheck();
    renderQuickObjectives();
    return {
     fur:itemCount("doriFur"),meat:itemCount("doriMeat"),enchanted:itemCount("enchantedDoriMeat"),doronium:itemCount("doronium_normal"),
     producedEnchanted:S.stats.produced.enchantedDoriMeat||0,producedDoronium:S.stats.produced.doronium_normal||0,
     builtBench:hasBuilding(S,"doriEnchanter"),builtPress:hasBuilding(S,"starterDoroniumPress"),
     benchPower:buildingDef("doriEnchanter").power,pressPower:buildingDef("starterDoroniumPress").power,
     firstEnchantedCollected:!!S.campaign?.firstEnchantedIngredientCollected,campaignQuestIndex:S.questIndex,campaignActiveMission:getQuest()?.id||null,
     runtimeValid:validateRuntimeState(S).valid,custodyValid:validateCustodyLedger(S.runtime).valid
    };
   }finally{
    S=previous;selectedBuilding=previousSelected;selectedBuild=previousBuild;playerMotion=previousMotion;markSceneDirty();renderAll();
   }
  },
  audit:()=>({
   music:{tier:resolveFactoryMusicTier(S.research),tierCount:FACTORY_MUSIC_THEMES.length,tracksPerTier:FACTORY_MUSIC_TRACKS_PER_TIER,totalTracks:FACTORY_MUSIC_THEMES.length*FACTORY_MUSIC_TRACKS_PER_TIER,trackSeconds:FACTORY_MUSIC_TRACK_SECONDS,crossfadeSeconds:FACTORY_MUSIC_CROSSFADE_SECONDS},
   dataValidation:DATA_VALIDATION,catalogValidation:CATALOG_VALIDATION,industrialWorldEnabled:!!S.industrialWorldEnabled,industrialGridSize:INDUSTRIAL_GRID_SIZE,industrialOwnedPlotCount:S.industrial?.ownedPlots?.length||0,industrialStarterPlotCount:INDUSTRIAL_STARTER_PLOTS.length,industrialStarterLayoutVersion:S.industrial?.starterLayoutVersion||0,industrialFloorCount:Number(S.industrial?.unlockedFloors)||1,industrialNodeTypes:Object.values(S.nodes||{}).map(node=>node.type).sort(),catalogItemCount:Object.keys(CATALOG_ITEMS).length,catalogRecipeCount:Object.keys(CATALOG_RECIPES).length,catalogLegacySurvivalItemsPresent:["bread","steak","treeNutrition","treeGrowthAccelerator","treePermanentGrowthCatalyst","oldAxe","woodAxe","ironAxe","steelAxe","doroniumAxe","woodShovel","ironShovel","steelShovel","doroniumShovel"].filter(id=>Object.prototype.hasOwnProperty.call(CATALOG_ITEMS,id)),catalogIndustrialCoreItemsPresent:["doriFur","doriMeat","enchantedDoriMeat","doronium_normal","infinity","pack1_doronium_normal","pack2_doronium_normal","pack3_doronium_normal"].filter(id=>Object.prototype.hasOwnProperty.call(CATALOG_ITEMS,id)),catalogMachineCount:CATALOG_MACHINES.length,catalogMachineIDs:CATALOG_MACHINES.map(machine=>machine.itemId),batteryBuildingTypes:BUILDINGS.filter(definition=>!!definition.batteryStorage).map(definition=>definition.id),runtimeValidation:validateRuntimeState(S),custodyValidation:validateCustodyLedger(S.runtime),custodyEventCount:S.runtime.custodyLedger?.totalEventCount||0,failureProfileValidation:validateFailureProfile(MACHINE_FAILURE_PROFILE),failureEventCount:S.runtime.failureEvents?.length||0,saveSchemaVersion:SAVE_SCHEMA_VERSION,runtimeSchemaVersion:S.runtime.schemaVersion,skillTreeValidation:validateSkillTree(),skillStateValidation:validateSkillState(S.skills),skillNodeCount:SKILL_NODES.length,skillGroupCount:SKILL_GROUPS.length,resourceCount:Object.keys(RESOURCE).length,
   variantCount:VARIANTS.length,
   uniqueVariants:new Set(VARIANTS).size,
   uniqueCrystalModels:DORONIUM_CRYSTAL_MODELS.filter(id=>id!=="infinity").length,
   uniqueCrystalShapes:new Set(VARIANTS.map(id=>DORONIUM_CRYSTAL_MODEL_SHAPES[id])).size,
   allCrystalModels:VARIANTS.every(id=>DORONIUM_CRYSTAL_MODELS.includes(id)&&!!DORONIUM_CRYSTAL_MODEL_SHAPES[id]),
   researchCount:RESEARCH.length,
   buildingCount:BUILDINGS.length,worldGenerationVersion:WORLD_GENERATION_VERSION,generatedMineDepositCount:Object.values(S.mineDeposits).filter(node=>node.generated).length,generatedMineDepositLevels:Array.from({length:MINE_LEVELS},(_,index)=>Object.values(S.mineDeposits).filter(node=>node.generated&&node.level===index+1).length),worldWidth:WORLD_W,worldHeight:WORLD_H,outerResourceCount:Object.entries(S.nodes).filter(([key,n])=>{const [x,z]=key.split(",").map(Number);return (x>=128||z>=96)&&["wood","dori","water"].includes(n.type)}).length,mineLevels:MINE_LEVELS,biomeCount:new Set(Array.from({length:WORLD_H},(_,z)=>Array.from({length:WORLD_W},(_,x)=>biomeAt(x,z))).flat()).size,terrainHeightRange:[Math.min(...Array.from({length:WORLD_H},(_,z)=>Math.min(...Array.from({length:WORLD_W},(_,x)=>terrainHeightAt(x,z))))),Math.max(...Array.from({length:WORLD_H},(_,z)=>Math.max(...Array.from({length:WORLD_W},(_,x)=>terrainHeightAt(x,z)))))],surfaceHasExposedOre:Object.values(S.nodes).some(n=>["stone","ironOre","copperOre","coal","quartz","goldOre","diamond"].includes(n.type)),
   simulationStep:STEP,
   variantRecipeCount:Object.keys(VARIANT_RECIPES).length,
   variantRecipesValid:VARIANTS.filter(id=>id!=="doronium_normal").every(id=>!!VARIANT_RECIPES[id]&&Object.keys(VARIANT_RECIPES[id].inputs).every(k=>!!RESOURCE[k])),
   fusionStageCount:FUSION_STAGES.length,
   fusionIdealDuration:FUSION_STAGES.reduce((n,x)=>n+x.time,0),
   researchGraphValid:(()=>{const ids=new Set(RESEARCH.map(r=>r.id));if(!RESEARCH.every(r=>(r.requires||[]).every(id=>ids.has(id))))return false;const visiting=new Set(),done=new Set();function visit(id){if(visiting.has(id))return false;if(done.has(id))return true;visiting.add(id);const r=RESEARCH.find(v=>v.id===id);for(const dep of r?.requires||[])if(!visit(dep))return false;visiting.delete(id);done.add(id);return true}return RESEARCH.every(r=>visit(r.id))})(),
   allVariantModels:VARIANTS.every(id=>!!RESOURCE[id]),
   recipeInputsValid:Object.values(RECIPES).every(r=>Object.keys(r.inputs).every(id=>!!RESOURCE[id])),
   buildingMaterialsValid:BUILDINGS.every(b=>Object.keys(b.materials||{}).every(id=>!!RESOURCE[id]))
  }),
  fluidNetworkTest(){
    const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]},previousFluid=fluidNetworkSnapshot,previousSelected=selectedBuilding;
    try{
     S=freshState();S.seconds=8*3600;S.inventory={};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);
     S.nodes["10,10"]={type:"oil",amount:100,max:100,cooldown:0,seed:441};
     const makeFluidBuildings=(valveOpen=true)=>[
      {uid:"fluid-test-solar",type:"catalog_solar_panel",x:10,y:8,fuelTimer:0,condition:100},
      {uid:"fluid-test-pump",type:"fluidPump",x:10,y:10,fluidRateLps:8,condition:100,status:"IDLE"},
      {uid:"fluid-test-pipe-1",type:"fluidPipe",x:11,y:10,condition:100},
      {uid:"fluid-test-valve",type:"fluidValve",x:12,y:10,valveOpen,condition:100},
      {uid:"fluid-test-pipe-2",type:"fluidPipe",x:13,y:10,condition:100},
      {uid:"fluid-test-tank",type:"fluidTank",x:14,y:10,fluidCapacityL:500,fluidAmount:0,fluidType:null,condition:100},
      {uid:"fluid-test-pipe-3",type:"fluidPipe",x:15,y:10,condition:100},
      {uid:"fluid-test-refinery",type:"catalog_refinery",x:16,y:10,recipeId:"oil_refining",input:{},inputMeta:{},condition:100,status:"IDLE"}
     ];
     S.buildings=makeFluidBuildings(true);markSceneDirty();
     const openPower=currentPower(),firstOpen=tickFluids(.1,openPower);
     const firstReceiver=S.buildings.find(b=>b.uid==="fluid-test-refinery");
     const firstTickRemainder=firstReceiver.fluidRemainders?.crudeOil||0;
     const fractionalSave=structuredClone(S);
     hydrateState(fractionalSave);
     const restoredReceiver=S.buildings.find(b=>b.uid==="fluid-test-refinery");
     const restoredRemainder=restoredReceiver?.fluidRemainders?.crudeOil||0;
     const resumedOpenPower=currentPower(),open=tickFluids(.1,resumedOpenPower);
     const openPump=S.buildings.find(b=>b.type==="fluidPump"),openTank=S.buildings.find(b=>b.type==="fluidTank"),openReceiver=S.buildings.find(b=>b.uid==="fluid-test-refinery");
     const openSnapshot={powerRatio:powerRatioForBuilding(openPump,resumedOpenPower),sourceRemaining:S.nodes["10,10"].amount,receiverLiters:openReceiver.input.crudeOil||0,remainingRemainder:openReceiver.fluidRemainders?.crudeOil||0,tankLiters:openTank.fluidAmount,network:open.networks[0]?.status,delivered:open.totals.deliveredLiters};
     const tankSave=structuredClone(S);
     hydrateState(tankSave);
     const restoredTank=S.buildings.find(b=>b.type==="fluidTank");
     const restoredTankLiters=restoredTank?.fluidAmount??null;
     S=freshState();S.seconds=8*3600;S.inventory={};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);
     S.nodes["10,10"]={type:"oil",amount:100,max:100,cooldown:0,seed:442};
     S.buildings=makeFluidBuildings(false);markSceneDirty();
     const blockedPower=currentPower(),blocked=tickFluids(.1,blockedPower);
     const blockedReceiver=S.buildings.find(b=>b.uid==="fluid-test-refinery");
     return {
      connected:openSnapshot,
      fractional:{firstTickRemainder,restoredRemainder},
      restoredTankLiters,
      blocked:{sourceRemaining:S.nodes["10,10"].amount,receiverLiters:blockedReceiver.input.crudeOil||0,deliveries:blocked.deliveries.length,networks:blocked.networks.map(n=>n.status)}
     };
    }finally{S=previous;playerMotion=previousMotion;fluidNetworkSnapshot=previousFluid;selectedBuilding=previousSelected;markSceneDirty();renderAll()}
   },
  generatedMiningTest(){
  const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
  try{
   S=freshState();
   const deposit=Object.values(S.mineDeposits).find(node=>node.generated&&RESOURCE[node.type]);
   if(!deposit)return {found:false};
   S.player.layer="mine";S.player.mineLevel=deposit.level;S.player.x=deposit.x;S.player.y=deposit.z;S.activeTool="pickaxe";
   playerMotion={...playerMotion,x:deposit.x,z:deposit.z,y:0,velocityY:0,grounded:true,path:[],moving:false};
   const before=itemCount(deposit.type),beforeAmount=deposit.amount;
   harvestMineDeposit(deposit);
   const stack=[...S.runtime.itemStacks].reverse().find(item=>item.itemID===deposit.type&&item.createdTick===S.tick);
   return {found:true,level:deposit.level,type:deposit.type,depleted:beforeAmount-deposit.amount,added:itemCount(deposit.type)-before,quality:stack?.quality??null,purity:stack?.purity??null,runtimeValid:validateRuntimeState(S).valid};
  }finally{S=previous;playerMotion=previousMotion;markSceneDirty();renderAll()}
 },
 saveSlotStatus:()=>({slot:activeSaveSlot,localKey:activeLocalKey,cloudKey:activeCloudKey}),
  activateSaveSlot,
  setMoneyForSaveSlotTest(value){S.money=Math.max(0,Math.floor(Number(value)||0));markDirty();return saveLocal()},
  startDeliveryContractForTest:(id,routeId="standard",insured=false)=>startDeliveryContract(String(id),String(routeId),!!insured),
  advanceTicksForTest(count){const steps=Math.max(0,Math.min(5000,Math.floor(Number(count)||0)));for(let i=0;i<steps;i++)tick(STEP);renderAll();return S.tick},
  saveNowForTest:()=>saveLocal(),
  saveMigrationTest(){
   const previous=structuredClone(S);
   try{
    S=freshState();
    const original=structuredClone(S),newOre=Object.entries(original.mineDeposits).find(([,node])=>node.generated===true);
    const preserved=original.mineDeposits["1:8:12"];
    if(!newOre||!preserved)throw new Error("The test map must include a generated vein and a legacy ore vein");
    const oldDeposits={...original.mineDeposits};delete oldDeposits[newOre[0]];oldDeposits["1:8:12"]={...preserved,amount:7};
    hydrateState({...original,worldVersion:5,mineDeposits:oldDeposits});
    return {newOreKey:newOre[0],newOrePresent:!!S.mineDeposits[newOre[0]],newOreType:S.mineDeposits[newOre[0]]?.type,newOreGenerated:!!S.mineDeposits[newOre[0]]?.generated,legacyAmount:S.mineDeposits["1:8:12"]?.amount,worldVersion:S.worldVersion,saveValid:validateRuntimeState(S).valid};
   }finally{S=previous;markSceneDirty();renderAll()}
  },
  expandedSystemsTest(){
   const previous=structuredClone(S);
   try{
    S=freshState();S.money=100000;S.runtime=createRuntimeState();ensureItemStacks(S);
    const bridgePlot=purchaseIndustrialPlot(S.industrial,2,2,0,S.money);
    if(!bridgePlot.ok)throw new Error("Unable to purchase bridge test plot");
    S.industrial=bridgePlot.state;S.money=bridgePlot.money;
    S.nodes["54,38"]={type:"water",amount:40,max:40,cooldown:0,seed:1};S.seen["54,38"]=true;
    addItem("machine_wood_bridge",1,{quality:100,purity:100,synthetic:false},false);markSceneDirty();
    const bridgePlaced=placeBuilding("catalog_wood_bridge",54,38),bridgeWalkable=isWalkable(54,38);
    const retiredForestCareActions=typeof useTreeGrowthItem==="undefined"&&typeof updateTreeGrowth==="undefined"&&!Object.keys(S.inventory).some(id=>["treeNutrition","treeGrowthAccelerator","treePermanentGrowthCatalyst"].includes(id))&&!["treeNutrition","treeGrowthAccelerator","treePermanentGrowthCatalyst"].some(id=>RESOURCE[id]);
    const meatTree=S.nodes[surfaceKey(INDUSTRIAL_OUTDOOR_SITES.meatTree.x,INDUSTRIAL_OUTDOOR_SITES.meatTree.z)];
    const meat=harvestIndustrialProducer(S.industrial,"meatTree",100);
    const meatTreeInteraction=meat.ok&&meat.item.id==="doriMeat"&&meat.item.synthetic===false&&meatTree.type==="meatTree";
    S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);
    const elevator={uid:"test-elevator",type:"catalog_item_elevator",x:5,y:5,dir:1,liftLevel:3,liftDirection:"down",input:{},output:null,status:"IDLE"};S.buildings=[elevator];selectedBuilding=elevator.uid;storeInMineElevator(3,"ironOre",4,{quality:92,purity:90,synthetic:false});
    renderMachineDetails();$("machine-lift-level").value="3";$("machine-lift-item").value="ironOre";$("machine-lift-quantity").value="2";
    const beforeOre=itemCount("ironOre");transferElevatorBuffer(elevator,"unload");
    const elevatorResult={before:beforeOre,after:itemCount("ironOre"),remaining:elevatorBufferSummary(3).find(x=>x.id==="ironOre")?.quantity||0};
    const fluidOnly=acceptFactoryLogisticsItem({type:"catalog_water_elevator",liftLevel:2,liftDirection:"down"},{id:"ironOre",qty:1,meta:{}});
    S=freshState();S.buildings=[
      {uid:"test-solar",type:"catalog_solar_panel",x:10,y:10,fuelTimer:0},
      {uid:"test-transformer",type:"catalog_transformer",x:20,y:10},
      {uid:"test-near-machine",type:"smelter",x:30,y:10,condition:100},
      {uid:"test-far-machine",type:"smelter",x:90,y:90,condition:100}
    ];
    const grid=currentPower();
    return {bridge:{placed:bridgePlaced,walkable:bridgeWalkable},retiredForestCareActions,meatTreeInteraction,elevator:elevatorResult,waterElevatorRejectsSolid:fluidOnly===false,transformer:{count:grid.network.transformers,connected:grid.network.connectedConsumers,disconnected:grid.network.disconnectedConsumers,near:powerRatioForBuilding(S.buildings[2],grid),far:powerRatioForBuilding(S.buildings[3],grid)}};
   }finally{S=previous;selectedBuilding=null;markSceneDirty();renderAll()}
  },
  plotAndGateSystemTest(){
 const initial=createIndustrialState();
 const oldSave=normalizeIndustrialState({version:1,origin:{x:68,z:48},ownedPlots:["0:3:3","0:4:3","0:3:4","0:4:4"],producers:{dori:{harvests:2}}});
 return {plotTileSize:INDUSTRIAL_PLOT_TILE_SIZE,estateTileSize:INDUSTRIAL_ESTATE_TILE_SIZE,origin:initial.origin,starterPlotCount:INDUSTRIAL_STARTER_PLOTS.length,starterEdgeOwned:initial.ownedPlots.includes("0:4:7"),ownedCellOpen:!isIndustrialPlotCellBlocked(initial,68,80),lockedCellBlocked:isIndustrialPlotCellBlocked(initial,52,52),closedGateBlocked:isIndustrialMovementBlocked(initial,68,83,68,84),openGatePassable:!isIndustrialMovementBlocked(toggleIndustrialDoor(initial).state,68,83,68,84),migrationPreservesCore:oldSave.ownedPlots.includes("0:3:3")&&oldSave.ownedPlots.includes("0:4:5")&&oldSave.producers.dori.harvests===2,gateDefaultClosed:initial.doors.factoryGateOpen===false};
 },
 toggleGateForTest(){toggleFactoryGate();return {open:S.industrial.doors.factoryGateOpen};},
 floorSystemTest(){
   const initial=createIndustrialState(),locked=purchaseIndustrialPlot(initial,2,2,1,100000);
   const price=calculateIndustrialFloorPrice(1),unlocked=purchaseIndustrialFloor(initial,price);
   const upperPrice=calculateIndustrialPlotPrice(2,2,1),upper=purchaseIndustrialPlot(unlocked.state,2,2,1,upperPrice);
   return {initialFloors:initial.unlockedFloors,lockedReason:locked.reason,unlockedFloors:unlocked.state.unlockedFloors,activeFloor:unlocked.state.activeFloor,upperBought:upper.ok,baseCoreOwned:isIndustrialPlotOwned(upper.state,4,7,0),upperPlotOwned:isIndustrialPlotOwned(upper.state,2,2,1)};
  },
  power:()=>currentPower(),
  inspect3D:()=>world3d.inspect(),
  inspectPerformance:()=>world3d.inspectPerformance?.()||null,
  loadBeltVisual(id="ironOre",qty=8){
   const belt=S.buildings.find(b=>b.type==="belt");if(!belt||!RESOURCE[id])throw new Error("test belt/resource missing");
   belt.item={id,qty,meta:{quality:90,purity:90,synthetic:false}};belt.moveTimer=0;const refreshed=world3d.refreshCargoVisuals?.()||0;world3d.center(belt.x,belt.y);drawWorld();return {...world3d.inspect(),refreshedCargoGroups:refreshed};
  },
  setClock(seconds){S.seconds=Math.max(0,Number(seconds)||0);renderHud();return currentPower()},
  machinePowerGate(){
   const b=S.buildings.find(v=>v.type==="smelter");if(!b)throw new Error("test smelter missing");
   const before=itemCount("ironOre");tickMachine(b,STEP,currentPower().ratio);
   return {status:b.status,ironOreBefore:before,ironOreAfter:itemCount("ironOre")};
  },
  ledger(){
   const total=id=>S.inventory[id]||0,stored=warehouseTotals(S);
   const result={ironOre:total("ironOre")+(stored.ironOre||0),coal:total("coal")+(stored.coal||0),ironPlate:total("ironPlate")+(stored.ironPlate||0)};
   for(const b of S.buildings){
    result.ironOre+=(b.input?.ironOre||0)+(b.output?.id==="ironOre"?b.output.qty:0)+(b.item?.id==="ironOre"?b.item.qty:0);
    result.coal+=(b.input?.coal||0)+(b.output?.id==="coal"?b.output.qty:0)+(b.item?.id==="coal"?b.item.qty:0);
    result.ironPlate+=(b.input?.ironPlate||0)+(b.output?.id==="ironPlate"?b.output.qty:0)+(b.item?.id==="ironPlate"?b.item.qty:0);
    if(b.activeMeta&&b.type==="smelter"){result.ironOre+=2;result.coal+=1;}
   }
   return {...result,oreBalance:result.ironOre+2*result.ironPlate,coalBalance:result.coal+result.ironPlate};
  },
  interactAt(x,y){selectTile(x,y);return {selectedBuilding,path:playerMotion.path.length,player:{x:S.player.x,y:S.player.y}};},
  testPath:(x,y)=>findPlayerPath(S.player.x,S.player.y,x,y),
  runSeconds(seconds){const count=Math.floor(seconds/STEP+1e-8);for(let i=0;i<count;i++)tick(STEP);drawWorld();return {ticks:count,state:structuredClone(S),power:currentPower()}},
  setupSoak(){
   S=freshState();S.player={...S.player,x:68,y:51,viewMode:"map",layer:"surface"};S.seconds=8*3600;S.money=100000000;
   S.inventory={ironOre:50000,coal:30000};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);S.research=[];
   S.stats={gathered:{},built:{},produced:{},sold:0,energyProduced:0};
   for(const plot of [{x:4,z:3},{x:4,z:4}]){
    const purchase=purchaseIndustrialPlot(S.industrial,plot.x,plot.z,0,S.money);
    if(!purchase.ok)throw new Error("Unable to prepare the purchased industrial soak-test plots");
    S.industrial=purchase.state;S.money=purchase.money;
   }
   selectedBuild=null;selectedBuilding=null;
   // Open a deterministic service-yard corridor inside the purchased test frontage.
   for(let x=67;x<=73;x++){delete S.nodes[x+",51"];S.seen[x+",51"]=true;}
   for(let z=49;z<=53;z++){delete S.nodes["69,"+z];S.seen["69,"+z]=true;}
   S.buildings=[
    {uid:"test-solar",type:"solar",x:70,y:50,dir:1,progress:0,condition:100,status:"IDLE"},
    {uid:"test-smelter",type:"smelter",x:70,y:51,dir:1,progress:0,condition:100,input:{},inputMeta:{},output:null,activeMeta:null,temp:25,pressure:0,status:"IDLE"},
    {uid:"test-belt",type:"belt",x:71,y:51,dir:1,progress:0,condition:100,item:null,moveTimer:0,status:"IDLE"},
    {uid:"test-storage",type:"storage",x:72,y:51,dir:1,progress:0,condition:100,status:"IDLE"}
   ];
   markSceneDirty();S.fusionJob=null;S.paused=false;S.victory=false;S.tick=0;S.logs=[];
   playerMotion={x:S.player.x,z:S.player.y,y:0,velocityY:0,grounded:true,yaw:0,pitch:-.12,path:[],moving:false,facing:0,onArrive:null};
   revealAround();renderAll();return structuredClone(S)
  },
  prepareFusionTest(){
   S=freshState();S.inventory={};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);ensureWarehouseStorageState(S);
   S.buildings=Array.from({length:6},(_,i)=>({uid:"test-doronium-generator-"+i,type:"catalog_doronium_generator",x:10+i,y:10,dir:1,progress:0,condition:100,fuelTimer:1000,status:"RUNNING"}));
   const fusionWarehouseID="test-fusion-warehouse";
   S.buildings.push({uid:fusionWarehouseID,type:"warehouse",x:18,y:10,dir:1,condition:100,status:"IDLE"});
   for(const [index,id] of VARIANTS.entries()){
    const meta={quality:96,purity:95,synthetic:false,sourceStackIDs:["E2E-FUSION-"+id]};
    const inventoryQuantity=index===0?40:0,warehouseQuantity=100-inventoryQuantity;
    if(inventoryQuantity>0&&!addItem(id,inventoryQuantity,meta,false))throw new Error("Fusion test inventory could not stock "+id);
    if(warehouseQuantity>0){
     const deposited=depositWarehousePayload(S,fusionWarehouseID,{id,qty:warehouseQuantity,meta},{buildingType:"warehouse"});
     if(!deposited.ok)throw new Error("Fusion test warehouse could not stock "+id);
     if(!recordCustody(id,warehouseQuantity,"SYSTEM","WAREHOUSE:"+fusionWarehouseID,"E2E_FUSION_FIXTURE",meta,meta.sourceStackIDs))throw new Error("Fusion fixture custody transfer failed for "+id);
    }
   }
   S.buildings.push(
    {uid:"test-transformer",type:"catalog_transformer",x:16,y:10,dir:1,progress:0,condition:100,status:"IDLE"},
    {uid:"test-backup-battery",type:"catalog_large_energy_battery",x:17,y:10,dir:1,progress:0,condition:100,storedEnergyKJ:100000,status:"IDLE"},
    {uid:"test-fusion",type:"fusion",x:20,y:10,dir:1,progress:0,condition:100,temp:25,pressure:0,pressureSensorOffset:0,temperatureSensorOffset:0,status:"IDLE"},
    {uid:"test-cooling",type:"cooling",x:21,y:10,dir:1,progress:0,condition:100,status:"IDLE"},
    {uid:"test-control-computer",type:"catalog_control_computer",x:20,y:11,dir:1,progress:0,condition:100,status:"IDLE"}
   );
   S.fusionJob=null;S.fusionDone=false;S.fusionDiagnostics=null;S.paused=false;S.victory=false;
   selectedBuild=null;selectedBuilding="test-fusion";markSceneDirty();changePanel("factory");renderMachineDetails();renderHud();drawWorld();
   const power=currentPower(),readiness=getFusionReadiness();
   return {power,readiness,items:VARIANTS.length,stock:Object.fromEntries(VARIANTS.map(id=>[id,itemCount(id)])),warehouseStock:Object.fromEntries(VARIANTS.map(id=>[id,warehouseItemCount(S,"test-fusion-warehouse",id)])),inventoryValid:validateRuntimeState(S).valid,warehouseValid:validateWarehouseStorage(S).valid,custodyValid:validateCustodyLedger(S.runtime).valid};
  },
  fusionStatus(){
   return {job:S.fusionJob?structuredClone(S.fusionJob):null,stock:Object.fromEntries(VARIANTS.map(id=>[id,itemCount(id)])),warehouseStock:Object.fromEntries(VARIANTS.map(id=>[id,warehouseTotals(S)[id]||0])),available:Object.fromEntries(VARIANTS.map(id=>[id,availableItemCount(S,id)])),activeReservations:Object.keys(S.runtime.reservations||{}).length,warehouseValid:validateWarehouseStorage(S).valid,custodyValid:validateCustodyLedger(S.runtime).valid,ownershipValid:reconcileWorldOwnership(S).valid,valid:validateRuntimeState(S).valid};
  },
  attemptSpendFusionInput(){return takeItem(VARIANTS[0],1)},
  reservationGuardTest(){
   S=freshState();S.inventory={};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);
   addItem("doronium_normal",3,{quality:96,purity:95,synthetic:false},false);
   addItem("quartz",2,{quality:96,purity:95,synthetic:false},false);
   addItem("water",8,{quality:96,purity:100,synthetic:false},false);
   addItem("doriMeat",2,{quality:96,purity:95,synthetic:false},false);
   addItem("doronium_blue",100,{quality:96,purity:95,synthetic:false},false);
   addItem("wood",2,{quality:96,purity:95,synthetic:false},false);
   addItem("ironPlate",1,{quality:96,purity:95,synthetic:false},false);
   const held=reserveItemBatch(S,{doronium_normal:3,quartz:2,water:8,doriMeat:2,doronium_blue:100,wood:2,ironPlate:1},"reservation-guard-e2e");
   if(!held)throw new Error("Unable to prepare reservation-guard scenario");
   syncLegacyInventory(S);renderInventory();
   const machine={uid:"test-variant-machine",type:"variantLab",variant:"doronium_blue",input:{},inputMeta:{}};
   supplyMachine(machine);
   $("sell-resource").value="doronium_blue";$("sell-amount").value="100";
   const moneyBefore=S.money,soldBefore=S.stats.sold;sellItems();
   const moneyAfterSale=S.money,soldAfterSale=S.stats.sold;
   S.player.layer="surface";S.activeTool="pickaxe";
   const treeSite=INDUSTRIAL_OUTDOOR_SITES.meatTree;
   const tree={type:"meatTree",amount:1,cooldown:0,seed:123,meatDrops:[],meatDropCounter:0,nextMeatDropAt:S.seconds+MEAT_TREE_DROP_INTERVAL_SECONDS};S.nodes[surfaceKey(treeSite.x,treeSite.z)]=tree;invalidateMeatTreeIndex(S.nodes);
   S.seconds=tree.nextMeatDropAt;advanceMeatTreeProductionInGame(S.seconds);
   const farm={uid:"test-dori-farm",type:"doriFarm",x:treeSite.x,y:treeSite.z,progress:0,condition:100,status:"IDLE",output:null};S.buildings.push(farm);const pendingFarm=[];tickBuilding(farm,1,{ratio:1},[],pendingFarm);commitPendingOutputCompletions(resolvePendingOutputQuality(pendingFarm));
   S.nodes={};S.money=10000;S.research.push("logistics");
    const expansion=purchaseIndustrialPlot(S.industrial,2,2,0,S.money);
    if(!expansion.ok)throw new Error("Unable to purchase reserved-material test plot");
    S.industrial=expansion.state;S.money=expansion.money;
    const constructionPosition={x:54,y:38};
    const moneyBeforeBuild=S.money,buildingsBefore=S.buildings.length;
    const reservedMaterialBuild=placeBuilding("beltAdaptive",constructionPosition.x,constructionPosition.y);
    const construction={attempted:!!constructionPosition,placed:reservedMaterialBuild,moneyBefore:moneyBeforeBuild,moneyAfter:S.money,buildingsBefore,buildingsAfter:S.buildings.length};
   const reservationResults={
    machineInput:{...machine.input},moneyBefore,moneyAfter:moneyAfterSale,soldBefore,soldAfter:soldAfterSale,
    tree:{cooldown:tree.cooldown,meat:itemCount("doriMeat"),drops:tree.meatDrops.length},
    farm:{status:farm.status,progress:farm.progress,output:farm.output?.id||null,meat:itemCount("doriMeat")},
    stock:{water:itemCount("water"),doriMeat:itemCount("doriMeat"),blue:itemCount("doronium_blue")},
    available:{water:availableItemCount(S,"water"),doriMeat:availableItemCount(S,"doriMeat"),blue:availableItemCount(S,"doronium_blue")},
    runtimeValid:validateRuntimeState(S).valid
   };
   S=freshState();S.inventory={};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);
   addItem("coal",1,{quality:96,purity:95,synthetic:false},false);
   const coalReservation=reserveItemStacks(S,"coal",1,"reservation-guard-e2e");
   if(!coalReservation)throw new Error("Unable to reserve coal generator test input");
   syncLegacyInventory(S);
   S.buildings=[{uid:"test-reserved-coalgen",type:"coalgen",x:12,y:12,dir:1,progress:0,condition:100,fuelTimer:0,status:"IDLE"}];
   S.paused=false;S.victory=false;tick(STEP);
   const coalGenerator={fuelTimer:S.buildings[0].fuelTimer,status:S.buildings[0].status,power:currentPower().gen,stock:itemCount("coal"),available:availableItemCount(S,"coal"),runtimeValid:validateRuntimeState(S).valid};
   return {construction,coalGenerator,...reservationResults};
  },
  researchAndFacilityPopupTest(){
   const previous=structuredClone(S),previousPanel=activePanel,previousSelectedBuilding=selectedBuilding,previousPanelOpen=controlPanelOpen;
   try{
    S=freshState();S.inventory={};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);
    S.money=10000;S.buildings=[{uid:"test-research-lab",type:"lab",dir:1,condition:100,status:"IDLE",progress:0,input:{},inputMeta:{}}];
    addItem("wood",2,{quality:90,purity:90,synthetic:false},false);
    addItem("stone",5,{quality:90,purity:90,synthetic:false},false);
    S.activeResearch="survey";S.researchProgress=13;
    controlPanelOpen=true;$("control-column")?.classList.add("panel-open");$("game-menu-toggle")?.classList.add("active");
    changePanel("research");renderResearch();
    const researchText=$("research-tree").innerText;
    openBuildingManagement(S.buildings[0]);
    const popupText=$("modal-card").innerText;
    const result={
     researchText,popupText,
     countdown: $("research-countdown")?.textContent||"",
     popupCountdown:$("building-research-countdown")?.textContent||"",
     popupVisible:$("modal-overlay").classList.contains("show"),
     requirementsIncludeNames:researchText.includes("소나무")&&researchText.includes("석재"),
     shortageVisible:researchText.includes("부족 3개")
    };
    closeModal();return result;
   }finally{S=previous;selectedBuilding=previousSelectedBuilding;closeModal();controlPanelOpen=previousPanelOpen;$("control-column")?.classList.toggle("panel-open",previousPanelOpen);$("game-menu-toggle")?.classList.toggle("active",previousPanelOpen);changePanel(previousPanel);renderAll()}
  },
  syntheticReservationIsolationTest(){
   S=freshState();S.inventory={};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);
   addItem("doriMeat",10,{quality:98,purity:98,synthetic:true},false);
   const locked=reserveItemStacks(S,"doriMeat",10,"other-synthetic-process");
   if(!locked)throw new Error("Unable to reserve synthetic Dori Meat for isolation test");
   addItem("doriMeat",10,{quality:96,purity:95,synthetic:false},false);
   syncLegacyInventory(S);
   const aggregate={...S.meta.doriMeat};
   const b={uid:"test-reactor-isolation",type:"reactor",x:10,y:10,dir:1,progress:0,condition:100,input:{},inputMeta:{},output:null,activeMeta:null,temp:25,pressure:0,status:"IDLE"};
   tickMachine(b,STEP,1);
   return {
    aggregate,status:b.status,errorCode:b.errorCode||null,
    activeMeta:b.activeMeta?{...b.activeMeta}:null,
    total:itemCount("doriMeat"),available:availableItemCount(S,"doriMeat"),
    reservedStack:S.runtime.reservations[locked]?.allocations?.map(a=>S.runtime.itemStacks.find(stack=>stack.runtimeID===a.stackID)?.synthetic),
    runtimeValid:validateRuntimeState(S).valid
   };
  },
  reservationMetadataTest(){
   S=freshState();S.inventory={};S.meta={};S.runtime=createRuntimeState();ensureItemStacks(S);
   addItem("doronium_normal",3,{quality:99,purity:99,synthetic:false},false);
   const held=reserveItemStacks(S,"doronium_normal",3,"high-grade-locked-stack");
   if(!held)throw new Error("Unable to reserve high-grade metadata test stack");
   addItem("doronium_normal",3,{quality:70,purity:75,synthetic:false},false);
   addItem("quartz",2,{quality:90,purity:90,synthetic:false},false);
   addItem("coldCrystal",2,{quality:90,purity:90,synthetic:false},false);
   addItem("water",8,{quality:90,purity:100,synthetic:false},false);
   syncLegacyInventory(S);
   const aggregateMeta={...S.meta.doronium_normal};
   const machine={uid:"test-metadata-machine",type:"variantLab",variant:"doronium_blue",input:{},inputMeta:{}};
   supplyMachine(machine);
   return {
    aggregateMeta,
    suppliedMeta:{...machine.inputMeta.doronium_normal},
    reservedStack: S.runtime.reservations[held]?.allocations?.map(a=>({...a,stack:S.runtime.itemStacks.find(s=>s.runtimeID===a.stackID)?{...S.runtime.itemStacks.find(s=>s.runtimeID===a.stackID)}:null})),
    stock:itemCount("doronium_normal"),
    available:availableItemCount(S,"doronium_normal"),
    machineInput:{...machine.input},
    runtimeValid:validateRuntimeState(S).valid
   };
  },
  removeFusionMachineForRecoveryTest(){
   S.buildings=S.buildings.filter(b=>b.type!=="fusion");markSceneDirty();updateFusion(STEP);return {status:window.__doroniumFactoryTest.fusionStatus(),toast:document.querySelector("#toast-stack")?.textContent||""};
  },
  researchSampleEfficiencyTest(){
   const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
   const previousSelected=selectedBuilding,previousBuild=selectedBuild,previousPanel=activePanel;
   try{
    S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);S.paused=false;S.victory=false;
    S.money=10000;S.research=["variant"];
    S.skills=unlockSkill(createSkillState(),"SAMPLE_EFFICIENCY").state;
    S.buildings=[{uid:"E2E-RESEARCH-LAB",type:"lab",x:50,y:50,condition:100,dir:0}];
    const circuitAdded=addItem("circuit",20),plateAdded=addItem("ironPlate",25);
    if(!circuitAdded||!plateAdded)throw new Error("Could not seed ResearchData sample fixtures");
    const requirements=calculateResearchSampleRequirements({circuit:20,ironPlate:25},S.skills,{sampleReductionAllowed:true});
    startResearch("automation");
    return {
     started:S.activeResearch==="automation",
     requirements,
     circuitRemaining:itemCount("circuit"),
     ironPlateRemaining:itemCount("ironPlate"),
     moneySpent:10000-S.money,
     skillMultiplier:calculateSkillBonuses(S.skills).allowedResearchSampleMultiplier,
     activeResearch:S.activeResearch,
     custodyValid:validateCustodyLedger(S.runtime).valid
    };
   }finally{
    S=previous;playerMotion=previousMotion;selectedBuilding=previousSelected;selectedBuild=previousBuild;changePanel(previousPanel);
    markSceneDirty();renderAll();
   }
  },
  async rapierCargoStackingTest(){
   const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
   const previousSelected=selectedBuilding,previousBuild=selectedBuild,previousPanel=activePanel;
   try{
    S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);S.paused=false;S.victory=false;
    // A fixed factory collider is enough to exercise the same Rapier environment
    // builder used by real machine footprints without rendering a test-only mesh.
    S.buildings=[{uid:"E2E-RAPIER-WALL",type:"e2e-collision-wall",x:82,y:72,floor:0}];
    const lowerCreated=createCargoCrate(S.runtime,{id:"ironPlate",qty:1,meta:{quality:98,purity:97,synthetic:false}},{x:81*32,y:11,z:67*32},{mass:8,halfX:11,halfY:11,halfZ:11,restitution:.02});
    const upperCreated=createCargoCrate(S.runtime,{id:"ironPlate",qty:1,meta:{quality:96,purity:95,synthetic:false}},{x:81*32,y:48,z:67*32},{mass:8,halfX:11,halfY:11,halfZ:11,restitution:.02});
    const wallCrate=createCargoCrate(S.runtime,{id:"ironPlate",qty:1,meta:{quality:94,purity:93,synthetic:false}},{x:80*32,y:20,z:72*32},{mass:8,halfX:11,halfY:11,halfZ:11,restitution:.02,vx:30});
    if(!lowerCreated.ok||!upperCreated.ok||!wallCrate.ok)throw new Error("Could not create the Rapier contact fixtures");
    const engine=await ensureRapierCargoEngine();
    if(!engine)return {ready:false,backend:cargoPhysicsStatus().backend,error:cargoPhysicsStatus().error||"Rapier initialization failed"};
    engine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
    const environment=cargoPhysicsEnvironment();
    for(let index=0;index<240;index++)engine.advance(S.runtime,1/60,environment);
    const bodies=S.runtime.physics.bodies,lower=bodies.find(row=>row.id===lowerCreated.body.id),upper=bodies.find(row=>row.id===upperCreated.body.id),wallBody=bodies.find(row=>row.id===wallCrate.body.id);
    const separation=upper&&lower?upper.y-lower.y:0,wallCentreX=82*32;
    const valid=validateCargoPhysicsState(S.runtime);
    return {
     ready:true,backend:engine.backend,version:engine.version,lowerY:lower?.y??null,upperY:upper?.y??null,separation,
     lowerVelocityY:lower?.vy??null,upperVelocityY:upper?.vy??null,
     stacked:!!lower&&!!upper&&lower.y>=10.4&&separation>=20&&separation<=24.5,
     settled:!!lower&&!!upper&&Math.abs(lower.vy)<1&&Math.abs(upper.vy)<1,
     wallCrateX:wallBody?.x??null,wallCentreX,
     wallBlocked:!!wallBody&&wallBody.x<wallCentreX-17,
     valid:valid.valid,errors:valid.errors
    };
   }finally{
    S=previous;playerMotion=previousMotion;selectedBuilding=previousSelected;selectedBuild=previousBuild;changePanel(previousPanel);
    if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
    markSceneDirty();renderAll();
   }
  },
  legacyBlueprintSaveDefaultsTest(){
   const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
   const legacy=freshState();delete legacy.pallets;delete legacy.blueprints;delete legacy.selectedBlueprintID;
   try{
    hydrateState(legacy);
    return {
     palletsInitialized:Array.isArray(S.pallets)&&S.pallets.length===0,
     blueprintsInitialized:Array.isArray(S.blueprints)&&S.blueprints.length===0,
     selectedBlueprintReset:S.selectedBlueprintID===null
    };
   }finally{
    S=previous;playerMotion=previousMotion;markSceneDirty();renderAll();drawWorld();
   }
  },
  blueprintFlowSetupTest(){
   const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
   const previousSelected=selectedBuilding,previousBuild=selectedBuild,previousPanel=activePanel;
   try{
    S=freshState();S.runtime=createRuntimeState();S.inventory={};S.meta={};ensureItemStacks(S);S.paused=false;S.victory=false;
    S.buildings=[];S.blueprints=[];S.selectedBlueprintID=null;S.research=["logistics"];S.money=10000;activeCategory="all";
    const pointA=unlockSkill(createSkillState(),"CONVEYOR_PLANNER");
    if(!pointA.ok)throw new Error("Could not unlock conveyor planning fixture");
    let skills=awardSkillPoints(pointA.state,"E2E_BLUEPRINT_POINT_2").state;
    const pointB=unlockSkill(skills,"BUFFER_ENGINEER");
    if(!pointB.ok)throw new Error("Could not unlock buffer engineering fixture");
    skills=awardSkillPoints(pointB.state,"E2E_BLUEPRINT_POINT_3").state;
    const pointC=unlockSkill(skills,"BLUEPRINT_TECHNICIAN");
    if(!pointC.ok)throw new Error("Could not unlock Blueprint Technician fixture");
    S.skills=pointC.state;
    if(!addItem("wood",100,{},false)||!addItem("ironPlate",10,{},false))throw new Error("Could not seed blueprint build materials");
    const reserved=new Set();
    const findAdjacentPair=()=>{
     for(let z=76;z<84;z++)for(let x=44;x<91;x++){
      const a=x+","+z,b=(x+1)+","+z;
      if(reserved.has(a)||reserved.has(b)||tileNode(x,z)||tileNode(x+1,z)||buildingAt(x,z)||buildingAt(x+1,z))continue;
      if(canBuildOnIndustrialPlot(S.industrial,x,z,0)&&canBuildOnIndustrialPlot(S.industrial,x+1,z,0))return {x,y:z};
     }
     return null;
    };
    const source=findAdjacentPair();
    if(!source)throw new Error("No adjacent starter plot cells are available for blueprint source");
    if(!placeBuilding("pallet",source.x,source.y)||!placeBuilding("pallet",source.x+1,source.y))throw new Error("Could not build source pallet pair");
    const sourceBuildings=S.buildings.filter(row=>row.type==="pallet");
    sourceBuildings[0].dir=2;sourceBuildings[0].autoFeed=false;
    sourceBuildings[1].dir=3;sourceBuildings[1].autoFeed=true;
    reserved.add(source.x+","+source.y);reserved.add((source.x+1)+","+source.y);
    const destination=findAdjacentPair();
    if(!destination)throw new Error("No separate starter plot cells are available for blueprint placement");
    S.player={...S.player,x:destination.x-2,y:destination.y-2,layer:"surface",floor:0};
    playerMotion={...playerMotion,x:destination.x-2,z:destination.y-2,y:0,path:[],moving:false};
    selectedBuild=null;selectedBuilding=null;
    renderBlueprintManager();
    return {
     ready:true,sourceCount:sourceBuildings.length,sourceX:source.x,sourceY:source.y,
     destinationX:destination.x,destinationY:destination.y,
     sourceWood:itemCount("wood"),sourceIronPlate:itemCount("ironPlate"),
     technicianUnlocked:hasBlueprintTechnician(),
     expectedMoneyBeforeBlueprint:S.money,
     blueprintId:"BP-"+String(S.tick)+"-1"
    };
   }catch(error){
    S=previous;playerMotion=previousMotion;selectedBuilding=previousSelected;selectedBuild=previousBuild;changePanel(previousPanel);
    markSceneDirty();renderAll();return {ready:false,error:String(error?.message||error)};
   }
  },
  blueprintFlowResultTest(expectedID){
   const selectedID=typeof expectedID==="string"&&expectedID?expectedID:S.selectedBlueprintID;
   const blueprint=S.blueprints?.find(row=>row.id===selectedID);
   const placed=S.buildings.filter(row=>row.type==="pallet");
   const positions=placed.map(row=>({x:row.x,y:row.y,dir:row.dir,autoFeed:row.autoFeed}));
   const validation=blueprint?validateFactoryBlueprint(blueprint):{valid:false,errors:["BLUEPRINT_NOT_FOUND"]};
   const destinationOrigin=positions.slice(2).sort((a,b)=>a.x-b.x);
   return {
    blueprintSaved:!!blueprint,blueprintValid:validation.valid,
    blueprintCount:S.blueprints?.length||0,blueprintBuildingCount:blueprint?.buildingCount||0,
    blueprintWidth:blueprint?.width||0,blueprintHeight:blueprint?.height||0,
    blueprintRelativeDirections:blueprint?.entries?.map(row=>row.settings?.dir)||[],
    buildingCount:placed.length,positions,
    destinationPositions:destinationOrigin.map(row=>[row.x,row.y]),
    settingsPreserved:destinationOrigin.length===2&&destinationOrigin[0].dir===2&&destinationOrigin[0].autoFeed===false&&destinationOrigin[1].dir===3&&destinationOrigin[1].autoFeed===true,
    woodRemaining:itemCount("wood"),ironPlateRemaining:itemCount("ironPlate"),
    moneyRemaining:S.money,
    custodyValid:validateCustodyLedger(S.runtime).valid,
    ownershipValid:validateOwnershipSnapshot(snapshotOwnershipByDomain(S)).valid,
    selectedBlueprintID:S.selectedBlueprintID
   };
  },
  palletCargoFlowTest(){
   const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]};
   const previousSelected=selectedBuilding,previousBuild=selectedBuild,previousPanel=activePanel;
   try{
    S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);S.paused=false;S.victory=false;S.buildings=[];
    S.pallets=[];
    playerMotion={...playerMotion,x:57,z:80,y:0,velocityY:0,grounded:true,yaw:0,pitch:-.12,path:[],moving:false,facing:0,onArrive:null};
    S.player={...S.player,x:57,y:80,layer:"surface",viewMode:"first",yaw:0,pitch:-.12};
    const pallet={uid:"E2E-PALLET-1",type:"pallet",x:56,y:80,dir:0,floor:0,condition:100,status:"IDLE"};
    S.buildings=[pallet];markSceneDirty();
    const created=createCargoCrate(S.runtime,{
     id:"ironPlate",qty:5,meta:{quality:97,purity:96,synthetic:false,packaging:{stage:2,barcode:"E2E-PALLET-PACK-02"},sourceStackIDs:["E2E-PALLET-SOURCE"]}
    },{x:57*32,y:15,z:80*32});
    if(!created.ok)throw new Error("Pallet fixture cargo crate could not be created");
    const picked=pickUpCargoCrate(created.body.id);
    const loaded=picked&&interactWithPallet(pallet);
    const palletRecord=S.pallets.find(row=>row.buildingID===pallet.uid);
    const loadedStack=palletRecord?.stacks?.[0]||null;
    const loadedStackCount=palletRecord?.stacks?.length||0;
    const afterLoad=validateOwnershipSnapshot(snapshotOwnershipByDomain(S));
    const unloaded=interactWithPallet(pallet);
    const remainingPallet=ensurePalletRecord(S,pallet);
    const cargo=ensureCargoPhysicsState(S.runtime).bodies.find(row=>row.itemID==="ironPlate");
    const custody=validateCustodyLedger(S.runtime);
    const ownership=validateOwnershipSnapshot(snapshotOwnershipByDomain(S));
    return {
     picked,loaded,loadedCount:loadedStackCount,
     loadedQuantity:loadedStack?.quantity||0,loadedStage:loadedStack?.packageStage??loadedStack?.packaging?.stage??null,
     afterLoadValid:afterLoad.valid,unloaded,
     remainingPalletStacks:remainingPallet.stacks.length,
     cargoRestored:!!cargo,cargoQuantity:cargo?.quantity||0,
     cargoQuality:cargo?.payload?.meta?.quality??null,
     cargoPurity:cargo?.payload?.meta?.purity??null,
     cargoPackageStage:cargo?.payload?.meta?.packaging?.stage??null,
     custodyValid:custody.valid,ownershipValid:ownership.valid,
     palletOwnerQuantity:ownership.quantityByDomainAndItem?.PALLET?.ironPlate||0,
     groundDropQuantity:ownership.quantityByDomainAndItem?.GROUND_DROP?.ironPlate||0
    };
   }finally{
    S=previous;playerMotion=previousMotion;selectedBuilding=previousSelected;selectedBuild=previousBuild;changePanel(previousPanel);
    if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
    markSceneDirty();renderAll();drawWorld();
   }
  },
  async cargoCrateFlowTest(){
   const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]},previousSelected=selectedBuilding,previousBuild=selectedBuild,previousPanel=activePanel;
   try{
    S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);S.paused=false;S.victory=false;
    S.inventory={};S.meta={};S.buildings=[];
    playerMotion={...playerMotion,x:57,z:80,y:0,velocityY:0,grounded:true,yaw:0,pitch:-.12,path:[],moving:false,facing:0,onArrive:null};
    S.player={...S.player,x:57,y:80,layer:"surface",viewMode:"first",yaw:0,pitch:-.12};
    const outputMachine={uid:"E2E-CARGO-OUTPUT",type:"smelter",x:56,y:80,dir:1,condition:100,progress:0,input:{},inputMeta:{},output:{id:"ironPlate",qty:3,meta:{quality:96,purity:95,synthetic:false}},status:"OUTPUT_READY"};
    const storage={uid:"E2E-CARGO-STORAGE",type:"storage",x:57,y:79,dir:1,input:{},status:"IDLE"};
    S.buildings=[outputMachine,storage];markSceneDirty();renderAll();
    const created=await createCargoFromBuildingOutput(outputMachine);
    const physics=ensureCargoPhysicsState(S.runtime),body=physics.bodies[0];
    if(!created||!body)throw new Error("Physical crate could not be created from the machine output buffer");
    drawWorld();
    const rendered=world3d.inspect();
    const picked=pickUpCargoCrate(body.id);
    if(!picked)throw new Error("The player could not pick up the physical cargo crate");
    const rotated=rotateCargoCrate(S.runtime,body.id,Math.PI/2);
    updateCarriedCargoAnchor();
    const held=validateCargoPhysicsState(S.runtime);
    const dropped=releaseCarriedCargo(0);
    const droppedBody=ensureCargoPhysicsState(S.runtime).bodies.find(row=>row.id===body.id);
    const droppedState=!!droppedBody&&!droppedBody.carried&&!ensureCargoPhysicsState(S.runtime).carriedBodyId;
    const repicked=pickUpCargoCrate(body.id);
    const thrown=releaseCarriedCargo(1100);
    const thrownBody=ensureCargoPhysicsState(S.runtime).bodies.find(row=>row.id===body.id);
    const throwSpeed=thrownBody?Math.hypot(thrownBody.vx,thrownBody.vy,thrownBody.vz):0;
    advanceCargoPhysics(.1);
    const recovered=pickUpCargoCrate(body.id);
    playerMotion.x=57;playerMotion.z=80;S.player.x=57;S.player.y=80;
    updateCarriedCargoAnchor();
    const inserted=insertCarriedCargoIntoBuilding(storage);
    const warehouseBeforeWithdrawal=warehouseItemCount(S,String(storage.uid),"ironPlate");
    const withdrawn=withdrawWarehouseToInventory(String(storage.uid),"ironPlate",2,true);
    const after=ensureCargoPhysicsState(S.runtime);
    const cargoValidation=validateCargoPhysicsState(S.runtime);
    const custodyValidation=validateCustodyLedger(S.runtime);
    const ownershipValidation=validateOwnershipSnapshot(snapshotOwnershipByDomain(S));
    const transferEvents=S.runtime.custodyLedger.events;
    const warehouseWithdrawalRecorded=transferEvents.some(event=>event.itemID==="ironPlate"&&event.quantity===2&&event.fromOwner==="WAREHOUSE:"+String(storage.uid)&&event.toOwner==="INVENTORY"&&event.reason==="WAREHOUSE_WITHDRAWAL");
    return {
     created,crateID:body.id,renderedCount:rendered.cargoCrateCount,renderedIDs:rendered.cargoCrateIDs,
     picked,rotated,heldValid:held.valid,dropped,droppedState,repicked,thrown,throwSpeed,recovered,
     inserted,warehouseBeforeWithdrawal,withdrawn:!!withdrawn,warehouseWithdrawalRecorded,
     remainingBodies:after.bodies.length,carriedBodyId:after.carriedBodyId,
     inventoryIronPlate:itemCount("ironPlate"),warehouseIronPlate:warehouseItemCount(S,String(storage.uid),"ironPlate"),warehouseUsed:warehouseUsedCapacity(S.warehouseStorage?.warehouses?.[String(storage.uid)]),
     quality:(S.warehouseStorage?.warehouses?.[String(storage.uid)]?.stacks||[]).find(row=>row.itemID==="ironPlate")?.quality??0,
     purity:(S.warehouseStorage?.warehouses?.[String(storage.uid)]?.stacks||[]).find(row=>row.itemID==="ironPlate")?.purity??0,
     cargoValid:cargoValidation.valid,custodyValid:custodyValidation.valid,ownershipValid:ownershipValidation.valid,
     ownershipDomains:ownershipValidation.domainCounts,ownershipQuantities:ownershipValidation.quantityByDomainAndItem,physicsBackend:cargoPhysicsStatus().backend,physicsStatus:cargoPhysicsStatus()
    };
   }finally{
    S=previous;playerMotion=previousMotion;selectedBuilding=previousSelected;selectedBuild=previousBuild;changePanel(previousPanel);markSceneDirty();renderAll();
   }
  },
  async physicalSalesFlowTest(){
   const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]},previousSelected=selectedBuilding,previousBuild=selectedBuild,previousPanel=activePanel;
   try{
    S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);S.inventory={};S.meta={};S.money=10000;S.paused=false;S.victory=false;
    S.player={...S.player,x:57,y:80,layer:"surface",viewMode:"first",yaw:0,pitch:-.12};
    playerMotion={...playerMotion,x:57,z:80,y:0,velocityY:0,grounded:true,yaw:0,pitch:-.12,path:[],moving:false,facing:0,onArrive:null};
    await ensureRapierCargoEngine();
    if(!addItem("wood",5,{quality:94,purity:96,synthetic:false},false,"E2E_PHYSICAL_SALES_FIXTURE"))throw new Error("Could not seed raw sale stock");
    const rawUnitPrice=RESOURCE.wood.price,rawMoneyBefore=S.money;
    if(!await createCargoFromInventory("wood",3))throw new Error("Inventory could not be packed into a physical crate");
    let body=ensureCargoPhysicsState(S.runtime).bodies[0];
    const rawCrateID=body.id;body.x=INDUSTRIAL_OUTDOOR_SITES.salesShop.x*32;body.y=11;body.z=INDUSTRIAL_OUTDOOR_SITES.salesShop.z*32+34;body.vx=body.vy=body.vz=0;
    processAutomaticSalesIntakes();
    const rawSold=!ensureCargoPhysicsState(S.runtime).bodies.some(row=>row.id===rawCrateID);
    const rawRevenue=S.money-rawMoneyBefore;
    if(!addItem("wood",1,{quality:94,purity:96,synthetic:false},false,"E2E_CARRIED_DEPOSIT_FIXTURE"))throw new Error("Could not seed carried-deposit fixture");
    if(!await createCargoFromInventory("wood",1))throw new Error("Could not create carried-deposit fixture crate");
    body=ensureCargoPhysicsState(S.runtime).bodies.find(row=>!row.carried);
    const carriedDepositID=body.id;
    if(!pickUpCargoCrate(carriedDepositID))throw new Error("Could not pick up carried-deposit fixture");
    const salesIntake=physicalSalesStationPosition("salesShop");
    playerMotion.x=salesIntake.x/32;playerMotion.z=salesIntake.z/32+1;playerMotion.yaw=0;
    S.player.x=Math.round(playerMotion.x);S.player.y=Math.round(playerMotion.z);
    const carriedDepositMoneyBefore=S.money;
    const carriedDepositPlaced=sellCarriedCargoAtStation("salesShop");
    const bodyAfterPlacement=ensureCargoPhysicsState(S.runtime).bodies.find(row=>row.id===carriedDepositID);
    const carriedDepositNotSoldImmediately=!!bodyAfterPlacement&&!bodyAfterPlacement.carried&&S.money===carriedDepositMoneyBefore;
    const carriedDepositDropHeight=Number(bodyAfterPlacement?.y)||0;
    for(let step=0;step<180&&ensureCargoPhysicsState(S.runtime).bodies.some(row=>row.id===carriedDepositID);step++){
     rapierCargoEngine.advance(S.runtime,1/60,cargoPhysicsEnvironment());
     processAutomaticSalesIntakes();
    }
    const carriedDepositSold=!ensureCargoPhysicsState(S.runtime).bodies.some(row=>row.id===carriedDepositID);
    const finalDepositBody=ensureCargoPhysicsState(S.runtime).bodies.find(row=>row.id===carriedDepositID)||null;
    const carriedDepositFinalState=finalDepositBody?{x:finalDepositBody.x,y:finalDepositBody.y,z:finalDepositBody.z,vy:finalDepositBody.vy,carried:!!finalDepositBody.carried}:null;
    const carriedDepositRevenue=S.money-carriedDepositMoneyBefore;
    const packageID=Object.keys(CATALOG_ITEMS).find(id=>id.startsWith("pack1_"));
    if(!packageID)throw new Error("Catalog has no first-stage packaged product for the physical harbor fixture");
    if(!addItem(packageID,2,{quality:98,purity:97,synthetic:false,packaging:{stage:1}},false,"E2E_PHYSICAL_HARBOR_FIXTURE"))throw new Error("Could not seed packaged harbor stock");
    const harborMoneyBefore=S.money;
    if(!await createCargoFromInventory(packageID,2))throw new Error("Packaged inventory could not be packed into a physical crate");
    body=ensureCargoPhysicsState(S.runtime).bodies.find(row=>!row.carried);
    const harborCrateID=body.id;body.x=INDUSTRIAL_OUTDOOR_SITES.harbor.x*32;body.y=11;body.z=INDUSTRIAL_OUTDOOR_SITES.harbor.z*32+34;body.vx=body.vy=body.vz=0;
    processAutomaticSalesIntakes();
    const harborSold=!ensureCargoPhysicsState(S.runtime).bodies.some(row=>row.id===harborCrateID);
    const harborRevenue=S.money-harborMoneyBefore;
    if(!addItem("wood",1,{quality:90,purity:90,synthetic:false},false,"E2E_WRONG_STATION_FIXTURE"))throw new Error("Could not seed wrong-station fixture");
    if(!await createCargoFromInventory("wood",1))throw new Error("Could not create wrong-station fixture crate");
    body=ensureCargoPhysicsState(S.runtime).bodies.find(row=>!row.carried);
    const rejectedCrateID=body.id;body.x=INDUSTRIAL_OUTDOOR_SITES.harbor.x*32;body.y=11;body.z=INDUSTRIAL_OUTDOOR_SITES.harbor.z*32+34;body.vx=body.vy=body.vz=0;
    const wrongStationMoneyBefore=S.money;processAutomaticSalesIntakes();
    const wrongStationPreserved=ensureCargoPhysicsState(S.runtime).bodies.some(row=>row.id===rejectedCrateID);
    const custody=validateCustodyLedger(S.runtime),ownership=validateOwnershipSnapshot(snapshotOwnershipByDomain(S));
    return {
     rawSold,rawRevenue,expectedRawRevenue:rawUnitPrice*3,
     carriedDepositPlaced,carriedDepositNotSoldImmediately,carriedDepositDropHeight,carriedDepositFinalState,
     carriedDepositSold,carriedDepositRevenue,expectedCarriedDepositRevenue:rawUnitPrice,
     harborSold,harborRevenue,expectedHarborRevenue:Math.floor(Number(CATALOG_ITEMS[packageID].price)*2),
     wrongStationPreserved,wrongStationMoneyUnchanged:S.money===wrongStationMoneyBefore,
     receipts:S.runtime.physicalSalesLedger?.receipts?.length||0,
     receiptStations:(S.runtime.physicalSalesLedger?.receipts||[]).map(row=>row.station),
     custodyValid:custody.valid,ownershipValid:ownership.valid,
     rawInventory:itemCount("wood"),packagedInventory:itemCount(packageID),
     remainingCargo:ensureCargoPhysicsState(S.runtime).bodies.length
    };
   }finally{
    S=previous;playerMotion=previousMotion;selectedBuilding=previousSelected;selectedBuild=previousBuild;changePanel(previousPanel);
    if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
    markSceneDirty();renderAll();
   }
  },
  async prepareCargoTouchControlsTest(){
   gameSessionStarted=true;
   S=freshState();S.runtime=createRuntimeState();ensureItemStacks(S);S.paused=false;S.victory=false;
   S.inventory={};S.meta={};S.buildings=[];
   S.player={...S.player,x:57,y:80,layer:"surface",viewMode:"first",yaw:0,pitch:-.12};
   playerMotion={...playerMotion,x:57,z:80,y:0,velocityY:0,grounded:true,yaw:0,pitch:-.12,path:[],moving:false,facing:0,onArrive:null};
   await ensureRapierCargoEngine();
   const created=createCargoCrate(S.runtime,{id:"ironPlate",qty:2,meta:{quality:96,purity:95,synthetic:false}},{x:57*32,y:12,z:80*32});
   if(rapierCargoEngine)rapierCargoEngine.synchronizeRuntime(S.runtime,cargoPhysicsEnvironment());
   if(!created.ok)throw new Error("Could not prepare mobile cargo control crate");
   const picked=pickUpCargoCrate(created.body.id);
   setViewMode("first");syncCargoActionControls();drawWorld();
   return {bodyId:created.body.id,picked,visible:!$("cargo-action-controls").hidden,hidden:$("cargo-action-controls").hidden,physicsBackend:cargoPhysicsStatus().backend,physicsStatus:cargoPhysicsStatus()};
  },
  repickCargoTouchControlsTest(){
   const physics=ensureCargoPhysicsState(S.runtime),body=physics.bodies.find(row=>row.id===physics.carriedBodyId)||physics.bodies[0];
   if(!body)return {picked:false};
   body.x=playerMotion.x*32;body.y=12;body.z=playerMotion.z*32;body.vx=body.vy=body.vz=0;
   const picked=pickUpCargoCrate(body.id);syncCargoActionControls();
   return {picked,visible:!$("cargo-action-controls").hidden,bodyId:body.id};
  },
  cargoTouchControlsState(bodyID=null){
   const physics=ensureCargoPhysicsState(S.runtime);
   const body=(bodyID&&physics.bodies.find(row=>row.id===bodyID))||
    physics.bodies.find(row=>row.id===physics.carriedBodyId)||physics.bodies[0]||null;
   return {visible:!$("cargo-action-controls")?.hidden,carriedBodyId:physics.carriedBodyId,bodyID:body?.id||null,carried:!!body?.carried,angleY:body?.angleY??null,velocity:body?{x:body.vx,y:body.vy,z:body.vz}:null};
  },
  warehouseStorageFlowTest(){
   const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]},previousSelected=selectedBuilding;
   try{
    S=freshState();S.runtime=createRuntimeState();S.inventory={};S.meta={};ensureItemStacks(S);ensureWarehouseStorageState(S);S.buildings=[];
    const storage={uid:"E2E-WAREHOUSE-UI",type:"storage",x:57,y:80,dir:1,condition:100,status:"IDLE",storageCapacity:5,input:{}};
    S.buildings=[storage];markSceneDirty();
    const first=acceptFactoryLogisticsItem(storage,{id:"ironPlate",qty:3,meta:{quality:96,purity:95,synthetic:false,sourceStackIDs:["E2E-ORIGIN-STACK"]}},{uid:"E2E-FEED-BELT",type:"belt"});
    const rejected=acceptFactoryLogisticsItem(storage,{id:"ironPlate",qty:3,meta:{quality:90,purity:90,synthetic:false}},{uid:"E2E-SECOND-BELT",type:"belt"});
    selectedBuilding=storage.uid;renderMachineDetails();
    const panelVisible=!!$("machine-details")?.querySelector(".warehouse-stock-panel");
    const rowVisible=!!$("machine-details")?.querySelector('[data-warehouse-withdraw="ironPlate"]');
    $("machine-details")?.querySelector('[data-warehouse-withdraw="ironPlate"]')?.click();
    const manuallyWithdrawn=itemCount("ironPlate")===3&&warehouseItemCount(S,storage.uid,"ironPlate")===0;
    const inventoryStacks=S.runtime.itemStacks.filter(stack=>stack.itemID==="ironPlate");
    const metadataPreserved=inventoryStacks.length===1&&inventoryStacks[0].quality===96&&inventoryStacks[0].purity===95&&inventoryStacks[0].synthetic===false&&inventoryStacks[0].sourceStackIDs.includes("E2E-ORIGIN-STACK");
    const firstStage={first,rejectedReason:storage.lastStorageError||null,used:warehouseUsedCapacity(S.warehouseStorage?.warehouses?.[storage.uid]),panelVisible,rowVisible,manuallyWithdrawn,metadataPreserved};
    S=freshState();S.runtime=createRuntimeState();S.inventory={};S.meta={};ensureItemStacks(S);ensureWarehouseStorageState(S);
    const store={uid:"E2E-WAREHOUSE-SUPPLY",type:"warehouse",x:56,y:80,dir:1,condition:100,status:"IDLE"};
    const smelter={uid:"E2E-WAREHOUSE-SMELTER",type:"smelter",x:57,y:80,dir:1,condition:100,status:"IDLE",input:{},inputMeta:{},output:null,progress:0};
    S.buildings=[store,smelter];const recipe=recipeFor(smelter);
    for(const [id,qty] of Object.entries(recipe.inputs||{})){
     const accepted=acceptFactoryLogisticsItem(store,{id,qty,meta:{quality:94,purity:93,synthetic:false,sourceStackIDs:["SUPPLY-"+id]}},{uid:"E2E-SUPPLY-BELT",type:"belt"});
     if(!accepted)throw new Error("Warehouse could not accept machine input "+id);
    }
    const before=warehouseTotals(S);
    supplyMachine(smelter);
    const supplied=Object.entries(recipe.inputs||{}).every(([id,qty])=>(smelter.input?.[id]||0)===qty);
    const warehouseAfter=warehouseTotals(S);
    const ownership=reconcileWorldOwnership(S);
    const custody=validateCustodyLedger(S.runtime);
    return {firstStage,supply:{recipe:recipe.id||recipe.name,before,supplied,input:{...smelter.input},warehouseAfter,inventory:Object.fromEntries(Object.keys(recipe.inputs||{}).map(id=>[id,itemCount(id)])),ownershipValid:ownership.valid,custodyValid:custody.valid,ownershipDomains:ownership.snapshot.domains.WAREHOUSE_STORAGE.length}};
   }finally{S=previous;playerMotion=previousMotion;selectedBuilding=previousSelected;markSceneDirty();renderAll()}
  },
  custodyAtomicTransferTest(){
   const previous=structuredClone(S),previousMotion={...playerMotion,path:[...(playerMotion.path||[])]},previousSelected=selectedBuilding;
   try{
    S=freshState();S.runtime=createRuntimeState();S.inventory={};S.meta={};ensureItemStacks(S);
    const tamperJournal=()=>{
     S.runtime.custodyLedger.events.push({eventID:"MOVE-999",tick:0,itemID:"wood",quantity:1,fromOwner:"WORLD",toOwner:"",sourceStackIDs:[],reason:"TAMPER"});
     S.runtime.custodyLedger.nextEventID=1;
    };
    tamperJournal();
    const addRejected=addItem("ironOre",2,{quality:95,purity:96,synthetic:false},false,"WORLD");
    const addRejectedCount=itemCount("ironOre"),addRejectedStacks=S.runtime.itemStacks.filter(row=>row.itemID==="ironOre").length;
    S=freshState();S.runtime=createRuntimeState();S.inventory={};S.meta={};ensureItemStacks(S);
    const seeded=addItem("ironOre",5,{quality:94,purity:93,synthetic:false},false,"WORLD");
    const countBeforeTake=itemCount("ironOre");
    tamperJournal();
    const takeRejected=takeItemDetailed("ironOre",3,"MACHINE_INPUT:E2E");
    const countAfterTake=itemCount("ironOre"),stacksAfterTake=S.runtime.itemStacks.filter(row=>row.itemID==="ironOre").reduce((sum,row)=>sum+row.quantity,0);
    S=freshState();S.runtime=createRuntimeState();S.inventory={};S.meta={};ensureItemStacks(S);
    const machine={uid:"E2E-OUTPUT-LOCK",type:"smelter",x:55,y:80,dir:1,condition:100,status:"OUTPUT_READY",output:{id:"ironPlate",qty:4,meta:{quality:97,purity:96,synthetic:false}}};
    S.buildings=[machine];tamperJournal();
    const collected=collectOutput(machine);
    S=freshState();S.runtime=createRuntimeState();S.inventory={};S.meta={};ensureItemStacks(S);ensureWarehouseStorageState(S);
    const supplyStore={uid:"E2E-CUSTODY-STORE",type:"warehouse",x:54,y:80,dir:1,condition:100,status:"IDLE"};
    const supplyMachineBuilding={uid:"E2E-CUSTODY-SMELTER",type:"smelter",x:55,y:80,dir:1,condition:100,status:"IDLE",input:{},inputMeta:{},inputStackIDs:{}};
    S.buildings=[supplyStore,supplyMachineBuilding];
    const supplyRecipe=recipeFor(supplyMachineBuilding);
    for(const[id,qty]of Object.entries(supplyRecipe.inputs||{})){
     depositWarehousePayload(S,supplyStore.uid,{id,qty,meta:{quality:95,purity:94,synthetic:false,sourceStackIDs:["ATOMIC-"+id]}},{buildingType:"warehouse"});
    }
    const warehouseBefore=warehouseTotals(S);
    S.runtime.custodyLedger.events.push({eventID:"MOVE-999",tick:0,itemID:"wood",quantity:1,fromOwner:"WORLD",toOwner:"",sourceStackIDs:[],reason:"TAMPER"});
    S.runtime.custodyLedger.nextEventID=1;
    const machineSupplyRejected=supplyMachine(supplyMachineBuilding)===false;
    const warehouseAfter=warehouseTotals(S),machineInputTotal=Object.values(supplyMachineBuilding.input||{}).reduce((sum,value)=>sum+value,0);
    const inventoryAfter=Object.values(S.inventory||{}).reduce((sum,value)=>sum+value,0);

    S=freshState();S.runtime=createRuntimeState();S.inventory={};S.meta={};ensureItemStacks(S);
    const recipeMachine={uid:"E2E-RECIPE-ROLLBACK",type:"smelter",x:54,y:80,dir:1,condition:100,status:"IDLE",input:{ironOre:2},inputMeta:{ironOre:{quality:92,purity:93,synthetic:false}},inputStackIDs:{ironOre:["BUFFER-ORE"]}};
    S.buildings=[recipeMachine];
    addItem("coal",1,{quality:91,purity:92,synthetic:false},false,"WORLD");
    const recipeInventoryBefore=itemCount("coal"),recipeBufferBefore=recipeMachine.input.ironOre;
    S.runtime.custodyLedger.events.push({eventID:"MOVE-999",tick:0,itemID:"wood",quantity:1,fromOwner:"WORLD",toOwner:"",sourceStackIDs:[],reason:"TAMPER"});
    S.runtime.custodyLedger.nextEventID=1;
    const recipeRejected=consumeRecipe(recipeMachine,{id:"E2E-ROLLBACK",inputs:{ironOre:2,coal:1},time:1})===null;

    return {
     add:{rejected:addRejected===false,count:addRejectedCount,stacks:addRejectedStacks},
     take:{seeded,countBefore:countBeforeTake,rejected:takeRejected===null,countAfter:countAfterTake,stackTotal:stacksAfterTake},
     output:{collected:collected===false,stillBuffered:machine.output?.qty===4,inventory:itemCount("ironPlate")},
     supplyRollback:{rejected:machineSupplyRejected,warehouseUnchanged:JSON.stringify(warehouseAfter)===JSON.stringify(warehouseBefore),machineInputTotal,inventoryTotal:inventoryAfter},
     recipeRollback:{rejected:recipeRejected,inventoryBefore:recipeInventoryBefore,inventoryAfter:itemCount("coal"),bufferBefore:recipeBufferBefore,bufferAfter:recipeMachine.input.ironOre}
    };
   }finally{S=previous;playerMotion=previousMotion;selectedBuilding=previousSelected;markSceneDirty();renderAll()}
  },
  syntheticGuard(){
   S=freshState();S.inventory={doriMeat:10};S.meta={doriMeat:{quality:90,purity:90,synthetic:true}};S.runtime=createRuntimeState();ensureItemStacks(S);
   const b={uid:"test-reactor",type:"reactor",x:1,y:1,dir:1,progress:0,input:{},inputMeta:{},output:null,activeMeta:null,temp:25,pressure:0,status:"IDLE"};
   S.buildings=[b];S.paused=false;tickMachine(b,STEP,1);
   return {status:b.status,remaining:itemCount("doriMeat"),activeMeta:!!b.activeMeta}
  }
 };
}
