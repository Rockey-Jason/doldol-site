export const PROFESSIONAL_MACHINE_MODEL_TYPES = Object.freeze([
  "catalog_compressor",
  "catalog_high_pressure_compressor",
  "catalog_ultra_compressor",
  "catalog_doronium_compressor",
  "catalog_furnace",
  "catalog_electric_furnace",
  "catalog_doronium_furnace",
  "catalog_auto_furnace",
  "catalog_auto_electric_furnace",
  "catalog_packager_1",
  "catalog_packager_2",
  "catalog_packager_3",
  "catalog_sorter",
  "catalog_merger",
  "catalog_distributor",
  "catalog_quality_checker",
  "catalog_auto_quality_checker",
  "catalog_shipping_center",
  "catalog_control_computer",
  "catalog_doronium_fusion",
  "catalog_dori_harvester",
  "catalog_rapid_cooler",
  "catalog_item_elevator",
  "catalog_water_elevator",
  "catalog_maglev_elevator"
]);
const MODEL_TYPE_SET = new Set(PROFESSIONAL_MACHINE_MODEL_TYPES);

export function hasProfessionalMachineModel(type) {
  return MODEL_TYPE_SET.has(String(type || ""));
}

function addRoller(THREE, helpers, parent, anim, x, y, z, width = 21, radius = 1.05) {
  const roller = helpers.makeCyl(parent, x, y, z, radius, width, helpers.mats.dark, 14);
  roller.rotation.z = Math.PI / 2;
  anim.rollers.push(roller);
  return roller;
}

function addBeltBed(THREE, h, parent, anim, options = {}) {
  const width = options.width || 23;
  const length = options.length || 22;
  const y = options.y || 7;
  const z0 = options.z0 ?? -9;
  const z1 = options.z1 ?? 9;
  const frame = options.frame || h.factoryFrameMaterial;
  h.makeBox(parent, 0, y - 1.8, 0, width + 2.4, 2, length + 2.2, h.mats.steel);
  for (const x of [-(width / 2 + .2), width / 2 + .2]) {
    h.makeBox(parent, x, y + 1.2, 0, 1, 3.2, length, frame);
    h.makeBox(parent, x, y + 3, 0, 1.9, .45, length, h.mats.gold);
  }
  const rollerStep = h.highEndDevice === false ? 6 : 3;
  for (let z = z0; z <= z1 + .001; z += rollerStep) addRoller(THREE, h, parent, anim, 0, y, z, width - 1, .92);
}

function addScannerArch(THREE, h, parent, anim, z, automatic = false) {
  const x = 9.5, y = 18.8;
  for (const side of [-1, 1]) {
    h.makeBox(parent, side * x, y, z, 1.8, 25, 2.2, h.factoryGraphiteMaterial);
    h.makeBox(parent, side * (x - .55), y, z + .95, .38, 20, .25, h.factoryGlassMaterial, false);
    h.makeBox(parent, side * x, 31.6, z, 3.3, 1.1, 4, h.mats.gold);
  }
  h.makeBox(parent, 0, 31.5, z, 21, 2.8, 3.3, h.factoryFrameMaterial);
  h.makeBox(parent, 0, 29.8, z + 1.85, 17, .8, .5, h.mats.cyan);
  const sensorCount = h.highEndDevice === false ? 3 : 5;
  for (let i = 0; i < sensorCount; i++) {
    const lamp = h.makeSphere(parent, (i - (sensorCount - 1) / 2) * 4, 27.6, z + 2, .62, i % 2 ? h.mats.cyan : h.mats.gold);
    anim.particles.push(lamp);
  }
  if (automatic) {
    for (const side of [-1, 1]) {
      const piston = h.makeBox(parent, side * 6, 23, z + 6, 2.1, 8, 2.1, h.mats.gold);
      piston.userData.baseY = 23;
      anim.pistons.push(piston);
    }
  }
  h.lamp?.(0, 30, z, automatic ? 0x5de1bb : 0xe8c46d, .42);
}

