/*
 * Premium procedural 3D asset library for Doronium Factory.
 * Every model is built from real Three.js geometry and PBR materials. Geometry
 * is owned by the returned group and can be disposed with the scene rebuild.
 */
const PALETTE = Object.freeze({
  navy: 0x17384d, navyDark: 0x102736, blue: 0x287b9b, cyan: 0x58d6e6,
  gold: 0xe7b64c, safety: 0xf4c33e, graphite: 0x37474f, steel: 0xb9c7cb,
  cream: 0xf4eee2, tan: 0xc9905c, red: 0xb94e59, leaf: 0x547d4d
});

function material(THREE, color, metalness = 0.08, roughness = 0.62, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
}

function physical(THREE, color, metalness = 0.04, roughness = 0.34, extra = {}) {
  return new THREE.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat: 0.3, clearcoatRoughness: 0.28, ...extra });
}

function addMesh(THREE, parent, geometry, mat, position = [0, 0, 0], scale = [1, 1, 1], castShadow = true) {
  const object = new THREE.Mesh(geometry, mat);
  object.position.set(position[0], position[1], position[2]);
  object.scale.set(scale[0], scale[1], scale[2]);
  object.castShadow = castShadow;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function addBox(THREE, parent, mat, position, size, rotation = [0, 0, 0]) {
  const object = addMesh(THREE, parent, new THREE.BoxGeometry(size[0], size[1], size[2]), mat, position, [1, 1, 1]);
  object.rotation.set(rotation[0], rotation[1], rotation[2]);
  return object;
}

function addSphere(THREE, parent, mat, position, scale, segments = 32, rings = 22) {
  return addMesh(THREE, parent, new THREE.SphereGeometry(1, segments, rings), mat, position, scale);
}

function addCylinder(THREE, parent, mat, position, radiusTop, radiusBottom, height, segments = 24, rotation = [0, 0, 0]) {
  const object = addMesh(THREE, parent, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments, 2), mat, position);
  object.rotation.set(rotation[0], rotation[1], rotation[2]);
  return object;
}

function addRing(THREE, parent, mat, position, radius, tube, segments = 48, rotation = [Math.PI / 2, 0, 0]) {
  const object = addMesh(THREE, parent, new THREE.TorusGeometry(radius, tube, 10, segments), mat, position);
  object.rotation.set(rotation[0], rotation[1], rotation[2]);
  return object;
}

function addTube(THREE, parent, mat, points, radius, segments = 18, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])));
  return addMesh(THREE, parent, new THREE.TubeGeometry(curve, segments, radius, radial, false), mat);
}

function detailMaterial(THREE, color, metalness = 0.5, roughness = 0.32, emissive = 0x000000) {
  return material(THREE, color, metalness, roughness, emissive ? { emissive, emissiveIntensity: 0.22 } : {});
}

export function createPremiumEngineerModel(THREE, root, options = {}) {
  const suit = material(THREE, 0x214b65, 0.18, 0.72);
  const suitLight = material(THREE, 0x34718a, 0.16, 0.66);
  const suitDark = material(THREE, 0x152f40, 0.24, 0.62);
  const safety = material(THREE, 0xf2b936, 0.24, 0.42);
  const trim = material(THREE, 0xd5e0df, 0.62, 0.3);
  const skin = physical(THREE, 0xe2b68b, 0.02, 0.68);
  const glove = material(THREE, 0x28343a, 0.1, 0.82);
  const boot = material(THREE, 0x26343a, 0.28, 0.58);
  const visor = physical(THREE, 0x9edbe2, 0.42, 0.16, { transparent: true, opacity: 0.76, transmission: 0.18 });
  const seam = material(THREE, 0x9cb8bf, 0.18, 0.8);
  const dark = material(THREE, 0x1a2429, 0.35, 0.42);

  // Reinforced boots and articulated lower body.
  addBox(THREE, root, suitDark, [0, 10.8, 0], [8.4, 8.2, 5.8]);
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 3.1, 8.2, 0);
    root.add(leg);
    addBox(THREE, leg, suit, [0, -2.3, 0], [4.1, 7.1, 4.4]);
    addBox(THREE, leg, suitLight, [side * 0.25, -1.1, 2.18], [2.7, 1.1, 0.18]);
    addBox(THREE, leg, safety, [0, -4.4, 0], [4.15, 0.55, 4.5]);
    addBox(THREE, leg, boot, [0.45, -6.5, 0.65], [5.4, 2.7, 6.6]);
    addBox(THREE, leg, dark, [0.45, -7.95, 0.65], [5.5, 0.52, 6.7]);
    addBox(THREE, leg, trim, [0.45, -6.05, 3.9], [3.4, 0.36, 0.22]);
    for (let i = 0; i < 3; i++) addBox(THREE, leg, dark, [-1.25 + i * 1.45, -8.23, 1.2], [0.55, 0.2, 3.5]);
    legs.push(leg);
  }

  // Tailored work jacket with separate chest, abdomen and shoulder protection.
  addBox(THREE, root, suit, [0, 18.1, 0], [12.7, 13.8, 7.4]);
  addBox(THREE, root, suitLight, [0, 14.7, 0.1], [11.2, 6.0, 7.65]);
  addBox(THREE, root, suitDark, [0, 11.9, 0], [10.5, 1.1, 7.8]);
  addBox(THREE, root, safety, [0, 21.0, 3.82], [11.8, 1.25, 0.35]);
  addBox(THREE, root, safety, [0, 16.6, 3.82], [11.8, 1.1, 0.35]);
  addBox(THREE, root, trim, [0, 18.75, 3.91], [0.22, 7.6, 0.16]);
  addBox(THREE, root, suitDark, [0, 24.4, 0], [8.8, 2.0, 5.7]);
  addBox(THREE, root, safety, [0, 23.4, 3.38], [3.7, 2.2, 0.35]);
  addBox(THREE, root, trim, [0, 23.4, 3.62], [1.5, 1.1, 0.12]);
  addBox(THREE, root, suitDark, [0, 10.1, 0], [13.2, 1.0, 8.0]);
  for (const x of [-4.4, 4.4]) {
    addBox(THREE, root, suitDark, [x, 13.8, 4.03], [2.6, 3.0, 1.1]);
    addBox(THREE, root, trim, [x, 14.2, 4.63], [1.8, 1.2, 0.16]);
  }

  // Utility belt, fasteners, radio and a compact diagnostic pack.
  addBox(THREE, root, dark, [0, 11.5, 0], [13.5, 1.65, 8.6]);
  addBox(THREE, root, safety, [0, 11.45, 4.38], [2.2, 1.45, 0.3]);
  for (const x of [-5.3, -3.8, 3.8, 5.3]) {
    addBox(THREE, root, suitDark, [x, 11.4, 4.2], [1.35, 2.3, 1.5]);
    addSphere(THREE, root, trim, [x, 12.0, 5.02], [0.22, 0.22, 0.12], 12, 8);
  }
  addBox(THREE, root, suitDark, [0, 18.1, -4.4], [8.4, 10.5, 2.6]);
  addBox(THREE, root, suitLight, [0, 20.7, -5.85], [6.4, 4.1, 0.7]);
  addBox(THREE, root, safety, [0, 17.4, -5.92], [4.9, 0.58, 0.18]);
  for (const x of [-3.0, 3.0]) {
    addCylinder(THREE, root, trim, [x, 17.0, -5.4], 0.7, 0.7, 5.2, 16);
    addBox(THREE, root, dark, [x, 14.0, 0], [1.5, 3.2, 2.3]);
  }

  // Neck and detailed helmeted head.
  addCylinder(THREE, root, skin, [0, 25.1, 0], 2.6, 2.6, 2.6, 24);
  const head = new THREE.Group();
  head.position.set(0, 28.7, 0.3);
  root.add(head);
  addSphere(THREE, head, skin, [0, 0, 0], [4.1, 4.6, 3.65], 40, 28);
  addSphere(THREE, head, skin, [0, -1.35, 3.0], [2.6, 1.65, 1.05], 28, 18);
  addSphere(THREE, head, dark, [0, -0.72, 3.88], [0.5, 0.34, 0.22], 18, 12);
  for (const side of [-1, 1]) {
    addSphere(THREE, head, dark, [side * 1.55, 0.6, 3.12], [0.38, 0.5, 0.24], 20, 14);
    addSphere(THREE, head, trim, [side * 1.64, 0.78, 3.34], [0.12, 0.15, 0.08], 12, 8);
    addBox(THREE, head, dark, [side * 1.75, 1.6, 2.5], [0.95, 0.22, 0.25], [0, 0, side * -0.12]);
  }
  addBox(THREE, head, safety, [0, 4.1, 0], [8.6, 1.3, 7.2]);
  addSphere(THREE, head, safety, [0, 4.7, -0.1], [3.9, 1.4, 3.2], 36, 20);
  addRing(THREE, head, trim, [0, 4.12, 0], 3.3, 0.18, 40, [Math.PI / 2, 0, 0]);
  addBox(THREE, head, visor, [0, 0.2, 3.6], [6.0, 1.35, 0.42]);
  addBox(THREE, head, trim, [0, 1.15, 3.4], [6.6, 0.22, 0.3]);
  addSphere(THREE, head, detailMaterial(THREE, 0x72dce8, 0.24, 0.2, 0x1d6876), [0, 4.55, 2.3], [0.65, 0.36, 0.32], 20, 12);

  // Articulated arms with padded shoulders, elbow cuffs and gloves.
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 7.2, 21.2, 0);
    root.add(arm);
    addSphere(THREE, arm, suitLight, [0, -0.8, 0], [2.5, 2.5, 2.5], 24, 16);
    addBox(THREE, arm, suit, [side * 0.35, -3.0, 0], [3.0, 5.1, 3.4], [0, 0, side * 0.12]);
    addBox(THREE, arm, safety, [side * 0.35, -5.4, 0.12], [3.1, 0.65, 3.55]);
    addBox(THREE, arm, suitLight, [side * 0.4, -7.3, 0.12], [2.65, 3.1, 3.0]);
    addSphere(THREE, arm, glove, [side * 0.4, -9.4, 0.5], [1.65, 1.55, 1.55], 24, 16);
    addBox(THREE, arm, trim, [side * 0.45, -8.2, 1.9], [1.4, 0.45, 0.22]);
    arms.push(arm);
  }
  return { legs, arms, head };
}

