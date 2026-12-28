/* Doronium Factory — rotating 3D title-scene showcase.
 * This scene is deliberately isolated from the gameplay renderer: it is created
 * only while the title menu is visible and disposed when a session starts.
 */
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

export async function createFactoryTitleScene(container) {
  if (!container || typeof document === "undefined") return null;

  let THREE;
  try {
    THREE = await import(THREE_URL);
  } catch (error) {
    console.warn("Doronium title scene could not load Three.js; using the artwork fallback.", error);
    return null;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: false,
      antialias: !matchMedia("(pointer: coarse)").matches,
      powerPreference: "low-power",
      stencil: false,
      depth: true
    });
  } catch (error) {
    console.warn("Doronium title scene could not create WebGL; using the artwork fallback.", error);
    return null;
  }

  const canvas = renderer.domElement;
  canvas.className = "factory-title-scene-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x102b3d);
  scene.fog = new THREE.Fog(0x102b3d, 360, 920);

  const camera = new THREE.PerspectiveCamera(37, 1, 0.5, 1500);
  camera.position.set(210, 154, 330);
  camera.lookAt(0, 34, 0);

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = false;

  const ambient = new THREE.HemisphereLight(0xd5f1ff, 0x344352, 2.1);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffe4b5, 3.3);
  sun.position.set(-180, 260, 170);
  scene.add(sun);
  const coolFill = new THREE.DirectionalLight(0x68d9e8, 1.2);
  coolFill.position.set(180, 90, -210);
  scene.add(coolFill);

  const world = new THREE.Group();
  scene.add(world);

  const materials = {
    ground: new THREE.MeshStandardMaterial({ color: 0x253f4c, roughness: 0.93 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x647e87, roughness: 0.9 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x496b7b, roughness: 0.8, metalness: 0.12 }),
    wallLight: new THREE.MeshStandardMaterial({ color: 0x7895a0, roughness: 0.78, metalness: 0.15 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x9bafb2, roughness: 0.72, metalness: 0.18 }),
    roofDark: new THREE.MeshStandardMaterial({ color: 0x304f60, roughness: 0.8, metalness: 0.25 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x536f7d, roughness: 0.46, metalness: 0.72 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x233e4e, roughness: 0.56, metalness: 0.6 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x62bcca, roughness: 0.22, metalness: 0.2, emissive: 0x163e4c, emissiveIntensity: 0.65 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc9a566, roughness: 0.48, metalness: 0.65 }),
    window: new THREE.MeshStandardMaterial({ color: 0xa3e7e7, roughness: 0.25, metalness: 0.12, emissive: 0x2c9caa, emissiveIntensity: 0.9 }),
    crystal: new THREE.MeshPhysicalMaterial({ color: 0x71e2e3, roughness: 0.12, metalness: 0.2, transmission: 0.1, transparent: true, opacity: 0.97, emissive: 0x1a7c8d, emissiveIntensity: 1.4, clearcoat: 1 }),
    cargo: new THREE.MeshStandardMaterial({ color: 0xb88951, roughness: 0.9 }),
    cargoBand: new THREE.MeshStandardMaterial({ color: 0x354a54, roughness: 0.5, metalness: 0.65 })
  };

  const block = (parent, x, y, z, w, h, d, material, name = "") => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  };

  const cylinder = (parent, x, y, z, radiusTop, radiusBottom, height, material, segments = 16) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const pipe = (parent, a, b, radius, material = materials.steel) => {
    const start = new THREE.Vector3(a[0], a[1], a[2]);
    const end = new THREE.Vector3(b[0], b[1], b[2]);
    const delta = new THREE.Vector3().subVectors(end, start);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 10), material);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    parent.add(mesh);
    return mesh;
  };

  // Industrial estate plinth, service roads and runway markings.
  block(world, 0, -7, 0, 520, 14, 380, materials.ground, "factory-estate-base");
  block(world, 0, 1, 0, 476, 3, 336, materials.concrete, "factory-estate-floor");
  for (let x = -210; x <= 210; x += 42) {
    block(world, x, 2.8, 0, 1.2, 0.3, 326, materials.gold);
  }
  for (let z = -144; z <= 144; z += 48) {
    block(world, 0, 2.8, z, 458, 0.25, 1.1, materials.steel);
  }

  // Main production hall.
  const hall = new THREE.Group();
  hall.position.set(-18, 0, -26);
  world.add(hall);
  block(hall, 0, 38, 0, 178, 72, 126, materials.wall, "main-production-hall");
  block(hall, 0, 76, 0, 190, 8, 138, materials.roof, "main-production-roof");
  block(hall, 0, 82, 0, 162, 3, 112, materials.roofDark);
  for (let x = -72; x <= 72; x += 24) {
    block(hall, x, 40, 64, 13, 42, 4, materials.steelDark);
    block(hall, x, 48, 67, 8, 22, 1.6, materials.window);
    block(hall, x, 12, 64, 14, 4, 5, materials.gold);
  }
  for (let z = -48; z <= 48; z += 24) {
    block(hall, -91, 42, z, 4, 54, 13, materials.steel);
    block(hall, 91, 42, z, 4, 54, 13, materials.steel);
  }
  for (let x = -70; x <= 70; x += 35) {
    block(hall, x, 82, -56, 3, 9, 3, materials.gold);
    block(hall, x, 82, 56, 3, 9, 3, materials.gold);
  }
  // Roof vents and repeating mechanical housings.
  for (let x = -58; x <= 58; x += 29) {
    block(hall, x, 88, -12, 14, 8, 20, materials.steel);
    block(hall, x, 93, -12, 17, 2, 23, materials.roofDark);
  }

  // A secondary packing and dispatch hall.
  const dispatch = new THREE.Group();
  dispatch.position.set(148, 0, 64);
  world.add(dispatch);
  block(dispatch, 0, 28, 0, 108, 52, 92, materials.wallLight);
  block(dispatch, 0, 56, 0, 118, 8, 102, materials.roofDark);
  for (let x = -39; x <= 39; x += 26) {
    block(dispatch, x, 26, 48, 16, 31, 3, materials.steelDark);
    block(dispatch, x, 31, 50, 10, 19, 1.4, materials.window);
  }
  block(dispatch, 0, 10, 48, 40, 23, 4, materials.steelDark);
  block(dispatch, 0, 10, 51, 26, 3, 1, materials.gold);

  // Central Doronium reactor and crystal.
  const reactor = new THREE.Group();
  reactor.position.set(22, 0, 4);
  world.add(reactor);
  block(reactor, 0, 12, 0, 82, 22, 82, materials.steelDark);
  block(reactor, 0, 25, 0, 68, 5, 68, materials.gold);
  cylinder(reactor, 0, 57, 0, 28, 32, 62, materials.glass, 12);
  cylinder(reactor, 0, 90, 0, 35, 35, 7, materials.steel, 12);
  cylinder(reactor, 0, 22, 0, 35, 35, 5, materials.steel, 12);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(22, 0), materials.crystal);
  crystal.position.set(0, 64, 0);
  crystal.rotation.set(0.2, 0.2, 0.3);
  reactor.add(crystal);
  const crystalLight = new THREE.PointLight(0x4ad9e9, 115, 190, 2);
  crystalLight.position.set(0, 70, 0);
  reactor.add(crystalLight);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const x = Math.cos(angle) * 39, z = Math.sin(angle) * 39;
    pipe(reactor, [x, 28, z], [x, 80, z], 2.3, materials.gold);
  }
  const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(49, 1.4, 8, 80), materials.gold);
  orbitRing.rotation.x = Math.PI / 2.2;
  orbitRing.position.y = 65;
  reactor.add(orbitRing);

  // Ore silos with segmented bands and loading pipes.
  for (let i = 0; i < 5; i++) {
    const x = -190 + i * 27, z = -64 + (i % 2) * 20;
    cylinder(world, x, 28, z, 13, 15, 52, materials.steel, 12);
    cylinder(world, x, 55, z, 15, 15, 4, materials.roof, 12);
    cylinder(world, x, 1, z, 16, 16, 3, materials.steelDark, 12);
    cylinder(world, x, 37, z, 14.3, 14.3, 2, materials.gold, 12);
    pipe(world, [x, 58, z], [x, 76, z], 2.2, materials.steelDark);
  }

  // Chimneys and exhaust towers.
  const smokeMats = [0x9bb7c3, 0x789aaa, 0x6f8997].map(color =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, depthWrite: false })
  );
  const smokeClouds = [];
  for (let i = 0; i < 3; i++) {
    const x = 118 + i * 25, z = -92 - (i % 2) * 12;
    cylinder(world, x, 38, z, 12, 15, 72, materials.wall, 12);
    cylinder(world, x, 76, z, 15, 15, 5, materials.roof, 12);
    cylinder(world, x, 80, z, 9, 11, 5, materials.gold, 12);
    block(world, x, 7, z, 34, 5, 30, materials.steelDark);
    for (let k = 0; k < 3; k++) {
      const smoke = new THREE.Mesh(new THREE.SphereGeometry(7 + k * 2, 10, 8), smokeMats[(i + k) % smokeMats.length]);
      smoke.position.set(x + (k - 1) * 7, 89 + k * 13, z);
      world.add(smoke);
      smokeClouds.push({ mesh: smoke, baseY: 89 + k * 13, phase: i * 1.8 + k * 0.9 });
    }
  }

  // Conveyor lanes, sorters and visible cargo cases.
  const cargoBoxes = [];
  const beltPath = [
    [-152, 14, 106], [-95, 14, 106], [-36, 14, 106], [22, 14, 106], [82, 14, 106], [145, 14, 106]
  ];
  for (let i = 0; i < beltPath.length - 1; i++) {
    const [ax, ay, az] = beltPath[i], [bx, by, bz] = beltPath[i + 1];
    pipe(world, [ax, ay, az], [bx, by, bz], 3.8, materials.steelDark);
    pipe(world, [ax, ay + 3, az], [bx, by + 3, bz], 1.2, materials.gold);
  }
  for (let i = 0; i < 7; i++) {
    const caseGroup = new THREE.Group();
    const caseMat = i % 2 ? materials.cargo : materials.steel;
    block(caseGroup, 0, 0, 0, 15, 13, 15, caseMat);
    block(caseGroup, 0, 6.8, 7.8, 15.6, 2, 1.4, materials.cargoBand);
    block(caseGroup, 0, 6.8, -7.8, 15.6, 2, 1.4, materials.cargoBand);
    const label = block(caseGroup, 0, 0, 7.9, 7, 5, 0.6, materials.window);
    label.position.y = 1;
    caseGroup.position.set(-140 + i * 42, 19, 106);
    world.add(caseGroup);
    cargoBoxes.push({ mesh: caseGroup, phase: i / 7 });
  }

  // Elevated pipeline and a service bridge.
  for (let x = -116; x <= 154; x += 54) {
    block(world, x, 5, -118, 5, 12, 5, materials.steelDark);
    block(world, x, 11, -118, 6, 2, 6, materials.gold);
  }
  pipe(world, [-116, 22, -118], [154, 22, -118], 4, materials.glass);
  pipe(world, [-116, 14, -106], [154, 14, -106], 2, materials.gold);
  pipe(world, [-116, 22, -118], [-116, 5, -118], 2, materials.steel);
  pipe(world, [154, 22, -118], [154, 5, -118], 2, materials.steel);

  // A blocky overhead gantry crane and maintenance catwalks.
  for (const x of [-184, -74, 38, 150]) {
    block(world, x, 24, 148, 7, 48, 7, materials.steelDark);
    block(world, x, 49, 148, 13, 3, 13, materials.gold);
  }
  block(world, -18, 50, 148, 360, 6, 10, materials.gold);
  block(world, -18, 46, 148, 330, 2, 5, materials.steel);
  const craneHook = new THREE.Group();
  craneHook.position.set(18, 45, 148);
  world.add(craneHook);
  pipe(craneHook, [0, 0, 0], [0, -22, 0], 1.6, materials.gold);
  block(craneHook, 0, -25, 0, 18, 7, 16, materials.steel);
  block(craneHook, 0, -25, 8.8, 4, 7, 2, materials.gold);

  // Small service structures, transformers and lights finish the distant skyline.
  for (let i = 0; i < 4; i++) {
    const x = -170 + i * 104;
    block(world, x, 16, -158, 40, 28, 34, materials.wall);
    block(world, x, 31, -158, 46, 4, 40, materials.roof);
    for (let k = -1; k <= 1; k++) {
      block(world, x + k * 10, 15, -140, 5, 15, 2, materials.window);
    }
  }
  for (let i = 0; i < 11; i++) {
    const x = -214 + i * 42;
    block(world, x, 8, 174, 3, 16, 3, materials.steelDark);
    const lamp = new THREE.PointLight(0xffd58c, 16, 48, 2);
    lamp.position.set(x, 18, 174);
    world.add(lamp);
  }

  // Distant blocky skyline silhouettes and soft industrial atmosphere.
  const skyline = new THREE.Group();
  scene.add(skyline);
  for (let i = 0; i < 34; i++) {
    const height = 18 + (i * 17 % 52);
    const x = -420 + i * 25;
    const material = i % 3 ? materials.steelDark : materials.wall;
    block(skyline, x, -15 + height / 2, -310, 17, height, 15, material);
  }

  let width = 0, height = 0, raf = 0, disposed = false, lastFrame = 0;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  const resize = () => {
    if (disposed) return;
    const rect = container.getBoundingClientRect();
    const nextWidth = Math.max(1, Math.round(rect.width));
    const nextHeight = Math.max(1, Math.round(rect.height));
    if (nextWidth === width && nextHeight === height) return;
    width = nextWidth;
    height = nextHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setSize(width, height, false);
  };
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  observer?.observe(container);
  window.addEventListener("resize", resize, { passive: true });
  resize();

  const render = (time) => {
    if (disposed) return;
    raf = requestAnimationFrame(render);
    if (document.hidden) return;
    const delta = lastFrame ? Math.min(0.05, (time - lastFrame) / 1000) : 0;
    lastFrame = time;
    if (!reducedMotion) world.rotation.y += delta * 0.036;
    crystal.rotation.y += delta * (reducedMotion ? 0 : 0.42);
    crystal.rotation.x = 0.2 + Math.sin(time * 0.00035) * (reducedMotion ? 0 : 0.035);
    orbitRing.rotation.z += delta * (reducedMotion ? 0 : 0.12);
    for (const item of cargoBoxes) {
      const p = (time * 0.000025 + item.phase) % 1;
      item.mesh.position.x = -140 + p * 252;
      item.mesh.position.y = 19 + Math.sin(time * 0.001 + item.phase * 9) * 0.6;
    }
    for (const smoke of smokeClouds) {
      const phase = (time * 0.00012 + smoke.phase) % 1;
      smoke.mesh.position.y = smoke.baseY + phase * 19;
      smoke.mesh.scale.setScalar(0.65 + phase * 0.85);
      smoke.mesh.material.opacity = 0.23 * (1 - phase * 0.48);
    }
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(render);

  const onVisibility = () => {
    if (!document.hidden && !disposed) {
      lastFrame = 0;
      renderer.render(scene, camera);
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      scene.traverse(object => {
        if (!object.isMesh) return;
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach(material => material.dispose?.());
        else object.material?.dispose?.();
      });
      renderer.dispose();
      renderer.forceContextLoss?.();
      canvas.remove();
    }
  };
}
