import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

const packed = await readFile(new URL("./assets/industrial-equipment-mini.glb.gz.b64", import.meta.url), "utf8");
const glb = gunzipSync(Buffer.from(packed.replace(/\s+/g, ""), "base64"));

function parseGlb(buffer) {
  assert.equal(buffer.toString("ascii", 0, 4), "glTF", "asset must use the GLB container signature");
  assert.equal(buffer.readUInt32LE(4), 2, "asset must use glTF 2.0");
  assert.equal(buffer.readUInt32LE(8), buffer.length, "declared GLB length must match the file");
  let offset = 12;
  let document = null;
  let binary = null;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32LE(offset);
    const type = buffer.readUInt32LE(offset + 4);
    offset += 8;
    const chunk = buffer.subarray(offset, offset + length);
    offset += length;
    if (type === 0x4e4f534a) document = JSON.parse(chunk.toString("utf8").trim());
    if (type === 0x004e4942) binary = chunk;
  }
  return { document, binary };
}

const { document, binary } = parseGlb(glb);

test("industrial GLB archive decompresses and contains a valid glTF 2.0 document", () => {
  assert.ok(glb.length > 10000);
  assert.ok(document);
  assert.ok(binary);
  assert.equal(document.asset.version, "2.0");
  assert.ok(Array.isArray(document.scenes) && document.scenes.length > 0, "GLB must define at least one scene");
  assert.ok(Array.isArray(document.nodes) && document.nodes.length > 0, "GLB must define renderable scene nodes");
});

test("the industrial model pack contains separate tank, production and packaging families", () => {
  const names = document.nodes.map(node => node.name || "");
  for (const family of ["tank", "production", "packaging"]) {
    assert.ok(names.some(name => name.startsWith(family + "_")), "missing " + family + " family");
  }
  assert.ok(names.filter(name => name.startsWith("tank_")).length >= 5);
  assert.ok(names.filter(name => name.startsWith("production_")).length >= 5);
  assert.ok(names.filter(name => name.startsWith("packaging_")).length >= 5);
});

test("all exported meshes have indexed positions and PBR material definitions", () => {
  assert.ok(document.meshes.length >= 15);
  for (const mesh of document.meshes) {
    for (const primitive of mesh.primitives) {
      assert.ok(Number.isInteger(primitive.attributes.POSITION));
      assert.ok(Number.isInteger(primitive.indices));
      assert.equal(primitive.mode, 4);
      assert.ok(Number.isInteger(primitive.material));
    }
  }
  const materials = new Map(document.materials.map(material => [material.name, material]));
  for (const name of ["steel", "graphite", "white", "blue", "yellow", "glass", "rubber"]) {
    const material = materials.get(name);
    assert.ok(material, "missing material " + name);
    const pbr = material.pbrMetallicRoughness;
    assert.equal(pbr.baseColorFactor.length, 4);
    assert.ok(pbr.roughnessFactor >= 0 && pbr.roughnessFactor <= 1);
    assert.ok(pbr.metallicFactor >= 0 && pbr.metallicFactor <= 1);
  }
  assert.equal(materials.get("glass").alphaMode, "BLEND");
});
