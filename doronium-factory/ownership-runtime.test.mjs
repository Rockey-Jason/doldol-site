import test from "node:test";
import assert from "node:assert/strict";
import { snapshotOwnershipByDomain, validateOwnershipSnapshot, reconcileWorldOwnership, transferOwnershipAtomically, validateItemConservation, snapshotFluidOwnershipByLocation, validateFluidOwnershipSnapshot, reconcileWorldFluidOwnership, validateFluidConservation } from "./ownership-runtime.js";

test("snapshots every declared item ownership domain with item totals", () => {
  const state={
    runtime:{itemStacks:[{runtimeID:"IS-1",itemID:"ironOre",quantity:3,quality:95,purity:94,synthetic:false}]},
    nodes:{"4,5":{type:"meatTree",meatDrops:[{id:"meat:4,5:1",itemID:"doriMeat",qty:1,x:4,z:5,quality:90,purity:90}]}},
    buildings:[
      {uid:"m1",type:"smelter",input:{ironOre:2},inputMeta:{ironOre:{quality:92,purity:93}},inputStackIDs:{ironOre:["IS-2"]}},
      {uid:"m2",type:"smelter",output:{id:"ironPlate",qty:1,meta:{quality:91,purity:92}}},
      {uid:"b1",type:"belt",item:{id:"wire",qty:4,meta:{quality:89,purity:90}}},
      {uid:"merge",type:"catalog_merger",mergeQueue:[{payload:{id:"circuit",qty:2,meta:{quality:96,purity:95}}}]},
      {uid:"lift",type:"catalog_item_elevator",liftBuffer:{ironPlate:{quantity:5,quality:90,purity:90}}}
    ],
    deliveryLedger:[{claimId:"S-1",status:"IN_TRANSIT",cargo:{coal:12}}],
    warehouseStorage:{
      schemaVersion:1,nextStackId:2,
      warehouses:{
        "wh-a":{
          warehouseID:"wh-a",buildingType:"warehouse",capacity:100,
          stacks:[{
            stackID:"WH-wh-a-1",itemID:"ironPlate",quantity:4,
            quality:97,purity:96,synthetic:false,packaging:{stage:2},
            sourceStackIDs:["IS-WH-1"]
          }]
        }
      }
    }
  };
  state.runtime.physics={bodies:[
    {id:"CR-1",itemID:"ironPlate",quantity:1,payload:{id:"ironPlate",qty:1,meta:{quality:90,purity:90}},carried:true},
    {id:"CR-2",itemID:"wire",quantity:2,payload:{id:"wire",qty:2,meta:{quality:90,purity:90}},carried:false}
  ]};
  const snap=snapshotOwnershipByDomain(state);
  assert.equal(snap.domains.INVENTORY.length,1);
  assert.equal(snap.domains.GROUND_DROP.length,2);
  assert.equal(snap.domains.CARRIED.length,1);
  assert.equal(snap.domains.MACHINE_INPUT.length,1);
  assert.equal(snap.domains.MERGER_QUEUE.length,1);
  assert.equal(snap.domains.MERGER_QUEUE[0].ownerID,"MERGER_QUEUE:merge");
  assert.equal(snap.domains.MERGER_QUEUE[0].itemID,"circuit");
  assert.equal(snap.domains.MERGER_QUEUE[0].quantity,2);
  assert.equal(snap.domains.MACHINE_OUTPUT.length,1);
  assert.equal(snap.domains.CONVEYOR.length,1);
  assert.equal(snap.domains.ELEVATOR_BUFFER.length,1);
  assert.equal(snap.domains.WAREHOUSE_STORAGE.length,1);
  assert.equal(snap.domains.WAREHOUSE_STORAGE[0].quality,97);
  assert.equal(snap.domains.WAREHOUSE_STORAGE[0].purity,96);
  assert.equal(snap.domains.WAREHOUSE_STORAGE[0].packageStage,2);
  assert.deepEqual(snap.domains.WAREHOUSE_STORAGE[0].sourceStackIDs,["IS-WH-1"]);
  assert.equal(snap.domains.IN_TRANSIT.length,1);
  assert.equal(snap.quantityByItem.ironOre,5);
  assert.equal(snap.quantityByItem.ironPlate,11);
  assert.equal(validateOwnershipSnapshot(snap).valid,true);
});

