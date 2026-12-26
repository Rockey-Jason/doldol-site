import {
  createPremiumDoriModel,
  createPremiumEngineerModel,
  createPremiumMeatTreeModel,
  createPremiumResourceItemModel
} from "../../doronium-factory/premium-asset-models.js?v=2";

export const DORI_3D_SHARED_MODELS = Object.freeze(["dori", "engineer", "meat-tree", "doronium", "meat", "boat", "coin"]);
export const DORI_3D_THREE_VERSION = "0.180.0";

const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";
const SIZE = 256;
let THREE = null;
let renderer = null;
let scene = null;
let camera = null;
let initializing = null;
let failed = false;
let mountedTarget = null;
let mountedModel = "coin";
let mountedFrame = 0;
let mountedObserver = null;
let mountedActive = false;
let last2DRenderAt = 0;
let models = new Map();
let rigs = new Map();
let elapsedOffset = 0;

function createMaterial(color, metalness = 0.08, roughness = 0.58, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
}

function addBox(parent, material, position, size, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, material, position, radiusTop, radiusBottom, height, segments = 48, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments, 2), material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addTorus(parent, material, position, radius, tube, rotation = [Math.PI / 2, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 14, 64), material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function addSphere(parent, material, position, scale, segments = 24, rings = 16) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, rings), material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildCoin(root) {
  const gold = new THREE.MeshStandardMaterial({ color: 0xe3b653, metalness: 0.88, roughness: 0.22 });
  const goldLight = new THREE.MeshStandardMaterial({ color: 0xffe4a0, metalness: 0.76, roughness: 0.2 });
  const darkGold = new THREE.MeshStandardMaterial({ color: 0x81501d, metalness: 0.82, roughness: 0.32 });
  const inset = new THREE.MeshStandardMaterial({ color: 0x9e6d2b, metalness: 0.72, roughness: 0.26 });
  addCylinder(root, darkGold, [0, 0, 0], 7.5, 7.5, 1.0, 96, [Math.PI / 2, 0, 0]);
  addCylinder(root, gold, [0, 0, 0.05], 7.15, 7.15, 1.0, 96, [Math.PI / 2, 0, 0]);
  addTorus(root, goldLight, [0, 0, 0.64], 6.5, 0.3);
  addTorus(root, darkGold, [0, 0, 0.68], 5.3, 0.12);
  addCylinder(root, inset, [0, 0, 0.58], 4.8, 4.8, 0.18, 96, [Math.PI / 2, 0, 0]);
  addTorus(root, goldLight, [0, 0, 0.76], 3.95, 0.12);
  for (let index = 0; index < 24; index++) {
    const angle = index * Math.PI * 2 / 24;
    const x = Math.cos(angle) * 6.92;
    const y = Math.sin(angle) * 6.92;
    addSphere(root, goldLight, [x, y, 0.67], [0.18, 0.18, 0.1], 12, 8);
  }
  for (let index = 0; index < 8; index++) {
    const angle = index * Math.PI / 4;
    const x = Math.cos(angle) * 4.35;
    const y = Math.sin(angle) * 4.35;
    addSphere(root, goldLight, [x, y, 0.79], [0.12, 0.12, 0.08], 10, 8);
  }
  addTorus(root, darkGold, [0, 0, -0.63], 6.45, 0.24);
  root.userData.spinAxis = "z";
}