export function createPremiumDoriModel(THREE, root, options = {}) {
  const plush = physical(THREE, 0xc8925c, 0.0, 0.94, { sheen: 0.5, sheenRoughness: 0.9 });
  const tan = physical(THREE, 0xd8a874, 0.0, 0.92, { sheen: 0.45, sheenRoughness: 0.92 });
  const cream = physical(THREE, 0xf4eee3, 0.0, 0.96, { sheen: 0.38, sheenRoughness: 0.94 });
  const seam = material(THREE, 0x9b6c48, 0.0, 0.94);
  const innerEar = physical(THREE, 0xb66e63, 0.0, 0.88);
  const nose = physical(THREE, 0x302823, 0.02, 0.28, { clearcoat: 0.88 });
  const eye = physical(THREE, 0x231b18, 0.0, 0.18, { clearcoat: 1 });
  const collar = material(THREE, 0x30434b, 0.38, 0.4);
  const tagMat = physical(THREE, 0xe8bd57, 0.68, 0.24, { emissive: 0x50350b, emissiveIntensity: 0.12 });
  const s = Number.isFinite(options.scale) ? options.scale : 0.42;
  root.scale.setScalar(s);

  // Soft toy body with a white bib and characteristic tan saddle.
  addSphere(THREE, root, plush, [-1.5, 14.3, 0], [14.4, 8.4, 8.8], 48, 32);
  addSphere(THREE, root, cream, [4.6, 11.8, 0], [8.1, 5.4, 7.4], 40, 28);
  addSphere(THREE, root, tan, [-3.5, 19.0, 0], [10.2, 4.5, 7.9], 40, 24);
  addSphere(THREE, root, cream, [9.1, 18.0, 0], [5.5, 6.4, 7.6], 40, 26);

  // Head is wide and plush, with a white muzzle/cheeks and an embroidered smile.
  const head = new THREE.Group();
  head.position.set(9.2, 23.0, 0);
  root.add(head);
  addSphere(THREE, head, tan, [0, 0, 0], [8.6, 8.0, 8.0], 48, 32);
  addSphere(THREE, head, cream, [5.1, -3.0, 0], [6.4, 4.2, 6.2], 40, 26);
  addSphere(THREE, head, cream, [8.7, -2.7, 0], [3.3, 2.6, 3.9], 32, 22);
  addSphere(THREE, head, nose, [11.1, -1.3, 0], [1.45, 1.15, 1.85], 28, 18);
  addTube(THREE, head, seam, [[8.4, -4.45, 0], [7.7, -5.05, 0], [6.9, -4.95, 0]], 0.12, 12, 6);

  const ears = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(-2.3, 6.3, side * 5.1);
    ear.rotation.z = side * -0.12;
    root.add(ear);
    addMesh(THREE, ear, new THREE.ConeGeometry(3.5, 10.8, 8, 3), tan, [0, 3.6, 0], [1.0, 1.0, 0.72]);
    addMesh(THREE, ear, new THREE.ConeGeometry(1.9, 7.3, 8, 2), innerEar, [0, 3.35, side * 0.3], [1, 1, 0.42]);
    ears.push(ear);

    // Side-set embroidered eyes and soft cheek padding.
    addSphere(THREE, head, eye, [3.1, 1.2, side * 6.7], [0.88, 1.05, 0.58], 24, 16);
    addSphere(THREE, head, cream, [3.38, 1.62, side * 7.12], [0.23, 0.28, 0.12], 16, 10);
    addSphere(THREE, head, cream, [5.0, -3.9, side * 3.2], [2.9, 2.2, 2.5], 28, 18);
    for (let dot = 0; dot < 3; dot++) {
      addSphere(THREE, head, seam, [7.1 + dot * 0.52, -2.6 - (dot % 2) * 0.38, side * 3.35], [0.12, 0.12, 0.1], 10, 8);
    }
  }

  // Four very short plush legs with separate cream paws.
  const legs = [];
  for (const x of [-8.6, 8.0]) {
    for (const z of [-5.5, 5.5]) {
      const leg = new THREE.Group();
      leg.position.set(x, 8.5, z);
      root.add(leg);
      addSphere(THREE, leg, plush, [0, -2.0, 0], [2.5, 3.9, 2.45], 28, 18);
      addSphere(THREE, leg, cream, [0.8, -4.45, 0.1], [2.65, 1.6, 2.55], 28, 18);
      legs.push(leg);
    }
  }

  // Short tail, stitched collar, plush tag and gold bell.
  const tail = new THREE.Group();
  tail.position.set(-14.0, 17.2, 0);
  root.add(tail);
  addSphere(THREE, tail, tan, [-1.5, 0.7, 0], [3.1, 2.6, 2.6], 24, 16);
  addSphere(THREE, tail, cream, [-3.5, 1.9, 0], [1.7, 2.1, 2.0], 20, 14);
  addRing(THREE, root, collar, [6.6, 15.5, 0], 6.9, 0.52, 36, [0, 0, Math.PI / 2]);
  addSphere(THREE, root, tagMat, [9.0, 14.8, 0], [0.8, 1.0, 0.75], 20, 12);
  addSphere(THREE, root, trimMaterial(THREE), [9.5, 15.4, 0.55], [0.18, 0.18, 0.18], 12, 8);

  root.userData.doriPlush = { ears, head };
  return { legs, tail, head, ears };
}

function trimMaterial(THREE) {
  return material(THREE, 0xf4e5c7, 0.12, 0.5);
}