test("empty state produces complete empty domain arrays", () => {
  const snap=snapshotOwnershipByDomain({runtime:{},buildings:[],nodes:{}});
  assert.equal(validateOwnershipSnapshot(snap).valid,true);
  assert.equal(snap.entryCount,0);
  assert.deepEqual(Object.values(snap.domains).map(rows=>rows.length),Array(13).fill(0));
});

test("reconciliation reports domain counts and tracked quantity without mutating state", () => {
  const state={runtime:{itemStacks:[{runtimeID:"IS-4",itemID:"quartz",quantity:7}]},buildings:[]};
  const before=JSON.stringify(state);
  const report=reconcileWorldOwnership(state);
  assert.equal(report.valid,true);
  assert.equal(report.totalTrackedQuantity,7);
  assert.equal(report.snapshot.quantityByItem.quartz,7);
  assert.equal(JSON.stringify(state),before);
});

test("validator rejects duplicate owner references and malformed quantities", () => {
  const snap=snapshotOwnershipByDomain({
    runtime:{itemStacks:[{runtimeID:"IS-1",itemID:"wood",quantity:2}]},
    buildings:[{uid:"dup",input:{wood:1},inputMeta:{}}]
  });
  snap.domains.INVENTORY.push({...snap.domains.INVENTORY[0]});
  snap.entryCount++;
  snap.domains.MACHINE_INPUT[0].quantity=0;
  const result=validateOwnershipSnapshot(snap);
  assert.equal(result.valid,false);
  assert.ok(result.errors.some(error=>error.startsWith("duplicate-ownership-ref:")));
  assert.ok(result.errors.some(error=>error.startsWith("invalid-ownership-quantity:")));
});

test("validator rejects a cached quantity total that differs from domain entries", () => {
  const snap=snapshotOwnershipByDomain({
    runtime:{itemStacks:[{runtimeID:"IS-1",itemID:"ironPlate",quantity:3}]},
    buildings:[]
  });
  snap.quantityByItem.ironPlate=4;
  const result=validateOwnershipSnapshot(snap);
  assert.equal(result.valid,false);
  assert.ok(result.errors.includes("ownership-item-total-mismatch:ironPlate"));
});

test("completed and lost delivery shipments are not counted as in transit", () => {
  const snap=snapshotOwnershipByDomain({
    runtime:{},buildings:[],
    deliveryLedger:[
      {claimId:"A",status:"DELIVERED",cargo:{coal:12}},
      {claimId:"B",status:"LOST",cargo:{wire:2}},
      {claimId:"C",status:"IN_TRANSIT",cargo:{ironPlate:3},cargoMeta:{ironPlate:{quality:98,purity:97,synthetic:false,sourceStackIDs:["IS-44"]}}}
    ]
  });
  assert.equal(snap.domains.IN_TRANSIT.length,1);
  assert.equal(snap.quantityByItem.ironPlate,3);
  assert.equal(snap.quantityByItem.coal,undefined);
});


test("snapshots palletized cargo as its own ownership domain", () => {
  const snap = snapshotOwnershipByDomain({
    runtime: { pallets: [{
      id: "PAL-1",
      stacks: [{
        stackID: "PAL-STACK-1", itemID: "ironPlate", quantity: 8,
        quality: 97, purity: 96, synthetic: false,
        packaging: { stage: 2 }, sourceStackIDs: ["IS-ORIGIN-1"]
      }]
    }] },
    buildings: []
  });
  assert.equal(snap.domains.PALLET.length, 1);
  assert.equal(snap.domains.PALLET[0].ownerID, "PALLET:PAL-1");
  assert.equal(snap.domains.PALLET[0].packageStage, 2);
  assert.deepEqual(snap.domains.PALLET[0].sourceStackIDs, ["IS-ORIGIN-1"]);
  assert.equal(snap.quantityByItem.ironPlate, 8);
  assert.equal(validateOwnershipSnapshot(snap).valid, true);
});

