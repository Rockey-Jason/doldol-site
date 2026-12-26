
const DORI_3D_GLTF_ASSETS = Object.freeze({
  dori: { file: "dori-plush-premium.glb", scale: 95 },
  engineer: { file: "engineer-premium.glb", scale: 13 },
  "meat-tree": { file: "meat-tree-premium.glb", scale: 9 },
  doronium: { file: "doronium-crystal-premium.glb", scale: 26 },
  meat: { file: "dori-meat-premium.glb", scale: 115 },
  boat: { file: "boat-premium.glb", scale: 5.8 },
  coin: { file: "coin-premium.glb", scale: 80 }
});
const glbLoads = new Map();

const GLB_COMPONENTS = Object.freeze({
  5120: { bytes: 1, ArrayType: Int8Array, read: "getInt8", signed: true },
  5121: { bytes: 1, ArrayType: Uint8Array, read: "getUint8", signed: false },
  5122: { bytes: 2, ArrayType: Int16Array, read: "getInt16", signed: true },
  5123: { bytes: 2, ArrayType: Uint16Array, read: "getUint16", signed: false },
  5125: { bytes: 4, ArrayType: Uint32Array, read: "getUint32", signed: false },
  5126: { bytes: 4, ArrayType: Float32Array, read: "getFloat32", signed: true, floating: true }
});
const GLB_TYPE_WIDTH = Object.freeze({
  SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16
});

function readGlbAccessor(document, binary, accessorIndex, asIndices = false) {
  const accessor = document.accessors?.[accessorIndex];
  if (!accessor || accessor.sparse) throw new Error("Unsupported or missing GLB accessor " + accessorIndex);
  const bufferView = document.bufferViews?.[accessor.bufferView];
  if (!bufferView || bufferView.buffer !== 0) throw new Error("Missing GLB buffer view " + accessorIndex);
  const format = GLB_COMPONENTS[accessor.componentType];
  const width = GLB_TYPE_WIDTH[accessor.type];
  if (!format || !width) throw new Error("Unsupported GLB accessor format " + accessorIndex);
  const count = accessor.count;
  const elementBytes = format.bytes * width;
  const stride = bufferView.byteStride || elementBytes;
  const start = (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);
  const dataView = new DataView(binary.buffer, binary.byteOffset, binary.byteLength);
  const littleEndian = format.bytes > 1;
  const values = asIndices ? new format.ArrayType(count * width) : new Float32Array(count * width);
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < width; column++) {
      const offset = start + row * stride + column * format.bytes;
      let value = dataView[format.read](offset, littleEndian);
      if (!asIndices && accessor.normalized && !format.floating) {
        const max = format.signed
          ? (Math.pow(2, format.bytes * 8 - 1) - 1)
          : (Math.pow(2, format.bytes * 8) - 1);
        value = format.signed ? Math.max(value / max, -1) : value / max;
      }
      values[row * width + column] = value;
    }
  }
  return {
    values,
    itemSize: width,
    normalized: !!accessor.normalized,
    count
  };
}