export function createPremiumMeatTreeModel(THREE, parent, worldX, groundY, worldZ, options = {}) {
  const root = new THREE.Group();
  root.name = "premium-meat-tree";
  root.position.set(worldX, groundY, worldZ);
  parent.add(root);
  const bark = material(THREE, 0x81573d, 0.02, 0.92);
  const barkLight = material(THREE, 0xa4784c, 0.02, 0.88);
  const barkDark = material(THREE, 0x563d30, 0.02, 0.96);
  const leafA = material(THREE, 0x365f3c, 0.01, 0.96);
  const leafB = material(THREE, 0x4f7c49, 0.01, 0.94);
  const leafC = material(THREE, 0x789451, 0.01, 0.94);
  const pod = physical(THREE, 0xb84f5b, 0.02, 0.4, { clearcoat: 0.52, clearcoatRoughness: 0.24 });
  const podLight = physical(THREE, 0xe18a82, 0.01, 0.28, { clearcoat: 0.85 });
  const stem = material(THREE, 0x6b8a49, 0.02, 0.82);
  const metal = material(THREE, 0x526d77, 0.72, 0.32);
  const gold = material(THREE, 0xd9b35f, 0.66, 0.26);
  const glass = physical(THREE, 0x82dce0, 0.12, 0.16, { transparent: true, opacity: 0.68, transmission: 0.28 });

  // Deep roots and an organically tapered trunk with raised bark ridges.
  for (let i = 0; i < 7; i++) {
    const angle = i * Math.PI * 2 / 7;
    addTube(THREE, root, bark, [[0, 2.2, 0], [Math.cos(angle) * 5, 1.1, Math.sin(angle) * 5], [Math.cos(angle) * 9.2, 0.35, Math.sin(angle) * 9.2]], 1.35, 10, 8);
  }
  addCylinder(THREE, root, bark, [0, 17.2, 0], 3.0, 5.0, 35, 24);
  addCylinder(THREE, root, barkLight, [0, 17.5, 0], 2.15, 3.25, 32, 20);
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI * 2 / 9;
    addTube(THREE, root, i % 2 ? barkDark : barkLight,
      [[Math.cos(a) * 3.0, 2, Math.sin(a) * 3.0], [Math.cos(a) * 2.2, 16, Math.sin(a) * 2.2], [Math.cos(a) * 1.35, 31, Math.sin(a) * 1.35]],
      0.22, 18, 6);
  }

  // Branches form a broad, tiered canopy; each limb has an individually modeled branch collar.
  const branchTips = [];
  const tiers = options.highEndDevice === false ? 2 : 3;
  const branchCount = options.highEndDevice === false ? 7 : 11;
  for (let tier = 0; tier < tiers; tier++) {
    const baseY = 27 + tier * 8.2;
    const spread = 11.8 - tier * 1.7;
    for (let i = 0; i < branchCount; i++) {
      const angle = i * Math.PI * 2 / branchCount + tier * 0.27;
      const endX = Math.cos(angle) * spread;
      const endZ = Math.sin(angle) * spread;
      const tip = [endX * 1.34, baseY + 4.2 + (i % 3) * 1.1, endZ * 1.34];
      addTube(THREE, root, barkLight, [[0, baseY - 7.5, 0], [endX * 0.56, baseY - 1.2, endZ * 0.56], tip], tier === 0 ? 0.92 : 0.62, 16, 8);
      addSphere(THREE, root, bark, [endX * 0.56, baseY - 1.2, endZ * 0.56], [0.9, 0.82, 0.9], 18, 12);
      branchTips.push(tip);
    }
  }

  // Layered clusters of individually faceted foliage, with a lower leaf skirt and highlights.
  const leafGeometry = new THREE.IcosahedronGeometry(1, 1);
  const leafCount = options.highEndDevice === false ? 18 : 36;
  for (let i = 0; i < leafCount; i++) {
    const angle = i * 2.399963229728653;
    const band = i % 3;
    const radius = 7 + (i % 7) * 1.3;
    const y = 34 + band * 7 + Math.sin(i * 1.7) * 3.3;
    const size = 5.2 + (i % 4) * 0.6;
    const cluster = addMesh(THREE, root, leafGeometry.clone(), [leafA, leafB, leafC][i % 3],
      [Math.cos(angle) * radius, y, Math.sin(angle) * radius], [size, size * 0.82, size * 0.94]);
    cluster.rotation.set(Math.sin(i) * 0.22, angle, Math.cos(i * 0.7) * 0.18);
  }

  // Distinct fruit-like Dorimeat pods grow in small clusters around the crown.
  const fruitCount = options.highEndDevice === false ? 6 : 12;
  for (let i = 0; i < fruitCount; i++) {
    const angle = i * Math.PI * 2 / fruitCount + 0.18;
    const radius = 7.5 + (i % 3) * 1.65;
    const y = 33 + (i % 4) * 5.7;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    addSphere(THREE, root, pod, [x, y, z], [2.7, 3.4, 2.65], 28, 20);
    addSphere(THREE, root, podLight, [x + 0.8, y + 0.7, z + 1.55], [0.65, 1.0, 0.34], 16, 10);
    addCylinder(THREE, root, stem, [x, y + 3.3, z], 0.32, 0.46, 1.7, 10);
    for (let leaf = 0; leaf < 3; leaf++) {
      const leafAngle = angle + leaf * 2.1;
      const leafMesh = addSphere(THREE, root, leafB, [x + Math.cos(leafAngle) * 0.9, y + 4.0, z + Math.sin(leafAngle) * 0.9], [1.1, 0.38, 0.55], 14, 10);
      leafMesh.rotation.y = leafAngle;
    }
  }

  // Industrial bio-harvest collar, segmented collector rails and illuminated status window.
  addCylinder(THREE, root, metal, [0, 1.5, 0], 15.3, 15.8, 2.4, 48);
  addRing(THREE, root, gold, [0, 2.8, 0], 14.2, 0.48, 64);
  addRing(THREE, root, glass, [0, 3.15, 0], 12.6, 0.26, 64);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const x = Math.cos(angle) * 12.4;
    const z = Math.sin(angle) * 12.4;
    addCylinder(THREE, root, metal, [x, 4.4, z], 0.72, 0.95, 5.8, 12);
    addSphere(THREE, root, gold, [x, 7.5, z], [1.0, 0.48, 1.0], 14, 10);
  }
  addBox(THREE, root, material(THREE, 0x203f4d, 0.48, 0.32), [0, 4.0, 15.0], [9.2, 2.2, 1.0]);
  addBox(THREE, root, physical(THREE, 0x72d9e5, 0.1, 0.15, { emissive: 0x155c70, emissiveIntensity: 0.4 }), [0, 4.1, 15.58], [5.5, 0.8, 0.12]);
  if (options.highEndDevice) {
    const lamp = new THREE.PointLight(0x69d7c7, 0.5, 58, 2);
    lamp.position.set(0, 15, 0);
    root.add(lamp);
  }
  return root;
}

const ITEM_COLORS = Object.freeze({
  wood: 0x986e49, stone: 0x88979d, ironOre: 0x9aa8b2, copperOre: 0xd28a5c,
  coal: 0x30373d, water: 0x53b6d2, quartz: 0x8ed9e5, goldOre: 0xe2bd62,
  diamond: 0xa4efff, ironPlate: 0xb8c6cb, wire: 0xd6a74e, circuit: 0x4ebca6,
  doriMeat: 0xc45e68, doriFur: 0xd2a06d, enchantedDoriMeat: 0xe8a4a3,
  doronium_normal: 0x54c9e5, doronium_yellow: 0xf3d05d, doronium_ultra: 0xa18eff, doronium_blue: 0x288ff0,
  doronium_red: 0xf05a65, doronium_iron: 0x9aa9b7, doronium_orange: 0xffa344,
  doronium_slightly_rusted: 0xb77a48, doronium_rusted: 0x81523d,
  doronium_translucent: 0xc7f7ff, doronium_thermal_crystal: 0xff5937,
  doronium_cold_crystal: 0x8feaff, doronium_black: 0x343044,
  doronium_special_edition: 0xf4d66d, doronium_limited_edition: 0x55e1c3,
  doronium_clear: 0xb7edf4, doronium_prismatic: 0x9b8dff, doronium_void: 0x382c60,
  doronium_thermal: 0xff6e45, doronium_cold: 0x83dfff, doronium_special: 0xf7d36d, doronium_limited: 0x56dfc0,
  doronium_resonant: 0x6fdbc9, doronium_crystal: 0x7ed7ed
});

