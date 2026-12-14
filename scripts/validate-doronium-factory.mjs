import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { allocatePowerConsumers, resolveFactoryPower, transferConveyorItems, CANONICAL_DORONIUM_IDS, DORONIUM_SAVE_ALIASES, FUSION_STAGES, migrateDoroniumSave, evaluateFusionReadiness } from "../doronium-factory/factory-systems.js";
import { CATALOG_ITEMS, CATALOG_RECIPES, validateCatalog } from "../doronium-factory/catalog.js";
import { resolveFluidNetworks, isFluidResource } from "../doronium-factory/fluid-runtime.js";

const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<=e, String(a)+" != "+String(b));
const catalog=validateCatalog();
assert.equal(catalog.valid,true,catalog.errors.join("\n"));
assert.equal(CANONICAL_DORONIUM_IDS.length,15);
for(const id of CANONICAL_DORONIUM_IDS)assert.ok(CATALOG_ITEMS[id],"missing canonical item "+id);
assert.equal(new Set(CANONICAL_DORONIUM_IDS).size,15);

for(const [recipeID,output] of [
  ["yellow_doronium","doronium_yellow"],["ultra_doronium","doronium_ultra"],
  ["blue_doronium","doronium_blue"],["red_doronium","doronium_red"],
  ["iron_doronium","doronium_iron"],["orange_doronium","doronium_orange"],
  ["slightly_rusted_doronium","doronium_slightly_rusted"],["rusted_doronium","doronium_rusted"],
  ["translucent_doronium","doronium_translucent"],["thermal_doronium_crystal","doronium_thermal_crystal"],
  ["cold_doronium_crystal","doronium_cold_crystal"],["black_doronium_coal","doronium_black"],
  ["special_edition","doronium_special_edition"],["limited_edition","doronium_limited_edition"]
]){
  const recipe=CATALOG_RECIPES[recipeID];
  assert.ok(recipe,"missing canonical recipe "+recipeID);
  assert.equal(recipe.output,output);
  assert.equal(recipe.allowSyntheticInput,false,recipeID+" must reject synthetic input");
  assert.equal(recipe.requiresNonSynthetic,true,recipeID+" must require non-synthetic inputs");
}
assert.deepEqual(FUSION_STAGES.map(x=>x.power),[500,1000,1500,2500,3500,4500,5000]);
assert.equal(FUSION_STAGES.reduce((sum,stage)=>sum+stage.time,0),260);
assert.equal(DORONIUM_SAVE_ALIASES.doronium_clear,"doronium_translucent");

let result=allocatePowerConsumers(1000,0,[{uid:"m",loadKW:1000,priority:1}]);near(result.ratios.m,1);
result=allocatePowerConsumers(900,0,[{uid:"m",loadKW:1000,priority:1}]);near(result.ratios.m,.9);
result=allocatePowerConsumers(799,0,[{uid:"m",loadKW:1000,priority:1}]);near(result.ratios.m,.799);
result=allocatePowerConsumers(4000,0,[{uid:"safety",loadKW:1000,priority:0},{uid:"production",loadKW:4000,priority:1}]);
near(result.ratios.safety,1);near(result.ratios.production,.75);

const definitions={
  generator:{generation:"wind",gen:1000},
  transformer:{isTransformer:true,power:0},
  machine:{power:500},
  battery:{batteryStorage:{capacityKJ:100000,maxInputKW:500,maxOutputKW:1000}}
};
let power=resolveFactoryPower({
  buildings:[{uid:"g",type:"generator",x:0,y:0},{uid:"t",type:"transformer",x:12,y:0},{uid:"connected",type:"machine",x:22,y:0},{uid:"isolated",type:"machine",x:30,y:30}],
  getDefinition:type=>definitions[type],weather:"Clear"
});
near(power.localRatios.connected,1);near(power.localRatios.isolated,0);assert.equal(power.network.disconnectedConsumers,1);

const battery={uid:"bat",type:"battery",x:0,y:0,storedEnergyKJ:100};
power=resolveFactoryPower({
  buildings:[battery,{uid:"load",type:"machine",x:2,y:0}],
  getDefinition:type=>type==="battery"?definitions.battery:{power:5000},
  deltaSeconds:.1,commitBattery:true
});
near(power.localRatios.load,.19);near(battery.storedEnergyKJ,0);
const charging={uid:"charging",type:"battery",x:0,y:0,storedEnergyKJ:0};
resolveFactoryPower({
  buildings:[{uid:"g",type:"generator",x:0,y:0},charging,{uid:"load",type:"machine",x:2,y:0}],
  getDefinition:type=>definitions[type],weather:"Storm",deltaSeconds:1,commitBattery:true
});
assert.ok(charging.storedEnergyKJ>0);

