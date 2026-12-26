import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DORI_3D_SHARED_MODELS, DORI_3D_THREE_VERSION, DORI_3D_GLTF_ASSETS, parsePremiumGlb } from "./dori-3d-sprite-renderer.js";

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
    "the original game artwork remains active", 'powerPreference: "low-power"'
  ]) assert.ok(source.includes(token), "missing shared model contract: " + token);
});

test("targeted games are wired to the shared model runtime without replacing their game loop", () => {
  const root = new URL("../../", import.meta.url);
  const pages = [
    ["dori-throw.html", 'drawTo2D(ctx,"dori"'],
    ["dori-full-throttle.html", 'drawTo2D(ctx,"dori"'],
    ["dog-sailer/index.html", 'drawTo2D(ctx,"dori"'],
    ["dog-sailer/index.html", "drawTo2D(ctx,'boat'"],
    ["rockey-clicker.html", 'data-dori-3d-model="coin"']
  ];
  for (const [path, expected] of pages) {
    const html = readFileSync(new URL(path, root), "utf8");
    assert.ok(html.includes(expected), path + " is missing " + expected);
  }
});


class TestTransform {
  set() {}
  fromArray() {}
}
class TestGroup {
  constructor() {
    this.children = [];
    this.position = new TestTransform();
    this.quaternion = new TestTransform();
    this.scale = new TestTransform();
    this.name = "";
  }
  add(child) { this.children.push(child); child.parent = this; }
}
class TestGeometry {
  constructor() { this.attributes = {}; }
  setAttribute(name, value) { this.attributes[name] = value; }
  setIndex(value) { this.index = value; }
  computeBoundingSphere() {}
}
class TestMesh {
  constructor(geometry, material) {
    this.geometry = geometry;
    this.material = material;
    this.name = "";
    this.castShadow = false;
    this.receiveShadow = false;
  }
}
class TestColor {
  setRGB(r, g, b) { this.rgb = [r, g, b]; return this; }
}
class TestMaterial {
  constructor(options) { this.options = options; }
}
class TestBufferAttribute {
  constructor(array, itemSize, normalized = false) {
    this.array = array;
    this.itemSize = itemSize;
    this.normalized = normalized;
  }
}
const TestTHREE = {
  Group: TestGroup,
  BufferGeometry: TestGeometry,
  Mesh: TestMesh,
  Color: TestColor,
  MeshStandardMaterial: TestMaterial,
  BufferAttribute: TestBufferAttribute,
  FrontSide: 0,
  DoubleSide: 2
};

function makeMinimalGlb() {
  const binary = new Uint8Array(80);
  const floats = new Float32Array([
    0, 0, 0, 1, 0, 0, 0, 1, 0,
    0, 0, 1, 0, 0, 1, 0, 0, 1
  ]);
  binary.set(new Uint8Array(floats.buffer), 0);
  new DataView(binary.buffer).setUint16(72, 0, true);
  new DataView(binary.buffer).setUint16(74, 1, true);
  new DataView(binary.buffer).setUint16(76, 2, true);
  const document = {
    asset: { version: "2.0", generator: "Blender GLB regression fixture" },
    buffers: [{ byteLength: 78 }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 36 },
      { buffer: 0, byteOffset: 72, byteLength: 6 }
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: "VEC3" },
      { bufferView: 1, componentType: 5126, count: 3, type: "VEC3" },
      { bufferView: 2, componentType: 5123, count: 3, type: "SCALAR" }
    ],
    materials: [{ name: "Ivory PBR", pbrMetallicRoughness: {
      baseColorFactor: [0.9, 0.85, 0.7, 1], metallicFactor: 0.1, roughnessFactor: 0.7
    }}],
    meshes: [{ name: "Dori_Test_Mesh", primitives: [{
      attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0
    }]}],
    nodes: [
      { name: "Dori_Root", children: [1] },
      { name: "Dori_Body_Tan", mesh: 0, translation: [0, 0, 0.08] }
    ]
  };
  const encoder = new TextEncoder();
  const jsonBytes = encoder.encode(JSON.stringify(document));
  const paddedJsonLength = Math.ceil(jsonBytes.length / 4) * 4;
  const totalLength = 12 + 8 + paddedJsonLength + 8 + binary.length;
  const output = new ArrayBuffer(totalLength);
  const view = new DataView(output);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLength, true);
  view.setUint32(12, paddedJsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(output, 20, paddedJsonLength).fill(0x20);
  new Uint8Array(output, 20, jsonBytes.length).set(jsonBytes);
  const binHeader = 20 + paddedJsonLength;
  view.setUint32(binHeader, binary.length, true);
  view.setUint32(binHeader + 4, 0x004e4942, true);
  new Uint8Array(output, binHeader + 8, binary.length).set(binary);
  return output;
}

test("Blender GLB asset manifest includes every shared model family", () => {
  assert.deepEqual(Object.keys(DORI_3D_GLTF_ASSETS).sort(), [...DORI_3D_SHARED_MODELS].sort());
  assert.equal(DORI_3D_GLTF_ASSETS.dori.file, "dori-plush-premium.glb");
  assert.equal(DORI_3D_GLTF_ASSETS.meat.file, "dori-meat-premium.glb");
  assert.equal(DORI_3D_GLTF_ASSETS["meat-tree"].file, "meat-tree-premium.glb");
});

test("Blender GLB parser reads PBR meshes and finds root nodes from Blender GLB", () => {
  const model = parsePremiumGlb(TestTHREE, makeMinimalGlb());
  assert.equal(model.name, "Blender GLB regression fixture");
  assert.equal(model.children.length, 1);
  assert.equal(model.children[0].name, "Dori_Root");
  const doriBody = model.children[0].children[0];
  assert.equal(doriBody.name, "Dori_Body_Tan");
  const primitiveGroup = doriBody.children[0];
  assert.equal(primitiveGroup.name, "Dori_Test_Mesh");
  const body = primitiveGroup.children[0];
  assert.equal(body.name, "Dori_Test_Mesh");
  assert.equal(body.geometry.attributes.position.array.length, 9);
  assert.equal(body.geometry.attributes.normal.array.length, 9);
  assert.equal(body.geometry.index.array.length, 3);
  assert.equal(body.material.options.metalness, 0.1);
  assert.equal(body.material.options.roughness, 0.7);
});

test("Blender GLB parser rejects truncated and non-GLB inputs", () => {
  assert.throws(() => parsePremiumGlb(TestTHREE, new ArrayBuffer(4)), /valid GLB/);
  const invalid = makeMinimalGlb();
  new DataView(invalid).setUint32(0, 0, true);
  assert.throws(() => parsePremiumGlb(TestTHREE, invalid), /valid GLB/);
});


test("published Blender GLB requests use a fresh cache key", () => {
  const source = readFileSync(new URL("./dori-3d-sprite-renderer.js", import.meta.url), "utf8");
  assert.ok(source.includes('config.file + "?v=2"'));
});