function createDoroniumGeometry(THREE, id) {
  switch (id) {
    case "doronium_normal": return new THREE.OctahedronGeometry(2.15, 1);
    case "doronium_yellow": return new THREE.ConeGeometry(1.55, 4.4, 6, 3, false);
    case "doronium_blue": return new THREE.CylinderGeometry(1.25, 1.25, 3.8, 6, 3, false);
    case "doronium_red": return new THREE.TetrahedronGeometry(2.4, 1);
    case "doronium_iron": return new THREE.DodecahedronGeometry(2.15, 1);
    case "doronium_orange": return new THREE.CylinderGeometry(0.8, 1.45, 3.9, 5, 2, false);
    case "doronium_slightly_rusted": return new THREE.BoxGeometry(3.15, 3.15, 3.15, 2, 2, 2);
    case "doronium_rusted": return new THREE.CylinderGeometry(0.9, 1.15, 3.3, 4, 2, false);
    case "doronium_translucent":
    case "doronium_clear": return new THREE.CylinderGeometry(0.3, 1.65, 3.9, 3, 3, false);
    case "doronium_thermal_crystal":
    case "doronium_thermal": return new THREE.IcosahedronGeometry(2.15, 1);
    case "doronium_cold_crystal":
    case "doronium_cold": return new THREE.ConeGeometry(1.55, 4.3, 6, 3, false);
    case "doronium_black":
    case "doronium_void": return new THREE.DodecahedronGeometry(2.15, 2);
    case "doronium_special_edition":
    case "doronium_special": return new THREE.TorusGeometry(1.55, 0.68, 16, 9);
    case "doronium_limited_edition":
    case "doronium_limited": return new THREE.TorusKnotGeometry(1.25, 0.48, 64, 12, 2, 3);
    case "doronium_prismatic": return new THREE.OctahedronGeometry(2.25, 2);
    case "doronium_resonant": return new THREE.TorusKnotGeometry(1.3, 0.38, 56, 10, 3, 5);
    case "doronium_crystal": return new THREE.IcosahedronGeometry(2.15, 2);
    case "doronium_ultra": return new THREE.OctahedronGeometry(2.3, 2);
    default: return new THREE.OctahedronGeometry(2.15, 1);
  }
}

