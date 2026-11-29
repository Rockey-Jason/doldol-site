import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_LOGISTICS_QUEUE_PACKETS,MAX_LOGISTICS_QUEUE_UNITS,
  normalizeLogisticsPayload,logisticsQueueUnits,canEnqueueLogisticsPayload,validateLogisticsState,
  enqueueLogisticsPayload,dequeueLogisticsPayload,sorterMatchesPayload,
  chooseRoundRobinRoute,canAcceptShipmentPayload,acceptShipmentPayload,loadShipmentQueue,shipmentQueueUnits,advanceShipment
} from "./logistics-runtime.js";

test("logistics payload normalization preserves and bounds item provenance",()=>{
  const payload=normalizeLogisticsPayload({id:"ironPlate",qty:3,stackID:"stack-1",meta:{quality:130,purity:72,synthetic:true}});
  assert.deepEqual(payload,{id:"ironPlate",qty:3,stackID:"stack-1",meta:{quality:100,purity:72,synthetic:true}});
  assert.equal(normalizeLogisticsPayload({id:"",qty:1}),null);
  assert.equal(normalizeLogisticsPayload({id:"ironPlate",qty:0}),null);
});

test("merger queue preserves FIFO order, quantity and per-payload metadata",()=>{
  const merger={logisticsQueue:[]};
  assert.equal(enqueueLogisticsPayload(merger,{id:"ironOre",qty:2,meta:{quality:81,purity:88,synthetic:false},stackID:"a"}),true);
  assert.equal(enqueueLogisticsPayload(merger,{id:"copperOre",qty:4,meta:{quality:96,purity:93,synthetic:true},stackID:"b"}),true);
  assert.equal(logisticsQueueUnits(merger),6);
  assert.deepEqual(dequeueLogisticsPayload(merger),{id:"ironOre",qty:2,meta:{quality:81,purity:88,synthetic:false},stackID:"a"});
  assert.deepEqual(dequeueLogisticsPayload(merger),{id:"copperOre",qty:4,meta:{quality:96,purity:93,synthetic:true},stackID:"b"});
  assert.equal(dequeueLogisticsPayload(merger),null);
  assert.equal(merger.logisticsQueuedUnits,0);
});

test("merger queue enforces packet and total-unit capacity without dropping cargo",()=>{
  const merger={logisticsQueue:[]};
  assert.equal(canEnqueueLogisticsPayload(merger,{id:"stone",qty:MAX_LOGISTICS_QUEUE_UNITS}),true);
  assert.equal(enqueueLogisticsPayload(merger,{id:"stone",qty:MAX_LOGISTICS_QUEUE_UNITS}),true);
  assert.equal(canEnqueueLogisticsPayload(merger,{id:"ironOre",qty:1}),false);
  assert.equal(enqueueLogisticsPayload(merger,{id:"ironOre",qty:1}),false);
  assert.equal(logisticsQueueUnits(merger),MAX_LOGISTICS_QUEUE_UNITS);

  const packetLimited={logisticsQueue:[]};
  for(let i=0;i<MAX_LOGISTICS_QUEUE_PACKETS;i++)assert.equal(enqueueLogisticsPayload(packetLimited,{id:"stone",qty:1}),true);
  assert.equal(enqueueLogisticsPayload(packetLimited,{id:"stone",qty:1}),false);
  assert.equal(packetLimited.logisticsQueue.length,MAX_LOGISTICS_QUEUE_PACKETS);
});

test("sorter supports exact item, resource category, quality and purity rules",()=>{
  const payload={id:"ironPlate",qty:2,meta:{quality:94,purity:88}};
  const resources={ironPlate:{kind:"material"},ironOre:{kind:"raw"}};
  assert.equal(sorterMatchesPayload({mode:"item",filterItemId:"ironPlate"},payload,resources),true);
  assert.equal(sorterMatchesPayload({mode:"item",filterItemId:"copperOre"},payload,resources),false);
  assert.equal(sorterMatchesPayload({mode:"category",filterCategory:"material"},payload,resources),true);
  assert.equal(sorterMatchesPayload({mode:"category",filterCategory:"raw"},payload,resources),false);
  assert.equal(sorterMatchesPayload({mode:"min_quality",minQuality:92},payload,resources),true);
  assert.equal(sorterMatchesPayload({mode:"min_quality",minQuality:96},payload,resources),false);
  assert.equal(sorterMatchesPayload({mode:"min_purity",minPurity:90},payload,resources),false);
  assert.equal(sorterMatchesPayload({mode:"min_purity",minPurity:88},payload,resources),true);
});

