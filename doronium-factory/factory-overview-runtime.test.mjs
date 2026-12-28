import test from "node:test";
import assert from "node:assert/strict";
import {
  MERGER_QUEUE_CAPACITY, normalizeSorterRule, matchesSorterRule,
  enqueueMergerPayload, dequeueMergerPayload, sanitizeMergerQueue, analyzeFactoryOverview, detectConveyorDeadlockCycles, findConveyorSinkRoute
} from "./factory-overview-runtime.js";

test("sorter rules combine item identity, category and quality/purity thresholds", () => {
  const payload={id:"ironPlate",qty:2,meta:{quality:94,purity:97,synthetic:false}};
  const definition={kind:"part"};
  assert.equal(matchesSorterRule(payload,{itemID:"ironPlate",category:"part",minimumQuality:90,minimumPurity:95},definition),true);
  assert.equal(matchesSorterRule(payload,{itemID:"copperOre"},definition),false);
  assert.equal(matchesSorterRule(payload,{category:"doronium"},definition),false);
  assert.equal(matchesSorterRule(payload,{minimumQuality:95},definition),false);
  assert.equal(matchesSorterRule(payload,{minimumPurity:98},definition),false);
});

test("sorter rules support an exact material grade", () => {
  const payload={id:"ironPlate",qty:1,meta:{quality:92,purity:95,materialGrade:"A"}};
  assert.equal(matchesSorterRule(payload,{materialGrade:"A"},{}),true);
  assert.equal(matchesSorterRule(payload,{materialGrade:"B"},{}),false);
});

test("sorter rules distinguish natural/synthetic and packaged/unpackaged payloads", () => {
  const natural={id:"doronium_normal",qty:1,meta:{quality:95,purity:96,synthetic:false,packaging:null}};
  const synthetic={id:"doronium_normal",qty:1,meta:{quality:95,purity:96,synthetic:true,packaging:"BOX"}};
  assert.equal(matchesSorterRule(natural,{syntheticMode:"natural"},{}),true);
  assert.equal(matchesSorterRule(natural,{syntheticMode:"synthetic"},{}),false);
  assert.equal(matchesSorterRule(synthetic,{syntheticMode:"synthetic",packagingMode:"packaged"},{}),true);
  assert.equal(matchesSorterRule(synthetic,{syntheticMode:"natural"},{}),false);
  assert.equal(matchesSorterRule(natural,{packagingMode:"packaged"},{}),false);
});

test("legacy item-only sorter filter remains backward compatible", () => {
  const payload={id:"ironOre",qty:1,meta:{}};
  const rule=normalizeSorterRule({filterItemId:"ironOre"});
  assert.equal(rule.itemID,"ironOre");
  assert.equal(rule.minimumQuality,0);
  assert.equal(rule.syntheticMode,"any");
  assert.equal(matchesSorterRule(payload,rule,{kind:"raw"}),true);
  assert.equal(matchesSorterRule(payload,{filterItemId:"copperOre"},{}),false);
});

test("merger queue accepts immutable payload copies up to its finite capacity", () => {
  let queue=[];
  const original={id:"ironPlate",qty:2,meta:{quality:91,purity:94,sourceStackIDs:["IS-4"]}};
  for(let i=0;i<MERGER_QUEUE_CAPACITY;i++){
    const result=enqueueMergerPayload(queue,original,"BELT:feeder-"+i);
    assert.equal(result.accepted,true);
    queue=result.queue;
  }
  original.qty=999;
  original.meta.sourceStackIDs.push("MUTATED");
  assert.equal(queue.length,MERGER_QUEUE_CAPACITY);
  assert.equal(queue[0].payload.qty,2);
  assert.deepEqual(queue[0].payload.meta.sourceStackIDs,["IS-4"]);
  const overflow=enqueueMergerPayload(queue,{id:"ironPlate",qty:1},"BELT:overflow");
  assert.equal(overflow.accepted,false);
  assert.equal(overflow.reason,"QUEUE_FULL");
  assert.equal(overflow.queue.length,MERGER_QUEUE_CAPACITY);
});

test("merger queue rejects malformed or unsafe quantities without mutation", () => {
  const queue=[];
  for(const payload of [null,{}, {id:"ironPlate",qty:0}, {id:"ironPlate",qty:1.5}, {id:"ironPlate",qty:Number.MAX_SAFE_INTEGER+1}]){
    const result=enqueueMergerPayload(queue,payload);
    assert.equal(result.accepted,false);
    assert.equal(result.queue,queue);
  }
});