function buildBoat(root) {
  const hull = createMaterial(0x68462f, 0.12, 0.72);
  const hullTrim = createMaterial(0xb98a54, 0.28, 0.48);
  const deck = createMaterial(0x9c7144, 0.08, 0.74);
  const mast = createMaterial(0x4a4035, 0.28, 0.5);
  const sail = new THREE.MeshStandardMaterial({ color: 0xf2e5c8, roughness: 0.82, side: THREE.DoubleSide });
  const water = new THREE.MeshStandardMaterial({ color: 0x68c6d4, metalness: 0.12, roughness: 0.2, transparent: true, opacity: 0.84 });
  addBox(root, hull, [0, -1.1, 0], [14.8, 2.1, 5.2], [0, 0, -0.02]);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.8, 4), hull);
  bow.position.set(7.1, -1.1, 0); bow.rotation.z = -Math.PI / 2; bow.scale.set(1, 1, 0.95); root.add(bow);
  const stern = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4.4, 4), hull);
  stern.position.set(-7.0, -1.1, 0); stern.rotation.z = Math.PI / 2; stern.scale.set(1, 1, 0.95); root.add(stern);
  addBox(root, hullTrim, [0, 0.18, 0], [13.8, 0.45, 4.7]);
  for (let rail = -1; rail <= 1; rail += 2) {
    addBox(root, hullTrim, [0, 1.0, rail * 2.48], [13.6, 0.32, 0.24]);
    for (let post = -5; post <= 5; post++) addCylinder(root, mast, [post * 1.1, 1.4, rail * 2.42], 0.08, 0.08, 1.1, 8);
  }
  addBox(root, deck, [0, 0.48, 0], [10.8, 0.55, 3.8]);
  addCylinder(root, mast, [0, 6.0, 0], 0.28, 0.34, 11.5, 18);
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 5.2); sailShape.lineTo(4.8, 0.2); sailShape.lineTo(0, -5.4); sailShape.closePath();
  const sailMesh = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sail);
  sailMesh.position.set(0.34, 5.5, 0.18);
  root.add(sailMesh);
  addBox(root, mast, [0, 11.4, 0], [6.0, 0.18, 0.2]);
  addCylinder(root, hullTrim, [0, -2.45, 0], 0.4, 0.4, 0.25, 18);
  addSphere(root, water, [0, -2.1, 0], [10.8, 0.3, 4.7], 28, 12);
  root.userData.spinAxis = "y";
}

function buildModel(kind, parent) {
  const root = new THREE.Group();
  root.name = "shared-dori-3d-" + kind;
  parent.add(root);
  let rig = null;
  if (kind === "dori") {
    rig = createPremiumDoriModel(THREE, root, { scale: 0.42 });
  } else if (kind === "engineer") {
    rig = createPremiumEngineerModel(THREE, root, { highEndDevice: true });
    root.scale.setScalar(0.68);
  } else if (kind === "meat-tree") {
    createPremiumMeatTreeModel(THREE, root, 0, -20, 0, { highEndDevice: true });
    root.scale.setScalar(0.48);
  } else if (kind === "doronium") {
    const crystal = createPremiumResourceItemModel(THREE, "doronium_prismatic", { highEndDevice: true });
    crystal.scale.setScalar(5.4); root.add(crystal);
    addTorus(root, createMaterial(0x82e7f3, 0.42, 0.18, { emissive: 0x2a8795, emissiveIntensity: 0.34 }), [0, -0.7, 0], 4.9, 0.18, [0.5, 0.2, 0]);
  } else if (kind === "meat") {
    const item = createPremiumResourceItemModel(THREE, "enchantedDoriMeat", { highEndDevice: true });
    item.scale.setScalar(3.7); root.add(item);
  } else if (kind === "boat") {
    buildBoat(root);
  } else if (kind === "coin") {
    buildCoin(root);
  }
  if (rig) rigs.set(kind, rig);
  models.set(kind, root);
  return root;
}

function ensureInitialized() {
  if (initializing) return initializing;
  if (failed) return Promise.resolve(false);
  initializing = import(THREE_URL).then(THREEInstance => {
    THREE = THREEInstance;
    scene = new THREE.Scene();
    scene.background = null;
    camera = new THREE.OrthographicCamera(-16, 16, 16, -16, 0.1, 260);
    camera.position.set(24, 18, 48);
    camera.lookAt(0, 10, 0);
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
      stencil: false,
      depth: true
    });
    renderer.setPixelRatio(Math.min(Number(window.devicePixelRatio) || 1, 1.25));
    renderer.setSize(SIZE, SIZE, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    const hemi = new THREE.HemisphereLight(0xf3fbff, 0x263c4a, 2.0);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffe1ae, 3.8);
    key.position.set(-25, 35, 44);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x59d9e9, 1.7);
    rim.position.set(30, 15, -32);
    scene.add(rim);
    const floorGlow = new THREE.PointLight(0x54c9e5, 1.15, 75, 2);
    floorGlow.position.set(0, 3, 20);
    scene.add(floorGlow);
    window.dispatchEvent(new CustomEvent("dori-3d-ready"));
    return true;
  }).catch(error => {
    failed = true;
    console.warn("[Dori 3D] WebGL model renderer unavailable; the original game artwork remains active.", error);
    return false;
  });
  return initializing;
}

