import {
  createPremiumDoriModel,
  createPremiumEngineerModel,
  createPremiumMeatTreeModel,
  createPremiumResourceItemModel
} from "./premium-asset-models.js?v=2";

export const DORONIUM_STORY_SCENES = Object.freeze([
  Object.freeze({ id: "factory-awakens", camera: [37, 27, 51], target: [0, 12, 0], caption: "THE FACTORY AWAKENS" }),
  Object.freeze({ id: "dori-origin", camera: [31, 20, 44], target: [0, 12, 0], caption: "DORI · THE ORIGINAL SOURCE" }),
  Object.freeze({ id: "meat-tree", camera: [48, 38, 58], target: [0, 22, 0], caption: "THE MEAT-GROWING TREE" }),
  Object.freeze({ id: "enchanted-material", camera: [33, 23, 48], target: [0, 11, 0], caption: "ENCHANTED MATERIAL" }),
  Object.freeze({ id: "first-doronium", camera: [38, 29, 50], target: [0, 12, 0], caption: "THE FIRST DORONIUM" }),
  Object.freeze({ id: "crystal-families", camera: [0, 57, 77], target: [0, 8, 0], caption: "FIFTEEN CRYSTAL FAMILIES" }),
  Object.freeze({ id: "automation-shipping", camera: [54, 34, 66], target: [0, 12, 0], caption: "AUTOMATION & SHIPPING" }),
  Object.freeze({ id: "infinity-fusion", camera: [39, 30, 55], target: [0, 15, 0], caption: "YOUR INFINITE INDUSTRY" })
]);

const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";
const CRYSTAL_IDS = Object.freeze([
  "doronium_normal", "doronium_blue", "doronium_red", "doronium_iron", "doronium_orange",
  "doronium_thermal", "doronium_cold", "doronium_black", "doronium_clear", "doronium_special",
  "doronium_limited", "doronium_crystal", "doronium_resonant", "doronium_prismatic", "doronium_void"
]);

function makeMaterial(THREE, color, metalness, roughness, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
}

function addBox(THREE, parent, material, position, size, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCylinder(THREE, parent, material, position, radiusTop, radiusBottom, height, segments = 32, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments, 2), material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addSphere(THREE, parent, material, position, scale, segments = 28, rings = 18) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, rings), material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addRing(THREE, parent, material, position, radius, tube, rotation = [Math.PI / 2, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 14, 80), material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function addPipe(THREE, parent, material, points, radius = 0.34) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(point[0], point[1], point[2])));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, radius, 12, false), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addLabelPanel(THREE, parent, x, y, z, color) {
  const panel = makeMaterial(THREE, 0x172a36, 0.62, 0.32);
  const screen = makeMaterial(THREE, color, 0.25, 0.2, { emissive: color, emissiveIntensity: 0.34 });
  addBox(THREE, parent, panel, [x, y, z], [5.2, 3.2, 0.38]);
  addBox(THREE, parent, screen, [x, y + 0.25, z + 0.23], [4.2, 1.65, 0.12]);
  for (let index = 0; index < 3; index++) {
    addSphere(THREE, parent, screen, [x - 1.35 + index * 1.35, y - 1.35, z + 0.28], [0.16, 0.16, 0.1], 12, 8);
  }
}

