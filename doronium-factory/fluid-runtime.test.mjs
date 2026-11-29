import test from "node:test";
import assert from "node:assert/strict";
import {
  FLUID_TYPES,createFluidState,resolveFluidNetworks,validateFluidState,
  setFluidValve,setFluidType,normalizeFluidFacility,replaceFluidFilterMedia
} from "./fluid-runtime.js";

const recipe=(fluidInputs,time=10)=>({fluidInputs,time});
const machine=(uid,x,y,fluidInputs,priority=10)=>({uid,type:"fluidReactor",x,y,fluidPriority:priority,fluidRecipe:recipe(fluidInputs)});
const resolver=(buildings,worldNodes={},overrides={})=>resolveFluidNetworks({
  buildings,worldNodes,deltaSeconds:.1,state:createFluidState(),
  getRecipe:b=>b.fluidRecipe||null,
  canRequestFluid:b=>!!b.fluidRecipe,
  powerRatioForBuilding:()=>1,
  ...overrides
});
const pump=(uid,x,y,fluidType="water",maxFlowLps=24)=>({uid,type:"fluidPump",x,y,fluidType,maxFlowLps,headPressureKPa:180,condition:100});
const pipe=(uid,x,y,fluidType="water",extra={})=>({uid,type:"fluidPipe",x,y,fluidType,condition:100,maxPressureKPa:300,...extra});

test("fluid catalog exposes the seven specified fluid types",()=>{
  assert.deepEqual(FLUID_TYPES,["water","coolant","steam","fuel","chemical_solution","liquid_doronium","special_coolant"]);
});

test("pump-to-pipe-to-machine flow is finite and removes the exact source volume",()=>{
  const source={type:"water",amount:5};
  const buildings=[pump("pump",0,0,"water",24),pipe("p1",1,0),machine("reactor",2,0,{water:20},10)];
  const result=resolver(buildings,{"0,0":source});
  const delivered=result.deliveries.reactor.water;
  assert.ok(Math.abs(delivered-.2)<1e-8);
  assert.ok(Math.abs(source.amount-(5-delivered/100))<1e-8);
  assert.ok(Math.abs(result.metrics.totalPumpedL-delivered)<1e-8);
  assert.equal(result.networks.length,1);
  assert.ok(result.networks[0].pressureKPa>0);
  assert.equal(validateFluidState({buildings,worldNodes:{"0,0":source},networks:result.networks}).valid,true);
});

test("tank stock supplies a connected consumer without generating fluid",()=>{
  const tank={uid:"tank",type:"fluidTank",x:0,y:0,fluidType:"water",fluidVolumeL:1,fluidCapacityL:100};
  const buildings=[tank,pipe("p1",1,0),machine("reactor",2,0,{water:20})];
  const result=resolver(buildings);
  assert.ok(Math.abs(result.deliveries.reactor.water-.2)<1e-8);
  assert.ok(Math.abs(tank.fluidVolumeL-.8)<1e-8);
  assert.equal(result.metrics.totalPumpedL,0);
});

test("pump surplus fills tanks only up to their declared capacity",()=>{
  const source={type:"water",amount:10};
  const tank={uid:"tank",type:"fluidTank",x:2,y:0,fluidType:"water",fluidVolumeL:99.9,fluidCapacityL:100};
  const buildings=[pump("pump",0,0,"water",50),pipe("p1",1,0),tank];
  const result=resolver(buildings,{"0,0":source});
  assert.ok(Math.abs(tank.fluidVolumeL-100)<1e-8);
  assert.ok(result.metrics.totalPumpedL<=.1+1e-8);
  assert.ok(source.amount>=9.999-1e-8);
});

test("different fluid types never merge into one network",()=>{
  const buildings=[
    pump("water-pump",0,0,"water",24),pipe("water-pipe",1,0,"water"),
    pump("fuel-pump",0,2,"fuel",24),pipe("fuel-pipe",1,2,"fuel"),
    machine("water-user",2,0,{water:10}),machine("fuel-user",2,2,{fuel:10})
  ];
  const world={"0,0":{type:"water",amount:2},"0,2":{type:"oil",amount:2}};
  const result=resolver(buildings,world);
  assert.equal(result.networks.length,2);
  assert.ok(result.deliveries["water-user"]?.water>0);
  assert.ok(result.deliveries["fuel-user"]?.fuel>0);
  assert.equal(new Set(result.networks.map(n=>n.fluidType)).size,2);
});