function updateModel(kind, time, options = {}) {
  const root = models.get(kind);
  if (!root) return;
  const t = Number.isFinite(time) ? time : performance.now() / 1000;
  root.rotation.set(0, 0, 0);
  if (kind === "dori") {
    const directionYaw = options.direction === "up" ? Math.PI : options.direction === "down" ? 0
      : options.direction === "left" ? Math.PI / 2 : options.direction === "right" ? -Math.PI / 2 : (options.flipX ? Math.PI : 0);
    root.rotation.y = directionYaw + Math.sin(t * 0.45) * 0.12;
    root.rotation.z = Math.sin(t * 1.7) * 0.018;
    const rig = rigs.get(kind);
    rig?.legs?.forEach((leg, index) => { leg.rotation.z = Math.sin(t * 8.5 + index * Math.PI) * (options.walk ? 0.2 : 0.035); });
    if (rig?.tail) rig.tail.rotation.z = Math.sin(t * 2.4) * 0.17;
    rig?.ears?.forEach((ear, index) => { ear.rotation.z = Math.sin(t * 2.1 + index) * 0.045; });
    if (rig?.head) rig.head.rotation.z = Math.sin(t * 1.3) * 0.035;
    camera.left = -15.8; camera.right = 15.8; camera.top = 15.8; camera.bottom = -15.8;
    camera.position.set(24, 17, 48); camera.lookAt(0, 9.5, 0);
  } else if (kind === "engineer") {
    root.rotation.y = Math.sin(t * 0.5) * 0.14;
    camera.left = -23; camera.right = 23; camera.top = 23; camera.bottom = -23;
    camera.position.set(18, 25, 54); camera.lookAt(0, 17, 0);
  } else if (kind === "meat-tree") {
    root.rotation.y = Math.sin(t * 0.18) * 0.07;
    camera.left = -22; camera.right = 22; camera.top = 22; camera.bottom = -22;
    camera.position.set(23, 34, 64); camera.lookAt(0, 5, 0);
  } else if (kind === "doronium") {
    root.rotation.y = t * 0.42;
    root.rotation.z = Math.sin(t * 0.8) * 0.08;
    camera.left = -16; camera.right = 16; camera.top = 16; camera.bottom = -16;
    camera.position.set(18, 14, 48); camera.lookAt(0, 0, 0);
  } else if (kind === "meat") {
    root.rotation.y = Math.sin(t * 0.65) * 0.18;
    camera.left = -15; camera.right = 15; camera.top = 15; camera.bottom = -15;
    camera.position.set(18, 12, 46); camera.lookAt(0, 0, 0);
  } else if (kind === "boat") {
    root.rotation.y = Math.sin(t * 0.7) * 0.18;
    root.position.y = Math.sin(t * 2.1) * 0.55;
    camera.left = -16; camera.right = 16; camera.top = 16; camera.bottom = -16;
    camera.position.set(17, 15, 42); camera.lookAt(0, 3, 0);
  } else if (kind === "coin") {
    root.rotation.y = Math.sin(t * 0.65) * 0.22;
    root.rotation.z = Math.sin(t * 0.28) * 0.04;
    camera.left = -10; camera.right = 10; camera.top = 10; camera.bottom = -10;
    camera.position.set(0, 0, 42); camera.lookAt(0, 0, 0);
  }
  camera.updateProjectionMatrix();
}