test("atomic ownership transfer commits all source stacks and custody events together", () => {
  const runtime = { custodyLedger: { schemaVersion: 1, nextEventID: 1, totalEventCount: 0, events: [] } };
  let state = { source: 5, destination: 0 };
  const result = transferOwnershipAtomically({
    runtime, itemID: "ironPlate", quantity: 5,
    fromOwner: "WAREHOUSE:W-1", toOwner: "INVENTORY", reason: "WAREHOUSE_WITHDRAWAL", tick: 10,
    snapshot: () => structuredClone(state),
    restore: before => { state = before; },
    withdraw: () => {
      const stacks = [
        { stackID: "W-1-A", itemID: "ironPlate", quantity: 2, quality: 96, purity: 95, synthetic: false },
        { stackID: "W-1-B", itemID: "ironPlate", quantity: 3, quality: 92, purity: 91, synthetic: false }
      ];
      state.source -= 5;
      return { ok: true, stacks };
    },
    deposit: stack => { state.destination += stack.quantity; return true; }
  });
  assert.equal(result.ok, true);
  assert.equal(result.transferred, 5);
  assert.deepEqual(state, { source: 0, destination: 5 });
  assert.equal(runtime.custodyLedger.events.length, 2);
  assert.equal(runtime.custodyLedger.events.reduce((sum, event) => sum + event.quantity, 0), 5);
  assert.ok(runtime.custodyLedger.events.every(event => event.reason === "WAREHOUSE_WITHDRAWAL"));
});