test("closed valve isolates its downstream network; opening it restores flow",()=>{
  const valve={uid:"v",type:"fluidValve",x:1,y:0,fluidType:"water",valveOpen:false};
  const buildings=[pump("pump",0,0),valve,pipe("p2",2,0),machine("reactor",3,0,{water:10})];
  const world={"0,0":{type:"water",amount:2}};
  const closed=resolver(buildings,world);
  assert.equal(closed.deliveries.reactor?.water||0,0);
  assert.equal(setFluidValve(valve,true),true);
  const opened=resolver(buildings,world);
  assert.ok(opened.deliveries.reactor.water>0);
});

test("consumer priority is respected when fluid supply is limited",()=>{
  const buildings=[
    pump("pump",0,0,"water",10),pipe("p1",1,0),
    pipe("p2",1,1),machine("priority-user",2,0,{water:10},1),
    machine("normal-user",2,1,{water:20},10)
  ];
  const result=resolver(buildings,{"0,0":{type:"water",amount:.001}});
  assert.ok(result.deliveries["priority-user"].water>0);
  assert.equal(result.deliveries["normal-user"]?.water||0,0);
});

test("power loss stops pumps and prevents fluid from being created",()=>{
  const source={type:"water",amount:10};
  const buildings=[pump("pump",0,0),pipe("p1",1,0),machine("reactor",2,0,{water:20})];
  const result=resolver(buildings,{"0,0":source},{powerRatioForBuilding:()=>.79});
  assert.equal(result.deliveries.reactor?.water||0,0);
  assert.equal(source.amount,10);
  assert.equal(result.metrics.totalPumpedL,0);
});

test("machine demand requires a physically adjacent fluid network",()=>{
  const buildings=[pump("pump",0,0),machine("reactor",2,0,{water:20})];
  const result=resolver(buildings,{"0,0":{type:"water",amount:3}});
  assert.equal(result.deliveries.reactor?.water||0,0);
  assert.equal(result.networks.length,1);
});

test("pipe pressure rating is enforced and damaged pipes lose condition",()=>{
  const pipeNode=pipe("weak",1,0,"water",{maxPressureKPa:40,condition:100});
  const buildings=[pump("pump",0,0,"water",24),pipeNode,machine("reactor",2,0,{water:10})];
  const result=resolver(buildings,{"0,0":{type:"water",amount:2}});
  assert.equal(result.networks[0].overPressure,true);
  assert.ok(pipeNode.condition<100);
});

test("tank capacity and volume are normalized and validated",()=>{
  const tank={uid:"tank",type:"fluidTank",fluidType:"water",fluidCapacityL:200,fluidVolumeL:999};
  normalizeFluidFacility(tank);
  assert.equal(tank.fluidCapacityL,200);
  assert.equal(tank.fluidVolumeL,200);
  const result=validateFluidState({buildings:[tank]});
  assert.equal(result.valid,true);
  tank.fluidVolumeL=201;
  assert.ok(validateFluidState({buildings:[tank]}).errors.includes("invalid-tank-volume:tank"));
});

test("fluid type changes reject invalid types and full incompatible tanks",()=>{
  const tank={uid:"tank",type:"fluidTank",fluidType:"water",fluidVolumeL:20,fluidCapacityL:100};
  assert.equal(setFluidType(tank,"coolant"),false);
  assert.equal(setFluidType(tank,"not-a-fluid"),false);
  assert.equal(setFluidType(tank,"water"),true);
  const pumpNode={uid:"pump",type:"fluidPump",fluidType:"water"};
  assert.equal(setFluidType(pumpNode,"steam"),false);
  assert.equal(setFluidType(pumpNode,"fuel"),true);
});

