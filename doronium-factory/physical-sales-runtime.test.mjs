import assert from "node:assert/strict";
import { classifyPhysicalSale, settlePhysicalSale } from "./physical-sales-runtime.js";

const raw = { destination:"salesShop", itemID:"ironOre", itemKind:"raw", quantity:5, unitPrice:4 };
assert.deepEqual(classifyPhysicalSale(raw), {
  ok:true,destination:"salesShop",itemID:"ironOre",quantity:5,unitPrice:4,revenue:20,packageStage:null
});
assert.equal(classifyPhysicalSale({...raw,itemID:"pack1_ironPlate",itemKind:"packaged"}).reason,
  "PACKAGED_ITEMS_REQUIRE_HARBOR");
assert.equal(classifyPhysicalSale({...raw,itemID:"infinity",itemKind:"doronium"}).reason,"ITEM_NOT_ACCEPTED");
assert.equal(classifyPhysicalSale({...raw,destination:"harbor"}).reason,"HARBOR_REQUIRES_PACKAGED_ITEM");
assert.equal(classifyPhysicalSale({...raw,destination:"harbor",itemID:"pack3_superDoronium",itemKind:"packaged"}).packageStage,3);
assert.equal(classifyPhysicalSale({...raw,destination:"harbor",itemID:"pack3_superDoronium",itemKind:"packaged",bayStage:2}).reason,"WRONG_PACKAGE_BAY");
assert.equal(classifyPhysicalSale({...raw,quantity:0}).reason,"INVALID_QUANTITY");
assert.equal(classifyPhysicalSale({...raw,unitPrice:Number.MAX_SAFE_INTEGER}).reason,"INVALID_PRICE");

const state={money:100,stats:{sold:0,deliveryRevenue:0},physicalSalesLedger:[]};
const sold=settlePhysicalSale(state,{...raw,saleID:"SALE-CR-1",tick:42,quality:97,purity:96,synthetic:false,sourceStackIDs:["STACK-A","STACK-A"]});
assert.equal(sold.ok,true);
assert.equal(state.money,120);
assert.equal(state.stats.sold,5);
assert.equal(state.stats.marketRevenue,20);
assert.deepEqual(sold.receipt.sourceStackIDs,["STACK-A"]);
assert.equal(sold.receipt.tick,42);
assert.equal(settlePhysicalSale(state,{...raw,saleID:"SALE-CR-1"}).reason,"DUPLICATE_SALE");
assert.equal(state.money,120,"duplicate receipts must not pay twice");

const harborState={money:0,stats:{sold:0,deliveryRevenue:0}};
const harbor=settlePhysicalSale(harborState,{
  saleID:"SALE-CR-2",destination:"harbor",itemID:"pack2_circuitBox",itemKind:"packaged",
  quantity:3,unitPrice:250,tick:80,quality:99,purity:98,synthetic:false
});
assert.equal(harbor.ok,true);
assert.equal(harbor.receipt.packageStage,2);
assert.equal(harborState.money,750);
assert.equal(harborState.stats.sold,3);
assert.equal(harborState.stats.deliveryRevenue,750);

console.log("PASS: Physical sales destination rules, package tiers, provenance and duplicate settlement");