test("atomic ownership transfer rolls back source, destination and journal when destination rejects", () => {
  const runtime = { custodyLedger: { schemaVersion: 1, nextEventID: 1, totalEventCount: 0, events: [] } };
  let state = { source: 4, destination: 0 };
  const result = transferOwnershipAtomically({
    runtime, itemID: "wire", quantity: 4,
    fromOwner: "CONVEYOR:B-1", toOwner: "WAREHOUSE:W-1",
    snapshot: () => structuredClone(state),
    restore: before => { state = before; },
    withdraw: () => { state.source -= 4; return { ok: true, stacks: [{ itemID: "wire", quantity: 4 }] }; },
    deposit: () => false
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "DESTINATION_REJECTED");
  assert.deepEqual(state, { source: 4, destination: 0 });
  assert.equal(runtime.custodyLedger.events.length, 0);
  assert.equal(runtime.custodyLedger.nextEventID, 1);
});

test("atomic ownership transfer rolls back if source quantity does not match", () => {
  const runtime = { custodyLedger: { schemaVersion: 1, nextEventID: 1, totalEventCount: 0, events: [] } };
  let state = { source: 5, destination: 0 };
  const result = transferOwnershipAtomically({
    runtime, itemID: "circuit", quantity: 5,
    fromOwner: "MACHINE_OUTPUT:M-1", toOwner: "CARRIED:CR-1",
    snapshot: () => structuredClone(state),
    restore: before => { state = before; },
    withdraw: () => { state.source -= 4; return { ok: true, stacks: [{ itemID: "circuit", quantity: 4 }] }; },
    deposit: stack => { state.destination += stack.quantity; return true; }
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "SOURCE_QUANTITY_MISMATCH");
  assert.deepEqual(state, { source: 5, destination: 0 });
  assert.equal(runtime.custodyLedger.events.length, 0);
});


test("ownership snapshots reconcile exact item quantities independently in each owner domain", () => {
  const snap = snapshotOwnershipByDomain({
    runtime: {
      itemStacks: [
        { runtimeID: "INV-IRON-1", itemID: "ironPlate", quantity: 2, quality: 96, purity: 95 },
        { runtimeID: "INV-WIRE-1", itemID: "wire", quantity: 5, quality: 90, purity: 90 }
      ]
    },
    warehouseStorage: {
      schemaVersion: 1,
      warehouses: {
        "W-1": {
          warehouseID: "W-1",
          stacks: [{ stackID: "WH-IRON-1", itemID: "ironPlate", quantity: 1, quality: 96, purity: 95 }]
        }
      }
    },
    buildings: []
  });
  const result = validateOwnershipSnapshot(snap);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.equal(result.quantityByDomainAndItem.INVENTORY.ironPlate, 2);
  assert.equal(result.quantityByDomainAndItem.INVENTORY.wire, 5);
  assert.equal(result.quantityByDomainAndItem.WAREHOUSE_STORAGE.ironPlate, 1);
  assert.equal(result.quantityByDomainAndItem.WAREHOUSE_STORAGE.wire || 0, 0);
});

test("ownership validator detects per-domain item total tampering", () => {
  const snap = snapshotOwnershipByDomain({
    runtime: { itemStacks: [{ runtimeID: "INV-IRON-2", itemID: "ironPlate", quantity: 2 }] },
    buildings: []
  });
  snap.quantityByDomainAndItem.INVENTORY.ironPlate = 3;
  const result = validateOwnershipSnapshot(snap);
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("ownership-domain-item-total-mismatch:INVENTORY:ironPlate"));
});


test("package stage is inferred from canonical packaged IDs when legacy stack metadata is absent", () => {
  const snap = snapshotOwnershipByDomain({
    runtime: {
      itemStacks: [
        { runtimeID: "PACK-1", itemID: "pack1_coal", quantity: 2, quality: 94, purity: 93 },
        { runtimeID: "PACK-3", itemID: "pack3_ironPlate", quantity: 1, quality: 97, purity: 96 }
      ]
    },
    warehouseStorage: {
      schemaVersion: 1,
      warehouses: {
        "W-PACK": {
          warehouseID: "W-PACK",
          stacks: [{ stackID: "WH-PACK-2", itemID: "pack2_circuit", quantity: 4, quality: 91, purity: 90 }]
        }
      }
    },
    buildings: [{ uid: "PACKAGING-OUTPUT", output: { id: "pack3_coal", qty: 1, meta: { quality: 98, purity: 97 } } }]
  });
  assert.deepEqual(snap.domains.INVENTORY.map(row => row.packageStage), [1, 3]);
  assert.equal(snap.domains.WAREHOUSE_STORAGE[0].packageStage, 2);
  assert.equal(snap.domains.PACKAGING[0].packageStage, 3);
  assert.equal(validateOwnershipSnapshot(snap).valid, true);
});


test("maintenance spare parts are audited in an independent owner domain",()=>{
 const snap=snapshotOwnershipByDomain({
  runtime:{itemStacks:[]},
  buildings:[{
   uid:"M-REPAIR-1",type:"smelter",status:"MAINTENANCE",
   maintenanceJob:{materials:[
    {itemID:"ironPlate",quantity:2,quality:97,purity:96,synthetic:false,sourceStackIDs:["IS-A"]},
    {itemID:"bearing",quantity:1,quality:94,purity:93,synthetic:false,sourceStackIDs:["IS-B"]}
   ]}
  }]
 });
 assert.equal(snap.domains.MAINTENANCE_BUFFER.length,2);
 assert.equal(snap.quantityByDomainAndItem.MAINTENANCE_BUFFER.ironPlate,2);
 assert.equal(snap.quantityByDomainAndItem.MAINTENANCE_BUFFER.bearing,1);
 assert.equal(validateOwnershipSnapshot(snap).valid,true);
});


test("ordinary ownership transfers conserve every item quantity across domains", () => {
  const before = snapshotOwnershipByDomain({
    runtime: { itemStacks: [{ runtimeID: "IS-A", itemID: "ironPlate", quantity: 7 }] },
    buildings: []
  });
  const after = snapshotOwnershipByDomain({
    runtime: { itemStacks: [] },
    buildings: [{ uid: "warehouse-1", input: { ironPlate: 7 }, inputMeta: {} }]
  });
  const result = validateItemConservation({ before, after });
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.deepEqual(result.deltas, { ironPlate: 0 });
});

test("recipe accounting requires explicit consumed inputs and created outputs", () => {
  const result = validateItemConservation({
    before: { ironOre: 5, coal: 2 },
    after: { ironOre: 2, coal: 1, ironPlate: 3 },
    consumed: { ironOre: 3, coal: 1 },
    created: { ironPlate: 3 }
  });
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.deepEqual(result.expectedTotals, { ironOre: 2, coal: 1, ironPlate: 3 });
});

test("conservation audit detects missing, duplicated and silently transformed items", () => {
  const result = validateItemConservation({
    before: { ironOre: 5, ironPlate: 1 },
    after: { ironOre: 3, ironPlate: 2 }
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("item-conservation-mismatch:ironOre"));
  assert.ok(result.errors.includes("item-conservation-mismatch:ironPlate"));
});

test("conservation audit rejects unsafe or negative quantities without mutating inputs", () => {
  const before = { ironOre: 5 };
  const after = { ironOre: 4 };
  const created = { ironPlate: -1 };
  const snapshot = JSON.stringify({ before, after, created });
  const result = validateItemConservation({ before, after, created });
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("invalid-conservation-quantity:created:ironPlate"));
  assert.equal(JSON.stringify({ before, after, created }), snapshot);
});


test("atomic transfer rolls back domain state and custody journal when journal commit fails midway", () => {
  const runtime = { custodyLedger: {
    schemaVersion: 1, nextEventID: Number.MAX_SAFE_INTEGER - 1,
    totalEventCount: 0, events: []
  } };
  let state = { source: 2, destination: 0 };
  const initialLedger = structuredClone(runtime.custodyLedger);
  const result = transferOwnershipAtomically({
    runtime, itemID: "ironPlate", quantity: 2,
    fromOwner: "WAREHOUSE:W-1", toOwner: "INVENTORY",
    snapshot: () => ({ state: structuredClone(state), ledger: structuredClone(runtime.custodyLedger) }),
    restore: before => { state = before.state; runtime.custodyLedger = before.ledger; },
    withdraw: () => {
      state.source -= 2;
      return { ok: true, stacks: [
        { stackID: "WH-A", itemID: "ironPlate", quantity: 1 },
        { stackID: "WH-B", itemID: "ironPlate", quantity: 1 }
      ] };
    },
    deposit: stack => { state.destination += stack.quantity; return true; }
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "CUSTODY_COMMIT_FAILED");
  assert.deepEqual(state, { source: 2, destination: 0 });
  assert.deepEqual(runtime.custodyLedger, initialLedger);
});

test("atomic transfer reports rollback failure rather than hiding a partial-state risk", () => {
  const runtime = { custodyLedger: {
    schemaVersion: 1, nextEventID: 1, totalEventCount: 0, events: []
  } };
  let source = 3;
  const result = transferOwnershipAtomically({
    runtime, itemID: "wire", quantity: 3,
    fromOwner: "INVENTORY", toOwner: "WAREHOUSE:W-1",
    snapshot: () => ({ source }),
    restore: () => { throw new Error("restore fixture failed"); },
    withdraw: () => { source = 0; return { ok: true, stacks: [{ itemID: "wire", quantity: 3 }] }; },
    deposit: () => false
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "ROLLBACK_FAILED");
  assert.equal(result.failureReason, "DESTINATION_REJECTED");
  assert.match(result.rollbackError, /restore fixture failed/);
  assert.equal(source, 0);
});


test("fluid ownership audit counts deposits, tanks, and whole plus fractional machine buffers in litres", () => {
  const state = {
    nodes: {
      "1,1": { type: "water", amount: 10, max: 100 },
      "2,2": { type: "oil", amount: 5, max: 50 }
    },
    buildings: [
      { uid: "tank-water", type: "fluidTank", fluidType: "water", fluidAmount: 4.25, fluidCapacityL: 50 },
      { uid: "refinery", type: "catalog_refinery", input: { crudeOil: 2, waterBucket: 3 }, fluidRemainders: { crudeOil: 0.125 } },
      { uid: "pipe-1", type: "fluidPipe" }
    ]
  };
  const before = JSON.stringify(state);
  const snapshot = snapshotFluidOwnershipByLocation(state);
  const report = validateFluidOwnershipSnapshot(snapshot);
  assert.equal(report.valid, true, JSON.stringify(report.errors));
  assert.equal(report.complete, false);
  assert.ok(report.unsupportedLocations.includes("PIPE_SEGMENT_VOLUME_AND_STATE"));
  assert.equal(snapshot.litersByFluid.water, 14.25);
  assert.equal(snapshot.litersByFluid.crudeOil, 7.125);
  assert.equal(snapshot.entries.find(row => row.locationID === "refinery:crudeOil").volumeL, 2.125);
  assert.equal(JSON.stringify(state), before);
});

test("fluid ownership audit rejects untyped, negative and over-capacity storage", () => {
  const report = reconcileWorldFluidOwnership({
    nodes: { "3,3": { type: "water", amount: -1, max: 5 } },
    buildings: [
      { uid: "bad-tank", type: "fluidTank", fluidType: null, fluidAmount: 5, fluidCapacityL: 4 },
      { uid: "bad-machine", type: "machine", input: { water: -0.25 }, fluidRemainders: {} }
    ]
  });
  assert.equal(report.valid, false);
  assert.ok(report.errors.some(error => error.startsWith("invalid-fluid-volume:")));
  assert.ok(report.errors.some(error => error.startsWith("missing-fluid-type:")));
  assert.ok(report.errors.some(error => error.startsWith("fluid-capacity-exceeded:")));
});

test("fluid ownership audit detects duplicate owners and modified totals", () => {
  const snapshot = snapshotFluidOwnershipByLocation({
    nodes: { "4,4": { type: "water", amount: 3, max: 10 } },
    buildings: []
  });
  snapshot.entries.push({ ...snapshot.entries[0] });
  snapshot.entryCount++;
  snapshot.litersByFluid.water = 7;
  const result = validateFluidOwnershipSnapshot(snapshot);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.startsWith("duplicate-fluid-owner:")));
  assert.ok(result.errors.includes("fluid-total-mismatch:water"));
});

test("fluid conservation accepts declared production/consumption and detects silent loss", () => {
  const before = { water: 10, crudeOil: 4 };
  const after = { water: 7, crudeOil: 6 };
  const conserved = validateFluidConservation({
    before, after, created: { crudeOil: 2 }, consumed: { water: 3 }
  });
  assert.equal(conserved.valid, true, JSON.stringify(conserved.errors));
  const lost = validateFluidConservation({ before: { water: 10 }, after: { water: 9.875 } });
  assert.equal(lost.valid, false);
  assert.ok(lost.errors.includes("fluid-conservation-mismatch:water"));
});

test("merger queue is a distinct custody domain matching its journal owner prefix", () => {
  const snapshot = snapshotOwnershipByDomain({
    runtime: {}, buildings: [{
      uid: "merge-9", type: "catalog_merger",
      mergeQueue: [{ payload: { id: "ironPlate", qty: 2, meta: { quality: 95, purity: 96, sourceStackIDs: ["IS-90"] } } }]
    }]
  });
  assert.equal(snapshot.domains.MACHINE_INPUT.length, 0);
  assert.equal(snapshot.domains.MERGER_QUEUE.length, 1);
  assert.equal(snapshot.domains.MERGER_QUEUE[0].ownerID, "MERGER_QUEUE:merge-9");
  assert.deepEqual(snapshot.domains.MERGER_QUEUE[0].sourceStackIDs, ["IS-90"]);
  assert.equal(validateOwnershipSnapshot(snapshot).valid, true);
});

test("fluid buffer audit rejects negative whole litres even when positive fractional carry cancels them", () => {
  const report = reconcileWorldFluidOwnership({
    nodes: {},
    buildings: [{ uid: "corrupt-buffer", type: "catalog_refinery", input: { water: -1 }, fluidRemainders: { water: 2 } }]
  });
  assert.equal(report.valid, false);
  assert.ok(report.errors.some(error => error.startsWith("invalid-fluid-component-volume:") && error.endsWith(":wholeInput")));
});

test("fluid buffer audit preserves zero-sum corrupt components for validation", () => {
  const report = reconcileWorldFluidOwnership({
    nodes: {},
    buildings: [{
      uid: "zero-sum-corruption", type: "catalog_refinery",
      input: { water: -1 }, fluidRemainders: { water: 1 }
    }]
  });
  assert.equal(report.snapshot.entries.length, 1);
  assert.equal(report.snapshot.entries[0].volumeL, 0);
  assert.equal(report.valid, false);
  assert.ok(report.errors.some(error => error.startsWith("invalid-fluid-component-volume:") && error.endsWith(":wholeInput")));
});

test("fluid ownership and conservation audits reject unknown fluid identifiers", () => {
  const ownership = reconcileWorldFluidOwnership({
    nodes: {},
    buildings: [{ uid: "bad-fluid-tank", type: "fluidTank", fluidType: "unknownLiquid", fluidAmount: 1, fluidCapacityL: 10 }]
  });
  const conservation = validateFluidConservation({
    before: { unknownLiquid: 1 }, after: { unknownLiquid: 1 }
  });
  assert.equal(ownership.valid, false);
  assert.ok(ownership.errors.some(error => error.startsWith("unknown-fluid-type:")));
  assert.equal(conservation.valid, false);
  assert.ok(conservation.errors.some(error => error.startsWith("unknown-fluid-conservation-type:")));
});