test("fractional flow remains conserved over repeated fixed ticks",()=>{
  const source={type:"water",amount:1};
  const pumpNode=pump("pump",0,0,"water",7);
  const buildings=[pumpNode,pipe("p1",1,0),machine("reactor",2,0,{water:30})];
  const state=createFluidState();let delivered=0;
  for(let i=0;i<20;i++){
    const result=resolveFluidNetworks({buildings,worldNodes:{"0,0":source},deltaSeconds:.1,state,
      getRecipe:b=>b.fluidRecipe||null,canRequestFluid:b=>!!b.fluidRecipe,powerRatioForBuilding:()=>1});
    delivered+=result.deliveries.reactor?.water||0;
  }
  assert.ok(Math.abs(delivered-6)<1e-8);
  assert.ok(Math.abs(source.amount-(1-delivered/100))<1e-8);
});

test("a broken pipe cannot leak fluid beyond the finite network stock",()=>{
  const broken=pipe("broken",1,0,"water",{condition:0,leakLps:999});
  const buildings=[broken];
  const result=resolver(buildings);
  assert.equal(result.metrics.totalLeakedL,0);
  assert.equal(result.metrics.totalDeliveredL,0);
});


test("pipe flow rating caps delivered volume and finite source extraction",()=>{
  const source={type:"water",amount:1};
  const consumer=machine("consumer",2,0,{water:20});
  consumer.fluidRecipe.time=1;
  const buildings=[
    pump("pump",0,0,"water",100),
    pipe("rated-pipe",1,0,"water",{maxFlowLps:2}),
    consumer
  ];
  const result=resolver(buildings,{"0,0":source},{deltaSeconds:1});
  assert.ok(Math.abs(result.deliveries.consumer.water-2)<1e-8);
  assert.ok(Math.abs(source.amount-.98)<1e-8);
  assert.ok(Math.abs(result.networks[0].throughputLps-2)<1e-8);
  assert.equal(result.networks[0].pipeCapacityLps,2);
  assert.equal(result.networks[0].flowCapacityLimited,true);
});

test("powered filter captures contaminant mass and preserves output concentration",()=>{
  const source={type:"water",amount:1,contaminationPPM:100};
  const filter={uid:"filter",type:"fluidFilter",x:2,y:0,fluidType:"water",
    filterMediaCapacityMG:1000,filterMediaLoadMG:0,filterEfficiency:.9,
    filterMaxFlowLps:10,filterCaptureMGps:1000};
  const consumer=machine("consumer",3,0,{water:10});
  consumer.fluidRecipe.time=1;
  const buildings=[pump("pump",0,0,"water",10),pipe("p1",1,0),filter,consumer];
  const result=resolver(buildings,{"0,0":source},{deltaSeconds:1});
  assert.ok(Math.abs(result.deliveries.consumer.water-10)<1e-8);
  assert.ok(Math.abs(result.networks[0].contaminationPPM-10)<1e-8);
  assert.ok(Math.abs(result.networks[0].capturedContaminantsMG-900)<1e-8);
  assert.ok(Math.abs(filter.filterMediaLoadMG-900)<1e-8);
  assert.ok(Math.abs(result.networks[0].consumers[0].contaminationPPM-10)<1e-8);
});

test("filter media capacity is finite and replacement resets a spent cartridge",()=>{
  const filter={uid:"filter",type:"fluidFilter",fluidType:"water",
    filterMediaCapacityMG:100,filterMediaLoadMG:0};
  assert.equal(replaceFluidFilterMedia(filter),false);
  filter.filterMediaLoadMG=100;
  assert.equal(replaceFluidFilterMedia(filter),true);
  assert.equal(filter.filterMediaLoadMG,0);
  assert.equal(replaceFluidFilterMedia(filter),false);
  assert.equal(replaceFluidFilterMedia({uid:"pipe",type:"fluidPipe"}),false);
});