function addMachine(THREE, parent, x, z, accentColor, variant = "press") {
  const machine = new THREE.Group();
  machine.position.set(x, 0, z);
  parent.add(machine);
  const frame = makeMaterial(THREE, 0x788b91, 0.78, 0.3);
  const armor = makeMaterial(THREE, 0xd4dde0, 0.42, 0.34);
  const graphite = makeMaterial(THREE, 0x283941, 0.62, 0.38);
  const accent = makeMaterial(THREE, accentColor, 0.32, 0.24, { emissive: accentColor, emissiveIntensity: 0.28 });
  const gold = makeMaterial(THREE, 0xe2ba63, 0.72, 0.23);
  const foot = makeMaterial(THREE, 0x1d2c33, 0.48, 0.46);
  addBox(THREE, machine, foot, [0, 1.3, 0], [19, 2.1, 15]);
  for (const sx of [-7.7, 7.7]) {
    for (const sz of [-5.7, 5.7]) {
      addBox(THREE, machine, frame, [sx, 3.7, sz], [1.4, 3.1, 1.4]);
      addCylinder(THREE, machine, gold, [sx, 5.4, sz], 0.48, 0.48, 0.32, 18);
    }
  }
  addBox(THREE, machine, armor, [0, 8.1, 0], [18, 6.8, 13]);
  addBox(THREE, machine, graphite, [0, 11.65, 0], [16, 0.65, 11.4]);
  addBox(THREE, machine, armor, [0, 5.7, 7.05], [12.6, 3.5, 0.7]);
  addBox(THREE, machine, accent, [0, 5.75, 7.48], [3.3, 1.1, 0.18]);
  addLabelPanel(THREE, machine, 6.3, 8.1, 7.3, accentColor);
  for (const sx of [-5.4, 5.4]) {
    addCylinder(THREE, machine, frame, [sx, 11.2, 0], 1.35, 1.35, 2.4, 36);
    addRing(THREE, machine, gold, [sx, 12.45, 0], 1.3, 0.16, [0, 0, 0]);
  }
  if (variant === "press" || variant === "fusion") {
    addCylinder(THREE, machine, graphite, [0, 14.2, 0], 4.6, 5.2, 4.7, 48);
    addCylinder(THREE, machine, armor, [0, 17.2, 0], 4.0, 4.5, 1.4, 48);
    addRing(THREE, machine, accent, [0, 18.0, 0], 4.2, 0.28);
    addBox(THREE, machine, gold, [0, 19.0, 0], [5.3, 1.1, 5.3]);
    addCylinder(THREE, machine, accent, [0, 20.4, 0], 2.3, 2.8, 2.5, 40);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      addCylinder(THREE, machine, frame, [Math.cos(a) * 5.2, 15.5, Math.sin(a) * 5.2], 0.42, 0.42, 8.2, 16);
    }
  } else if (variant === "reactor") {
    addCylinder(THREE, machine, armor, [0, 16.2, 0], 4.8, 5.5, 8.2, 48);
    addRing(THREE, machine, accent, [0, 17.1, 0], 5.0, 0.42);
    addCylinder(THREE, machine, graphite, [0, 21.0, 0], 4.0, 3.1, 2.2, 48);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      addBox(THREE, machine, gold, [Math.cos(a) * 5.0, 16.3, Math.sin(a) * 5.0], [0.7, 6.1, 0.9], [0, a, 0]);
    }
  } else if (variant === "belt") {
    addBox(THREE, machine, graphite, [0, 5.0, -3.0], [26, 1.8, 4.5]);
    addBox(THREE, machine, makeMaterial(THREE, 0x161f24, 0.4, 0.82), [0, 6.0, -3.0], [24, 0.3, 3.4]);
    for (let i = 0; i < 13; i++) {
      const px = -11 + i * 1.85;
      addCylinder(THREE, machine, frame, [px, 5.3, -3.0], 0.55, 0.55, 4.0, 20, [Math.PI / 2, 0, 0]);
    }
    addBox(THREE, machine, gold, [0, 7.05, -5.25], [24, 0.25, 0.24]);
    addBox(THREE, machine, gold, [0, 7.05, -0.75], [24, 0.25, 0.24]);
  }
  const lamp = new THREE.PointLight(accentColor, 4.2, 28, 2);
  lamp.position.set(0, 15, 0);
  machine.add(lamp);
  machine.userData.accent = accent;
  machine.userData.spin = machine.children.filter(child => child.geometry?.type === "CylinderGeometry");
  return machine;
}

function addConveyor(THREE, parent, startX, endX, z, accentColor = 0x51c5d7) {
  const group = new THREE.Group();
  parent.add(group);
  const frame = makeMaterial(THREE, 0x657b84, 0.78, 0.33);
  const belt = makeMaterial(THREE, 0x202c31, 0.18, 0.78);
  const rail = makeMaterial(THREE, 0xd0d9dc, 0.68, 0.26);
  const accent = makeMaterial(THREE, accentColor, 0.3, 0.23, { emissive: accentColor, emissiveIntensity: 0.34 });
  const length = endX - startX;
  const center = (startX + endX) * 0.5;
  addBox(THREE, group, frame, [center, 3.4, z], [length, 1.1, 5.7]);
  addBox(THREE, group, belt, [center, 4.05, z], [length - 0.8, 0.28, 4.4]);
  for (let x = startX + 1.0; x < endX - 0.4; x += 2.15) {
    addCylinder(THREE, group, rail, [x, 3.85, z - 2.35], 0.34, 0.34, 1.0, 16, [Math.PI / 2, 0, 0]);
    addCylinder(THREE, group, rail, [x, 3.85, z + 2.35], 0.34, 0.34, 1.0, 16, [Math.PI / 2, 0, 0]);
  }
  addBox(THREE, group, accent, [center, 4.55, z - 2.75], [length, 0.22, 0.18]);
  addBox(THREE, group, accent, [center, 4.55, z + 2.75], [length, 0.22, 0.18]);
  return group;
}