function renderKind(kind, time, options = {}) {
  if (!renderer || !scene || !DORI_3D_SHARED_MODELS.includes(kind)) return false;
  const root = models.get(kind) || buildModel(kind, scene);
  for (const group of models.values()) group.visible = false;
  root.visible = true;
  updateModel(kind, time, options);
  renderer.render(scene, camera);
  return true;
}

function drawTo2D(ctx, kind, x, y, width, height, options = {}) {
  if (!ctx || !renderer || !DORI_3D_SHARED_MODELS.includes(kind)) return false;
  const now = performance.now();
  const minimumInterval = options.lowQuality ? 65 : 32;
  if (now - last2DRenderAt >= minimumInterval || last2DRenderAt === 0) {
    if (!renderKind(kind, options.time ?? now / 1000, options)) return false;
    last2DRenderAt = now;
  } else if (models.get(kind).visible !== true) {
    if (!renderKind(kind, options.time ?? now / 1000, options)) return false;
  }
  ctx.save();
  if (Number.isFinite(options.alpha)) ctx.globalAlpha *= Math.max(0, Math.min(1, options.alpha));
  if (options.pixelated === true) ctx.imageSmoothingEnabled = false;
  else ctx.imageSmoothingQuality = "high";
  ctx.drawImage(renderer.domElement, x, y, width, height);
  ctx.restore();
  return true;
}

function mount(target, kind = "coin") {
  if (!(target instanceof Element)) return Promise.resolve(false);
  mountedTarget = target;
  mountedModel = DORI_3D_SHARED_MODELS.includes(kind) ? kind : "coin";
  target.dataset.dori3dMounted = "true";
  target.classList.add("dori-3d-model-mounted");
  if (getComputedStyle(target).position === "static") target.style.position = "relative";
  return ensureInitialized().then(ok => {
    if (!ok || mountedTarget !== target) return false;
    if (renderer.domElement.parentElement !== target) target.appendChild(renderer.domElement);
    renderer.domElement.classList.add("dori-3d-model-canvas");
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;";
    renderer.domElement.setAttribute("aria-hidden", "true");
    resizeMounted();
    if (typeof ResizeObserver !== "undefined") {
      mountedObserver?.disconnect();
      mountedObserver = new ResizeObserver(resizeMounted);
      mountedObserver.observe(target);
    } else window.addEventListener("resize", resizeMounted);
    mountedActive = true;
    if (!mountedFrame) mountedFrame = requestAnimationFrame(drawMountedFrame);
    return true;
  });
}

function resizeMounted() {
  if (!renderer || !mountedTarget || !mountedTarget.isConnected) return;
  const rect = mountedTarget.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));
  renderer.setPixelRatio(Math.min(Number(window.devicePixelRatio) || 1, 1.25));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function drawMountedFrame(now) {
  mountedFrame = 0;
  if (!mountedActive || !mountedTarget?.isConnected || !renderer) return;
  renderKind(mountedModel, now / 1000);
  mountedFrame = requestAnimationFrame(drawMountedFrame);
}

function unmount() {
  mountedActive = false;
  if (mountedFrame) cancelAnimationFrame(mountedFrame);
  mountedFrame = 0;
  mountedObserver?.disconnect();
  mountedObserver = null;
  window.removeEventListener("resize", resizeMounted);
  if (renderer?.domElement?.parentElement) renderer.domElement.remove();
  if (mountedTarget) {
    delete mountedTarget.dataset.dori3dMounted;
    mountedTarget.classList.remove("dori-3d-model-mounted");
  }
  mountedTarget = null;
}

const api = Object.freeze({
  ready: typeof window !== "undefined" && typeof document !== "undefined" ? ensureInitialized() : Promise.resolve(false),
  drawTo2D,
  mount,
  unmount,
  get available() { return !!renderer && !failed; },
  get models() { return DORI_3D_SHARED_MODELS; }
});

if (typeof window !== "undefined") {
  window.Dori3D = api;
  const autoMount = () => {
    const target = document.querySelector("[data-dori-3d-model]");
    if (target) mount(target, target.dataset.dori3dModel || "coin");
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoMount, { once: true });
  else autoMount();
}
