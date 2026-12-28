import test from "node:test";
import assert from "node:assert/strict";
import { resolveFluidNetworks, isFluidResource, FLUID_PIPE_FLOW_LPS } from "./fluid-runtime.js";

const closeTo=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+" != "+expected);
const machine=(uid,x,y,extra={})=>({uid,type:"machine",x,y,input:{},...extra});
const pump=(uid,x,y,extra={})=>({uid,type:"fluidPump",x,y,fluidRateLps:8,...extra});
const pipe=(uid,x,y)=>({uid,type:"fluidPipe",x,y});
const tank=(uid,x,y,extra={})=>({uid,type:"fluidTank",x,y,fluidCapacityL:500,fluidAmount:0,fluidType:null,...extra});
const dirs=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}];

function runNetwork(buildings,{seconds=1,sources={},demands={},powers={},onWithdraw=null}={}){
  const ledger={...sources};
  const result=resolveFluidNetworks({
    buildings,directions:dirs,deltaSeconds:seconds,
    getFluidSource:b=>ledger[b.uid]?{...ledger[b.uid]}:null,
    getFluidDemand:b=>demands[b.uid]||[],
    getFluidBuffered:(b,id)=>b.input?.[id]||0,
    getPowerRatio:b=>powers[b.uid]??1,
    onSourceWithdraw:(b,quantity,id)=>{
      if(onWithdraw)onWithdraw(b,quantity,id);
      if(ledger[b.uid])ledger[b.uid].available=Math.max(0,ledger[b.uid].available-quantity);
    },
    onDeliver:(b,id,quantity)=>{b.input??={};b.input[id]=(b.input[id]||0)+quantity}
  });
  return {result,ledger};
}

test("fluid resources include water, crude oil, oil and molten materials",()=>{
  assert.equal(isFluidResource("water"),true);
  assert.equal(isFluidResource("crudeOil"),true);
  assert.equal(isFluidResource("oil"),true);
  assert.equal(isFluidResource("moltenIron"),true);
  assert.equal(isFluidResource("ironOre"),false);
});

test("powered pump feeds a connected recipe through pipes and stores its surplus in a tank",()=>{
  const source=pump("pump",0,0),reservoir=tank("tank",2,0),consumer=machine("refinery",4,0);
  const buildings=[source,pipe("p1",1,0),reservoir,pipe("p2",3,0),consumer];
  const {result,ledger}=runNetwork(buildings,{
    sources:{pump:{fluidID:"crudeOil",available:100,rateLps:8}},
    demands:{refinery:[{fluidID:"crudeOil",required:4}]}
  });
  assert.equal(result.networks.length,1);
  const network=result.networks[0];
  assert.equal(network.status,"RUNNING");
  assert.equal(network.fluidID,"crudeOil");
  assert.equal(network.pipeCount,2);
  closeTo(network.producedLiters,8);
  closeTo(network.deliveredLiters,4);
  closeTo(network.storedLiters,4);
  closeTo(consumer.input.crudeOil,4);
  closeTo(reservoir.fluidAmount,4);
  closeTo(ledger.pump.available,92);
  assert.equal(result.deliveries.length,1);
});

test("a stored tank can supply a recipe while retaining the unconsumed balance",()=>{
  const reservoir=tank("tank",0,0,{fluidType:"water",fluidAmount:20,fluidCapacityL:50});
  const consumer=machine("machine",2,0);
  const {result}=runNetwork([reservoir,pipe("pipe",1,0),consumer],{
    demands:{machine:[{fluidID:"water",required:10}]}
  });
  assert.equal(result.networks[0].status,"RUNNING");
  closeTo(consumer.input.water,10);
  closeTo(reservoir.fluidAmount,10);
  closeTo(result.totals.storedLiters,10);
});

test("closed valves split a pipe network and prevent fluid delivery",()=>{
  const source=pump("pump",0,0),consumer=machine("machine",4,0);
  const buildings=[source,pipe("left",1,0),{uid:"valve",type:"fluidValve",x:2,y:0,valveOpen:false},pipe("right",3,0),consumer];
  const {result,ledger}=runNetwork(buildings,{
    sources:{pump:{fluidID:"water",available:50,rateLps:8}},
    demands:{machine:[{fluidID:"water",required:3}]}
  });
  assert.equal(result.deliveries.length,0);
  assert.equal(consumer.input.water,undefined);
  closeTo(ledger.pump.available,50);
  assert.equal(result.networks.length,2);
});

test("different fluid types cannot be mixed in one connected pipe network",()=>{
  const waterPump=pump("water-pump",0,0),oilPump=pump("oil-pump",2,0);
  const reservoir=tank("tank",4,0,{fluidType:"water",fluidAmount:5});
  const consumer=machine("machine",6,0);
  const buildings=[waterPump,pipe("a",1,0),oilPump,pipe("b",3,0),reservoir,pipe("c",5,0),consumer];
  const {result,ledger}=runNetwork(buildings,{
    sources:{
      "water-pump":{fluidID:"water",available:20,rateLps:8},
      "oil-pump":{fluidID:"crudeOil",available:20,rateLps:8}
    },
    demands:{machine:[{fluidID:"water",required:2}]}
  });
  assert.equal(result.networks.length,1);
  assert.equal(result.networks[0].status,"MIXED_FLUID");
  assert.equal(result.deliveries.length,0);
  closeTo(reservoir.fluidAmount,5);
  closeTo(ledger["water-pump"].available,20);
  closeTo(ledger["oil-pump"].available,20);
});