function addMachineDisplay(THREE, h, parent, titleMaterial = h.mats.cyan) {
  h.makeBox(parent, 0, 18, 13, 15, 9, 1.3, h.factoryGraphiteMaterial, false);
  h.makeBox(parent, 0, 18.3, 13.75, 12.4, 6.1, .24, h.factoryBlueMaterial, false);
  const controls = h.highEndDevice === false ? 2 : 4;
  for (let i = 0; i < controls; i++) {
    h.makeBox(parent, (i - (controls - 1) / 2) * 4.2, 14.5, 13.9, 1.8, .42, .12, i % 2 ? h.mats.gold : titleMaterial, false);
  }
}

export function attachProfessionalMachineModel(THREE, building, root, anim, helpers) {
  if (!hasProfessionalMachineModel(building?.type)) return false;
  const h = helpers;
  const { mats } = h;
  const type = building.type;

  if (["catalog_compressor","catalog_high_pressure_compressor","catalog_ultra_compressor","catalog_doronium_compressor"].includes(type)) {
    const tier = type === "catalog_ultra_compressor" ? 3 : type === "catalog_high_pressure_compressor" ? 2 : 1;
    const doronium = type === "catalog_doronium_compressor";
    const frame = doronium ? h.factoryBlueMaterial : h.factoryFrameMaterial;
    h.makeBox(root, 0, 6, 0, 25, 5, 25, h.factoryGraphiteMaterial);
    for (const x of [-10, 10]) for (const z of [-10, 10]) {
      h.makeBox(root, x, 20, z, 2.2, 29, 2.2, frame);
      h.makeCyl(root, x, 5, z, 2, 1.2, mats.gold, 12);
    }
    h.makeCyl(root, 0, 20, 0, 10.8, 26, h.factoryGraphiteMaterial, 18);
    h.makeCyl(root, 0, 20, 0, 8.6, 23, doronium ? h.factoryGlassMaterial : mats.steel, 18);
    h.makeCyl(root, 0, 33, 0, 12.5, 2.8, mats.trim, 18);
    const ram = h.makeBox(root, 0, 31 + tier, 0, 10, 5, 10, mats.gold);
    ram.userData.baseY = ram.position.y;
    anim.pistons.push(ram);
    for (const x of [-7.5, 7.5]) {
      h.pipe?.(x, 8, -10, x, 32, -10, 1.05, mats.cyan);
      h.pipe?.(x, 32, -10, x * .7, 35, -5, .82, mats.gold);
    }
    h.makeCyl(root, 12.4, 22, 6.5, 2.6, 4.8, mats.dark, 16);
    h.makeCyl(root, 12.4, 25, 6.5, 1.85, .7, mats.gold, 16);
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;
      const brace = h.makeBox(root, Math.cos(angle) * 12, 20, Math.sin(angle) * 12, 1.5, 22, 1.5, mats.trim);
      brace.rotation.y = -angle;
    }
    if (doronium) {
      const coreMaterial = new THREE.MeshPhysicalMaterial({color:0x2abfe5,metalness:.1,roughness:.12,transmission:.72,transparent:true,opacity:.88,emissive:0x064f79,emissiveIntensity:.5});
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(5.2, 1), coreMaterial);
      core.position.set(0, 20, 0); core.castShadow = true; root.add(core); anim.orb = core;
      h.ring?.(13,.55,18,mats.cyan); h.ring?.(15,.42,28,mats.gold);
    } else {
      h.ring?.(12,.48,12,mats.gold);
      h.lamp?.(0,32,0,0xe4bb65,.32);
    }
    addMachineDisplay(THREE,h,root,doronium?mats.cyan:mats.gold);
    return true;
  }

  if (["catalog_furnace","catalog_electric_furnace","catalog_doronium_furnace","catalog_auto_furnace","catalog_auto_electric_furnace"].includes(type)) {
    const electric = type.includes("electric");
    const doronium = type === "catalog_doronium_furnace";
    const automatic = type.startsWith("catalog_auto");
    const accent = doronium ? h.factoryBlueMaterial : electric ? mats.cyan : mats.gold;
    h.makeBox(root,0,19,0,25,29,25, h.factoryGraphiteMaterial);
    h.makeBox(root,0,19,0,21,25,21, accent);
    h.makeBox(root,0,18,12.6,16,17,1.2,mats.dark,false);
    h.makeBox(root,0,18.5,13.35,12.5,11,.28,h.factoryGlassMaterial,false);
    const chamberMaterial = doronium
      ? new THREE.MeshPhysicalMaterial({color:0x2cbfe0,transparent:true,opacity:.55,roughness:.12,metalness:.12,emissive:0x0b536f,emissiveIntensity:.42})
      : new THREE.MeshStandardMaterial({color:0xff6b34,emissive:0xc9330c,emissiveIntensity:.8,roughness:.38,metalness:.2});
    const chamber = h.makeSphere(root,0,20,2.2,5.7,chamberMaterial);
    chamber.scale.set(1,1.1,.7); anim.orb = chamber;
    for (const x of [-10,10]) {
      h.makeBox(root,x,19,0,2.3,31,2.3,h.factoryFrameMaterial);
      h.pipe?.(x,6,-8,x,34,-8,1.05,mats.trim);
    }
    h.makeCyl(root,0,35,-6,4.4,2,mats.dark,16);
    const fan = new THREE.Group(); fan.position.set(0,36,-6); root.add(fan); anim.fan = fan;
    h.makeCyl(fan,0,0,0,2.2,1.2,mats.gold,14);
    for (let i=0;i<4;i++){const angle=i*Math.PI/2;const blade=h.makeBox(fan,Math.cos(angle)*3.3,0,Math.sin(angle)*3.3,1.3,.7,6,mats.cyan);blade.rotation.y=-angle;}
    if (automatic) {
      const arm=new THREE.Group(); arm.position.set(-8,27,9); root.add(arm); anim.arms.push(arm);
      h.pipe?.(0,0,0,0,7,0,1.25,mats.gold);
      h.makeBox(arm,0,9,0,7,2.2,5,mats.cyan);
    }
    for (let i=0;i<5;i++) h.makeBox(root,-8+i*4,6,12.3,2.1,1.2,.6,mats.gold,false);
    addMachineDisplay(THREE,h,root,accent);
    h.lamp?.(0,32,0,doronium?0x58d7f4:0xff864d,.44);
    return true;
  }

  if (["catalog_packager_1","catalog_packager_2","catalog_packager_3"].includes(type)) {
    const tier = Number(type.slice(-1)) || 1;
    const accent = tier===3 ? mats.gold : tier===2 ? mats.cyan : h.factoryBlueMaterial;
    addBeltBed(THREE,h,root,anim,{width:23,length:24,y:8,z0:-10,z1:10});
    for (const x of [-11.3,11.3]) {
      h.makeBox(root,x,19,0,1.8,23,2.2,h.factoryFrameMaterial);
      if (tier>=2) h.makeBox(root,x,19,0,1.25,18,1.1,h.factoryGlassMaterial,false);
    }
    const film=new THREE.Group();film.position.set(0,29,-7);root.add(film);anim.spin=film;
    h.makeCyl(film,0,0,0,4.1,2.2,mats.gold,18).rotation.x=Math.PI/2;
    h.makeCyl(film,0,0,0,1.2,2.4,mats.dark,16).rotation.x=Math.PI/2;
    const arm=new THREE.Group();arm.position.set(0,20,5);root.add(arm);anim.arms.push(arm);
    h.makeBox(arm,0,8,0,7,2,8,accent);
    h.makeCyl(root,0,30,2,2.7,1.5,mats.gold,14);
    if (tier===3) {
      const cutter=h.makeBox(root,0,31,8,14,2.2,2.2,mats.trim);
      cutter.userData.baseY=31;anim.pistons.push(cutter);
      h.makeBox(root,0,26,11.5,16,1,.8,mats.cyan,false);
    }
    addMachineDisplay(THREE,h,root,accent);
    return true;
  }

  if (type === "catalog_sorter" || type === "catalog_quality_checker" || type === "catalog_auto_quality_checker") {
    const quality = type !== "catalog_sorter";
    const automatic = type === "catalog_auto_quality_checker";
    addBeltBed(THREE,h,root,anim,{width:23,length:23,y:8,z0:-9,z1:9});
    addScannerArch(THREE,h,root,anim,quality?3:0,automatic);
    if (!quality) {
      const diverter=new THREE.Group();diverter.position.set(0,9,7);root.add(diverter);anim.arms.push(diverter);
      h.makeCyl(diverter,0,0,0,2,1.4,mats.gold,14);
      h.makeBox(diverter,0,2,0,3.3,1.2,13,mats.cyan);
      h.makeBox(root,0,7,13,13,1.8,8,mats.steel);
      h.lamp?.(0,31,0,0x59d8ed,.4);
    } else {
      h.ring?.(11,.42,26,mats.cyan);
      for(let i=0;i<3;i++)h.makeSphere(root,-6+i*6,26,4,.85,mats.gold);
      if(automatic)h.makeBox(root,0,9,12,8,2,3,mats.green);
    }
    addMachineDisplay(THREE,h,root,quality?mats.cyan:mats.gold);
    return true;
  }

  if (type === "catalog_merger") {
    const feed=(x,angle)=>{
      const lane=new THREE.Group();lane.position.set(x,0,-7);lane.rotation.y=angle;root.add(lane);
      h.makeBox(lane,0,6,0,12,2,18,mats.steel);
      for(const side of [-1,1])h.makeBox(lane,side*5.7,8,0,1,3,18,h.factoryFrameMaterial);
      for(let z=-7;z<=7;z+=3.5)addRoller(THREE,h,lane,anim,0,7,z,10,.85);
      h.makeBox(lane,0,10,9,13,1,1,mats.gold);
    };
    feed(-6,.34);feed(6,-.34);
    h.makeBox(root,0,6,8,14,2,14,mats.steel);
    for(let z=2;z<=13;z+=2.7)addRoller(THREE,h,root,anim,0,7,z,12,.85);
    for(const x of [-6,6])h.pipe?.(x,9,-15,0,9,-2,.85,mats.gold);
    h.makeBox(root,0,17,-13,18,10,2,h.factoryGraphiteMaterial);
    h.lamp?.(0,22,-13,0x5ed5ea,.35);
    addMachineDisplay(THREE,h,root,mats.cyan);
    return true;
  }

  if (type === "catalog_distributor") {
    const rotary=new THREE.Group();rotary.position.set(0,10,0);root.add(rotary);anim.spin=rotary;
    h.makeCyl(rotary,0,0,0,9.5,3,mats.steel,24);
    h.makeCyl(rotary,0,2,0,7.1,.9,mats.gold,24);
    for(let i=0;i<4;i++){
      const angle=i*Math.PI/2;
      const arm=h.makeBox(rotary,Math.cos(angle)*6.7,3,Math.sin(angle)*6.7,3,1.4,12,mats.cyan);
      arm.rotation.y=-angle;
      const rail=h.makeBox(root,Math.cos(angle)*12,7,Math.sin(angle)*12,2,3,13,h.factoryFrameMaterial);
      rail.rotation.y=-angle;
      h.makeBox(root,Math.cos(angle)*12,5,Math.sin(angle)*12,7,1.2,16,mats.steel);
    }
    for(let i=0;i<4;i++){const angle=i*Math.PI/2;h.makeSphere(root,Math.cos(angle)*12,12,Math.sin(angle)*12,1.1,mats.gold);}
    h.lamp?.(0,20,0,0x57d8ed,.42);
    addMachineDisplay(THREE,h,root,mats.cyan);
    return true;
  }

  if (type === "catalog_shipping_center") {
    addBeltBed(THREE,h,root,anim,{width:23,length:22,y:8,z0:-8,z1:10});
    for(const x of [-10,10]){
      h.makeBox(root,x,20,-11,2.8,27,3,h.factoryFrameMaterial);
      for(let y=10;y<=35;y+=5)h.makeBox(root,x,y,-11,3.3,.75,3.7,mats.gold);
    }
    h.makeBox(root,0,34.5,-11,23,3,5,mats.trim);
    h.makeBox(root,0,26,-10.9,16,17,.85,h.factoryGraphiteMaterial,false);
    h.makeBox(root,0,26,-10.3,12.5,12,.24,h.factoryBlueMaterial,false);
    const shutter=new THREE.Group();shutter.position.set(0,20,-10);root.add(shutter);anim.arms.push(shutter);
    h.makeBox(shutter,0,8,0,14,1.2,.9,mats.gold);
    for(let i=0;i<8;i++)h.makeBox(shutter,0,1+i*2.1,0,13,.5,.7,mats.trim,false);
    h.lamp?.(0,36,-11,0x64d7ec,.4);
    addMachineDisplay(THREE,h,root,mats.cyan);
    return true;
  }

  if (type === "catalog_control_computer") {
    h.makeBox(root,0,11,2,25,10,18,h.factoryGraphiteMaterial);
    for(const x of [-8,0,8]){
      h.makeBox(root,x,25,-4,7,11,1.2,h.factoryGraphiteMaterial,false);
      h.makeBox(root,x,25,-3.25,5.9,8,.2,h.factoryBlueMaterial,false);
      for(let row=0;row<3;row++)for(let col=0;col<4;col++)h.makeBox(root,x-1.8+col*1.2,22+row*1.5,-3.1,.55,.55,.08,mats.cyan,false);
    }
    for(let i=0;i<8;i++)h.makeBox(root,-9+i*2.6,17,10,1.4,.6,3.2,i%2?mats.gold:mats.cyan,false);
    const dial=new THREE.Group();dial.position.set(0,18,5);root.add(dial);anim.spin=dial;
    h.makeCyl(dial,0,0,0,4,1,mats.gold,16);
    for(let i=0;i<4;i++){const a=i*Math.PI/2;const key=h.makeBox(dial,Math.cos(a)*3,0,Math.sin(a)*3,1,1,4,mats.cyan);key.rotation.y=-a;}
    h.lamp?.(0,32,-4,0x62dff0,.42);
    return true;
  }

  if (type === "catalog_doronium_fusion") {
    for(const x of [-10,10])for(const z of [-10,10])h.pipe?.(x,7,z,x,35,z,1.3,mats.gold);
    h.makeCyl(root,0,21,0,11,27,h.factoryGraphiteMaterial,20);
    h.makeCyl(root,0,21,0,8.5,28,h.factoryGlassMaterial,20);
    const crystalMaterial=new THREE.MeshPhysicalMaterial({color:0x36bfe6,metalness:.12,roughness:.12,transmission:.72,transparent:true,opacity:.9,emissive:0x064c78,emissiveIntensity:.5});
    const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(5.5,1),crystalMaterial);
    crystal.position.set(0,29,0);crystal.castShadow=true;root.add(crystal);anim.orb=crystal;
    for(let i=0;i<7;i++)h.ring?.(10+i*.75,.45,14+i*3,i%2?mats.gold:mats.cyan);
    const coil=new THREE.Group();root.add(coil);anim.spin=coil;
    for(let i=0;i<8;i++){const a=i*Math.PI/4;h.pipe?.(Math.cos(a)*12,14,Math.sin(a)*12,Math.cos(a)*12,35,Math.sin(a)*12,.85,mats.trim);}
    h.lamp?.(0,29,0,0x39cfee,.5);
    addMachineDisplay(THREE,h,root,mats.cyan);
    return true;
  }

  if (type === "catalog_dori_harvester") {
    h.makeBox(root,0,6,0,24,8,24,mats.green);
    const rotor=new THREE.Group();rotor.position.set(0,14,0);root.add(rotor);anim.spin=rotor;
    h.makeCyl(rotor,0,0,0,9,1.6,mats.gold,20);
    const rakeCount=h.highEndDevice===false?4:8;for(let i=0;i<rakeCount;i++){const a=i*Math.PI*2/rakeCount;const arm=h.makeBox(rotor,Math.cos(a)*6,1.2,Math.sin(a)*6,1.2,.8,5,mats.cyan);arm.rotation.y=-a;}
    const arm=new THREE.Group();arm.position.set(-7,15,-6);root.add(arm);anim.arms.push(arm);
    h.pipe?.(0,0,0,4,11,0,1.4,mats.trim);h.pipe?.(4,11,0,9,16,1,1.05,mats.gold);
    h.makeBox(arm,10,17,1,6,3,5,mats.cyan);
    h.lamp?.(0,27,0,0x61e6ba,.5);
    return true;
  }

  if (type === "catalog_rapid_cooler") {
    h.makeCyl(root,0,20,0,10,31,mats.glass,20);
    h.makeCyl(root,0,36,0,10.5,2,mats.trim,20);
    const finCount=h.highEndDevice===false?6:12;for(let i=0;i<finCount;i++){const a=i*Math.PI*2/finCount;const fin=h.makeBox(root,Math.cos(a)*9.4,20,Math.sin(a)*9.4,1.1,24,2.1,h.factoryFrameMaterial);fin.rotation.y=-a;}
    for(const x of [-7,7])h.pipe?.(x,5,0,x,34,0,1.05,mats.cyan);
    const fan=new THREE.Group();fan.position.set(0,35,0);root.add(fan);anim.fan=fan;
    h.makeCyl(fan,0,0,0,2.1,1.3,mats.gold,12);
    for(let i=0;i<6;i++){const a=i*Math.PI/3;const blade=h.makeBox(fan,Math.sin(a)*4.1,0,Math.cos(a)*4.1,1.7,.8,9,mats.cyan);blade.rotation.y=a;}
    h.lamp?.(0,29,0,0x50d8ec,.4);
    return true;
  }

  if (type === "catalog_item_elevator" || type === "catalog_water_elevator" || type === "catalog_maglev_elevator") {
    const maglev=type==="catalog_maglev_elevator",water=type==="catalog_water_elevator";
    h.makeBox(root,0,4,0,26,7,26,h.factoryGraphiteMaterial);
    for(const x of [-9,9])for(const z of [-9,9])h.makeBox(root,x,18,z,2.1,31,2.1,maglev?mats.cyan:h.factoryFrameMaterial);
    h.makeBox(root,0,34,0,23,2.4,23,mats.trim);
    const lift=new THREE.Group();lift.position.set(0,15,0);root.add(lift);anim.arms.push(lift);
    h.makeBox(lift,0,0,0,19,2.4,19,maglev?h.factoryBlueMaterial:mats.steel);
    for(const x of [-8,8])h.makeCyl(lift,x,2,0,1.8,4,water?mats.cyan:mats.gold,12);
    for(const z of [-7,7])h.makeBox(lift,0,3,z,17,1,1,mats.trim);
    if(maglev){for(const x of [-10,10])h.makeBox(root,x,18,0,1.2,28,1.2,mats.cyan);h.lamp?.(0,34,0,0x46dff5,.5);}
    if(water){h.makeCyl(root,0,25,0,6,14,mats.glass,16);h.pipe?.(0,31,0,0,35,0,1.2,mats.cyan);}
    return true;
  }

  return false;
}