const dirs=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],item={id:"ironOre",qty:3,meta:{quality:90},stackID:"stack-1"};
const belts=[
  {uid:"a",type:"belt",x:0,y:0,dir:1,item,moveTimer:.75},
  {uid:"b",type:"belt",x:1,y:0,dir:1,item:null,moveTimer:.75},
  {uid:"c",type:"belt",x:2,y:0,dir:1,item:null,moveTimer:0}
],lookup=(x,y)=>belts.find(b=>b.x===x&&b.y===y)||null;
result=transferConveyorItems({buildings:belts,getBuildingAt:lookup,isBelt:t=>t==="belt",directions:dirs,deltaSeconds:.1});
assert.equal(result.beltMoves,1);assert.equal(belts[0].item,null);assert.equal(belts[1].item.stackID,"stack-1");assert.equal(belts[2].item,null);
belts[1].moveTimer=.75;
transferConveyorItems({buildings:belts,getBuildingAt:lookup,isBelt:t=>t==="belt",directions:dirs,deltaSeconds:.1});
assert.equal(belts[2].item.stackID,"stack-1");

const full=[
  {uid:"up",type:"belt",x:0,y:0,dir:1,item:{id:"copper",qty:1},moveTimer:.75},
  {uid:"down",type:"belt",x:1,y:0,dir:1,item:{id:"iron",qty:1},moveTimer:0}
];
transferConveyorItems({buildings:full,getBuildingAt:(x,y)=>full.find(b=>b.x===x&&b.y===y)||null,isBelt:t=>t==="belt",directions:dirs,deltaSeconds:.1});
assert.equal(full[0].item.id,"copper");

const output={uid:"out",type:"machine",x:0,y:0,dir:1,output:{id:"ironPlate",qty:1}};
const receiver={uid:"receiver",type:"machine",x:1,y:0,output:{id:"occupied",qty:1}};
transferConveyorItems({buildings:[output,receiver],getBuildingAt:(x,y)=>[output,receiver].find(b=>b.x===x&&b.y===y)||null,isBelt:()=>false,directions:dirs,acceptItem:()=>false});
assert.equal(output.output.id,"ironPlate");

const save={
  inventory:{doronium_clear:2},
  meta:{doronium_clear:{quality:95,purity:96,synthetic:false}},
  runtime:{
    itemStacks:[{runtimeID:"IS-10",itemID:"doronium_clear",quantity:2,quality:95,purity:96,synthetic:false}],
    reservations:{"RS-1":{reservationID:"RS-1",itemID:"doronium_clear",ownerID:"test",status:"reserved",quantity:1,allocations:[{stackID:"IS-10",quantity:1}]}}
  },
  stats:{produced:{doronium_clear:1},gathered:{}},
  buildings:[{uid:"v1",variant:"doronium_clear"}]
};
assert.equal(migrateDoroniumSave(save).migrated,true);
assert.equal(save.runtime.itemStacks[0].itemID,"doronium_translucent");
assert.equal(save.runtime.reservations["RS-1"].itemID,"doronium_translucent");
assert.equal(save.buildings[0].variant,"doronium_translucent");
assert.equal(save.inventory.doronium_translucent,2);
assert.equal(save.stats.produced.doronium_translucent,1);

const validFusion={
  uid:"fusion",condition:100,pressureSensorOffset:0,temperatureSensorOffset:0
};
const network={
  id:"fusion-grid",availableKW:6500,requiredKW:1050,storedEnergyKJ:100000,maxBatteryOutputKW:5000,transformerCount:1
};
const ready=evaluateFusionReadiness({
  power:{
    networks:[network],
    consumerNetworks:{fusion:"fusion-grid",cool:"fusion-grid",control:"fusion-grid"},
    localRatios:{cool:1,control:1}
  },
  fusion:validFusion,cooling:{uid:"cool",condition:100},transformer:{uid:"tr"},
  controlComputer:{uid:"control"},batteries:[]
});
assert.equal(ready.passed,true,ready.failures.join(" / "));
const unsafe=evaluateFusionReadiness({
  power:{
    networks:[{...network,availableKW:5000}],
    consumerNetworks:{fusion:"fusion-grid",cool:"fusion-grid",control:"fusion-grid"},
    localRatios:{cool:1,control:1}
  },
  fusion:validFusion,cooling:{uid:"cool",condition:100},transformer:{uid:"tr"},
  controlComputer:{uid:"control"},batteries:[]
});
assert.equal(unsafe.passed,false);
const disconnected=evaluateFusionReadiness({
  power:{
    networks:[network],
    consumerNetworks:{fusion:"fusion-grid",cool:"other-grid",control:"fusion-grid"},
    localRatios:{cool:1,control:1}
  },
  fusion:validFusion,cooling:{uid:"cool",condition:100},transformer:{uid:"tr"},
  controlComputer:{uid:"control"},batteries:[]
});
assert.equal(disconnected.passed,false);