function parsePremiumGlb(THREE, arrayBuffer) {
  const view = new DataView(arrayBuffer);
  if (view.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) {
    throw new Error("Not a valid GLB 2.0 file");
  }
  if (view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== view.byteLength) {
    throw new Error("Unsupported or truncated GLB file");
  }
  let offset = 12;
  let document = null;
  let binary = null;
  while (offset + 8 <= view.byteLength) {
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    offset += 8;
    if (offset + chunkLength > view.byteLength) throw new Error("Truncated GLB chunk");
    const chunk = new Uint8Array(arrayBuffer, offset, chunkLength);
    if (chunkType === 0x4e4f534a) {
      document = JSON.parse(new TextDecoder().decode(chunk).replace(/[\u0000\s]+$/g, ""));
    } else if (chunkType === 0x004e4942) {
      binary = chunk;
    }
    offset += chunkLength;
  }
  if (!document || !binary || !Array.isArray(document.nodes) || !Array.isArray(document.meshes)) {
    throw new Error("GLB must contain JSON, binary, nodes and meshes");
  }
  if (document.buffers?.[0]?.uri) throw new Error("External GLB buffers are not supported");

  const materials = (document.materials || []).map((definition, index) => {
    const pbr = definition.pbrMetallicRoughness || {};
    const rgba = pbr.baseColorFactor || [1, 1, 1, 1];
    const emissive = definition.emissiveFactor || [0, 0, 0];
    const color = new THREE.Color().setRGB(rgba[0], rgba[1], rgba[2]);
    const emissiveColor = new THREE.Color().setRGB(emissive[0], emissive[1], emissive[2]);
    const alphaMode = definition.alphaMode || "OPAQUE";
    const material = new THREE.MeshStandardMaterial({
      name: definition.name || "GLB material " + index,
      color,
      metalness: pbr.metallicFactor ?? 0,
      roughness: pbr.roughnessFactor ?? 1,
      emissive: emissiveColor,
      transparent: alphaMode === "BLEND",
      opacity: rgba[3] ?? 1,
      alphaTest: alphaMode === "MASK" ? (definition.alphaCutoff ?? 0.5) : 0,
      side: definition.doubleSided ? THREE.DoubleSide : THREE.FrontSide
    });
    return material;
  });
  const fallbackMaterial = new THREE.MeshStandardMaterial({
    color: 0xb8c6cc, metalness: 0.1, roughness: 0.62
  });

  function makeMesh(meshIndex) {
    const definition = document.meshes[meshIndex];
    const group = new THREE.Group();
    group.name = definition.name || "GLB_Mesh_" + meshIndex;
    for (const primitive of definition.primitives || []) {
      if ((primitive.mode ?? 4) !== 4) throw new Error("Only triangle-list GLB meshes are supported");
      const geometry = new THREE.BufferGeometry();
      const attributes = primitive.attributes || {};
      for (const [semantic, accessorIndex] of Object.entries(attributes)) {
        const attribute = readGlbAccessor(document, binary, accessorIndex, false);
        const names = {
          POSITION: "position", NORMAL: "normal", TEXCOORD_0: "uv",
          TEXCOORD_1: "uv1", COLOR_0: "color", TANGENT: "tangent"
        };
        const name = names[semantic];
        if (!name) continue;
        geometry.setAttribute(name, new THREE.BufferAttribute(
          attribute.values, attribute.itemSize, attribute.normalized
        ));
      }
      if (primitive.indices !== undefined) {
        const indexData = readGlbAccessor(document, binary, primitive.indices, true);
        geometry.setIndex(new THREE.BufferAttribute(indexData.values, 1, false));
      }
      geometry.computeBoundingSphere();
      const material = materials[primitive.material] || fallbackMaterial;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = primitive.name || definition.name || "GLB_Primitive";
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }

  const visited = new Set();
  function buildNode(index) {
    if (visited.has(index)) throw new Error("Cyclic GLB node hierarchy");
    const definition = document.nodes[index];
    if (!definition) throw new Error("Missing GLB node " + index);
    visited.add(index);
    const node = new THREE.Group();
    node.name = definition.name || "GLB_Node_" + index;
    if (definition.matrix) {
      const matrix = new THREE.Matrix4().fromArray(definition.matrix);
      matrix.decompose(node.position, node.quaternion, node.scale);
    } else {
      if (definition.translation) node.position.fromArray(definition.translation);
      if (definition.rotation) node.quaternion.fromArray(definition.rotation);
      if (definition.scale) node.scale.fromArray(definition.scale);
    }
    if (definition.mesh !== undefined) node.add(makeMesh(definition.mesh));
    for (const child of definition.children || []) node.add(buildNode(child));
    visited.delete(index);
    return node;
  }

  const result = new THREE.Group();
  result.name = document.asset?.generator || "Blender_GLTF_Asset";
  const sceneIndex = document.scene ?? 0;
  const sceneDefinition = document.scenes?.[sceneIndex];
  const roots = sceneDefinition?.nodes || document.nodes
    .map((node, index) => ({ node, index }))
    .filter(({ node }) => !document.nodes.some(parent => (parent.children || []).includes(index)))
    .map(({ index }) => index);
  for (const index of roots) result.add(buildNode(index));
  if (!result.children.length) throw new Error("GLB scene contains no root nodes");
  return result;
}

function disposeObjectTree(root) {
  root.traverse(object => {
    if (!object.isMesh) return;
    object.geometry?.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach(material => material?.dispose());
  });
}

async function loadPremiumGlb(kind) {
  const config = DORI_3D_GLTF_ASSETS[kind];
  if (!config) return false;
  if (glbLoads.has(kind)) return glbLoads.get(kind);
  const load = (async () => {
    const url = new URL("../models/" + config.file + "?v=1", import.meta.url);
    const response = await fetch(url, { cache: "force-cache" });
    if (!response.ok) throw new Error("GLB request failed: " + response.status);
    const asset = parsePremiumGlb(THREE, await response.arrayBuffer());
    const target = models.get(kind);
    if (!target) return false;
    for (const child of [...target.children]) {
      target.remove(child);
      disposeObjectTree(child);
    }
    target.add(asset);
    target.scale.setScalar(config.scale);
    target.userData.glbAsset = config.file;
    if (kind === "dori") {
      rigs.set("dori", {
        head: target.getObjectByName("Dori_Head"),
        tail: target.getObjectByName("Dori_Tail"),
        ears: [
          target.getObjectByName("Dori_Ear_Left"),
          target.getObjectByName("Dori_Ear_Right")
        ].filter(Boolean),
        legs: [
          "Dori_Leg_Front_Left", "Dori_Leg_Front_Right",
          "Dori_Leg_Back_Left", "Dori_Leg_Back_Right"
        ].map(name => target.getObjectByName(name)).filter(Boolean)
      });
    }
    window.dispatchEvent(new CustomEvent("dori-3d-model-ready", { detail: { kind, file: config.file } }));
    if (kind === "dori") window.dispatchEvent(new CustomEvent("dori-3d-ready", { detail: { kind, glb: true } }));
    return true;
  })().catch(error => {
    console.warn("[Dori 3D] Blender GLB unavailable; retaining the bundled Three.js fallback for", kind, error);
    return false;
  });
  glbLoads.set(kind, load);
  return load;
}