test("pipes are required; directly adjacent pumps do not bypass the conduit system",()=>{
  const source=pump("pump",0,0),consumer=machine("machine",1,0);
  const {result,ledger}=runNetwork([source,consumer],{
    sources:{pump:{fluidID:"water",available:20,rateLps:8}},
    demands:{machine:[{fluidID:"water",required:2}]}
  });
  assert.equal(result.networks[0].status,"PIPE_REQUIRED");
  assert.equal(result.deliveries.length,0);
  closeTo(ledger.pump.available,20);
});

test("a connected pipe network keeps its 12 L/s bottleneck and serves higher-priority consumers first",()=>{
  const reservoir=tank("tank",0,-1,{fluidType:"water",fluidAmount:100,fluidCapacityL:120});
  const first=machine("priority-0",0,1,{fluidPriority:0}),second=machine("priority-1",2,1,{fluidPriority:1});
  const buildings=[reservoir,pipe("pipe-1",0,0),pipe("pipe-2",1,0),pipe("pipe-3",2,0),first,second];
  const {result}=runNetwork(buildings,{
    demands:{
      "priority-0":[{fluidID:"water",required:10}],
      "priority-1":[{fluidID:"water",required:10}]
    }
  });
  assert.equal(FLUID_PIPE_FLOW_LPS,12);
  assert.equal(result.networks[0].pipeCount,3);
  closeTo(result.networks[0].flowCapacityLps,12);
  closeTo(result.totals.deliveredLiters,12);
  closeTo(first.input.water,10);
  closeTo(second.input.water,2);
  closeTo(reservoir.fluidAmount,88);
});

test("untyped legacy tank contents fail closed and are not destroyed",()=>{
  const reservoir=tank("tank",0,0,{fluidAmount:25,fluidType:null});
  const buildings=[reservoir,pipe("pipe",1,0),machine("machine",2,0)];
  const {result}=runNetwork(buildings,{demands:{machine:[{fluidID:"water",required:2}]}});
  assert.equal(result.networks[0].status,"UNKNOWN_TANK_FLUID");
  closeTo(reservoir.fluidAmount,25);
  assert.equal(result.deliveries.length,0);
});

test("empty tanks can accept fluid and never exceed their configured capacity",()=>{
  const source=pump("pump",0,0),reservoir=tank("tank",2,0,{fluidCapacityL:3});
  const buildings=[source,pipe("p1",1,0),reservoir];
  const {result}=runNetwork(buildings,{sources:{pump:{fluidID:"water",available:100,rateLps:8}}});
  closeTo(reservoir.fluidAmount,3);
  assert.equal(reservoir.fluidType,"water");
  closeTo(result.totals.storedLiters,3);
  closeTo(result.totals.overflowLiters,0);
  closeTo(100-result.totals.producedLiters,97);
  assert.ok(reservoir.fluidAmount<=reservoir.fluidCapacityL);
});


test("separate branches use their own pipe capacity instead of one network-wide choke point",()=>{
 const source=pump("pump",0,0,{fluidRateLps:20,pressureKPa:300});
 const left=machine("left-machine",2,0),right=machine("right-machine",0,2);
 const buildings=[source,pipe("left-pipe",1,0),pipe("right-pipe",0,1),left,right];
 const {result}=runNetwork(buildings,{
  seconds:1,
  sources:{pump:{fluidID:"water",available:50,rateLps:20,pressureKPa:300}},
  demands:{
   "left-machine":[{fluidID:"water",required:10}],
   "right-machine":[{fluidID:"water",required:10}]
  }
 });
 closeTo(result.totals.deliveredLiters,20);
 closeTo(left.input.water,10);
 closeTo(right.input.water,10);
 assert.equal(result.networks[0].aggregatePipeCapacityLps,24);
 assert.ok(result.deliveries.every(row=>row.pressureKPa>0&&row.path.length>=2));
});

test("long pipe branches report pressure loss and refuse delivery below machine minimum",()=>{
 const reservoir=tank("tank",0,0,{fluidType:"water",fluidAmount:20,fluidCapacityL:30,pressureKPa:150});
 const pipes=Array.from({length:5},(_,index)=>pipe("pressure-pipe-"+index,index+1,0));
 const consumer=machine("high-pressure-machine",6,0,{minFluidPressureKPa:130});
 const {result}=runNetwork([reservoir,...pipes,consumer],{
  demands:{"high-pressure-machine":[{fluidID:"water",required:5}]}
 });
 assert.equal(result.deliveries.length,0);
 assert.equal(consumer.fluidStatus,"LOW_PRESSURE");
 assert.ok(consumer.fluidPressureKPa<130);
 closeTo(reservoir.fluidAmount,20);
 assert.equal(result.networks[0].status,"LOW_PRESSURE");
 assert.ok(result.networks[0].minimumPressureKPa<130);
});

test("a high-pressure pump can serve two independent pipe branches concurrently",()=>{
 const source=pump("pump",0,0,{fluidRateLps:20,pressureKPa:240});
 const machineA=machine("A",2,0),machineB=machine("B",0,2);
 const {result}=runNetwork([source,pipe("branch-a",1,0),pipe("branch-b",0,1),machineA,machineB],{
  sources:{pump:{fluidID:"crudeOil",available:40,rateLps:20,pressureKPa:240}},
  demands:{A:[{fluidID:"crudeOil",required:10}],B:[{fluidID:"crudeOil",required:10}]}
 });
 closeTo(result.totals.deliveredLiters,20);
 closeTo(result.networks[0].maximumPressureKPa,240-4*(1+0.5*Math.pow(10/12,2)));
});