function addHall(THREE, root) {
  const hall = new THREE.Group();
  root.add(hall);
  const frame = makeMaterial(THREE, 0x9eafb4, 0.78, 0.28);
  const roof = makeMaterial(THREE, 0x405969, 0.58, 0.38);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x75c9d7, metalness: 0.08, roughness: 0.14, transparent: true, opacity: 0.34, clearcoat: 1 });
  const safety = makeMaterial(THREE, 0xe7bd58, 0.34, 0.4);
  for (let x = -45; x <= 45; x += 15) {
    for (const z of [-27, 27]) {
      addBox(THREE, hall, frame, [x, 17, z], [1.5, 34, 1.5]);
      addBox(THREE, hall, frame, [x, 33.6, z], [1.9, 1.5, 1.9]);
    }
    addBox(THREE, hall, frame, [x, 34.0, 0], [1.5, 1.3, 56]);
    addBox(THREE, hall, roof, [x, 38, 0], [14.6, 1.2, 57], [0, 0, x < 0 ? -0.1 : 0.1]);
    addBox(THREE, hall, glass, [x, 35.4, -12], [10.8, 0.28, 8.2]);
    addBox(THREE, hall, glass, [x, 35.4, 12], [10.8, 0.28, 8.2]);
  }
  for (const z of [-26.2, 26.2]) {
    addBox(THREE, hall, frame, [0, 25, z], [94, 1.15, 1.15]);
    addBox(THREE, hall, safety, [0, 4.2, z], [94, 0.48, 0.48]);
  }
  for (let x = -38; x <= 38; x += 19) {
    addBox(THREE, hall, frame, [x, 27.5, 0], [0.55, 0.55, 51]);
    addBox(THREE, hall, glass, [x, 30.8, 0], [0.18, 4.2, 47]);
  }
  for (let i = 0; i < 7; i++) {
    const light = new THREE.PointLight(0xf5e7c4, 2.6, 52, 2);
    light.position.set(-36 + i * 12, 33.5, 0);
    hall.add(light);
    addBox(THREE, hall, makeMaterial(THREE, 0xf4e9c9, 0.12, 0.22, { emissive: 0xf4e9c9, emissiveIntensity: 0.38 }), [-36 + i * 12, 33.0, 0], [5.2, 0.25, 2.0]);
  }
  return hall;
}

function createStageGroup(THREE, scene, name) {
  const group = new THREE.Group();
  group.name = name;
  scene.add(group);
  return group;
}

function disposeGroup(group) {
  group.traverse(object => {
    if (object.geometry) object.geometry.dispose();
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.dispose();
    }
  });
}