test("merger queue releases payloads in deterministic FIFO order", () => {
  let queue=[];
  for(let i=0;i<3;i++) queue=enqueueMergerPayload(queue,{id:"plate-"+i,qty:1},"source-"+i).queue;
  const first=dequeueMergerPayload(queue);
  const second=dequeueMergerPayload(first.queue);
  assert.equal(first.entry.payload.id,"plate-0");
  assert.equal(first.entry.sourceOwner,"source-0");
  assert.equal(second.entry.payload.id,"plate-1");
  assert.equal(second.queue.length,1);
});

test("legacy or corrupted merger queues hydrate safely within capacity", () => {
  const queue=sanitizeMergerQueue([
    {payload:{id:"ironPlate",qty:1},sourceOwner:"BELT:A"},
    {payload:{id:"",qty:2},sourceOwner:"BELT:B"},
    {payload:{id:"wire",qty:3},sourceOwner:"BELT:C"}
  ],2);
  assert.equal(queue.length,2);
  assert.deepEqual(queue.map(entry=>entry.payload.id),["ironPlate","wire"]);
});

test("factory overview reports power, active production, throughput and material quality", () => {
  const buildings=[
    {uid:"furnace",type:"furnace",x:0,y:0,dir:1,status:"RUNNING",progress:2,output:null,
      productionHistory:[{seconds:80,quantity:3,quality:94,purity:97}]},
    {uid:"belt",type:"belt",x:1,y:0,dir:1,item:{id:"ironPlate",qty:1,meta:{}}},
    {uid:"storage",type:"storage",x:2,y:0,dir:1,status:"IDLE"}
  ];
  const result=analyzeFactoryOverview({
    buildings,
    getDefinition:type=>({
      furnace:{kind:"machine",name:"제련로",power:10},
      belt:{kind:"belt",cat:"logistics",name:"컨베이어"},
      storage:{kind:"storage",cat:"logistics",name:"창고"}
    })[type],
    getRecipe:()=>({name:"철 제련",time:10}),
    isBeltType:type=>type==="belt",
    directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],
    powerSnapshot:{gen:18,totalUsed:12,ratio:1,localRatios:{furnace:1},networks:[{id:"power-1"}],allocatedPowerKW:{furnace:10}},
    seconds:100,
    fluidSnapshot:{networks:[{}],totals:{deliveredLiters:4.5}},
    inventory:{ironPlate:4,ironOre:2}
  });
  assert.equal(result.summary.buildingCount,3);
  assert.equal(result.summary.machineCount,1);
  assert.equal(result.summary.runningMachineCount,1);
  assert.equal(result.summary.producedLastMinute,3);
  assert.equal(result.summary.averageQuality,94);
  assert.equal(result.summary.averagePurity,97);
  assert.equal(result.summary.reservePowerKW,6);
  assert.equal(result.summary.connectedPowerNetworks,1);
  assert.equal(result.summary.fluidNetworkCount,1);
  assert.equal(result.summary.warehouseItemTypes,2);
  assert.equal(result.edges.length,2);
  assert.equal(result.edges[0].state,"connected");
  assert.equal(result.edges[1].state,"flowing");
});

test("factory overview identifies machine outages and conveyor backpressure", () => {
  const buildings=[
    {uid:"press",type:"press",x:0,y:0,dir:1,status:"PAUSED_OUTPUT",output:{id:"ironPlate",qty:1}},
    {uid:"belt-a",type:"belt",x:1,y:0,dir:1,item:{id:"ironPlate",qty:1}},
    {uid:"belt-b",type:"belt",x:2,y:0,dir:1,item:{id:"wire",qty:1}}
  ];
  const result=analyzeFactoryOverview({
    buildings,
    getDefinition:type=>({press:{kind:"machine",power:8,name:"압연기"},belt:{kind:"belt"}})[type],
    isBeltType:type=>type==="belt",
    directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],
    powerSnapshot:{gen:0,totalUsed:8,ratio:0,localRatios:{press:0}},
    seconds:0
  });
  assert.ok(result.bottlenecks.some(issue=>issue.code==="OUTPUT_BLOCKED"&&issue.uid==="press"));
  assert.ok(result.bottlenecks.some(issue=>issue.code==="BACKPRESSURE"&&issue.uid==="belt-a"));
  assert.equal(result.summary.blockedLinks,2);
});

