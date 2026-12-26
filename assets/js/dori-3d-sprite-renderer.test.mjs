import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DORI_3D_SHARED_MODELS, DORI_3D_THREE_VERSION } from "./dori-3d-sprite-renderer.js";

test("shared 3D sprite library exposes all cross-game asset families", () => {
  assert.equal(DORI_3D_THREE_VERSION, "0.180.0");
  for (const id of ["dori", "engineer", "meat-tree", "doronium", "meat", "boat", "coin"]) {
    assert.ok(DORI_3D_SHARED_MODELS.includes(id), "missing shared model " + id);
  }
});

test("shared runtime uses repository-owned premium model builders and preserves a safe 2D fallback", () => {
  const source = readFileSync(new URL("./dori-3d-sprite-renderer.js", import.meta.url), "utf8");
  for (const token of [
    "createPremiumDoriModel", "createPremiumEngineerModel", "createPremiumMeatTreeModel",
    "createPremiumResourceItemModel", "drawTo2D", "mount", "Dori 3D",
    "the original game artwork remains active", "powerPreference: \\"low-power\\""
  ]) assert.ok(source.includes(token), "missing shared model contract: " + token);
});

test("targeted games are wired to the shared model runtime without replacing their game loop", () => {
  const root = new URL("../../", import.meta.url);
  const pages = [
    ["dori-throw.html", "drawTo2D(ctx, \\"dori\\""],
    ["dori-full-throttle.html", "drawTo2D(ctx,\\"dori\\""],
    ["dog-sailer/index.html", "drawTo2D(ctx,\\"dori\\""],
    ["dog-sailer/index.html", "drawTo2D(ctx,\\"boat\\""],
    ["rockey-clicker.html", "data-dori-3d-model=\\"coin\\""]
  ];
  for (const [path, expected] of pages) {
    const html = readFileSync(new URL(path, root), "utf8");
    assert.ok(html.includes(expected), path + " is missing " + expected);
  }
});