test("distributor selects a free port in stable round-robin order",()=>{
  const directions=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}];
  const first=chooseRoundRobinRoute({baseDirection:1,cursor:0,directions,canAccept:dir=>dir===3||dir===1});
  assert.deepEqual(first,{direction:1,nextCursor:1,relativeIndex:0});
  const second=chooseRoundRobinRoute({baseDirection:1,cursor:first.nextCursor,directions,canAccept:dir=>dir===3||dir===1});
  assert.deepEqual(second,{direction:3,nextCursor:3,relativeIndex:2});
  const blocked=chooseRoundRobinRoute({baseDirection:0,cursor:0,directions,canAccept:()=>false});
  assert.equal(blocked,null);
});

test("shipping contract queues matching products and loads exact FIFO batches",()=>{
  const shipping={contractItemId:"ironPlate",contractBatchSize:5};
  assert.equal(canAcceptShipmentPayload(shipping,{id:"copperOre",qty:5}),false);
  assert.equal(acceptShipmentPayload(shipping,{id:"copperOre",qty:5}),false);
  assert.equal(acceptShipmentPayload(shipping,{id:"ironPlate",qty:2,meta:{quality:80,purity:90}}),true);
  assert.equal(shipping.shipmentProgress,undefined);
  assert.equal(shipmentQueueUnits(shipping),2);
  assert.equal(acceptShipmentPayload(shipping,{id:"ironPlate",qty:3,meta:{quality:100,purity:100,synthetic:true}}),true);
  assert.equal(shipmentQueueUnits(shipping),5);
  const loaded=loadShipmentQueue(shipping);
  assert.deepEqual(loaded,{loaded:5,started:true});
  assert.equal(shipmentQueueUnits(shipping),0);
  assert.equal(shipping.shipmentProgress,0);
  assert.equal(shipping.shipmentInTransit.quantity,5);
  assert.equal(shipping.shipmentInTransit.quality,92);
  assert.equal(shipping.shipmentInTransit.purity,96);
  assert.equal(shipping.shipmentInTransit.synthetic,true);
  assert.equal(acceptShipmentPayload(shipping,{id:"ironPlate",qty:1}),true);
  assert.equal(shipmentQueueUnits(shipping),1,"A second batch may queue while the first is in transit");
});

test("shipping queue enforces both packet and quantity capacity while in transit",()=>{
  const shipping={contractItemId:"ironPlate",contractBatchSize:20,shipmentInTransit:{itemID:"ironPlate",quantity:20,remainingSeconds:8}};
  assert.equal(acceptShipmentPayload(shipping,{id:"ironPlate",qty:MAX_LOGISTICS_QUEUE_UNITS}),true);
  assert.equal(shipmentQueueUnits(shipping),MAX_LOGISTICS_QUEUE_UNITS);
  assert.equal(canAcceptShipmentPayload(shipping,{id:"ironPlate",qty:1}),false);
  const packetLimited={contractItemId:"ironPlate",contractBatchSize:20};
  for(let index=0;index<MAX_LOGISTICS_QUEUE_PACKETS;index++)assert.equal(acceptShipmentPayload(packetLimited,{id:"ironPlate",qty:1}),true);
  assert.equal(acceptShipmentPayload(packetLimited,{id:"ironPlate",qty:1}),false);
  assert.equal(packetLimited.shipmentQueue.length,MAX_LOGISTICS_QUEUE_PACKETS);
});
test("shipping FIFO enforces packet and unit limits during an active shipment",()=>{
  const shipping={contractItemId:"ironPlate",contractBatchSize:20,shipmentInTransit:{itemID:"ironPlate",quantity:20,remainingSeconds:8}};
  assert.equal(acceptShipmentPayload(shipping,{id:"ironPlate",qty:MAX_LOGISTICS_QUEUE_UNITS}),true);
  assert.equal(shipmentQueueUnits(shipping),MAX_LOGISTICS_QUEUE_UNITS);
  assert.equal(canAcceptShipmentPayload(shipping,{id:"ironPlate",qty:1}),false);
  const packetLimited={contractItemId:"ironPlate",contractBatchSize:20};
  for(let i=0;i<MAX_LOGISTICS_QUEUE_PACKETS;i++)assert.equal(acceptShipmentPayload(packetLimited,{id:"ironPlate",qty:1}),true);
  assert.equal(acceptShipmentPayload(packetLimited,{id:"ironPlate",qty:1}),false);
  assert.equal(packetLimited.shipmentQueue.length,MAX_LOGISTICS_QUEUE_PACKETS);
});