export function createDoroniumStoryCinematic(container, options = {}) {
  let disposed = false;
  let isVisible = false;
  let currentScene = 0;
  let raf = 0;
  let lastFrameAt = 0;
  let elapsed = 0;
  let THREE = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let resizeObserver = null;
  let canvas = null;
  let stageGroups = [];
  let animated = [];
  let cameraTarget = null;
  let cameraPosition = null;
  let initialized = false;
  let reducedMotion = false;

  const lowPower = options.lowPower === true || (typeof navigator !== "undefined" && (navigator.deviceMemory || 4) <= 4);
  const pixelRatioCap = lowPower ? 1 : 1.5;
  const originalPosition = container?.style?.position || "";

  function setCamera(sceneIndex, instant = false) {
    if (!camera || !THREE) return;
    const preset = DORONIUM_STORY_SCENES[sceneIndex] || DORONIUM_STORY_SCENES[0];
    const destination = new THREE.Vector3(...preset.camera);
    const target = new THREE.Vector3(...preset.target);
    if (!cameraPosition || instant) camera.position.copy(destination);
    cameraTarget = target;
    cameraPosition = destination;
    camera.lookAt(target);
  }

  function addCrystal(THREEInstance, parent, id, position, scale, phase = 0) {
    const model = createPremiumResourceItemModel(THREEInstance, id, { highEndDevice: !lowPower });
    model.position.set(position[0], position[1], position[2]);
    model.scale.setScalar(scale);
    parent.add(model);
    animated.push({ object: model, baseY: position[1], phase, amplitude: 0.62, spin: 0.26 });
    return model;
  }

  function buildWorld() {
    const floor = makeMaterial(THREE, 0x5b6b70, 0.34, 0.82);
    const darkFloor = makeMaterial(THREE, 0x283a42, 0.58, 0.62);
    const line = makeMaterial(THREE, 0xe7be5a, 0.36, 0.42, { emissive: 0x68491a, emissiveIntensity: 0.16 });
    const steel = makeMaterial(THREE, 0xaebbc0, 0.78, 0.28);
    const blue = makeMaterial(THREE, 0x3d8eaa, 0.42, 0.28, { emissive: 0x123b4b, emissiveIntensity: 0.12 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x75c9d7, metalness: 0.06, roughness: 0.12, transparent: true, opacity: 0.26, clearcoat: 1 });
    addBox(THREE, scene, floor, [0, -1.8, 0], [116, 1.6, 82]);
    addBox(THREE, scene, darkFloor, [0, -0.95, 0], [96, 0.18, 60]);
    for (let x = -45; x <= 45; x += 5) addBox(THREE, scene, darkFloor, [x, -0.8, 0], [0.07, 0.05, 58]);
    for (let z = -27; z <= 27; z += 5) addBox(THREE, scene, darkFloor, [0, -0.8, z], [92, 0.05, 0.07]);
    for (const z of [-24, 24]) {
      addBox(THREE, scene, line, [0, -0.76, z], [92, 0.07, 0.34]);
      for (let x = -40; x <= 40; x += 8) addBox(THREE, scene, line, [x, -0.72, z], [2.0, 0.04, 0.9]);
    }
    addHall(THREE, scene);

    // Pipe bridges, overhead cable trays and service manifolds.
    for (let lane = 0; lane < 4; lane++) {
      const z = -17 + lane * 3.5;
      const pipeMaterial = [blue, steel, line, glass][lane];
      addPipe(THREE, scene, pipeMaterial, [[-42, 25 + lane * 1.6, z], [-20, 25 + lane * 1.6, z], [-18, 21, z], [18, 21, z], [20, 25 + lane * 1.6, z], [42, 25 + lane * 1.6, z]], lane === 3 ? 0.23 : 0.34);
      for (const x of [-36, -18, 18, 36]) addBox(THREE, scene, steel, [x, 22, z], [0.55, 6.5, 0.55]);
    }
  }

  function buildStages() {
    const first = createStageGroup(THREE, scene, "scene-01-factory-awakens");
    addMachine(THREE, first, -18, 0, 0x4fc3d7, "reactor");
    addMachine(THREE, first, 13, -7, 0xe5bb57, "press");
    const engineerRoot = new THREE.Group();
    engineerRoot.position.set(-7, 0, 12);
    engineerRoot.scale.setScalar(0.58);
    first.add(engineerRoot);
    const engineerRig = createPremiumEngineerModel(THREE, engineerRoot, { highEndDevice: !lowPower });
    animated.push({ rig: engineerRig, type: "engineer", phase: 0 });

    const second = createStageGroup(THREE, scene, "scene-02-dori-origin");
    addBox(THREE, second, makeMaterial(THREE, 0x31434a, 0.48, 0.64), [-1, 0.3, 2], [39, 0.55, 28]);
    addRing(THREE, second, lineMaterial(), [0, 0.1, 2], 12, 0.18);
    const doriRoot = new THREE.Group();
    doriRoot.position.set(-1.2, 0.6, 0);
    doriRoot.scale.setScalar(0.48);
    second.add(doriRoot);
    const doriRig = createPremiumDoriModel(THREE, doriRoot, { scale: 1 });
    const secondEngineer = new THREE.Group();
    secondEngineer.position.set(20, 0, -7);
    secondEngineer.scale.setScalar(0.44);
    second.add(secondEngineer);
    const secondEngineerRig = createPremiumEngineerModel(THREE, secondEngineer, { highEndDevice: !lowPower });
    animated.push({ rig: doriRig, type: "dori", phase: 0.8 });
    animated.push({ rig: secondEngineerRig, type: "engineer", phase: 1.4 });

    const third = createStageGroup(THREE, scene, "scene-03-meat-tree");
    addBox(THREE, third, makeMaterial(THREE, 0x354d4a, 0.35, 0.64), [0, 0.2, 0], [46, 0.6, 35]);
    const tree = createPremiumMeatTreeModel(THREE, third, 0, 0.5, 0, { highEndDevice: !lowPower });
    tree.scale.setScalar(0.62);
    const collector = addMachine(THREE, third, 25, 6, 0x79c9a1, "reactor");
    collector.scale.setScalar(0.48);
    for (const x of [-15, -10, 10, 15]) addCrystal(THREE, third, "doriMeat", [x, 1.7, 10 + (x % 2) * 2], 0.72, x * 0.1);

    const fourth = createStageGroup(THREE, scene, "scene-04-enchanted-material");
    addMachine(THREE, fourth, -20, 0, 0xe4b65a, "belt");
    addConveyor(THREE, fourth, -30, 30, 12, 0x59c7d7);
    const fur = createPremiumResourceItemModel(THREE, "doriFur", { highEndDevice: !lowPower });
    fur.position.set(-18, 9, 12); fur.scale.setScalar(1.8); fourth.add(fur);
    const meat = createPremiumResourceItemModel(THREE, "enchantedDoriMeat", { highEndDevice: !lowPower });
    meat.position.set(-3, 9, 12); meat.scale.setScalar(1.5); fourth.add(meat);
    const enchanted = addCrystal(THREE, fourth, "doronium_special", [20, 14, 12], 1.8, 1.5);
    const fusionRing = addRing(THREE, fourth, lineMaterial(), [7, 12, 12], 7.5, 0.32, [0.28, 0.1, 0]);
    animated.push({ object: fusionRing, type: "ring", spin: 0.85 });

    const fifth = createStageGroup(THREE, scene, "scene-05-first-doronium");
    addMachine(THREE, fifth, -7, 0, 0x51cbe3, "press");
    const firstCrystal = addCrystal(THREE, fifth, "doronium_normal", [20, 17, 0], 2.9, 0.2);
    addRing(THREE, fifth, makeMaterial(THREE, 0x5ad6e8, 0.45, 0.2, { emissive: 0x267d96, emissiveIntensity: 0.5 }), [20, 15, 0], 9.2, 0.22);
    const sparkRing = addRing(THREE, fifth, lineMaterial(), [20, 11, 0], 12, 0.15);
    animated.push({ object: sparkRing, type: "ring", spin: 0.7 });
    const exhaust = new THREE.PointLight(0x6ad9ed, 8, 42, 2);
    exhaust.position.set(20, 15, 0);
    fifth.add(exhaust);
    firstCrystal.userData.hero = true;

    const sixth = createStageGroup(THREE, scene, "scene-06-crystal-families");
    const pedestalMat = makeMaterial(THREE, 0x253944, 0.72, 0.26);
    addCylinder(THREE, sixth, pedestalMat, [0, 2.0, 0], 20, 21, 3.0, 80);
    addRing(THREE, sixth, lineMaterial(), [0, 3.8, 0], 19.5, 0.34);
    CRYSTAL_IDS.forEach((id, index) => {
      const angle = index * Math.PI * 2 / CRYSTAL_IDS.length;
      const radius = index % 2 ? 15.5 : 12.6;
      const crystal = addCrystal(THREE, sixth, id, [Math.cos(angle) * radius, 7 + (index % 3) * 1.5, Math.sin(angle) * radius], 0.92 + (index % 3) * 0.12, index * 0.37);
      crystal.rotation.z = ((index % 3) - 1) * 0.08;
      const base = addCylinder(THREE, sixth, steelMaterial(), [Math.cos(angle) * radius, 3.8, Math.sin(angle) * radius], 2.1, 2.2, 1.25, 24);
      addRing(THREE, sixth, lineMaterial(), [Math.cos(angle) * radius, 4.5, Math.sin(angle) * radius], 2.0, 0.11);
      base.receiveShadow = true;
    });

    const seventh = createStageGroup(THREE, scene, "scene-07-automation-shipping");
    addConveyor(THREE, seventh, -42, 38, -8, 0x58cbd9);
    addMachine(THREE, seventh, -20, 8, 0x6ab8d3, "belt");
    addMachine(THREE, seventh, 6, 8, 0xe2ba63, "reactor");
    const containerColors = [0x317b91, 0xb18448, 0x496b8b];
    containerColors.forEach((color, index) => {
      const container = makeMaterial(THREE, color, 0.42, 0.6);
      const x = 22 + index * 0.8;
      const z = -17 + index * 13;
      addBox(THREE, seventh, container, [x, 5, z], [19, 10, 11]);
      for (let rib = -8; rib <= 8; rib += 2) addBox(THREE, seventh, steelMaterial(), [x + rib, 5, z + 5.58], [0.34, 9.0, 0.24]);
      addBox(THREE, seventh, lineMaterial(), [x, 10.3, z + 5.72], [13, 0.35, 0.18]);
    });
    for (const x of [-28, 28]) {
      addBox(THREE, seventh, steelMaterial(), [x, 17, -24], [1.3, 31, 1.3]);
      addBox(THREE, seventh, steelMaterial(), [x, 32.0, -24], [20, 1.3, 1.3]);
      addCylinder(THREE, seventh, lineMaterial(), [x + 7, 23, -24], 0.24, 0.24, 16, 12);
    }

    const eighth = createStageGroup(THREE, scene, "scene-08-infinity-fusion");
    addMachine(THREE, eighth, -22, 0, 0x57c7e4, "fusion");
    addCylinder(THREE, eighth, makeMaterial(THREE, 0x1e3442, 0.66, 0.32), [12, 1.8, 0], 15, 16, 3.2, 80);
    const infinity = addCrystal(THREE, eighth, "infinity", [12, 18, 0], 4.6, 0.6);
    infinity.rotation.y = 0.4;
    for (let ring = 0; ring < 3; ring++) {
      const orbit = addRing(THREE, eighth, makeMaterial(THREE, [0x55d6e8, 0xe7c46c, 0x8c7bee][ring], 0.42, 0.18, { emissive: [0x2c91a3, 0x815f22, 0x45307b][ring], emissiveIntensity: 0.56 }), [12, 18, 0], 9 + ring * 4.2, 0.26, [0.4 + ring * 0.34, ring * 0.24, 0.2]);
      animated.push({ object: orbit, type: "ring", spin: 0.3 + ring * 0.18 });
    }
    const coreLight = new THREE.PointLight(0x67d9ed, 18, 75, 2);
    coreLight.position.set(12, 19, 0);
    eighth.add(coreLight);
  }

  function lineMaterial() {
    return makeMaterial(THREE, 0xe4bd62, 0.54, 0.2, { emissive: 0x8c5e23, emissiveIntensity: 0.2 });
  }

  function steelMaterial() {
    return makeMaterial(THREE, 0x9db0b7, 0.76, 0.3);
  }

  function initialize() {
    if (initialized || disposed || !container) return;
    initialized = true;
    import(THREE_URL).then(THREEInstance => {
      if (disposed || !container) return;
      THREE = THREEInstance;
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x081724);
      scene.fog = new THREE.Fog(0x081724, 105, 190);
      camera = new THREE.PerspectiveCamera(36, 1, 0.1, 280);
      camera.position.set(37, 27, 51);
      camera.lookAt(0, 12, 0);
      renderer = new THREE.WebGLRenderer({
        alpha: false,
        antialias: !lowPower,
        powerPreference: "low-power",
        stencil: false,
        depth: true
      });
      renderer.setPixelRatio(Math.min(Number(window.devicePixelRatio) || 1, pixelRatioCap));
      renderer.setSize(640, 360, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;
      renderer.shadowMap.enabled = !lowPower;
      if (renderer.shadowMap.enabled) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.className = "story-cinematic-canvas";
      renderer.domElement.setAttribute("aria-hidden", "true");
      renderer.domElement.tabIndex = -1;
      container.appendChild(renderer.domElement);
      const hemi = new THREE.HemisphereLight(0xd9f3ff, 0x33424a, 2.2);
      scene.add(hemi);
      const key = new THREE.DirectionalLight(0xffe1a3, 4.6);
      key.position.set(-30, 65, 48);
      key.castShadow = !lowPower;
      key.shadow.mapSize.set(lowPower ? 512 : 1024, lowPower ? 512 : 1024);
      key.shadow.camera.left = -78;
      key.shadow.camera.right = 78;
      key.shadow.camera.top = 78;
      key.shadow.camera.bottom = -78;
      key.shadow.bias = -0.0004;
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x6ad8e8, 2.2);
      rim.position.set(38, 24, -42);
      scene.add(rim);
      buildWorld();
      buildStages();
      stageGroups = scene.children.filter(child => String(child.name || "").startsWith("scene-"));
      stageGroups.forEach((group, index) => { group.visible = index === currentScene; });
      setCamera(currentScene, true);
      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(container);
      } else {
        window.addEventListener("resize", resize);
      }
      resize();
      if (isVisible) start();
    }).catch(error => {
      initialized = false;
      container?.classList.add("story-cinematic-fallback");
      console.warn("[Doronium Story] 3D scene unavailable; illustrated storyboard remains active.", error);
    });
  }

  function resize() {
    if (!renderer || !camera || !container) return;
    const rect = container.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function renderFrame(time) {
    raf = 0;
    if (!isVisible || disposed || !renderer || !scene || !camera) return;
    if (time - lastFrameAt < (lowPower ? 50 : 32)) {
      raf = requestAnimationFrame(renderFrame);
      return;
    }
    const dt = lastFrameAt ? Math.min(0.06, (time - lastFrameAt) / 1000) : 0.016;
    lastFrameAt = time;
    if (!reducedMotion) elapsed += dt;
    const cameraSpeed = reducedMotion ? 1 : 1 - Math.pow(0.002, dt);
    if (cameraPosition && cameraTarget) {
      camera.position.lerp(cameraPosition, cameraSpeed * 0.72);
      camera.lookAt(cameraTarget);
    }
    for (const item of animated) {
      if (item.object) {
        if (item.type === "ring") {
          item.object.rotation.y += dt * (item.spin || 0.3);
          item.object.rotation.z += dt * (item.spin || 0.3) * 0.42;
        } else if (item.object.position && item.baseY !== undefined) {
          item.object.position.y = item.baseY + Math.sin(elapsed * 1.55 + item.phase) * item.amplitude;
          item.object.rotation.y += dt * (item.spin || 0.2);
        }
      }
      if (item.rig?.legs && item.type === "dori") {
        item.rig.legs.forEach((leg, index) => { leg.rotation.z = Math.sin(elapsed * 4.6 + index * Math.PI) * 0.12; });
        if (item.rig.tail) item.rig.tail.rotation.z = Math.sin(elapsed * 2.1) * 0.18;
        if (item.rig.ears) item.rig.ears.forEach((ear, index) => { ear.rotation.z += Math.sin(elapsed * 2 + index) * dt * 0.045; });
        if (item.rig.head) item.rig.head.rotation.z = Math.sin(elapsed * 1.3) * 0.035;
      } else if (item.rig?.legs && item.type === "engineer") {
        item.rig.legs.forEach((leg, index) => { leg.rotation.z = Math.sin(elapsed * 3 + index * Math.PI) * 0.06; });
        item.rig.arms?.forEach((arm, index) => { arm.rotation.z = Math.sin(elapsed * 1.5 + index) * 0.035; });
        if (item.rig.head) item.rig.head.rotation.z = Math.sin(elapsed * 0.8) * 0.025;
      }
    }
    const active = stageGroups[currentScene];
    if (active) active.rotation.y = Math.sin(elapsed * 0.18) * 0.035;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(renderFrame);
  }

  function start() {
    if (!renderer || !isVisible || raf || disposed) return;
    lastFrameAt = 0;
    raf = requestAnimationFrame(renderFrame);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastFrameAt = 0;
  }

  function setScene(index) {
    const next = Math.max(0, Math.min(DORONIUM_STORY_SCENES.length - 1, Math.floor(Number(index) || 0)));
    currentScene = next;
    if (stageGroups.length) stageGroups.forEach((group, groupIndex) => { group.visible = groupIndex === next; });
    setCamera(next);
    if (isVisible) start();
    return DORONIUM_STORY_SCENES[next];
  }

  function setVisible(value) {
    isVisible = value === true;
    if (isVisible) {
      initialize();
      resize();
      start();
    } else stop();
  }

  function dispose() {
    disposed = true;
    stop();
    resizeObserver?.disconnect();
    window.removeEventListener("resize", resize);
    if (scene) disposeGroup(scene);
    renderer?.dispose();
    renderer?.domElement?.remove();
    if (container?.style) container.style.position = originalPosition;
    stageGroups = [];
    animated = [];
  }

  try {
    reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  } catch {}
  if (container?.style && getComputedStyle(container).position === "static") container.style.position = "relative";

  return Object.freeze({ setScene, setVisible, dispose, get currentScene() { return currentScene; } });
}