test("a filter stops capturing when its finite media capacity is exhausted",()=>{
  const source={type:"water",amount:1,contaminationPPM:75};
  const filter={uid:"filter",type:"fluidFilter",x:2,y:0,fluidType:"water",
    filterMediaCapacityMG:100,filterMediaLoadMG:0,filterEfficiency:1,
    filterMaxFlowLps:10,filterCaptureMGps:1000};
  const consumer=machine("consumer",3,0,{water:10});
  consumer.fluidRecipe.time=1;
  const buildings=[pump("pump",0,0,"water",10),pipe("p1",1,0),filter,consumer];
  const first=resolver(buildings,{"0,0":source},{deltaSeconds:1});
  assert.ok(Math.abs(filter.filterMediaLoadMG-100)<1e-8);
  assert.equal(first.networks[0].exhaustedFilterCount,1);
  assert.ok(Math.abs(first.networks[0].contaminationPPM-65)<1e-8);
  const second=resolver(buildings,{"0,0":source},{deltaSeconds:1});
  assert.equal(filter.filterMediaLoadMG,100);
  assert.equal(second.metrics.totalCapturedContaminantsMG,0);
  assert.ok(Math.abs(second.networks[0].contaminationPPM-75)<1e-8);
});

test("unpowered filters do not capture pollutants or consume filter media",()=>{
  const source={type:"water",amount:1,contaminationPPM:75};
  const filter={uid:"filter",type:"fluidFilter",x:2,y:0,fluidType:"water",
    filterMediaCapacityMG:1000,filterMediaLoadMG:0,filterEfficiency:.9,
    filterMaxFlowLps:10,filterCaptureMGps:1000};
  const consumer=machine("consumer",3,0,{water:10});
  consumer.fluidRecipe.time=1;
  const buildings=[pump("pump",0,0,"water",10),pipe("p1",1,0),filter,consumer];
  const result=resolver(buildings,{"0,0":source},{
    deltaSeconds:1,powerRatioForBuilding:b=>b.type==="fluidFilter"?.79:1
  });
  assert.ok(Math.abs(result.networks[0].contaminationPPM-75)<1e-8);
  assert.equal(filter.filterMediaLoadMG,0);
  assert.equal(result.networks[0].capturedContaminantsMG,0);
});

test("tank filling stores the filtered concentration and obeys pipe throughput",()=>{
  const source={type:"water",amount:10,contaminationPPM:100};
  const filter={uid:"filter",type:"fluidFilter",x:2,y:0,fluidType:"water",
    filterMediaCapacityMG:1000,filterMediaLoadMG:0,filterEfficiency:.9,
    filterMaxFlowLps:2,filterCaptureMGps:1000};
  const tank={uid:"tank",type:"fluidTank",x:3,y:0,fluidType:"water",fluidVolumeL:0,fluidCapacityL:100};
  const buildings=[
    pump("pump",0,0,"water",100),
    pipe("rated-pipe",1,0,"water",{maxFlowLps:2}),
    filter,tank
  ];
  const result=resolver(buildings,{"0,0":source},{deltaSeconds:1,canRequestFluid:()=>false});
  assert.ok(Math.abs(tank.fluidVolumeL-2)<1e-8);
  assert.ok(Math.abs(tank.fluidContaminationPPM-10)<1e-8);
  assert.ok(Math.abs(source.amount-9.98)<1e-8);
  assert.ok(Math.abs(result.networks[0].throughputLps-2)<1e-8);
  assert.ok(Math.abs(filter.filterMediaLoadMG-180)<1e-8);
});

test("fluid validation rejects invalid filter media, pipe throughput and source contamination",()=>{
  const filter={uid:"filter",type:"fluidFilter",fluidType:"water",filterMediaCapacityMG:100,filterMediaLoadMG:101};
  const first=validateFluidState({buildings:[filter]});
  assert.ok(first.errors.includes("invalid-filter-media-or-rating:filter"));
  const pipeNode={uid:"pipe",type:"fluidPipe",fluidType:"water",condition:100,maxFlowLps:1001};
  const second=validateFluidState({buildings:[pipeNode]});
  assert.ok(second.errors.includes("invalid-pipe-condition-or-flow:pipe"));
  const third=validateFluidState({worldNodes:{"1,1":{type:"water",amount:2,contaminationPPM:-1}}});
  assert.ok(third.errors.includes("invalid-fluid-source:1,1"));
});