test("freight contract completes after travel time and pays by quantity, quality and provenance",()=>{
  const natural={contractItemId:"ironPlate",contractBatchSize:2};
  acceptShipmentPayload(natural,{id:"ironPlate",qty:2,meta:{quality:100,purity:100,synthetic:false}});
  assert.equal(loadShipmentQueue(natural).started,true);
  assert.equal(advanceShipment(natural,3,100),null);
  const delivered=advanceShipment(natural,20,100);
  assert.equal(delivered.itemID,"ironPlate");
  assert.equal(delivered.quantity,2);
  assert.equal(delivered.payout,210);
  assert.equal(natural.shipped,2);
  assert.equal(natural.lastShipment,"ironPlate");
  assert.equal(natural.shipmentInTransit,null);
  assert.equal(natural.status,"SHIPPED");

  const synthetic={contractItemId:"ironPlate",contractBatchSize:1};
  acceptShipmentPayload(synthetic,{id:"ironPlate",qty:1,meta:{quality:100,purity:100,synthetic:true}});
  assert.equal(loadShipmentQueue(synthetic).started,true);
  const syntheticDelivery=advanceShipment(synthetic,100,100);
  assert.equal(syntheticDelivery.payout,78);
});

test("freight contracts split oversized packets and preserve the remainder for the next batch",()=>{
  const shipping={contractItemId:"ironPlate",contractBatchSize:5,shipmentProgress:3,shipmentQuality:90,shipmentPurity:90};
  assert.equal(canAcceptShipmentPayload(shipping,{id:"ironPlate",qty:3}),true);
  assert.equal(acceptShipmentPayload(shipping,{id:"ironPlate",qty:3,meta:{quality:100,purity:100}}),true);
  const loaded=loadShipmentQueue(shipping);
  assert.deepEqual(loaded,{loaded:2,started:true});
  assert.equal(shipping.shipmentInTransit.quantity,5);
  assert.equal(shipmentQueueUnits(shipping),1);
  assert.equal(shipping.shipmentQueue[0].qty,1,"One excess unit must stay queued rather than being lost");
  const invalid=validateLogisticsState({buildings:[{uid:"overfilled",type:"catalog_shipping_center",contractItemId:"ironPlate",contractBatchSize:5,shipmentProgress:6}],resources:{ironPlate:{}}});
  assert.equal(invalid.valid,false);
});
test("partial freight order never pays before its contracted quantity is loaded",()=>{
  const shipping={contractItemId:"stone",contractBatchSize:10};
  assert.equal(acceptShipmentPayload(shipping,{id:"stone",qty:4}),true);
  assert.deepEqual(loadShipmentQueue(shipping),{loaded:4,started:false});
  assert.equal(advanceShipment(shipping,100,2),null);
  assert.equal(shipping.shipped||0,0);
  assert.equal(shipping.shipmentProgress,4);
});

test("logistics save validator rejects malformed merger packets and invalid sorter/feed settings",()=>{
  const valid=validateLogisticsState({buildings:[
    {uid:"sorter",type:"catalog_sorter",sortMode:"min_quality",minQuality:90},
    {uid:"merger",type:"catalog_merger",logisticsQueue:[{id:"ironOre",qty:2,meta:{quality:90,purity:90,synthetic:false}}]},
    {uid:"machine",type:"smelter",feedMode:"belt_only"}
  ]});
  assert.equal(valid.valid,true);
  const invalid=validateLogisticsState({buildings:[
    {uid:"bad-sorter",type:"catalog_sorter",sortMode:"mystery"},
    {uid:"bad-merger",type:"catalog_merger",logisticsQueue:[{id:"",qty:0}]},
    {uid:"bad-machine",type:"smelter",feedMode:"infinite"}
  ]});
  assert.equal(invalid.valid,false);
  assert.ok(invalid.errors.includes("invalid-sort-mode:bad-sorter"));
  assert.ok(invalid.errors.includes("invalid-merger-payload:bad-merger"));
  assert.ok(invalid.errors.includes("invalid-machine-feed-mode:bad-machine"));
});

test("shipping validator checks contract and in-transit cargo fields",()=>{
  const valid=validateLogisticsState({buildings:[{
    uid:"shipping",type:"catalog_shipping_center",contractItemId:"ironPlate",contractBatchSize:10,
    shipmentInTransit:{itemID:"ironPlate",quantity:10,remainingSeconds:3}
  }],resources:{ironPlate:{name:"Iron Plate"}}});
  assert.equal(valid.valid,true);
  const invalid=validateLogisticsState({buildings:[{
    uid:"shipping",type:"catalog_shipping_center",contractItemId:"missing",
    shipmentInTransit:{itemID:"missing",quantity:0,remainingSeconds:-1}
  }],resources:{ironPlate:{}}});
  assert.equal(invalid.valid,false);
});