for(const file of [
  "doronium-factory/factory.js","doronium-factory/factory-systems.js",
  "doronium-factory/production-runtime.js","doronium-factory/catalog.js",
  "doronium-factory/simulation-core.js","doronium-factory/fusion-runtime.js"
]){
  const checked=spawnSync(process.execPath,["--check",file],{encoding:"utf8"});
  assert.equal(checked.status,0,file+" syntax check failed: "+(checked.stderr||checked.stdout||""));
}

const fluidSource={uid:"fluid-source",type:"fluidPump",x:0,y:0,fluidRateLps:8};
const fluidTank={uid:"fluid-tank",type:"fluidTank",x:2,y:0,fluidCapacityL:500,fluidAmount:0,fluidType:null};
const fluidReceiver={uid:"fluid-receiver",type:"refinery",x:4,y:0,input:{}};
let fluidAvailable=100;
const fluidNetwork=resolveFluidNetworks({
  buildings:[fluidSource,{uid:"fluid-pipe-a",type:"fluidPipe",x:1,y:0},fluidTank,{uid:"fluid-pipe-b",type:"fluidPipe",x:3,y:0},fluidReceiver],
  directions:dirs,deltaSeconds:1,
  getFluidSource:()=>({fluidID:"crudeOil",available:fluidAvailable,rateLps:8}),
  getFluidDemand:()=>[{fluidID:"crudeOil",required:4}],
  getFluidBuffered:(building,id)=>building.input?.[id]||0,
  getPowerRatio:()=>1,
  onSourceWithdraw:(building,quantity)=>{fluidAvailable-=quantity},
  onDeliver:(building,id,quantity)=>{building.input[id]=(building.input[id]||0)+quantity}
});
assert.equal(fluidNetwork.networks.length,1);
assert.equal(fluidNetwork.networks[0].status,"RUNNING");
near(fluidReceiver.input.crudeOil,4);
near(fluidTank.fluidAmount,4);
near(fluidAvailable,92);
const valveNetwork=resolveFluidNetworks({
  buildings:[{uid:"pump",type:"fluidPump",x:0,y:0},{uid:"left",type:"fluidPipe",x:1,y:0},{uid:"valve",type:"fluidValve",x:2,y:0,valveOpen:false},{uid:"right",type:"fluidPipe",x:3,y:0},{uid:"consumer",type:"machine",x:4,y:0}],
  directions:dirs,deltaSeconds:1,
  getFluidSource:()=>({fluidID:"water",available:20,rateLps:8}),
  getFluidDemand:()=>[{fluidID:"water",required:2}],
  getFluidBuffered:()=>0,getPowerRatio:()=>1,onSourceWithdraw:()=>{throw new Error("Closed valve must prevent source withdrawal")},onDeliver:()=>{throw new Error("Closed valve must prevent fluid delivery")}
});
assert.equal(valveNetwork.networks.length,2);
assert.equal(valveNetwork.deliveries.length,0);
assert.equal(isFluidResource("water"),true);
assert.equal(isFluidResource("ironOre"),false);

const fluidSyntax=spawnSync(process.execPath,["--check","doronium-factory/fluid-runtime.js"],{encoding:"utf8"});
assert.equal(fluidSyntax.status,0,"fluid-runtime.js syntax check failed: "+(fluidSyntax.stderr||""));
const factoryCss = readFileSync(new URL("../doronium-factory/factory.css", import.meta.url), "utf8");
const factoryHtml = readFileSync(new URL("../doronium-factory/index.html", import.meta.url), "utf8");
assert.ok(factoryCss.includes("DORONIUM FACTORY — UI QUALITY OVERHAUL 2026-12-14"), "Factory presentation layer must be present.");
assert.ok(factoryCss.includes(".world-frame") && factoryCss.includes(".control-column") && factoryCss.includes(".adventure-actions"), "Factory world, side panel and touch controls must have dedicated styling.");
assert.ok(factoryHtml.includes("factory.css?v=21"), "Factory must load the refreshed stylesheet version.");
console.log("PASS Doronium Factory Phase 3 + Phase 4 regression suite");