test("factory overview identifies a full merger input queue as downstream backpressure", () => {
  const buildings=[
    {uid:"belt-a",type:"belt",x:0,y:0,dir:1,item:{id:"ironOre",qty:1}},
    {uid:"merge",type:"catalog_merger",x:1,y:0,dir:1,mergeQueue:Array.from({length:8},()=>({payload:{id:"ironOre",qty:1}}))},
    {uid:"belt-b",type:"belt",x:2,y:0,dir:1,item:null}
  ];
  const result=analyzeFactoryOverview({
    buildings,
    getDefinition:type=>({belt:{kind:"belt"},catalog_merger:{kind:"utility",name:"합류기",station:"merger"}})[type],
    isBeltType:type=>type==="belt",
    directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],
    seconds:0
  });
  assert.equal(result.summary.blockedLinks,1);
  assert.ok(result.bottlenecks.some(issue=>issue.code==="BACKPRESSURE"&&issue.uid==="belt-a"));
});


test("fully occupied conveyor rings are detected in deterministic cycle order",()=>{
 const belts=[
  {uid:"A",type:"belt",x:0,y:0,dir:1,item:{id:"wood",qty:1}},
  {uid:"B",type:"belt",x:1,y:0,dir:2,item:{id:"stone",qty:1}},
  {uid:"C",type:"belt",x:1,y:1,dir:3,item:{id:"ironOre",qty:1}},
  {uid:"D",type:"belt",x:0,y:1,dir:0,item:{id:"coal",qty:1}}
 ];
 const byCell=new Map(belts.map(row=>[row.x+","+row.y,row]));
 const cycles=detectConveyorDeadlockCycles({
  buildings:belts,getBuildingAt:(x,y)=>byCell.get(x+","+y),
  isBelt:type=>type==="belt",
  directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}]
 });
 assert.equal(cycles.length,1);
 assert.deepEqual(cycles[0].beltUIDs,["A","B","C","D"]);
 assert.deepEqual(cycles[0].nextByUID,{A:"B",B:"C",C:"D",D:"A"});
});

test("an empty conveyor slot prevents a false deadlock classification",()=>{
 const belts=[
  {uid:"A",type:"belt",x:0,y:0,dir:1,item:{id:"wood",qty:1}},
  {uid:"B",type:"belt",x:1,y:0,dir:2,item:{id:"stone",qty:1}},
  {uid:"C",type:"belt",x:1,y:1,dir:3,item:{id:"ironOre",qty:1}},
  {uid:"D",type:"belt",x:0,y:1,dir:0,item:null}
 ];
 const byCell=new Map(belts.map(row=>[row.x+","+row.y,row]));
 const cycles=detectConveyorDeadlockCycles({buildings:belts,getBuildingAt:(x,y)=>byCell.get(x+","+y),isBelt:type=>type==="belt",directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}]});
 assert.equal(cycles.length,0);
});


test("distributor routing chooses the shortest directed path to a real sink",()=>{
 const source={uid:"D",type:"catalog_distributor",x:0,y:0,dir:0,floor:0};
 const buildings=[
  source,
  {uid:"dead-end",type:"belt",x:0,y:-1,dir:0},
  {uid:"cycle-a",type:"belt",x:1,y:0,dir:1},
  {uid:"cycle-b",type:"belt",x:2,y:0,dir:3},
  {uid:"valid-a",type:"belt",x:-1,y:0,dir:3},
  {uid:"valid-b",type:"belt",x:-2,y:0,dir:3},
  {uid:"warehouse",type:"warehouse",x:-3,y:0}
 ];
 const byCell=new Map(buildings.map(row=>[row.x+","+row.y,row]));
 const route=findConveyorSinkRoute({
  source,directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],
  getBuildingAt:(x,y)=>byCell.get(x+","+y),
  isBelt:type=>type==="belt",
  isSink:row=>["warehouse","storage","market","catalog_shipping_center"].includes(row.type),
  cursor:0
 });
 assert.ok(route);
 assert.equal(route.direction,3);
 assert.equal(route.sinkUID,"warehouse");
 assert.deepEqual(route.pathUIDs,["D","valid-a","valid-b","warehouse"]);
 assert.equal(route.distance,3);
});

test("distributor route planning terminates safely when every downstream belt is a closed loop",()=>{
 const source={uid:"D",type:"catalog_distributor",x:0,y:0,dir:0};
 const buildings=[
  source,
  {uid:"A",type:"belt",x:0,y:-1,dir:1},
  {uid:"B",type:"belt",x:1,y:-1,dir:2},
  {uid:"C",type:"belt",x:1,y:0,dir:3}
 ];
 const byCell=new Map(buildings.map(row=>[row.x+","+row.y,row]));
 const route=findConveyorSinkRoute({source,directions:[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}],
  getBuildingAt:(x,y)=>byCell.get(x+","+y),isBelt:type=>type==="belt",isSink:()=>false});
 assert.equal(route,null);
});