function resolveItemColor(id) {
  if (ITEM_COLORS[id] !== undefined) return ITEM_COLORS[id];
  const key = String(id).toLowerCase();
  if (key.startsWith("molten")) return 0xff963f;
  if (key.includes("wood") || key.includes("bark")) return 0x9b704b;
  if (key.includes("iron") || key.includes("steel") || key.includes("screw")) return 0xaebdc4;
  if (key.includes("copper") || key.includes("rubber") || key.includes("bronze")) return 0xc77b4c;
  if (key.includes("gold") || key.includes("yellow")) return 0xe7bf5a;
  if (key.includes("nickel") || key.includes("aluminum") || key.includes("silver")) return 0xbfcbd1;
  if (key.includes("lead") || key.includes("coal") || key.includes("carbon")) return 0x4b565d;
  if (key.includes("chromium") || key.includes("magnet")) return 0x7e9cad;
  if (key.includes("titanium")) return 0x929eac;
  if (key.includes("diamond") || key.includes("quartz") || key.includes("glass") || key.includes("bottle") || key.includes("water")) return 0x8dd5e2;
  if (key.includes("plant") || key.includes("fiber") || key.includes("nylon") || key.includes("cord") || key.includes("fur")) return 0xc69a63;
  if (key.includes("oil") || key.includes("lava")) return 0x394754;
  const hash = Array.from(key).reduce((value, character) => Math.imul(value ^ character.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const swatches = [0x7bbdc7, 0xc0a06a, 0x8e9ab1, 0x719e87, 0xc27c75, 0x9b8bbd, 0x9caeb0];
  return swatches[hash % swatches.length];
}

export function createPremiumResourceItemModel(THREE, itemID, options = {}) {
  const id = String(itemID || "unknown");
  const root = new THREE.Group();
  root.name = "premium-item-" + id;
  const color = resolveItemColor(id);
  const dark = material(THREE, 0x263741, 0.48, 0.42);
  const steel = material(THREE, 0xb9c6cb, 0.82, 0.24);
  const gold = material(THREE, 0xdcb45d, 0.72, 0.24);
  const accent = physical(THREE, color, 0.24, 0.22, { clearcoat: 0.78 });
  const light = physical(THREE, 0xeaf7f6, 0.05, 0.18, { transparent: true, opacity: 0.8 });

  if (options.compact) {
    if (id.startsWith("doronium_") || id === "infinity") {
      const crystal = new THREE.Mesh(id === "infinity" ? new THREE.TorusKnotGeometry(1.35, 0.38, 36, 8, 2, 3) : createDoroniumGeometry(THREE, id), physical(THREE, color, 0.24, 0.17, { emissive: color, emissiveIntensity: 0.2 }));
      crystal.scale.set(0.92, 1.25, 0.9); crystal.castShadow = true; root.add(crystal);
    } else if (id === "doriMeat" || id === "enchantedDoriMeat") {
      addSphere(THREE, root, accent, [0, 0, 0], [2.2, 1.55, 1.9], 18, 12);
      if (options.highEndDevice) addSphere(THREE, root, light, [0.25, 0.78, 1.4], [0.5, 0.16, 0.15], 10, 8);
    } else if (id === "wire") {
      addRing(THREE, root, accent, [0, 0, 0], 1.45, 0.3, 20);
      addCylinder(THREE, root, dark, [0, 0, 0], 0.72, 0.72, 0.9, 12);
    } else if (id === "wood" || /Wood$/.test(id)) {
      addCylinder(THREE, root, accent, [0, 0, 0], 0.85, 0.95, 3.8, 8, [0, 0, Math.PI / 2]);
    } else if (id === "water") {
      addSphere(THREE, root, light, [0, 0, 0], [1.65, 1.8, 1.5], 18, 12);
    } else if (id === "ironPlate") {
      addBox(THREE, root, steel, [0, 0, 0], [3.6, 0.7, 2.7]);
    } else if (id === "circuit") {
      addBox(THREE, root, accent, [0, 0, 0], [3.0, 0.65, 2.5]);
      addBox(THREE, root, gold, [0, 0.5, 0], [0.8, 0.25, 0.8]);
    } else if (id === "doriFur") {
      addCylinder(THREE, root, accent, [0, 0, 0], 1.0, 1.0, 2.0, 16);
      addRing(THREE, root, gold, [0, 0, 0], 1.2, 0.16, 20);
    } else if (id.startsWith("pack")) {
      addBox(THREE, root, accent, [0, 0, 0], [3.0, 2.8, 2.8]);
      addBox(THREE, root, gold, [0, 0, 1.48], [1.2, 1.1, 0.12]);
    } else if (["stone", "ironOre", "copperOre", "coal", "quartz", "goldOre", "diamond"].includes(id)) {
      addMesh(THREE, root, new THREE.DodecahedronGeometry(1.45, 0), accent, [0, 0, 0], [1.15, 0.95, 1.05]);
    } else {
      addBox(THREE, root, accent, [0, 0, 0], [3.0, 2.0, 2.8]);
    }
  } else if (id.startsWith("doronium_") || id === "infinity") {
    const glassCrystal = id === "doronium_translucent" || id === "doronium_clear" || id === "doronium_cold_crystal";
    const crystal = new THREE.Mesh(id === "infinity" ? new THREE.TorusKnotGeometry(1.65, 0.46, 64, 12, 2, 3) : createDoroniumGeometry(THREE, id), physical(THREE, color, 0.24, glassCrystal ? 0.075 : 0.15, { transmission: glassCrystal ? 0.78 : 0.18, transparent: glassCrystal, opacity: glassCrystal ? 0.82 : 1, emissive: color, emissiveIntensity: 0.26, clearcoat: 1 }));
    crystal.scale.set(1.0, 1.45, 0.95);
    crystal.castShadow = true;
    root.add(crystal);
    addMesh(THREE, root, new THREE.OctahedronGeometry(0.72, 1), gold, [0, 0, 0], [0.72, 0.95, 0.72]);
    addRing(THREE, root, light, [0, -0.4, 0], 2.55, 0.08, 32, [0.4, 0.2, 0]);
  } else if (id === "wood") {
    const log = addCylinder(THREE, root, material(THREE, color, 0.02, 0.92), [0, 0, 0], 1.0, 1.18, 4.9, 14, [0, 0, Math.PI / 2]);
    log.scale.set(1.0, 1.0, 1.0);
    for (const x of [-2.5, 2.5]) {
      addCylinder(THREE, root, material(THREE, 0xd3ae82, 0.02, 0.94), [x, 0, 0], 0.94, 0.94, 0.12, 18, [0, 0, Math.PI / 2]);
      addRing(THREE, root, dark, [x + (x < 0 ? 0.08 : -0.08), 0, 0], 0.42, 0.045, 20, [0, Math.PI / 2, 0]);
    }
    for (let i = 0; i < 5; i++) addTube(THREE, root, dark, [[-1.8 + i * 0.8, 0.5, 0.65], [-0.8 + i * 0.8, 0.9, 0.48], [0.4 + i * 0.65, 0.35, 0.75]], 0.045, 8, 5);
  } else if (id === "doriMeat" || id === "enchantedDoriMeat") {
    addSphere(THREE, root, physical(THREE, color, 0.02, 0.42, { clearcoat: 0.5 }), [0, 0, 0], [2.8, 1.9, 2.35], 32, 22);
    addSphere(THREE, root, accent, [-1.7, -0.25, 0.65], [1.35, 1.05, 1.35], 24, 16);
    addSphere(THREE, root, accent, [1.65, -0.3, -0.55], [1.28, 1.0, 1.25], 24, 16);
    addSphere(THREE, root, light, [0.3, 1.0, 1.82], [0.8, 0.24, 0.22], 16, 10);
    for (let i = 0; i < 3; i++) {
      const leaf = addSphere(THREE, root, material(THREE, 0x688950, 0.02, 0.82), [-1 + i * 0.9, 1.7, 0], [1.0, 0.3, 0.5], 14, 10);
      leaf.rotation.z = (i - 1) * 0.3;
    }
    if (id === "enchantedDoriMeat") addRing(THREE, root, gold, [0, 0, 0], 3.1, 0.15, 32, [0.2, 0.2, 0]);
  } else if (id === "doriFur") {
    // Soft fiber spool with layered strands rather than a generic inventory cube.
    addCylinder(THREE, root, dark, [0, 0, 0], 1.15, 1.15, 2.7, 24);
    addRing(THREE, root, gold, [0, 1.45, 0], 1.42, 0.2, 32, [0, 0, 0]);
    addRing(THREE, root, gold, [0, -1.45, 0], 1.42, 0.2, 32, [0, 0, 0]);
    for (let i = 0; i < 8; i++) {
      const strand = addRing(THREE, root, accent, [0, -0.9 + i * 0.25, 0], 1.3 + Math.sin(i) * 0.06, 0.16, 32, [Math.PI / 2, i * 0.12, 0]);
      strand.rotation.z = i * 0.15;
    }
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI * 2 / 10;
      addSphere(THREE, root, accent, [Math.cos(angle) * 1.26, Math.sin(angle * 2) * 0.55, Math.sin(angle) * 1.26], [0.42, 0.6, 0.42], 16, 10);
    }
  } else if (id.startsWith("pack")) {
    const stage = Math.max(1, Math.min(3, Number(id.match(/^pack([1-3])/)?.[1]) || 1));
    const crate = material(THREE, stage === 1 ? 0x8b6a43 : stage === 2 ? 0x496f84 : 0xc5a45c, 0.28, 0.58);
    addBox(THREE, root, crate, [0, 0, 0], [4.0, 3.5, 3.6]);
    for (const x of [-1.8, 1.8]) addBox(THREE, root, gold, [x, 0, 1.88], [0.24, 3.6, 0.14]);
    for (const y of [-1.35, 0, 1.35]) addBox(THREE, root, steel, [0, y, 1.94], [3.4, 0.16, 0.12]);
    addBox(THREE, root, accent, [0, 0, 2.08], [1.15 + stage * 0.18, 1.15 + stage * 0.18, 0.18]);
    addRing(THREE, root, gold, [0, 0, 0], 2.65, 0.12 + stage * 0.03, 32);
    for (let i = 0; i < 4 + stage; i++) addBox(THREE, root, dark, [-1.4 + i * 0.55, 1.65, -1.75], [0.18, 0.28, 0.18]);
  } else if (id.toLowerCase().includes("fence")) {
    const fenceMetal = id.toLowerCase().includes("wood") ? material(THREE, color, 0.02, 0.9) : steel;
    const fenceGlow = id.toLowerCase().includes("doronium") ? accent : gold;
    addBox(THREE, root, fenceMetal, [0, -1.0, 0], [4.4, 0.65, 0.8]);
    addBox(THREE, root, fenceMetal, [0, 1.0, 0], [4.4, 0.65, 0.8]);
    for (let i = 0; i < 5; i++) {
      const x = -1.75 + i * 0.875;
      addBox(THREE, root, fenceMetal, [x, 0, 0], [0.55, 3.3, 0.8]);
      if (i % 2 === 0) addSphere(THREE, root, fenceGlow, [x, 1.85, 0], [0.38, 0.42, 0.38], 12, 8);
    }
  } else if (id.toLowerCase().includes("molten")) {
    const crucible = material(THREE, 0x36464e, 0.72, 0.28);
    addCylinder(THREE, root, crucible, [0, -0.45, 0], 2.15, 1.55, 1.55, 12);
    addRing(THREE, root, steel, [0, 0.35, 0], 1.92, 0.24, 24);
    addSphere(THREE, root, physical(THREE, color, 0.16, 0.14, { emissive: color, emissiveIntensity: 0.62 }), [0, 0.55, 0], [1.7, 0.4, 1.7], 24, 14);
    addRing(THREE, root, gold, [0, -1.15, 0], 1.5, 0.14, 24);
  } else if (/Ore$/.test(id) || ["stone","sandstone","granite","marble","obsidian","dirt","sand","clay","magnetite","coal","quartz","diamond","heatCrystal","coldCrystal"].includes(id)) {
    const stoneMat = material(THREE, color, id === "obsidian" ? 0.45 : 0.08, id === "obsidian" ? 0.22 : 0.92);
    const ore = new THREE.Mesh(new THREE.DodecahedronGeometry(id === "diamond" ? 1.5 : 1.8, 1), stoneMat);
    ore.scale.set(1.2, 0.96, 1.12); ore.castShadow = true; root.add(ore);
    const vein = id.includes("diamond") || id.includes("quartz") || id.includes("Crystal") ? accent : steel;
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      addMesh(THREE, root, id.includes("diamond") || id.includes("quartz") ? new THREE.OctahedronGeometry(0.55, 1) : new THREE.IcosahedronGeometry(0.4, 0), vein, [Math.cos(a) * 1.28, 0.45 + (i % 2) * 0.55, Math.sin(a) * 1.28], [0.58, 1.0, 0.58]);
    }
  } else if (["iron","copper","nickel","lead","chromium","gold","titanium","neodymium","aluminum","steel","stainlessSteel","reinforcedIron","carbon","rubber"].includes(id)) {
    const ingot = addCylinder(THREE, root, accent, [0, 0, 0], 0.95, 1.15, 4.5, 6, [0, 0, Math.PI / 2]);
    ingot.scale.set(1.1, 1.0, 1.0);
    addCylinder(THREE, root, steel, [-2.25, 0, 0], 0.82, 0.82, 0.12, 12, [0, 0, Math.PI / 2]);
    addCylinder(THREE, root, steel, [2.25, 0, 0], 0.82, 0.82, 0.12, 12, [0, 0, Math.PI / 2]);
    addBox(THREE, root, gold, [0, 0.95, 0.65], [1.35, 0.14, 0.18]);
  } else if (/Plate$/.test(id)) {
    for (let i = 0; i < 4; i++) {
      const plate = addBox(THREE, root, accent, [0, i * 0.25, 0], [4.5, 0.2, 3.25]);
      plate.rotation.y = (i % 2 ? 1 : -1) * 0.025;
    }
    for (const x of [-1.65, 1.65]) addBox(THREE, root, gold, [x, 1.05, 1.1], [0.24, 0.18, 0.2]);
  } else if (/Wire$|Cord$|nylon|Fiber|fiber/i.test(id)) {
    const spoolColor = material(THREE, color, 0.18, 0.56);
    addCylinder(THREE, root, dark, [0, 0, 0], 1.15, 1.15, 3.0, 20);
    addRing(THREE, root, steel, [0, 1.55, 0], 1.5, 0.2, 32, [0, 0, 0]);
    addRing(THREE, root, steel, [0, -1.55, 0], 1.5, 0.2, 32, [0, 0, 0]);
    for (let i = 0; i < 7; i++) addRing(THREE, root, spoolColor, [0, -1.05 + i * 0.32, 0], 1.33, 0.13, 28, [Math.PI / 2, i * 0.1, 0]);
  } else if (["gear","steelGear","bearing"].includes(id)) {
    addRing(THREE, root, accent, [0, 0, 0], 1.65, 0.42, 32);
    addCylinder(THREE, root, dark, [0, 0, 0], 0.85, 0.85, 1.1, 24);
    addRing(THREE, root, steel, [0, 0, 0], 0.62, 0.17, 24);
    const teeth = id === "bearing" ? 8 : 12;
    for (let i = 0; i < teeth; i++) {
      const a = i * Math.PI * 2 / teeth;
      const tooth = addBox(THREE, root, accent, [Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9], [0.68, 0.8, 0.68]);
      tooth.rotation.y = -a;
    }
  } else if (["motor","piston","receiver","transmitter","sensor","led","magnet","neodymiumMagnet"].includes(id)) {
    if (id === "piston") {
      addCylinder(THREE, root, dark, [0, -0.2, 0], 1.05, 1.25, 2.0, 16);
      addCylinder(THREE, root, steel, [0, 1.5, 0], 0.42, 0.42, 2.6, 16);
      addCylinder(THREE, root, gold, [0, 2.85, 0], 0.8, 0.8, 0.36, 16);
    } else if (id === "magnet" || id === "neodymiumMagnet") {
      addCylinder(THREE, root, accent, [-1.1, 0, 0], 0.68, 0.68, 2.9, 16);
      addCylinder(THREE, root, accent, [1.1, 0, 0], 0.68, 0.68, 2.9, 16);
      addBox(THREE, root, accent, [0, 1.12, 0], [2.3, 0.82, 1.1]);
      addBox(THREE, root, steel, [-1.1, 1.75, 0], [1.05, 0.24, 1.2]);
      addBox(THREE, root, steel, [1.1, 1.75, 0], [1.05, 0.24, 1.2]);
    } else if (id === "led") {
      addCylinder(THREE, root, steel, [0, -0.4, 0], 0.7, 0.75, 1.1, 18);
      addSphere(THREE, root, physical(THREE, color, 0.08, 0.12, { emissive: color, emissiveIntensity: 0.8 }), [0, 0.5, 0], [0.7, 0.75, 0.7], 20, 14);
      for (const x of [-0.38, 0.38]) addCylinder(THREE, root, gold, [x, -1.25, 0], 0.09, 0.09, 1.6, 8);
    } else {
      addCylinder(THREE, root, dark, [0, 0, 0], 1.5, 1.5, 3.3, 24);
      addCylinder(THREE, root, steel, [0, 1.75, 0], 1.2, 1.2, 0.36, 24);
      addRing(THREE, root, gold, [0, -1.72, 0], 1.35, 0.18, 24);
      for (let i = 0; i < 8; i++) addBox(THREE, root, accent, [Math.cos(i * Math.PI / 4) * 1.55, 0, Math.sin(i * Math.PI / 4) * 1.55], [0.35, 1.2, 0.35]);
    }
  } else if (/Circuit|circuit|Module/i.test(id) || ["battery","largeBattery","transformer"].includes(id)) {
    const board = material(THREE, 0x176f62, 0.32, 0.42);
    addBox(THREE, root, board, [0, 0, 0], [3.8, 0.75, 3.2]);
    addBox(THREE, root, accent, [0, 0.72, 0], [1.35, 0.72, 1.3]);
    for (let i = 0; i < 6; i++) {
      addBox(THREE, root, gold, [-1.55 + i * 0.62, -0.55, 1.7], [0.22, 0.38, 0.42]);
      addBox(THREE, root, gold, [-1.55 + i * 0.62, -0.55, -1.7], [0.22, 0.38, 0.42]);
    }
    if (id.toLowerCase().includes("battery")) {
      addCylinder(THREE, root, steel, [0, 1.05, 0], 1.0, 1.0, 1.8, 16);
      addCylinder(THREE, root, gold, [0, 2.05, 0], 0.42, 0.42, 0.28, 12);
    }
  } else if (id.toLowerCase().includes("pickaxe")) {
    const handle = material(THREE, 0x81593c, 0.02, 0.86);
    addCylinder(THREE, root, handle, [0, 0, 0], 0.32, 0.38, 4.8, 12);
    addBox(THREE, root, accent, [0, 2.0, 0], [4.1, 0.9, 1.1], [0, 0, 0.12]);
    addSphere(THREE, root, gold, [-1.8, 2.0, 0], [0.42, 0.55, 0.58], 14, 10);
  } else if (id.toLowerCase().includes("bucket") || id.toLowerCase().includes("bottle")) {
    const glassy = id.toLowerCase().includes("bottle") || id === "waterBucket";
    const shell = physical(THREE, glassy ? color : 0x83949a, glassy ? 0.02 : 0.62, glassy ? 0.16 : 0.34, { transparent: glassy, opacity: glassy ? 0.62 : 1, transmission: glassy ? 0.5 : 0 });
    addCylinder(THREE, root, shell, [0, -0.15, 0], id.toLowerCase().includes("bottle") ? 0.82 : 1.6, id.toLowerCase().includes("bottle") ? 0.95 : 1.25, 3.0, 20);
    addRing(THREE, root, steel, [0, 1.35, 0], id.toLowerCase().includes("bottle") ? 0.72 : 1.6, 0.15, 24, [0, 0, 0]);
    addRing(THREE, root, gold, [0, -1.6, 0], 1.35, 0.13, 24, [0, 0, 0]);
    if (id.toLowerCase().includes("bottle")) addCylinder(THREE, root, gold, [0, 1.6, 0], 0.35, 0.35, 0.75, 12);
    else addRing(THREE, root, dark, [0, 2.0, 0], 1.6, 0.12, 24, [0, 0, 0]);
  } else if (id.startsWith("catalog_") || id.startsWith("machine_")) {
    const machineBase = material(THREE, color, 0.72, 0.34);
    addBox(THREE, root, dark, [0, -0.2, 0], [4.0, 3.0, 3.7]);
    if (id.includes("compressor")) {
      addCylinder(THREE, root, steel, [0, 1.6, 0], 1.55, 1.55, 3.0, 20);
      addCylinder(THREE, root, accent, [0, 3.15, 0], 1.0, 1.0, 0.65, 16);
    } else if (id.includes("furnace")) {
      addBox(THREE, root, machineBase, [0, 1.25, 0], [3.5, 3.0, 3.25]);
      addBox(THREE, root, dark, [0, 1.2, 1.7], [1.8, 1.4, 0.18]);
      addSphere(THREE, root, accent, [0, 1.1, 1.82], [0.72, 0.55, 0.12], 18, 12);
    } else if (id.includes("conveyor")) {
      addBox(THREE, root, machineBase, [0, 0.7, 0], [4.2, 0.55, 3.8]);
      for (const x of [-1.6, 1.6]) addCylinder(THREE, root, steel, [x, 0.25, 0], 0.34, 0.34, 4.1, 12, [Math.PI / 2, 0, 0]);
    } else if (id.includes("packager")) {
      addBox(THREE, root, machineBase, [0, 1.0, 0], [3.7, 3.0, 3.4]);
      for (const x of [-1.3, 1.3]) addCylinder(THREE, root, gold, [x, 2.6, 1.2], 0.22, 0.22, 2.3, 12);
    } else if (id.includes("elevator")) {
      for (const x of [-1.5, 1.5]) addBox(THREE, root, steel, [x, 1.5, 0], [0.4, 4.0, 0.42]);
      addBox(THREE, root, accent, [0, 0.4, 0], [2.5, 0.65, 2.4]);
    } else if (id.includes("battery") || id.includes("generator") || id.includes("solar") || id.includes("wind")) {
      addCylinder(THREE, root, machineBase, [0, 1.1, 0], 1.55, 1.8, 2.8, 18);
      addRing(THREE, root, accent, [0, 2.55, 0], 1.4, 0.2, 24);
    } else if (id.includes("sorter") || id.includes("merger") || id.includes("distributor")) {
      addBox(THREE, root, machineBase, [0, 1.1, 0], [3.7, 2.7, 3.5]);
      for (const x of [-1.5, 1.5]) addBox(THREE, root, gold, [x, 1.0, 1.7], [0.45, 1.1, 0.35]);
    } else {
      addBox(THREE, root, machineBase, [0, 1.1, 0], [3.6, 2.7, 3.3]);
      addRing(THREE, root, gold, [0, 2.5, 1.75], 0.7, 0.15, 24);
    }
    addRing(THREE, root, gold, [0, -1.75, 0], 2.3, 0.12, 28);
  } else if (id === "brick" || id === "concrete" || id === "emptyBottle") {
    const block = addBox(THREE, root, accent, [0, 0, 0], [3.7, 2.0, 2.9]);
    block.rotation.y = 0.12;
    addRing(THREE, root, gold, [0, -1.12, 0], 1.6, 0.08, 20);
  } else if (id === "wire") {
    addRing(THREE, root, gold, [0, 0, 0], 1.75, 0.36, 40);
    addRing(THREE, root, accent, [0, 0.25, 0], 1.36, 0.28, 40);
    addCylinder(THREE, root, dark, [0, 0, 0], 0.78, 0.78, 1.05, 24);
  } else if (id === "ironPlate") {
    for (let i = 0; i < 4; i++) {
      const plate = addBox(THREE, root, steel, [0, i * 0.3, 0], [4.6, 0.24, 3.2]);
      plate.rotation.y = i % 2 ? 0.035 : -0.035;
    }
    for (const x of [-1.7, 1.7]) addBox(THREE, root, gold, [x, 1.15, 1.2], [0.28, 0.2, 0.18]);
  } else if (id === "circuit") {
    addBox(THREE, root, material(THREE, 0x176f62, 0.3, 0.42), [0, 0, 0], [3.7, 0.7, 3.1]);
    addBox(THREE, root, accent, [0, 0.55, 0], [1.3, 0.55, 1.3]);
    addBox(THREE, root, dark, [-0.95, 0.5, 0.1], [0.55, 0.35, 0.6]);
    addBox(THREE, root, dark, [0.98, 0.5, -0.1], [0.55, 0.35, 0.6]);
    for (let i = 0; i < 5; i++) {
      addBox(THREE, root, gold, [-1.55 + i * 0.78, -0.42, 1.68], [0.28, 0.36, 0.42]);
      addBox(THREE, root, gold, [-1.55 + i * 0.78, -0.42, -1.68], [0.28, 0.36, 0.42]);
    }
    addRing(THREE, root, light, [0, 0.88, 0], 0.48, 0.08, 20);
  } else if (id === "water") {
    addSphere(THREE, root, physical(THREE, color, 0.02, 0.08, { transparent: true, opacity: 0.78, transmission: 0.76, ior: 1.33 }), [0, 0, 0], [2.0, 2.2, 1.8], 32, 24);
    addRing(THREE, root, light, [0, 0, 0], 1.8, 0.09, 24);
  } else if (["stone", "ironOre", "copperOre", "coal", "quartz", "goldOre", "diamond"].includes(id)) {
    const ore = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65, 1), material(THREE, id === "coal" ? 0x29343b : color, id === "stone" ? 0.04 : 0.42, id === "stone" ? 0.92 : 0.36));
    ore.scale.set(1.22, 0.95, 1.08);
    ore.castShadow = true;
    root.add(ore);
    const vein = id === "stone" ? steel : (id === "coal" ? dark : accent);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.35;
      addMesh(THREE, root, id === "diamond" || id === "quartz" ? new THREE.OctahedronGeometry(0.58, 1) : new THREE.IcosahedronGeometry(0.58, 0), vein, [Math.cos(a) * 1.15, 0.6 + (i % 2) * 0.42, Math.sin(a) * 1.15], [0.55, 1.1, 0.55]);
    }
  } else {
    // Deterministic one-off silhouette for future/legacy item IDs not yet assigned
    // a named family: no unknown catalogue entry falls back to the same plain cube.
    const hash = Array.from(id).reduce((value, character) => Math.imul(value ^ character.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const shapes = [
      () => new THREE.OctahedronGeometry(1.95, 1),
      () => new THREE.DodecahedronGeometry(1.75, 1),
      () => new THREE.TetrahedronGeometry(2.05, 1),
      () => new THREE.CylinderGeometry(1.05, 1.45, 3.4, 7, 2),
      () => new THREE.BoxGeometry(3.1, 2.5, 3.0, 2, 2, 2)
    ];
    const unique = addMesh(THREE, root, shapes[hash % shapes.length](), accent, [0, 0, 0], [1.0 + (hash % 3) * 0.08, 1.0, 0.92 + (hash % 5) * 0.035]);
    unique.rotation.set((hash % 7) * 0.08, (hash % 13) * 0.12, (hash % 5) * 0.06);
    addRing(THREE, root, gold, [0, -0.45, 0], 2.3 + (hash % 4) * 0.12, 0.1, 24);
  }

  root.traverse(object => { if (object.isMesh) object.userData.itemModelId = id; });
  return root;
}

export function enhancePremiumMachineModel(THREE, building, root, anim, helpers = {}) {
  if (!building || !root || !helpers.makeBox || !helpers.makeCyl) return { enhanced: false, detailCount: 0 };
  const type = String(building.type || "");
  const high = helpers.highEndDevice !== false;
  const family = /compress|furnace|refinery|reactor|fusion|rolling_mill/.test(type) ? "pressure"
    : /conveyor|sorter|merger|distributor|packager|shipping|elevator|inserter|bridge/.test(type) ? "logistics"
    : /generator|solar|wind|battery|transformer|fan|heater|cooler|air_conditioner/.test(type) ? "power"
    : /dori|harvester|miner|carbon|crafter|copier/.test(type) ? "bio" : "general";
  const accentColor = family === "pressure" ? 0xe7a74c : family === "logistics" ? 0x55bdd2 : family === "power" ? 0x6ccfb1 : family === "bio" ? 0xb1d27c : 0x8bb4c3;
  const accent = helpers.mat ? helpers.mat(accentColor, 0.42, 0.28, accentColor) : material(THREE, accentColor, 0.42, 0.28);
  const dark = helpers.factoryGraphiteMaterial || material(THREE, PALETTE.graphite, 0.58, 0.42);
  const steel = helpers.factoryFrameMaterial || material(THREE, PALETTE.steel, 0.72, 0.3);
  const safety = helpers.factorySafetyMaterial || material(THREE, PALETTE.safety, 0.22, 0.46);
  const cyan = helpers.mats?.cyan || material(THREE, PALETTE.cyan, 0.28, 0.2, { emissive: 0x164b5b, emissiveIntensity: 0.26 });

  // Batch repeated armor, vents, bolts and indicator lenses per machine. This keeps
  // the added fidelity to a small number of draw calls instead of one draw per screw.
  const boxes = new Map();
  const cylinders = new Map();
  const spheres = new Map();
  const addBoxInstance = (mat, position, size, rotation = [0, 0, 0]) => {
    if (!boxes.has(mat)) boxes.set(mat, []);
    boxes.get(mat).push({ position, size, rotation });
  };
  const addCylinderInstance = (mat, position, radius, height, rotation = [0, 0, 0]) => {
    if (!cylinders.has(mat)) cylinders.set(mat, []);
    cylinders.get(mat).push({ position, radius, height, rotation });
  };
  const addSphereInstance = (mat, position, radius, scale = [1, 1, 1]) => {
    if (!spheres.has(mat)) spheres.set(mat, []);
    spheres.get(mat).push({ position, radius, scale: [radius * scale[0], radius * scale[1], radius * scale[2]] });
  };
  const flushInstances = (map, geometryFactory) => {
    for (const [mat, entries] of map) {
      if (!entries.length) continue;
      const instance = new THREE.InstancedMesh(geometryFactory(), mat, entries.length);
      const dummy = new THREE.Object3D();
      entries.forEach((entry, index) => {
        dummy.position.set(...entry.position);
        if (entry.rotation) dummy.rotation.set(...entry.rotation);
        if (entry.size) dummy.scale.set(...entry.size);
        else if (entry.radius !== undefined) dummy.scale.set(entry.radius * 2, entry.height ?? entry.radius * 2, entry.radius * 2);
        if (entry.scale) dummy.scale.set(...entry.scale);
        dummy.updateMatrix();
        instance.setMatrixAt(index, dummy.matrix);
        dummy.rotation.set(0, 0, 0);
      });
      instance.instanceMatrix.needsUpdate = true;
      instance.castShadow = high;
      instance.receiveShadow = true;
      root.add(instance);
    }
  };

  // Four anchor shoes, anti-vibration feet and perimeter protection.
  for (const x of [-11.8, 11.8]) for (const z of [-11.8, 11.8]) {
    addBoxInstance(dark, [x, 2.0, z], [3.3, 3.5, 3.3]);
    addCylinderInstance(steel, [x, 3.85, z], 0.72, 0.75);
  }
  addBoxInstance(steel, [0, 3.9, -12.2], [22.5, 1.0, 1.2]);
  addBoxInstance(steel, [0, 3.9, 12.2], [22.5, 1.0, 1.2]);

  const logistics = family === "logistics";
  const panelX = logistics ? 13.2 : 0;
  const panelZ = logistics ? -4.5 : 14.6;
  addBoxInstance(dark, [panelX, 17.0, panelZ], [logistics ? 2.0 : 15.8, 9.8, 1.1]);
  addBoxInstance(steel, [panelX, 17.4, panelZ + 0.67], [logistics ? 1.45 : 13.4, 6.4, 0.16]);
  addBoxInstance(helpers.factoryBlueMaterial || accent, [panelX, 17.42, panelZ + 0.78], [logistics ? 1.18 : 12.3, 5.45, 0.08]);
  for (let i = 0; i < (high ? 5 : 3); i++) {
    const x = panelX + (i - (high ? 2 : 1)) * (logistics ? 0.25 : 2.25);
    addSphereInstance(i % 2 ? cyan : accent, [x, 13.7, panelZ + 0.9], logistics ? 0.16 : 0.34);
  }

  // Side armor rails, cooling louvers and small tactile fasteners.
  for (const side of [-1, 1]) {
    addBoxInstance(steel, [side * 12.7, 18.0, -2.0], [1.4, 12.0, 10.0]);
    for (let vent = 0; vent < (high ? 7 : 4); vent++) {
      addBoxInstance(dark, [side * 13.48, 14.2 + vent * (high ? 1.12 : 1.8), -1.4], [0.18, 0.34, 7.6]);
    }
    for (const z of [-10, 0, 10]) addSphereInstance(steel, [side * 12.9, 24.0, z], 0.28);
  }

  // Yellow/graphite hazard band, inspection bolts and stacked optical status lenses.
  for (let stripe = 0; stripe < (high ? 6 : 3); stripe++) {
    const x = -10 + stripe * (20 / ((high ? 6 : 3) - 1));
    addBoxInstance(stripe % 2 ? dark : safety, [x, 5.15, 12.84], [1.15, 0.26, 0.16]);
  }
  for (const x of [-10.5, -5.25, 0, 5.25, 10.5]) addSphereInstance(steel, [x, 7.0, 12.7], 0.28);
  for (const side of [-1, 1]) {
    addCylinderInstance(accent, [side * 10.5, 26.0, 10.7], 1.0, 2.8);
    addSphereInstance(cyan, [side * 10.5, 28.2, 10.7], 0.75);
  }

  if (family === "pressure") {
    for (const x of [-6.5, 6.5]) {
      if (helpers.pipe) helpers.pipe(x, 8, -14, x, 28, -14, 1.1, steel);
      addCylinderInstance(safety, [x, 29.0, -14], 1.6, 2.2);
    }
    for (let i = 0; i < (high ? 5 : 3); i++) addBoxInstance(accent, [-6 + i * 3, 31.0, 0], [1.0, 1.2, 1.0]);
  } else if (family === "logistics") {
    for (const x of [-11.5, 11.5]) {
      addBoxInstance(safety, [x, 10.5, 0], [1.0, 5.0, 22.0]);
      for (let z = -8; z <= 8; z += 4) addCylinderInstance(dark, [x * 0.88, 8.0, z], 0.9, 1.0, [Math.PI / 2, 0, 0]);
    }
    addBoxInstance(accent, [0, 6.3, -11.6], [16.0, 1.0, 1.2]);
  } else if (family === "power") {
    for (const x of [-7.0, 7.0]) {
      addBoxInstance(safety, [x, 29.5, 0], [3.0, 1.1, 18.0]);
      if (helpers.pipe) helpers.pipe(x, 7, -12, x, 34, -12, 1.0, accent);
      for (let i = 0; i < (high ? 4 : 2); i++) addBoxInstance(steel, [x, 20 + i * 2.1, 10.5], [3.0, 0.45, 0.5]);
    }
  } else if (family === "bio") {
    addCylinderInstance(helpers.factoryGlassMaterial || accent, [0, 28, -2], 5.2, 2.0);
    addCylinderInstance(safety, [0, 29.2, -2], 2.1, 0.8);
    for (const x of [-8.5, 8.5]) addBoxInstance(accent, [x, 22, 11.5], [1.3, 9.0, 1.3]);
  } else {
    for (let i = 0; i < (high ? 6 : 3); i++) addBoxInstance(accent, [-7.5 + i * (high ? 3 : 5), 30, -11.5], [1.8, 2.2, 1.8]);
  }

  flushInstances(boxes, () => new THREE.BoxGeometry(1, 1, 1));
  flushInstances(cylinders, () => new THREE.CylinderGeometry(0.5, 0.5, 1, high ? 20 : 10));
  flushInstances(spheres, () => new THREE.SphereGeometry(1, high ? 16 : 8, high ? 10 : 6));
  if (helpers.lamp) helpers.lamp(panelX, 25.8, panelZ + (logistics ? 1.2 : 0.8), accentColor, high ? 0.28 : 0.12);
  const detailCount = Array.from(boxes.values()).reduce((n, a) => n + a.length, 0)
    + Array.from(cylinders.values()).reduce((n, a) => n + a.length, 0)
    + Array.from(spheres.values()).reduce((n, a) => n + a.length, 0);
  root.userData.premiumModel = { version: 1, family, detailCount, instancedBatchCount: boxes.size + cylinders.size + spheres.size, highDetail: high };
  return { enhanced: true, detailCount, family };
}

