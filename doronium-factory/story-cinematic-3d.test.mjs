import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DORONIUM_STORY_SCENES } from "./story-cinematic-3d.js";

test("the 3D prologue has one authored scene for each story chapter", () => {
  assert.equal(DORONIUM_STORY_SCENES.length, 8);
  assert.deepEqual(DORONIUM_STORY_SCENES.map(scene => scene.id), [
    "factory-awakens", "dori-origin", "meat-tree", "enchanted-material",
    "first-doronium", "crystal-families", "automation-shipping", "infinity-fusion"
  ]);
  for (const scene of DORONIUM_STORY_SCENES) {
    assert.equal(scene.camera.length, 3);
    assert.equal(scene.target.length, 3);
    assert.ok(scene.caption.length > 5);
    assert.ok(scene.camera.every(Number.isFinite));
    assert.ok(scene.target.every(Number.isFinite));
  }
});

test("the cinematic reuses the approved procedural models instead of replacing the story with placeholders", () => {
  const source = readFileSync(new URL("./story-cinematic-3d.js", import.meta.url), "utf8");
  for (const token of [
    "createPremiumDoriModel", "createPremiumEngineerModel", "createPremiumMeatTreeModel",
    "createPremiumResourceItemModel", "THREE.WebGLRenderer", "ACESFilmicToneMapping",
    "CRYSTAL_IDS", "scene-08-infinity-fusion", "ResizeObserver", "setVisible"
  ]) assert.ok(source.includes(token), "missing cinematic contract: " + token);
});

test("story runtime is connected without changing save state or the prologue's authored text", () => {
  const runtime = readFileSync(new URL("./factory.js", import.meta.url), "utf8");
  const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.ok(runtime.includes("createDoroniumStoryCinematic"));
  assert.ok(runtime.includes("storyCinematic3D.setScene(storySceneIndex)"));
  assert.ok(runtime.includes("storyCinematic3D.setVisible(true)"));
  assert.ok(runtime.includes("storyCinematic3D?.setVisible(false)"));
  assert.ok(page.includes('id="story-scene-art"'));
  assert.ok(page.includes("실시간 3D 시네마틱"));
  assert.ok(runtime.includes("THE FIRST DORONIUM"));
  assert.ok(runtime.includes("15종의 도로늄 계열"));
});
