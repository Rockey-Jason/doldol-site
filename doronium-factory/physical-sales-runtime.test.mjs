import test from "node:test";
import assert from "node:assert/strict";
import { isInsideSalesIntake, resolvePhysicalSale, PHYSICAL_SALES_INTAKE_RADIUS } from "./physical-sales-runtime.js";

const resources = {
  wood: { name: "목재", price: 3, kind: "resource" },
  doronium_normal: { name: "일반 도로늄", price: 120, kind: "doronium" },
  machine_press: { name: "프레스", price: 500, kind: "machine" }
};
const catalog = {
  pack1_wood: { name: "1차 포장 목재", price: 12, kind: "packaged" },
  pack2_wood: { name: "2차 포장 목재", price: 18, kind: "packaged" },
  pack3_doronium_normal: { name: "3차 포장 도로늄", price: 900, kind: "packaged" }
};

test("industrial sales intake accepts raw materials and unwrapped Doronium", () => {
  assert.deepEqual(resolvePhysicalSale("wood", 4, "salesShop", { resources, catalog }), {
    ok: true, station: "salesShop", itemID: "wood", quantity: 4, packageStage: null, unitPrice: 3, revenue: 12
  });
  assert.equal(resolvePhysicalSale("doronium_normal", 2, "salesShop", { resources, catalog }).revenue, 240);
});

test("industrial sales intake rejects packaged products and machinery", () => {
  assert.equal(resolvePhysicalSale("pack1_wood", 1, "salesShop", { resources, catalog }).reason, "PACKAGED_REQUIRES_HARBOR");
  assert.equal(resolvePhysicalSale("machine_press", 1, "salesShop", { resources, catalog }).reason, "ITEM_NOT_MARKETABLE");
});

test("harbor accepts each package tier but never loose materials", () => {
  for (const [id, stage] of [["pack1_wood", 1], ["pack2_wood", 2], ["pack3_doronium_normal", 3]]) {
    const sale = resolvePhysicalSale(id, 5, "harbor", { resources, catalog });
    assert.equal(sale.ok, true);
    assert.equal(sale.packageStage, stage);
  }
  assert.equal(resolvePhysicalSale("wood", 1, "harbor", { resources, catalog }).reason, "HARBOR_REQUIRES_PACKAGED");
});

test("sale validation rejects invalid quantities, prices and unsafe totals", () => {
  assert.equal(resolvePhysicalSale("wood", 0, "salesShop", { resources, catalog }).reason, "INVALID_QUANTITY");
  assert.equal(resolvePhysicalSale("unknown", 1, "salesShop", { resources, catalog }).reason, "UNKNOWN_ITEM");
  assert.equal(resolvePhysicalSale("wood", Number.MAX_SAFE_INTEGER, "salesShop", { resources, catalog }).reason, "REVENUE_OVERFLOW");
});

test("intake trigger only accepts uncarried ground cargo within its 3D zone", () => {
  const position = { x: 100, z: 200 };
  assert.equal(isInsideSalesIntake({ x: 100, y: 10, z: 200 }, position), true);
  assert.equal(isInsideSalesIntake({ x: 100 + PHYSICAL_SALES_INTAKE_RADIUS + 1, y: 10, z: 200 }, position), false);
  assert.equal(isInsideSalesIntake({ x: 100, y: 29, z: 200 }, position), false);
  assert.equal(isInsideSalesIntake({ x: 100, y: -1, z: 200 }, position), false, "below-ground cargo cannot enter a ground-level sales intake");
  assert.equal(isInsideSalesIntake({ x: 100, y: 10, z: 200, carried: true }, position), false);
});
