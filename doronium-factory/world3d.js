/* DORONIUM FACTORY — topographic 3D world, underground mine and industrial renderer */
import { WORLD_W, WORLD_H, MINE_W, MINE_H, biomeAt, terrainHeightAt, mineFloorY, mineTunnelAt, mineGeologyForLevel, biomeGroundColor } from "./terrain-system.js?v=8";
import { PERFORMANCE_TIERS, analyzeDeviceProfile, createAdaptivePerformanceGovernor } from "./performance-runtime.js?v=1";
import { INDUSTRIAL_GRID_SIZE, INDUSTRIAL_PLOT_TILE_SIZE, INDUSTRIAL_TILE_METERS, INDUSTRIAL_ESTATE_TILE_SIZE, INDUSTRIAL_ORIGIN, INDUSTRIAL_GATE, INDUSTRIAL_STARTER_PLOTS, INDUSTRIAL_OUTDOOR_YARD, INDUSTRIAL_OUTDOOR_SITES, calculateIndustrialPlotPrice } from "./industrial-layout.js?v=5";
import { resolveMachinePresentation, getMachineSignalIntensity } from "./machine-presentation.js?v=3";
import { attachProfessionalMachineModel } from "./industrial-machine-models.js?v=1";
import { createFactoryMachineAssetLoader, resolveFactoryMachineLod } from "./factory-machine-glb-runtime.js?v=1";
import { createPremiumEngineerModel, createPremiumDoriModel, createPremiumMeatTreeModel, createPremiumResourceItemModel, enhancePremiumMachineModel } from "./premium-asset-models.js?v=2";
let THREE = null;
try { THREE = await import("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js"); }
catch (error) { console.warn("Three.js CDN unavailable; using the compatibility renderer.", error); }


let industrialAssetDocumentPromise=null;
const industrialFamilyPrototypePromises=new Map();

async function readIndustrialAssetDocument(){
  if(!industrialAssetDocumentPromise){
    industrialAssetDocumentPromise=(async()=>{
      const assetUrl=new URL("./assets/industrial-equipment-mini.glb.gz.b64?v=1",import.meta.url).href;
      const response=await fetch(assetUrl,{cache:"force-cache"});
      if(!response.ok)throw new Error("Industrial GLB asset request failed: "+response.status);
      const encoded=(await response.text()).replace(/\s+/g,"");
      if(!encoded)throw new Error("Industrial GLB asset is empty");
      const binary=atob(encoded),compressed=new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++)compressed[i]=binary.charCodeAt(i);
      if(typeof DecompressionStream==="undefined")throw new Error("Gzip decompression is unavailable in this browser");
      const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
      const buffer=await new Response(stream).arrayBuffer();
      const view=new DataView(buffer);
      if(view.getUint32(0,true)!==0x46546c67)throw new Error("Industrial asset has an invalid GLB signature");
      if(view.getUint32(4,true)!==2)throw new Error("Only glTF 2.0 assets are supported");
      const declaredLength=view.getUint32(8,true);
      if(declaredLength>buffer.byteLength||declaredLength<20)throw new Error("Industrial GLB length is invalid");
      let cursor=12,document=null,binaryChunk=null;
      while(cursor+8<=declaredLength){
        const chunkLength=view.getUint32(cursor,true),chunkType=view.getUint32(cursor+4,true);
        cursor+=8;
        if(cursor+chunkLength>declaredLength)throw new Error("Industrial GLB chunk exceeds the file boundary");
        if(chunkType===0x4e4f534a){
          document=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,cursor,chunkLength)).trim());
        }else if(chunkType===0x004e4942){
          binaryChunk=new Uint8Array(buffer,cursor,chunkLength);
        }
        cursor+=chunkLength;
      }
      if(!document||!binaryChunk)throw new Error("Industrial GLB is missing its JSON or binary chunk");
      return {document,binaryChunk};
    })().catch(error=>{
      industrialAssetDocumentPromise=null;
      throw error;
    });
  }
  return industrialAssetDocumentPromise;
}

function readIndustrialAccessor(document,binaryChunk,index){
  const accessor=document.accessors?.[index];
  if(!accessor||accessor.sparse)throw new Error("Unsupported sparse or missing GLB accessor");
  const view=document.bufferViews?.[accessor.bufferView];
  if(!view||view.buffer!==0)throw new Error("Industrial GLB accessor references an unsupported buffer");
  const componentInfo={
    5121:{bytes:1,read:(data,offset)=>data.getUint8(offset),ArrayType:Uint8Array},
    5123:{bytes:2,read:(data,offset)=>data.getUint16(offset,true),ArrayType:Uint16Array},
    5125:{bytes:4,read:(data,offset)=>data.getUint32(offset,true),ArrayType:Uint32Array},
    5126:{bytes:4,read:(data,offset)=>data.getFloat32(offset,true),ArrayType:Float32Array}
  }[accessor.componentType];
  const componentCount={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[accessor.type];
  if(!componentInfo||!componentCount)throw new Error("Industrial GLB accessor type is unsupported");
  const stride=view.byteStride||componentInfo.bytes*componentCount;
  const start=(view.byteOffset||0)+(accessor.byteOffset||0);
  const required=start+Math.max(0,accessor.count-1)*stride+componentInfo.bytes*componentCount;
  if(required>binaryChunk.byteLength)throw new Error("Industrial GLB accessor exceeds its binary buffer");
  const data=new DataView(binaryChunk.buffer,binaryChunk.byteOffset,binaryChunk.byteLength);
  const output=new componentInfo.ArrayType(accessor.count*componentCount);
  for(let row=0;row<accessor.count;row++){
    for(let col=0;col<componentCount;col++){
      output[row*componentCount+col]=componentInfo.read(data,start+row*stride+col*componentInfo.bytes);
    }
  }
  return {array:output,itemSize:componentCount,count:accessor.count};
}

function createIndustrialGLBMaterial(document,index,cache){
  if(cache.has(index))return cache.get(index);
  const definition=document.materials?.[index]||{};
  const pbr=definition.pbrMetallicRoughness||{};
  const factor=pbr.baseColorFactor||[.72,.78,.8,1];
  const material=new THREE.MeshStandardMaterial({
    color:new THREE.Color(factor[0],factor[1],factor[2]),
    metalness:clamp(Number(pbr.metallicFactor)||0,0,1),
    roughness:clamp(pbr.roughnessFactor??.55,.04,1),
    opacity:clamp(factor[3]??1,0,1),
    transparent:definition.alphaMode==="BLEND"||(factor[3]??1)<.999,
    depthWrite:definition.alphaMode!=="BLEND",
    side:definition.doubleSided?THREE.DoubleSide:THREE.FrontSide
  });
  cache.set(index,material);
  return material;
}

function buildIndustrialGLBPrototype(document,binaryChunk,family){
  const root=new THREE.Group();
  root.name="doronium-glb-"+family;
  const materialCache=new Map();
  let meshCount=0;
  for(const node of document.nodes||[]){
    if(typeof node.name!=="string"||!node.name.startsWith(family+"_")||!Number.isInteger(node.mesh))continue;
    const nodeGroup=new THREE.Group();
    nodeGroup.name=node.name;
    if(Array.isArray(node.matrix)){
      const matrix=new THREE.Matrix4().fromArray(node.matrix);
      matrix.decompose(nodeGroup.position,nodeGroup.quaternion,nodeGroup.scale);
    }else{
      if(Array.isArray(node.translation))nodeGroup.position.fromArray(node.translation);
      if(Array.isArray(node.rotation))nodeGroup.quaternion.fromArray(node.rotation);
      if(Array.isArray(node.scale))nodeGroup.scale.fromArray(node.scale);
    }
    const definition=document.meshes?.[node.mesh];
    for(const primitive of definition?.primitives||[]){
      if(primitive.mode!==undefined&&primitive.mode!==4)throw new Error("Only triangle-list industrial meshes are supported");
      const position=readIndustrialAccessor(document,binaryChunk,primitive.attributes?.POSITION);
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute("position",new THREE.BufferAttribute(position.array,3));
      if(primitive.attributes?.NORMAL!==undefined){
        const normal=readIndustrialAccessor(document,binaryChunk,primitive.attributes.NORMAL);
        geometry.setAttribute("normal",new THREE.BufferAttribute(normal.array,3));
      }
      if(primitive.attributes?.TEXCOORD_0!==undefined){
        const uv=readIndustrialAccessor(document,binaryChunk,primitive.attributes.TEXCOORD_0);
        geometry.setAttribute("uv",new THREE.BufferAttribute(uv.array,2));
      }
      if(primitive.indices!==undefined){
        const indices=readIndustrialAccessor(document,binaryChunk,primitive.indices);
        geometry.setIndex(new THREE.BufferAttribute(indices.array,1));
      }
      if(!geometry.getAttribute("normal"))geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      const material=createIndustrialGLBMaterial(document,primitive.material,materialCache);
      const mesh=new THREE.Mesh(geometry,material);
      mesh.castShadow=true;
      mesh.receiveShadow=true;
      nodeGroup.add(mesh);
      meshCount++;
    }
    if(nodeGroup.children.length)root.add(nodeGroup);
  }
  if(!meshCount)throw new Error("Industrial GLB does not contain the requested family: "+family);
  root.userData.meshCount=meshCount;
  return root;
}

function loadIndustrialGLBPrototype(family){
  if(!industrialFamilyPrototypePromises.has(family)){
    const promise=readIndustrialAssetDocument().then(({document,binaryChunk})=>
      buildIndustrialGLBPrototype(document,binaryChunk,family)
    ).catch(error=>{
      industrialFamilyPrototypePromises.delete(family);
      throw error;
    });
    industrialFamilyPrototypePromises.set(family,promise);
  }
  return industrialFamilyPrototypePromises.get(family);
}


function readDeviceFacts(canvas) {
  const rect = canvas?.getBoundingClientRect?.() || { width: 1280, height: 720 };
  const nav = typeof navigator !== "undefined" ? navigator : {};
  const win = typeof window !== "undefined" ? window : {};
  const coarsePointer = !!win.matchMedia?.("(pointer: coarse)")?.matches;
  return {
    viewportWidth: Math.max(1, Number(win.innerWidth) || Number(rect.width) || 1280),
    viewportHeight: Math.max(1, Number(win.innerHeight) || Number(rect.height) || 720),
    devicePixelRatio: Number(win.devicePixelRatio) || 1,
    cpuCores: Number(nav.hardwareConcurrency) || null,
    memoryGB: Number(nav.deviceMemory) || null,
    coarsePointer,
    mobilePlatform: /Android|iPhone|iPad|iPod/i.test(String(nav.userAgent || "")),
    saveData: nav.connection?.saveData === true
  };
}

function createFallbackWorld(canvas) {
  const ctx = canvas.getContext("2d");
  const deviceProfile = analyzeDeviceProfile(readDeviceFacts(canvas));
  const governor = createAdaptivePerformanceGovernor(deviceProfile);
  let currentTier = governor.currentTier();
  const estateCenterX=INDUSTRIAL_ORIGIN.x+(INDUSTRIAL_ESTATE_TILE_SIZE-1)/2;
  const estateCenterZ=INDUSTRIAL_ORIGIN.z+(INDUSTRIAL_ESTATE_TILE_SIZE-1)/2;
  let cx=estateCenterX, cy=estateCenterZ, zoom=1, width=1, height=1;
  let buildingSource=null, buildingRevision=-1, buildingByCell=new Map();
  let renderedFrames=0, renderWindowStart=performance.now(), measuredRenderFps=0;
  let lastRenderTime=0;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function updateRenderRate(){
    renderedFrames++;
    const now=performance.now();
    if(now-renderWindowStart>=1000){
      measuredRenderFps=Math.round(renderedFrames*1000/(now-renderWindowStart));
      renderedFrames=0;renderWindowStart=now;
    }
    lastRenderTime=now;
  }
  function currentPixelRatio(){
    return Math.max(.45,Math.min(Number(window.devicePixelRatio)||1,currentTier.maxPixelRatio));
  }
  function render(state) {
    if(!ctx||!state)return;
    const r=canvas.getBoundingClientRect(); width=Math.max(1,r.width); height=Math.max(1,r.height);
    const dpr=currentPixelRatio(),pixelWidth=Math.max(1,Math.floor(width*dpr)),pixelHeight=Math.max(1,Math.floor(height*dpr));
    if(canvas.width!==pixelWidth||canvas.height!==pixelHeight){canvas.width=pixelWidth;canvas.height=pixelHeight;}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle="#dce8e8";ctx.fillRect(0,0,width,height);
    const size=34*zoom,left=width/2-cx*size,top=height/2-cy*size;
    const minX=Math.max(0,Math.floor(-left/size)),maxX=Math.min(WORLD_W-1,Math.ceil((width-left)/size));
    const minY=Math.max(0,Math.floor(-top/size)),maxY=Math.min(WORLD_H-1,Math.ceil((height-top)/size));
    const buildings=state.buildings||[],revision=Number(state.sceneRevision)||0;
    if(buildingSource!==buildings||buildingRevision!==revision){
      buildingByCell=new Map(buildings.map(b=>[b.x+","+b.y,b]));
      buildingSource=buildings;buildingRevision=revision;
    }
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const px=left+x*size,py=top+y*size,key=x+","+y,node=state.nodes?.[key],seen=!!state.seen?.[key];
      const biome=biomeAt(x,y);ctx.fillStyle=!seen?"#d4dfe0":node?.type==="water"?"#8cc7d3":({forest:"#8ab08e",meadow:"#9dbd96",wetland:"#93afa0",desert:"#d4bd8c",highlands:"#aeb8b5",frost:"#d3e2e4",crystal:"#a3c6c7",volcanic:"#c69a8a"})[biome]||"#a5c39a";
      ctx.fillRect(px,py,size-1,size-1);
      if(seen&&node&&node.type!=="water"){ctx.font=Math.max(10,size*.42)+"px sans-serif";ctx.textAlign="center";ctx.fillStyle="#d5e8e8";ctx.fillText(({wood:"🌲",water:"💧",dori:"🌳",mineEntrance:"⛏"})[node.type]||"◆",px+size/2,py+size*.63);}
      const b=buildingByCell.get(key);
      if(b){ctx.fillStyle=b.status==="RUNNING"?"#5b9d82":"#82979e";ctx.fillRect(px+size*.13,py+size*.13,size*.74,size*.74);ctx.strokeStyle="#eef2e9";ctx.strokeRect(px+size*.13,py+size*.13,size*.74,size*.74);ctx.font=Math.max(9,size*.38)+"px sans-serif";ctx.fillStyle="#e2f1f3";ctx.fillText(({fusion:"🌌",reactor:"🔷",solar:"☀️",doriFarm:"🌳",lab:"🔬"})[b.type]||"⚙️",px+size/2,py+size*.62);}
    }
    const px=left+state.player.x*size+size/2,py=top+state.player.y*size+size/2;
    ctx.beginPath();ctx.fillStyle="#f2d28a";ctx.arc(px,py,Math.max(5,size*.18),0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#071522";ctx.font="12px sans-serif";ctx.textAlign="center";ctx.fillText("👷",px,py+4);
    ctx.fillStyle="#d8e8ec";ctx.font="11px sans-serif";ctx.textAlign="left";ctx.fillText("WebGL 미지원 · 호환 모드",12,height-14);
    updateRenderRate();
  }
  function adaptPerformanceFrame(frameMs){
    const before=governor.snapshot().tier;
    governor.pushFrame(frameMs);
    const next=governor.snapshot().tier;
    if(next!==before)currentTier=governor.currentTier();
    return governor.snapshot();
  }
  function getPerformanceStatus(){
    return {...governor.snapshot(),backend:"canvas2d-fallback",fps:measuredRenderFps,pixelRatio:currentPixelRatio(),shadowEnabled:false,drawCalls:0,triangles:0,geometries:0,textures:0};
  }
  function pickTile(x,y){const r=canvas.getBoundingClientRect(),size=34*zoom,left=r.width/2-cx*size,top=r.height/2-cy*size;const tx=Math.floor((x-r.left-left)/size),ty=Math.floor((y-r.top-top)/size);return tx>=0&&ty>=0&&tx<WORLD_W&&ty<WORLD_H?{x:tx,y:ty,z:ty}:null;}
  return {
    backend:"canvas2d-fallback",render,pickTile,pickTarget(){return null;},projectWorldPoint(){return null;},
    pan(dx,dy){cx-=dx/(34*zoom);cy-=dy/(34*zoom);},
    orbit(dx,dy){cx-=dx/(34*zoom);cy-=dy/(34*zoom);},
    setZoom(v){zoom=clamp(v,.55,1.8);},center(x,y){cx=x;cy=y;},setViewMode(){},
    adaptPerformanceFrame,getRenderIntervalMs:()=>currentTier.renderIntervalMs,
    recordSimulationCost:cost=>governor.recordSimulationCost(cost),
    getPerformanceStatus,inspectPerformance:getPerformanceStatus,
    inspect(){return {machineCount:0,beltCount:0,beltItemMeshes:0,viewMode:"map",playerVisible:true,firstPersonHandsVisible:false,worldWidth:WORLD_W,worldHeight:WORLD_H,mineLevels:5};},
    get zoom(){return zoom;}
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const palette = {
  ground: [0x193a3d, 0x1b4142, 0x203f40, 0x244746],
  water: 0x155b78, wood: 0x397b53, stone: 0x71818b, ironOre: 0x8c9ba7,
  copperOre: 0xc77d49, coal: 0x323b49, quartz: 0x65b5c9, goldOre: 0xd9b65c,
  diamond: 0x82e2ed, leadOre: 0x697887, magnetite: 0x485d72, nickelOre: 0x56a18d,
  aluminumOre: 0xb6c5ca, chromiumOre: 0x93a1aa, titaniumOre: 0x9aadc4, neodymiumOre: 0x9674bf,
  diamondOre: 0x8feaff, dori: 0x45b68b, relaySite: 0x65d8e4, coreSite: 0xc1a6ff
};
const buildingColor = {
  belt:0x89999e, beltAdaptive:0x5a9a91, storage:0xb5c2c4, warehouse:0xaebdc1, solar:0x2e6b9d,
  wind:0xa6c1c5, coalgen:0x8b989a, pump:0x3b8ba0, minerIron:0x9ba9ad,
  minerCopper:0xb9855c, minerCoal:0x68777e, doriFarm:0x729e79, smelter:0x9c7866,
  wiremill:0xb19a5c, assembler:0x7198ad, lab:0x8d9eb4, market:0xb59a56,
  reactor:0x4f9ba8, variantLab:0x649eb2, cooling:0x7baab6, fusion:0x8a80b2,
  relay:0x6babb1, core:0x9d91c3, fluidPipe:0x319db2, fluidTank:0x6697a8, fluidValve:0xc29b53, fluidPump:0x3a98b8
};
const crystalSpecs={
 doronium_normal:{color:0x63d8e8,shape:"octa",emissive:0x0a5265},
 doronium_yellow:{color:0xffd34f,shape:"crown",emissive:0x80600b},
 doronium_ultra:{color:0x9b85ff,shape:"faceted",emissive:0x35227f},
 doronium_blue:{color:0x288ff0,shape:"hex",emissive:0x082a70},
 doronium_red:{color:0xf05a65,shape:"tetra",emissive:0x6a0b18},
 doronium_iron:{color:0x9aa9b7,shape:"dodeca",emissive:0x343b48},
 doronium_orange:{color:0xffa344,shape:"pent",emissive:0x703007},
 doronium_slightly_rusted:{color:0xb77a48,shape:"block",emissive:0x5c2f16},
 doronium_rusted:{color:0x81523d,shape:"square",emissive:0x3e211b},
 doronium_translucent:{color:0xc7f7ff,shape:"tri",emissive:0x427c9b},
 doronium_thermal_crystal:{color:0xff5937,shape:"icosa",emissive:0x8b1806},
 doronium_cold_crystal:{color:0x8feaff,shape:"spike",emissive:0x17618a},
 doronium_black:{color:0x343044,shape:"void",emissive:0x401274},
 doronium_special_edition:{color:0xf4d66d,shape:"ring",emissive:0x76520b},
 doronium_limited_edition:{color:0x55e1c3,shape:"knot",emissive:0x075e54},
 infinity:{color:0xb5f5ff,shape:"infinity",emissive:0x347bcb}
};
export const DORONIUM_CRYSTAL_MODELS=Object.keys(crystalSpecs);
export const DORONIUM_CRYSTAL_MODEL_SHAPES=Object.fromEntries(Object.entries(crystalSpecs).map(([id,spec])=>[id,spec.shape]));
const itemColors={wood:0x956b43,stone:0x87929a,ironOre:0x9da8b4,copperOre:0xd58b58,coal:0x303741,water:0x3badd8,quartz:0x77c9df,goldOre:0xd9b65c,diamond:0x9bf2ff,ironPlate:0xaebbc4,wire:0xd29c45,circuit:0x48b9a2,doriMeat:0xc8796e};
function crystalGeometry(id){
 const shape=crystalSpecs[id]?.shape||"octa";
 switch(shape){
  case "octa":return new THREE.OctahedronGeometry(1,0);
  case "hex":return new THREE.CylinderGeometry(.82,.82,1.8,6,1,false);
  case "tetra":return new THREE.TetrahedronGeometry(1,0);
  case "dodeca":return new THREE.DodecahedronGeometry(1,0);
  case "pent":return new THREE.CylinderGeometry(.7,.95,1.9,5,1,false);
  case "icosa":return new THREE.IcosahedronGeometry(1,0);
  case "spike":return new THREE.ConeGeometry(.92,1.9,6,3,false);
  case "block":return new THREE.BoxGeometry(1.55,1.55,1.55);
  case "square":return new THREE.CylinderGeometry(.54,.62,1.8,4,1,false);
  case "ring":return new THREE.TorusGeometry(.72,.28,8,7);
  case "crown":return new THREE.ConeGeometry(.95,1.9,7,2,false);
  case "faceted":return new THREE.IcosahedronGeometry(1,2);
  case "knot":return new THREE.TorusKnotGeometry(.58,.18,48,8,2,3);
  case "tri":return new THREE.CylinderGeometry(.25,1,2,3,2,false);
  case "void":return new THREE.DodecahedronGeometry(1.12,2);
  case "infinity":return new THREE.TorusKnotGeometry(.78,.22,64,10,2,5);
  default:return new THREE.OctahedronGeometry(1,0);
 }
}
function makeCrystal(parent,id,x,y,z,size=4,appearance={}){
 const spec=crystalSpecs[id]||crystalSpecs.doronium_normal;
 const glass=appearance.glass===true,crystalColor=appearance.color||spec.color;
 const material=glass
  ? new THREE.MeshPhysicalMaterial({color:new THREE.Color(crystalColor),metalness:.015,roughness:.065,transmission:.94,transparent:false,opacity:1,thickness:2.5,ior:1.52,attenuationColor:new THREE.Color(crystalColor),attenuationDistance:.82,emissive:spec.emissive,emissiveIntensity:.28,clearcoat:1,clearcoatRoughness:.035})
  : new THREE.MeshPhysicalMaterial({color:spec.color,metalness:.4,roughness:.15,transmission:(id==="doronium_translucent"||id==="doronium_cold_crystal") ? .22 : .03,transparent:id==="doronium_translucent"||id==="doronium_cold_crystal"||id==="doronium_black",opacity:id==="doronium_translucent" ? .78 : .95,emissive:spec.emissive,emissiveIntensity:.55,clearcoat:.9,clearcoatRoughness:.12});
 const mesh=new THREE.Mesh(crystalGeometry(id),material);mesh.position.set(x,y,z);mesh.scale.set(size,size*1.25,size);mesh.rotation.set(.18,.22,.08);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
 const edges=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry,24),new THREE.LineBasicMaterial({color:spec.color,transparent:true,opacity:.38}));mesh.add(edges);
 mesh.userData.baseScale=mesh.scale.clone();return mesh;
}

export function createCrystalViewer(canvas,id,appearance={}){
  if(!THREE){
    const ctx=canvas.getContext("2d");let raf=0;
    const draw=()=>{const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=r.width*dpr;canvas.height=r.height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,r.width,r.height);const spec=crystalSpecs[id]||crystalSpecs.doronium_normal;const gemColor=appearance.color||("#"+spec.color.toString(16).padStart(6,"0"));ctx.fillStyle="#0b1b2b";ctx.fillRect(0,0,r.width,r.height);ctx.shadowColor=gemColor;ctx.shadowBlur=25;ctx.fillStyle=gemColor;ctx.beginPath();ctx.moveTo(r.width/2,r.height*.18);ctx.lineTo(r.width*.68,r.height*.53);ctx.lineTo(r.width/2,r.height*.83);ctx.lineTo(r.width*.32,r.height*.53);ctx.closePath();ctx.fill();ctx.shadowBlur=0;};
    draw();return {dispose(){cancelAnimationFrame(raf);}};
  }
  let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:"high-performance"});}
  catch(error){console.warn("Crystal viewer WebGL unavailable",error);return {dispose(){}};}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x081827);scene.fog=new THREE.Fog(0x081827,8,18);
  const camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(3.4,2.8,6.8);camera.lookAt(0,1,0);
  scene.add(new THREE.HemisphereLight(0xc8f2ff,0x18283b,1.9));
  const key=new THREE.DirectionalLight(0xffedcf,3.2);key.position.set(-3,6,4);scene.add(key);
  const rim=new THREE.PointLight((crystalSpecs[id]||crystalSpecs.doronium_normal).color,2.2,12);rim.position.set(2,2.8,-2);scene.add(rim);
  const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.35,.34,48),new THREE.MeshStandardMaterial({color:0x243c50,metalness:.8,roughness:.28}));pedestal.position.y=-.48;pedestal.castShadow=true;pedestal.receiveShadow=true;scene.add(pedestal);
  const trim=new THREE.Mesh(new THREE.TorusGeometry(1.14,.035,8,48),new THREE.MeshStandardMaterial({color:0xc9a969,metalness:.7,roughness:.25,emissive:0x4a3108}));trim.position.y=-.28;scene.add(trim);
  const model=new THREE.Group();scene.add(model);const stone=makeCrystal(model,id,0,.72,0,1.05,{glass:appearance.glass===true,color:appearance.color});
  if(appearance.glass){const core=new THREE.Mesh(new THREE.SphereGeometry(.28,24,18),new THREE.MeshBasicMaterial({color:new THREE.Color(appearance.color||0x63d8e8),transparent:true,opacity:.42}));core.position.set(0,.72,0);model.add(core);}
  const floor=new THREE.Mesh(new THREE.CircleGeometry(3,48),new THREE.MeshStandardMaterial({color:0x10283b,metalness:.35,roughness:.78}));floor.rotation.x=-Math.PI/2;floor.position.y=-.67;scene.add(floor);
  let raf=0,alive=true;const start=performance.now();
  function resize(){const r=canvas.getBoundingClientRect();const w=Math.max(1,r.width),h=Math.max(1,r.height);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;if(observer)observer.observe(canvas);resize();
  function frame(now){if(!alive)return;const t=(now-start)/1000;model.rotation.y=t*.68;stone.rotation.x=.15+Math.sin(t*.7)*.12;stone.rotation.z=Math.cos(t*.6)*.08;stone.scale.setScalar(1+Math.sin(t*1.7)*.025);rim.intensity=1.8+Math.sin(t*2)*.45;renderer.render(scene,camera);raf=requestAnimationFrame(frame);}
  raf=requestAnimationFrame(frame);
  return {dispose(){alive=false;cancelAnimationFrame(raf);if(observer)observer.disconnect();model.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const m=Array.isArray(o.material)?o.material:[o.material];m.forEach(v=>v.dispose());}});pedestal.geometry.dispose();pedestal.material.dispose();trim.geometry.dispose();trim.material.dispose();floor.geometry.dispose();floor.material.dispose();renderer.dispose();}};
}

export function createWorld3D(canvas, getState) {
  if (!THREE) return createFallbackWorld(canvas);
  const scene = new THREE.Scene();
  // Daylight industrial presentation: bright neutral sky, soft atmospheric depth.
  scene.background = new THREE.Color(0xc9e0ed);
  scene.fog = new THREE.FogExp2(0xc9e0ed, 0.00024);
  const deviceFacts=readDeviceFacts(canvas);
  let deviceProfile=analyzeDeviceProfile(deviceFacts);
  let compactDevice=deviceProfile.compactDevice;
  let lowEndDevice=deviceProfile.lowEndDevice;
  let highEndDevice=deviceProfile.highEndDevice;
  let performanceGovernor=createAdaptivePerformanceGovernor(deviceProfile);
  let currentTierConfig=performanceGovernor.currentTier();
  let currentPixelRatio=Math.max(.45,Math.min(deviceProfile.devicePixelRatio,currentTierConfig.maxPixelRatio));
  let basePixelRatio=Math.max(.45,Math.min(deviceProfile.devicePixelRatio,1.2));
  let renderCount=0,rebuildCount=0,measuredRenderFps=0,lastRenderTimestamp=0;
  let renderWindowStart=performance.now(),renderWindowCount=0;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({canvas, antialias:deviceProfile.initialTier==="high", alpha:false, powerPreference:"high-performance"}); }
  catch (error) { console.warn("WebGL unavailable; using the compatibility renderer.", error); return createFallbackWorld(canvas); }
  const gpuMaxTextureSize=Number(renderer.capabilities?.maxTextureSize)||null;
  deviceProfile=analyzeDeviceProfile({...deviceFacts,maxTextureSize:gpuMaxTextureSize});
  compactDevice=deviceProfile.compactDevice;lowEndDevice=deviceProfile.lowEndDevice;highEndDevice=deviceProfile.highEndDevice;
  // The WebGL capability probe completes the hardware profile. Recreate the
  // governor now so its snapshot and recovery ceiling retain the measured GPU cap.
  performanceGovernor=createAdaptivePerformanceGovernor(deviceProfile);
  currentTierConfig=performanceGovernor.currentTier();
  currentPixelRatio=Math.max(.45,Math.min(deviceProfile.devicePixelRatio,currentTierConfig.maxPixelRatio));
  renderer.setPixelRatio(currentPixelRatio);
  let factoryMachineAssetLoader=null;
  try{factoryMachineAssetLoader=createFactoryMachineAssetLoader(THREE,{anisotropy:Math.min(8,renderer.capabilities.getMaxAnisotropy())});}
  catch(error){console.warn("Factory machine GLB runtime unavailable; procedural models remain active.",error);}
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let postComposer=null,postRenderPass=null,bloomPass=null,postProcessingPromise=null;
  let postProcessingReady=false,bloomActive=false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  const mapCamera = new THREE.OrthographicCamera(-1250,1250,1050,-1050,1,7000);
  const gameCamera = new THREE.PerspectiveCamera(74,1,.1,1450);
  scene.add(gameCamera);
  function ensureAdaptivePostProcessing(){
    if(!highEndDevice||postProcessingPromise)return;
    postProcessingPromise=Promise.all([
      import("https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/postprocessing/EffectComposer.js"),
      import("https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/postprocessing/RenderPass.js"),
      import("https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/postprocessing/UnrealBloomPass.js"),
      import("https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/postprocessing/OutputPass.js")
    ]).then(([composerModule,renderModule,bloomModule,outputModule])=>{
      const Composer=composerModule.EffectComposer,RenderPass=renderModule.RenderPass,BloomPass=bloomModule.UnrealBloomPass,OutputPass=outputModule.OutputPass;
      if(typeof Composer!=="function"||typeof RenderPass!=="function"||typeof BloomPass!=="function"||typeof OutputPass!=="function")throw new Error("Three.js post-processing exports are incomplete");
      postComposer=new Composer(renderer);
      postRenderPass=new RenderPass(scene,camera);
      bloomPass=new BloomPass(new THREE.Vector2(Math.max(1,width),Math.max(1,height)),.22,.32,.86);
      postComposer.addPass(postRenderPass);
      postComposer.addPass(bloomPass);
      postComposer.addPass(new OutputPass());
      postComposer.setPixelRatio(currentPixelRatio);
      postComposer.setSize(Math.max(1,width),Math.max(1,height));
      bloomActive=currentTierConfig.id==="high";
      bloomPass.enabled=bloomActive;
      postProcessingReady=true;
    }).catch(error=>{
      postComposer=null;postRenderPass=null;bloomPass=null;bloomActive=false;postProcessingReady=false;
      console.warn("Optional factory bloom initialization failed; standard ACES rendering remains active.",error);
    });
  }
  let camera=mapCamera, activeViewMode="map";
  const estateCenterX=INDUSTRIAL_ORIGIN.x+(INDUSTRIAL_GRID_SIZE-1)/2;
  const estateCenterZ=INDUSTRIAL_ORIGIN.z+(INDUSTRIAL_GRID_SIZE-1)/2;
  const target = new THREE.Vector3(estateCenterX*INDUSTRIAL_TILE_METERS,0,estateCenterZ*INDUSTRIAL_TILE_METERS+45);
  let zoom = 1, width = 1, height = 1, lastSignature = "", yaw = 0.68, pitch = 0.73;
  const raycaster = new THREE.Raycaster();
  const cameraCollisionRaycaster = new THREE.Raycaster();
  let stateLayerForPicking="surface";
  const pointer = new THREE.Vector2();
  const groundPick = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W*32,WORLD_H*32), new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,colorWrite:false}));
  groundPick.rotation.x = -Math.PI/2; groundPick.position.set((WORLD_W-1)*16,-52,(WORLD_H-1)*16); scene.add(groundPick);
  const worldRoot = new THREE.Group(); scene.add(worldRoot);
  const terrainChunks = [];
  const machineRoot = new THREE.Group(); scene.add(machineRoot);
  const cargoRoot = new THREE.Group(); scene.add(cargoRoot);
  const cargoGroupsById = new Map();
  const cargoLabelTextures = new Map();
  let cameraCollisionBuildingByCell = new Map();
  const nodeRoot = new THREE.Group(); scene.add(nodeRoot);
  const nodeGroupsByKey = new Map();
  const nodeDropGroups = new Map();
  let nodeBatches=null,nodeHitMesh=null;
  const nodeBatchMeshes=[];
  const nodeBatchedKeys=new Set();
  const markerRoot = new THREE.Group(); scene.add(markerRoot);
  const selectionRoot = new THREE.Group(); scene.add(selectionRoot);
  const selectionRing = new THREE.Mesh(new THREE.TorusGeometry(15,.65,8,48),new THREE.MeshBasicMaterial({color:0x70e7e9}));
  selectionRing.rotation.x=Math.PI/2;selectionRoot.add(selectionRing);selectionRoot.visible=false;
  const mineRoot = new THREE.Group(); scene.add(mineRoot);
  const hoverRoot = new THREE.Group(); scene.add(hoverRoot);
  const hoverFillMaterial = new THREE.MeshBasicMaterial({color:0x6de4bb,transparent:true,opacity:.2,depthWrite:false,side:THREE.DoubleSide});
  const hoverEdgeMaterial = new THREE.LineBasicMaterial({color:0x6de4bb,transparent:true,opacity:.9});
  const hoverFill = new THREE.Mesh(new THREE.BoxGeometry(30,1,30),hoverFillMaterial);
  const hoverEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(30,2,30)),hoverEdgeMaterial);
  hoverRoot.add(hoverFill,hoverEdge);hoverRoot.visible=false;
  const ambient = new THREE.HemisphereLight(0xe7f5ff,0x8b9d91,2.05); scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff3dc,3.05);
  sun.position.set(-520,940,420); sun.castShadow=false; sun.shadow.mapSize.set(deviceProfile.highEndDevice?2048:1024,deviceProfile.highEndDevice?2048:1024);
  sun.shadow.camera.left=-1100; sun.shadow.camera.right=1100; sun.shadow.camera.top=1100; sun.shadow.camera.bottom=-1100;
  sun.shadow.bias=-0.00018;sun.shadow.normalBias=.024;sun.shadow.radius=3.2;scene.add(sun);

  function applyPerformanceTier(tier){
    if(!tier)return;
    currentTierConfig=tier;
    const nextPixelRatio=Math.max(.45,Math.min(deviceProfile.devicePixelRatio,tier.maxPixelRatio));
    if(Math.abs(nextPixelRatio-currentPixelRatio)>.005){
      currentPixelRatio=nextPixelRatio;
      renderer.setPixelRatio(currentPixelRatio);
      resize();
    }else currentPixelRatio=nextPixelRatio;
    const shadows=tier.shadows&&deviceProfile.highEndDevice;
    renderer.shadowMap.enabled=shadows;
    sun.castShadow=shadows;
    bloomActive=!!bloomPass&&deviceProfile.highEndDevice&&tier.id==="high";
    if(bloomPass)bloomPass.enabled=bloomActive;
    scene.fog.density=tier.fogDensity;
    if(factoryEnvironmentMap)scene.environmentIntensity=highEndDevice ? (tier.id==="high" ? 0.52 : 0.4) : 0.24;
  }

  const fill = new THREE.DirectionalLight(0xdceeff,1.05); fill.position.set(520,320,-560); scene.add(fill);
  let factoryEnvironmentHDR=false,factoryEnvironmentPMREM=false,factoryEnvironmentTarget=null;
  function buildIndustrialReflectionEnvironment(){
    try{
      const canvas=document.createElement("canvas");canvas.width=512;canvas.height=256;
      const context=canvas.getContext("2d");
      const sky=context.createLinearGradient(0,0,0,256);
      sky.addColorStop(0,"#283b48");sky.addColorStop(.42,"#8b9da5");sky.addColorStop(.72,"#d8e0df");sky.addColorStop(1,"#45545a");
      context.fillStyle=sky;context.fillRect(0,0,512,256);
      const softboxes=[
        {x:42,y:34,w:116,h:18,c:"rgba(222,240,246,.95)"},
        {x:216,y:20,w:78,h:13,c:"rgba(255,238,208,.92)"},
        {x:366,y:46,w:104,h:20,c:"rgba(190,226,238,.94)"},
        {x:105,y:151,w:180,h:12,c:"rgba(255,255,255,.76)"},
        {x:334,y:166,w:112,h:16,c:"rgba(246,203,133,.72)"}
      ];
      for(const light of softboxes){
        context.shadowColor=light.c;context.shadowBlur=25;context.fillStyle=light.c;
        context.fillRect(light.x,light.y,light.w,light.h);context.shadowBlur=0;
      }
      context.fillStyle="rgba(20,34,42,.42)";
      for(let i=0;i<9;i++)context.fillRect(i*64+13,92,19,49);
      const texture=new THREE.CanvasTexture(canvas);
      texture.mapping=THREE.EquirectangularReflectionMapping;
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      texture.needsUpdate=true;
      scene.environment=texture;
      scene.environmentIntensity=highEndDevice ? 0.52 : 0.28;
      // Build a real linear HDRI and prefilter it for PBR reflections on capable GPUs.
      // The existing canvas environment remains the guaranteed low-end/failure fallback.
      if(highEndDevice&&THREE.DataTexture&&THREE.FloatType!==undefined&&THREE.PMREMGenerator){
        try{
          const width=256,height=128,pixels=new Float32Array(width*height*4);
          const softboxes=[
            {u:.10,v:.19,wu:.16,hv:.035,c:[.78,.88,1.0],power:7.5},
            {u:.43,v:.14,wu:.13,hv:.028,c:[1.0,.78,.52],power:8.5},
            {u:.78,v:.21,wu:.18,hv:.04,c:[.68,.86,1.0],power:7.2},
            {u:.27,v:.63,wu:.25,hv:.025,c:[1.0,.94,.82],power:4.6},
            {u:.67,v:.68,wu:.19,hv:.03,c:[1.0,.68,.38],power:4.2}
          ];
          for(let y=0;y<height;y++){
            const v=y/(height-1),horizon=Math.exp(-Math.pow((v-.49)/.23,2));
            const ground=Math.max(0,(v-.68)/.32),ceiling=Math.max(0,1-v);
            for(let x=0;x<width;x++){
              const u=x/width;
              let red=.045+.23*horizon+.055*ceiling-.028*ground;
              let green=.062+.31*horizon+.065*ceiling-.032*ground;
              let blue=.082+.39*horizon+.085*ceiling-.038*ground;
              for(const box of softboxes){
                const rawDx=Math.abs(u-box.u),dx=Math.min(rawDx,1-rawDx)/box.wu;
                const dy=(v-box.v)/box.hv;
                const falloff=Math.exp(-2.2*(dx*dx+dy*dy))*box.power;
                red+=box.c[0]*falloff;green+=box.c[1]*falloff;blue+=box.c[2]*falloff;
              }
              // Dark structural bays and roof ribs give brushed metal a readable studio reflection.
              const rib=Math.pow(Math.max(0,Math.cos(u*Math.PI*34)),36)*Math.max(0,1-Math.abs(v-.39)*3);
              red*=1-.18*rib;green*=1-.16*rib;blue*=1-.13*rib;
              const index=(y*width+x)*4;
              pixels[index]=Math.max(0,red);pixels[index+1]=Math.max(0,green);pixels[index+2]=Math.max(0,blue);pixels[index+3]=1;
            }
          }
          const hdrTexture=new THREE.DataTexture(pixels,width,height,THREE.RGBAFormat,THREE.FloatType);
          hdrTexture.mapping=THREE.EquirectangularReflectionMapping;
          hdrTexture.colorSpace=THREE.NoColorSpace;
          hdrTexture.magFilter=THREE.LinearFilter;hdrTexture.minFilter=THREE.LinearFilter;
          hdrTexture.generateMipmaps=false;hdrTexture.needsUpdate=true;
          const generator=new THREE.PMREMGenerator(renderer);
          generator.compileEquirectangularShader();
          const target=generator.fromEquirectangular(hdrTexture);
          generator.dispose();hdrTexture.dispose();
          factoryEnvironmentTarget=target;
          factoryEnvironmentHDR=true;factoryEnvironmentPMREM=true;
          texture.dispose();
          scene.environment=target.texture;
          scene.environmentIntensity=.52;
          return target.texture;
        }catch(error){
          factoryEnvironmentHDR=false;factoryEnvironmentPMREM=false;factoryEnvironmentTarget=null;
          console.warn("Procedural HDRI/PMREM unavailable; retaining the compatible reflection environment.",error);
          scene.environment=texture;
        }
      }
      return texture;
    }catch(error){
      console.warn("Industrial reflection environment unavailable; standard PBR lighting remains active.",error);
      return null;
    }
  }
  const factoryEnvironmentMap=buildIndustrialReflectionEnvironment();
  ensureAdaptivePostProcessing();

  const mat = (color, metalness=0.25, roughness=0.58, emissive=0x000000) => new THREE.MeshStandardMaterial({color,metalness,roughness,emissive,emissiveIntensity:0.24});
  const mats = {
    steel:mat(0xb9c5c8,0.76,0.34), dark:mat(0x556168,0.46,0.48), trim:mat(0xe1e8e9,0.64,0.3),
    cyan:mat(0x168ca8,0.42,0.28,0x063c4c), gold:mat(0xf0ba35,0.42,0.38,0x5a3b08),
    glass: new THREE.MeshPhysicalMaterial({color:0xb9e1eb,metalness:0.08,roughness:0.16,transparent:true,opacity:0.46,transmission:0.24,side:THREE.DoubleSide,depthWrite:false}),
    green:new THREE.MeshStandardMaterial({color:0x5d966c,metalness:.02,roughness:.92,flatShading:false}),
    woodLeaves:new THREE.MeshStandardMaterial({color:0x477b55,metalness:.01,roughness:.95,flatShading:false}),
    woodTrunk:mat(0x76553d,0.02,0.9), doriTrunk:mat(0xa77b4d,0.03,0.84), crystal: new THREE.MeshPhysicalMaterial({color:0x7ad6e8,metalness:0.12,roughness:0.16,transmission:0.36,transparent:true,opacity:0.92,emissive:0x073d4e,emissiveIntensity:0.42})
  };
  const boxGeo = new THREE.BoxGeometry(1,1,1);
  const cylGeo = new THREE.CylinderGeometry(0.5,0.5,1,12);
  const sphereGeo = new THREE.SphereGeometry(1,14,10);
  const coneGeo = new THREE.ConeGeometry(0.5,1,8);
  const treeLeafGeometry=new THREE.SphereGeometry(1,20,14);
  const treeBranchGeometry=new THREE.CylinderGeometry(.42,.78,1,8);
  const makeBox=(parent,x,y,z,sx,sy,sz,material,cast=true)=>{const m=new THREE.Mesh(boxGeo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m};
  const cylinderGeometryCache = new Map([[12,cylGeo]]);
  const makeCyl=(parent,x,y,z,r,h,material,segments=12)=>{
    let geo=cylinderGeometryCache.get(segments);
    if(!geo){geo=new THREE.CylinderGeometry(.5,.5,1,segments);cylinderGeometryCache.set(segments,geo);sharedGeometry.add(geo);}
    const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(r*2,h,r*2);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  };
  const makeSphere=(parent,x,y,z,r,material)=>{const m=new THREE.Mesh(sphereGeo,material);m.position.set(x,y,z);m.scale.set(r,r,r);m.castShadow=true;parent.add(m);return m};
  const makePolySphere=(parent,x,y,z,r,material,sx=1,sy=1,sz=1)=>{const m=new THREE.Mesh(treeLeafGeometry,material);m.position.set(x,y,z);m.scale.set(r*sx,r*sy,r*sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m};
  const sharedGeometry=new Set([boxGeo,cylGeo,sphereGeo,coneGeo,treeLeafGeometry,treeBranchGeometry]);
  // Smooth vertex-coloured heightfield; no stacked tile cubes.
  const terrainTileMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.97,vertexColors:true,flatShading:false});
  const firstPersonRig=new THREE.Group();gameCamera.add(firstPersonRig);
  // Keep held tools and forearms low in the frame so the factory remains the visual focus.
  firstPersonRig.scale.setScalar(.36);firstPersonRig.position.set(0,-.55,-.95);
  makeBox(firstPersonRig,-.52,-.58,-1.05,.25,.34,.82,mat(0x315d76,.18,.72));
  makeBox(firstPersonRig,.52,-.58,-1.05,.25,.34,.82,mat(0x315d76,.18,.72));
  makeBox(firstPersonRig,.52,-.48,-.66,.22,.24,.42,mat(0x94714e,.12,.84));
  makeBox(firstPersonRig,.52,-.30,-.74,.92,.13,.14,mats.gold);
  makeBox(firstPersonRig,.52,-.20,-.74,.10,.38,.13,mats.trim);

  const sharedMaterials=new Set(Object.values(mats));
  sharedMaterials.add(terrainTileMaterial);
  function makeConcreteCanvas(){
    const c=document.createElement("canvas");c.width=512;c.height=512;
    const x=c.getContext("2d");x.fillStyle="#cbd3d4";x.fillRect(0,0,512,512);
    let seed=41827;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<18000;i++){const v=Math.floor(142+rand()*88);x.fillStyle="rgba("+v+","+Math.min(255,v+5)+","+Math.min(255,v+7)+","+(.025+rand()*.055)+")";const w=.35+rand()*1.5;x.fillRect(rand()*512,rand()*512,w,w);}
    x.strokeStyle="rgba(94,110,114,.15)";x.lineWidth=1.5;
    for(let p=0;p<=512;p+=128){x.beginPath();x.moveTo(p,0);x.lineTo(p,512);x.stroke();x.beginPath();x.moveTo(0,p);x.lineTo(512,p);x.stroke();}
    for(let i=0;i<90;i++){const px=rand()*512,py=rand()*512;x.strokeStyle="rgba(112,126,128,.10)";x.lineWidth=.6;x.beginPath();x.moveTo(px,py);x.lineTo(px+rand()*18,py+rand()*5);x.stroke();}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.RepeatWrapping;t.repeat.set(7,2);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
  }
  const factoryConcreteMap=makeConcreteCanvas();
  const factoryConcreteMaterial=new THREE.MeshStandardMaterial({color:0xffffff,map:factoryConcreteMap,metalness:.025,roughness:.94});
  function makeAsphaltCanvas(){
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=512;
    const ctx=canvas.getContext("2d");ctx.fillStyle="#465158";ctx.fillRect(0,0,512,512);
    let seed=72819;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<42000;i++){
      const value=Math.floor(50+random()*70),alpha=.035+random()*.14;
      ctx.fillStyle="rgba("+value+","+(value+5)+","+(value+8)+","+alpha+")";
      const size=.25+random()*1.3;ctx.fillRect(random()*512,random()*512,size,size);
    }
    for(let i=0;i<42;i++){
      const x=random()*512,y=random()*512,length=12+random()*74;
      ctx.strokeStyle="rgba(24,31,35,"+(.08+random()*.12)+")";ctx.lineWidth=.45+random()*.65;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+length,y+(random()-.5)*5);ctx.stroke();
    }
    for(let i=0;i<9;i++){
      const x=random()*512,y=random()*512;
      ctx.fillStyle="rgba(29,38,43,.11)";ctx.beginPath();ctx.ellipse(x,y,10+random()*26,4+random()*11,random()*Math.PI,0,Math.PI*2);ctx.fill();
    }
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(18,8);texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return texture;
  }
  const factoryAsphaltMap=makeAsphaltCanvas();
  const factoryAsphaltMaterial=new THREE.MeshStandardMaterial({color:0xffffff,map:factoryAsphaltMap,metalness:.015,roughness:.985});
  function makeBrushedMetalMaps(){
    const size=256,normalData=new Uint8Array(size*size*4),roughCanvas=document.createElement("canvas");
    roughCanvas.width=size;roughCanvas.height=size;const rc=roughCanvas.getContext("2d");
    const roughImage=rc.createImageData(size,size);let seed=91721;
    const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    const height=new Float32Array(size*size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const groove=Math.sin(y*.82)*.036+Math.sin(y*2.17)*.012;
      height[y*size+x]=groove+(random()-.5)*.018;
      const rough=Math.max(0,Math.min(255,168+Math.floor(random()*36)+(Math.sin(y*.31)*5)));
      const q=(y*size+x)*4;roughImage.data[q]=rough;roughImage.data[q+1]=rough;roughImage.data[q+2]=rough;roughImage.data[q+3]=255;
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const left=height[y*size+((x-1+size)%size)],right=height[y*size+((x+1)%size)];
      const up=height[((y-1+size)%size)*size+x],down=height[((y+1)%size)*size+x];
      let nx=-(right-left)*8,ny=-(down-up)*8,nz=1.0;
      const len=Math.hypot(nx,ny,nz)||1;nx/=len;ny/=len;nz/=len;
      const q=(y*size+x)*4;normalData[q]=Math.round((nx*.5+.5)*255);normalData[q+1]=Math.round((ny*.5+.5)*255);normalData[q+2]=Math.round((nz*.5+.5)*255);normalData[q+3]=255;
    }
    rc.putImageData(roughImage,0,0);
    const roughMap=new THREE.CanvasTexture(roughCanvas);roughMap.wrapS=roughMap.wrapT=THREE.RepeatWrapping;roughMap.repeat.set(3,2);roughMap.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const normalMap=new THREE.DataTexture(normalData,size,size,THREE.RGBAFormat);normalMap.wrapS=normalMap.wrapT=THREE.RepeatWrapping;normalMap.repeat.set(3,2);normalMap.needsUpdate=true;normalMap.magFilter=THREE.LinearFilter;normalMap.minFilter=THREE.LinearMipmapLinearFilter;normalMap.generateMipmaps=true;
    const brushedCanvas=document.createElement("canvas");brushedCanvas.width=size;brushedCanvas.height=size;
    const bc=brushedCanvas.getContext("2d");const gradient=bc.createLinearGradient(0,0,0,size);gradient.addColorStop(0,"#dfe5e5");gradient.addColorStop(.48,"#aebabc");gradient.addColorStop(1,"#dce3e3");bc.fillStyle=gradient;bc.fillRect(0,0,size,size);
    for(let i=0;i<850;i++){const y=random()*size;bc.strokeStyle="rgba(255,255,255,"+(.025+random()*.075)+")";bc.lineWidth=.35+random()*.65;bc.beginPath();bc.moveTo(0,y);bc.lineTo(size,y+(random()-.5)*1.5);bc.stroke();}
    const colorMap=new THREE.CanvasTexture(brushedCanvas);colorMap.colorSpace=THREE.SRGBColorSpace;colorMap.wrapS=colorMap.wrapT=THREE.RepeatWrapping;colorMap.repeat.set(3,2);colorMap.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return {colorMap,normalMap,roughMap};
  }
  const brushedMetalMaps=makeBrushedMetalMaps();
  const factoryStainlessMaterial=new THREE.MeshStandardMaterial({color:0xffffff,map:brushedMetalMaps.colorMap,normalMap:brushedMetalMaps.normalMap,roughnessMap:brushedMetalMaps.roughMap,metalness:.88,roughness:.28,normalScale:new THREE.Vector2(.34,.18)});
  const factoryRoofMaterial=new THREE.MeshStandardMaterial({color:0xd8e0e2,map:brushedMetalMaps.colorMap,normalMap:brushedMetalMaps.normalMap,roughnessMap:brushedMetalMaps.roughMap,metalness:.78,roughness:.38,normalScale:new THREE.Vector2(.2,.1)}),factoryUnderRoofMaterial=mat(0x8f9ca0,.48,.58);
  const factoryWallMaterial=mat(0xe2e8e8,.12,.82),factoryFrameMaterial=mat(0x9caeb3,.72,.34);
  const factoryBlueMaterial=mat(0x276a88,.38,.42),factoryGraphiteMaterial=mat(0x46545a,.46,.55);
  const factorySafetyMaterial=mat(0xf5c13a,.34,.46),factoryGlassMaterial=new THREE.MeshPhysicalMaterial({color:0xb6e2ec,metalness:.05,roughness:.18,transparent:true,opacity:.36,transmission:.3,side:THREE.DoubleSide,depthWrite:false});
  const factoryLampMaterial=mat(0xfff0cf,.03,.28,0xffd894);factoryLampMaterial.emissiveIntensity=.68;
  const factorySignCanvas=document.createElement("canvas");factorySignCanvas.width=1024;factorySignCanvas.height=256;
  const factorySignContext=factorySignCanvas.getContext("2d");factorySignContext.fillStyle="#f5f7f6";factorySignContext.fillRect(0,0,1024,256);
  factorySignContext.fillStyle="#1e333b";factorySignContext.font="700 72px Arial,sans-serif";factorySignContext.textAlign="center";factorySignContext.fillText("DORONIUM WORKS",512,118);
  factorySignContext.fillStyle="#35748a";factorySignContext.font="600 25px Arial,sans-serif";factorySignContext.fillText("ADVANCED MATERIALS  •  INDUSTRIAL PRODUCTION",512,170);
  factorySignContext.fillStyle="#edb83e";factorySignContext.fillRect(0,0,1024,16);factorySignContext.fillRect(0,240,1024,16);
  const factorySignTexture=new THREE.CanvasTexture(factorySignCanvas);factorySignTexture.colorSpace=THREE.SRGBColorSpace;
  const factorySignMaterial=new THREE.MeshBasicMaterial({map:factorySignTexture,side:THREE.DoubleSide});
  [factoryConcreteMaterial,factoryAsphaltMaterial,factoryStainlessMaterial,factoryRoofMaterial,factoryUnderRoofMaterial,factoryWallMaterial,factoryFrameMaterial,factoryBlueMaterial,factoryGraphiteMaterial,factorySafetyMaterial,factoryGlassMaterial,factoryLampMaterial,factorySignMaterial].forEach(m=>sharedMaterials.add(m));
  const waterMaterial=new THREE.MeshStandardMaterial({color:0x0b6382,transparent:true,opacity:.68,roughness:.2,metalness:.15});
  const waterBlockGeometry=new THREE.PlaneGeometry(31.5,31.5);waterBlockGeometry.rotateX(-Math.PI/2);
  const rippleGeometry=new THREE.PlaneGeometry(8,1.2);rippleGeometry.rotateX(-Math.PI/2);
  const rippleMaterial=new THREE.MeshBasicMaterial({color:0x6bd8e6,transparent:true,opacity:.48});
  const nodeHitGeometry=new THREE.BoxGeometry(1,1,1);
  const nodeHitMaterial=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,colorWrite:false,depthWrite:false,side:THREE.DoubleSide});
  const treeTrunkGeometry=new THREE.CylinderGeometry(1.5,3.2,30,8,2);
  const woodCrownLowerGeometry=treeLeafGeometry;
  const woodCrownMidGeometry=treeLeafGeometry;
  const woodCrownTopGeometry=treeLeafGeometry;
  const doriCrystalGeometry=crystalGeometry("doronium_normal");
  sharedMaterials.add(waterMaterial);sharedMaterials.add(rippleMaterial);sharedMaterials.add(nodeHitMaterial);
  sharedGeometry.add(waterBlockGeometry,rippleGeometry,nodeHitGeometry,treeTrunkGeometry,woodCrownLowerGeometry,woodCrownMidGeometry,woodCrownTopGeometry,doriCrystalGeometry);
  function disposeObject(root){root.traverse(child=>{if(child.geometry&&!sharedGeometry.has(child.geometry)&&!child.userData?.factorySharedAsset)child.geometry.dispose();if(child.material&&!child.userData?.factorySharedAsset){const list=Array.isArray(child.material)?child.material:[child.material];for(const material of list)if(!sharedMaterials.has(material))material.dispose();}});}
  function clear(group){for(const o of [...group.children]){group.remove(o);disposeObject(o);}}
  function syncBeltItemVisual(anim,b){
    if(!anim.itemGroup)return;
    const signature=b.item?String(b.item.id)+":"+Math.min(8,Math.max(1,Math.ceil(Number(b.item.qty)||1))):"";
    if(anim.itemSignature===signature)return;
    clear(anim.itemGroup);
    anim.itemSignature=signature;
    if(!b.item)return;
    const count=Math.min(8,Math.max(1,Math.ceil(Number(b.item.qty)||1)));
    for(let i=0;i<count;i++){
      const itemModel=createPremiumResourceItemModel(THREE,b.item.id,{highEndDevice,compact:true});
      itemModel.userData.itemIndex=i;
      itemModel.position.y=8.6;
      anim.itemGroup.add(itemModel);
    }
  }
  function syncOutputVisual(g,anim,b){
    const signature=b.output?.id||"";
    if(anim.outputSignature===signature)return;
    if(anim.outputMesh){g.remove(anim.outputMesh);disposeObject(anim.outputMesh);anim.outputMesh=null;}
    anim.outputSignature=signature;
    if(b.output){
      anim.outputMesh=createPremiumResourceItemModel(THREE,b.output.id,{highEndDevice});
      anim.outputMesh.position.set(11,24,10);
      anim.outputMesh.scale.setScalar(.78);
      anim.outputMesh.userData.baseScale=anim.outputMesh.scale.clone();
      g.add(anim.outputMesh);
    }
  }
  function cameraUpdate(){camera=mapCamera;const span=2350/zoom;mapCamera.left=-span*width/height/2;mapCamera.right=span*width/height/2;mapCamera.top=span/2;mapCamera.bottom=-span/2;mapCamera.updateProjectionMatrix();const distance=2600,horizontal=Math.cos(pitch)*distance;mapCamera.position.set(target.x+Math.sin(yaw)*horizontal,Math.sin(pitch)*distance,target.z+Math.cos(yaw)*horizontal);mapCamera.lookAt(target.x,0,target.z);}
  function updateGameCamera(state){
    const motion=state.playerMotion||{x:state.player.x,z:state.player.y,yaw:0,pitch:-.12,y:0};
    const px=motion.x*32,pz=motion.z*32,py=(state.player?.layer==="mine"?mineFloorY(state.player.mineLevel):surfaceY(state,Math.floor(motion.x+.5),Math.floor(motion.z+.5))+Math.max(0,Math.floor(Number(state.player?.floor)||0))*38)+(Number(motion.y)||0),yaw=Number(motion.yaw)||0,pitch=Number(motion.pitch??-.12);
    const fx=-Math.sin(yaw),fz=-Math.cos(yaw),underground=state.player?.layer==="mine";
    camera=gameCamera;
    const tierFar=Number(currentTierConfig.cameraFar)||1120;
    const targetFar=underground?Math.min(520,tierFar):activeViewMode==="first"?Math.min(980,tierFar):tierFar;
    if(gameCamera.far!==targetFar){gameCamera.far=targetFar;gameCamera.updateProjectionMatrix();}
    if(activeViewMode==="first"){
      gameCamera.position.set(px,22+py,pz);
      gameCamera.rotation.order="YXZ";gameCamera.rotation.set(pitch,yaw,0);
      smoothedThirdPersonDistance=null;lastCameraUpdateMs=0;cameraCollisionLayer="";
      cameraCollisionState={blocked:false,desiredDistance:0,actualDistance:0,hitDistance:null,source:"none"};
    }else{
      const desiredDistance=underground?66:112,cameraHeight=underground?21:66,lookHeight=underground?14:18;
      const anchor=new THREE.Vector3(px+fx*9,py+(underground?14:19),pz+fz*9);
      const desiredCamera=new THREE.Vector3(px-fx*desiredDistance,py+cameraHeight,pz-fz*desiredDistance);
      const rayVector=desiredCamera.clone().sub(anchor),rayLength=rayVector.length(),rayDirection=rayVector.clone().normalize();
      let obstructionDistance=rayLength,obstructionSource="none";
      cameraCollisionRaycaster.set(anchor,rayDirection);cameraCollisionRaycaster.near=5;cameraCollisionRaycaster.far=rayLength;
      const cameraBuildingCandidates=[],visitedCells=new Set();
      // Only inspect buildings intersecting the short camera ray, not every mesh
      // in a potentially enormous factory.
      for(let distance=14;distance<rayLength;distance+=12){
        const point=anchor.clone().addScaledVector(rayDirection,distance);
        const cellX=Math.floor(point.x/32+.5),cellZ=Math.floor(point.z/32+.5),key=cellX+","+cellZ,buildingKey=Math.max(0,Math.floor(Number(state.player?.floor)||0))+":"+key;
        if(visitedCells.has(key)||cellX<0||cellZ<0||cellX>=WORLD_W||cellZ>=WORLD_H)continue;
        visitedCells.add(key);
        const building=cameraCollisionBuildingByCell.get(buildingKey);
        if(building)cameraBuildingCandidates.push(building);
        if(!underground){
          const node=state.nodes?.[key];
          if(node&&Number(node.amount)>0&&!["water","grassPatch"].includes(node.type)&&point.y<surfaceY(state,cellX,cellZ)+48){
            obstructionDistance=Math.min(obstructionDistance,distance);obstructionSource="resource";
          }
        }
      }
      const meshRoots=underground?mineRoot.children:[...terrainChunks,...cameraBuildingCandidates];
      const meshHit=cameraCollisionRaycaster.intersectObjects(meshRoots,true).find(hit=>hit.distance>5&&hit.distance<rayLength-2);
      if(meshHit&&meshHit.distance<obstructionDistance){obstructionDistance=meshHit.distance;obstructionSource="geometry";}
      const blocked=obstructionDistance<rayLength-2,safeDistance=blocked?Math.max(8,obstructionDistance-9):rayLength;
      const now=performance.now(),layerKey=underground?"mine:"+String(state.player?.mineLevel||1):"surface";
      const delta=lastCameraUpdateMs?clamp((now-lastCameraUpdateMs)/1000,0,.12):1/60;
      if(!Number.isFinite(smoothedThirdPersonDistance)||cameraCollisionLayer!==layerKey)smoothedThirdPersonDistance=rayLength;
      // Pull in immediately to avoid clipping; ease back out when the path clears.
      if(safeDistance<smoothedThirdPersonDistance)smoothedThirdPersonDistance=safeDistance;
      else smoothedThirdPersonDistance+=(safeDistance-smoothedThirdPersonDistance)*(1-Math.exp(-delta*6));
      lastCameraUpdateMs=now;cameraCollisionLayer=layerKey;
      gameCamera.position.copy(anchor).addScaledVector(rayDirection,smoothedThirdPersonDistance);
      gameCamera.lookAt(px+fx*(underground?24:40),lookHeight+py,pz+fz*(underground?24:40));
      cameraCollisionState={blocked,desiredDistance:rayLength,actualDistance:smoothedThirdPersonDistance,hitDistance:blocked?obstructionDistance:null,source:blocked?obstructionSource:"none"};
    }
    gameCamera.updateMatrixWorld(true);
    if(playerModel)playerModel.visible=activeViewMode!=="first";firstPersonRig.visible=activeViewMode==="first";
  }
  let lockedWallHitMeshes=[],gateHitMesh=null,factoryGateLeaves=[],lastGateAnimationAt=0;
  function resolveTargetHits(hits,maxDistance=Infinity){
    for(const hit of hits){
      if(hit.distance>maxDistance)continue;
      const instanceTarget=hit.object.userData?.targets?.[hit.instanceId];
      if(instanceTarget)return {...instanceTarget,distance:hit.distance};
      if(hit.object===nodeHitMesh){
        const target=nodeHitMesh.userData.targets?.[hit.instanceId];
        if(target)return {...target.targetKind,...target.cell,distance:hit.distance};
        continue;
      }
      let root=hit.object;
      while(root&&root.parent!==nodeRoot&&root.parent!==machineRoot&&root.parent!==mineRoot&&root.parent!==worldRoot&&root.parent!==cargoRoot)root=root.parent;
      if(!root?.userData?.targetKind)continue;
      return {...root.userData.targetKind,...root.userData.cell,distance:hit.distance};
    }
    return null;
  }
  function pickTarget(maxDistance=190){
    raycaster.setFromCamera(new THREE.Vector2(0,0),camera);
    const roots=stateLayerForPicking==="mine"
      ?mineRoot.children
      :[...(nodeHitMesh&&nodeHitMesh.count?[nodeHitMesh]:[]),...nodeGroupsByKey.values(),...nodeDropGroups.values(),...machineRoot.children,...[...cargoRoot.children].filter(group=>!group.userData?.carried),...lockedWallHitMeshes,...(gateHitMesh?[gateHitMesh]:[])];
    return resolveTargetHits(raycaster.intersectObjects(roots,true),maxDistance);
  }
  function projectWorldPoint(worldX,worldY,worldZ){
    const rect=canvas.getBoundingClientRect();
    if(stateLayerForPicking==="mine"||!rect.width||!rect.height)return null;
    const x=Number(worldX),y=Number(worldY),z=Number(worldZ);
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return null;
    camera.updateMatrixWorld(true);
    const point=new THREE.Vector3(x,y,z).project(camera);
    if(!Number.isFinite(point.x)||!Number.isFinite(point.y)||!Number.isFinite(point.z)||point.z< -1||point.z>1)return null;
    if(point.x< -1.25||point.x>1.25||point.y< -1.25||point.y>1.25)return null;
    const screenX=(point.x+1)*.5*rect.width;
    const screenY=(1-point.y)*.5*rect.height;
    return {
      x:Math.max(12,Math.min(rect.width-12,screenX)),
      y:Math.max(88,Math.min(rect.height-20,screenY)),
      depth:point.z
    };
  }
  function pickTargetAt(clientX,clientY){
    if(stateLayerForPicking==="mine")return null;
    const r=canvas.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    pointer.x=((clientX-r.left)/r.width)*2-1;
    pointer.y=-((clientY-r.top)/r.height)*2+1;
    raycaster.setFromCamera(pointer,camera);
    const roots=[...lockedWallHitMeshes,...(gateHitMesh?[gateHitMesh]:[])];
    return resolveTargetHits(raycaster.intersectObjects(roots,false));
  }
  function resize(){const r=canvas.getBoundingClientRect();width=Math.max(1,r.width);height=Math.max(1,r.height);renderer.setSize(width,height,false);if(postComposer){postComposer.setPixelRatio(currentPixelRatio);postComposer.setSize(width,height);}gameCamera.aspect=width/height;gameCamera.updateProjectionMatrix();cameraUpdate();}
  let playerModel=null,playerRing=null;
  let smoothedThirdPersonDistance=null,lastCameraUpdateMs=0,cameraCollisionLayer="";
  let cameraCollisionState={blocked:false,desiredDistance:0,actualDistance:0,hitDistance:null,source:"none"};
  function surfaceY(state,x,z){if(state?.industrialWorldEnabled)return 0;const key=Math.floor(x+.5)+","+Math.floor(z+.5),v=state.flattened?.[key];return v&&typeof v==="object"&&Number.isFinite(v.height)?v.height:terrainHeightAt(x,z);}
  function buildTerrainChunk(state,x0,z0,chunkWidth,chunkHeight){
    const subdivisions=currentTierConfig.id==="high"?4:currentTierConfig.id==="balanced"?3:2,segmentsX=chunkWidth*subdivisions,segmentsZ=chunkHeight*subdivisions;
    const row=segmentsX+1,count=row*(segmentsZ+1);
    const positions=new Float32Array(count*3),colors=new Float32Array(count*3),indices=[];
    const color=new THREE.Color(),rockColor=new THREE.Color(0x788079),waterColor=new THREE.Color(0x315e67);
    for(let iz=0;iz<=segmentsZ;iz++){
      const z=z0-.5+iz/subdivisions;
      for(let ix=0;ix<=segmentsX;ix++){
        const x=x0-.5+ix/subdivisions,index=iz*row+ix;
        const y=surfaceY(state,x,z);
        positions[index*3]=x*32;positions[index*3+1]=y;positions[index*3+2]=z*32;
        const cellKey=Math.floor(x+.5)+","+Math.floor(z+.5),node=state.nodes?.[cellKey];
        color.setHex(biomeGroundColor(biomeAt(Math.round(x),Math.round(z))));
        if(node?.type==="water")color.lerp(waterColor,.78);
        else{
          const dx=terrainHeightAt(x+.3,z)-terrainHeightAt(x-.3,z);
          const dz=terrainHeightAt(x,z+.3)-terrainHeightAt(x,z-.3);
          const steepness=Math.hypot(dx,dz);
          if(steepness>8)color.lerp(rockColor,clamp((steepness-8)/26,0,.58));
          color.multiplyScalar(clamp(.96+Math.sin(x*1.63+z*.71)*.035+Math.cos(z*1.17-x*.49)*.025,.86,1.06));
        }
        colors[index*3]=color.r;colors[index*3+1]=color.g;colors[index*3+2]=color.b;
      }
    }
    for(let iz=0;iz<segmentsZ;iz++)for(let ix=0;ix<segmentsX;ix++){
      const a=iz*row+ix,b=a+1,d=a+row,e=d+1;
      indices.push(a,d,b,b,d,e);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
    geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
    geometry.userData={surfaceModel:"smoothed-heightfield",subdivisionsPerTile:subdivisions,terrainQuality:currentTierConfig.id};
    const mesh=new THREE.Mesh(geometry,terrainTileMaterial);
    mesh.userData={chunkX:x0,chunkZ:z0,chunkWidth,chunkHeight,surfaceModel:"smoothed-heightfield"};
    mesh.receiveShadow=true;mesh.castShadow=false;
    return mesh;
  }
  function buildMine(state){
    const level=clamp(Number(state.player?.mineLevel)||1,1,5),floorY=mineFloorY(level),geology=mineGeologyForLevel(level);
    const rock=mat(geology.rockColor,.12,.95),rail=mat(0x8b9aa0,.72,.42),lampMat=mat(geology.lampColor,.22,.24,geology.lampColor);
    const cells=[];for(let z=0;z<MINE_H;z++)for(let x=0;x<MINE_W;x++)if(mineTunnelAt(x,z))cells.push({x,z});
    const floorGeo=new THREE.BoxGeometry(31.7,3,31.7),floorMat=mat(geology.floorColor,.1,.92);
    const floors=new THREE.InstancedMesh(floorGeo,floorMat,cells.length),dummy=new THREE.Object3D();
    cells.forEach((p,i)=>{dummy.position.set(p.x*32,floorY-1.5,p.z*32);dummy.updateMatrix();floors.setMatrixAt(i,dummy.matrix);});
    floors.receiveShadow=true;mineRoot.add(floors);
    for(const p of cells){
      const x=p.x*32,z=p.z*32;
      if(!mineTunnelAt(p.x-1,p.z))makeBox(mineRoot,x-16,floorY+13,z,3,29,32,rock);
      if(!mineTunnelAt(p.x+1,p.z))makeBox(mineRoot,x+16,floorY+13,z,3,29,32,rock);
      if(!mineTunnelAt(p.x,p.z-1))makeBox(mineRoot,x,floorY+13,z-16,32,29,3,rock);
      if(!mineTunnelAt(p.x,p.z+1))makeBox(mineRoot,x,floorY+13,z+16,32,29,3,rock);
      if((p.x===8||p.x===14||p.x===20||p.x===26||p.x===32)&&p.z===12){
        for(const sx of [-13,13])makeBox(mineRoot,x+sx,floorY+13,z,2.8,26,3.4,rail);
        makeBox(mineRoot,x,floorY+26,z,29,3,3.4,rail);
      }
      if(highEndDevice&&p.x%6===0&&p.z===12){makeCyl(mineRoot,x+11,floorY+24,z,1.1,2,lampMat,8);const light=new THREE.PointLight(geology.lampColor,.55,112,2);light.position.set(x,floorY+23,z);mineRoot.add(light);}
    }
    for(const node of Object.values(state.mineDeposits||{})){
      if(node.level!==level||node.amount<=0)continue;
      const g=new THREE.Group();g.position.set(node.x*32,node.depthY,node.z*32);
      g.userData={cell:{x:node.x,z:node.z},targetKind:{kind:"resource",type:node.type,mine:true,level,depthY:node.depthY}};mineRoot.add(g);
      makeBox(g,0,-2,0,13,8,13,mat(0x1a2932,.08,.98));
      if(String(node.type).startsWith("doronium_"))makeCrystal(g,node.type,0,5,0,3.1);
      else{
        const color=palette[node.type]||0x81919d,ore=mat(color,.5,.3,color);
        for(let i=0;i<4;i++){const m=new THREE.Mesh(i%2?new THREE.OctahedronGeometry(2.7,0):new THREE.IcosahedronGeometry(2.8,0),ore);m.position.set((i%2?1:-1)*(3+i%3),4+(i%3)*1.8,(i<2?-1:1)*(2+i));m.rotation.set(i*.3,i*.6,i*.2);m.castShadow=true;g.add(m);}
      }
      if(highEndDevice){const glow=new THREE.PointLight(String(node.type).startsWith("doronium_")?0x55dcec:0x8ca8b5,.35,34,2);glow.position.y=8;g.add(glow);}
    }
    const addLift=(x,kind)=>{
      const g=new THREE.Group();g.position.set(x*32,floorY,12*32);g.userData={cell:{x,z:12},targetKind:{kind}};mineRoot.add(g);
      makeBox(g,0,4,0,19,8,19,mats.dark);makeCyl(g,0,14,0,5,20,mats.trim,10);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(10,.65,8,36),new THREE.MeshBasicMaterial({color:kind==="mineExit"?0x7ed9c3:0xf0c76c}));ring.rotation.x=Math.PI/2;ring.position.y=24;g.add(ring);
      const light=new THREE.PointLight(kind==="mineExit"?0x6ed6c1:0xf2bd65,1.15,76,2);light.position.y=23;g.add(light);
    };
    addLift(3,"mineExit");addLift(36,"mineDescend");
  }
  const nodeMatrixDummy=new THREE.Object3D();
  function nodeInstance(mesh,x,y,z,sx,sy,sz,rotationY=0,rotationX=0,rotationZ=0){
    if(!mesh)return -1;
    const index=mesh.count;
    nodeMatrixDummy.position.set(x,y,z);nodeMatrixDummy.rotation.set(rotationX,rotationY,rotationZ);nodeMatrixDummy.scale.set(sx,sy,sz);
    nodeMatrixDummy.updateMatrix();mesh.setMatrixAt(index,nodeMatrixDummy.matrix);mesh.count=index+1;
    return index;
  }
  function createNodeBatches(state){
    nodeBatchedKeys.clear();nodeBatchMeshes.length=0;
    const totals={wood:0,meatTree:0,water:0};
    for(const node of Object.values(state.nodes||{}))if(Object.prototype.hasOwnProperty.call(totals,node.type))totals[node.type]++;
    const add=(geometry,material,capacity)=>{
      if(!capacity)return null;
      const mesh=new THREE.InstancedMesh(geometry,material,Math.max(1,capacity));
      mesh.count=0;mesh.castShadow=false;mesh.receiveShadow=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      nodeRoot.add(mesh);nodeBatchMeshes.push(mesh);return mesh;
    };
    nodeBatches={
      woodTrunk:add(treeTrunkGeometry,mats.woodTrunk,totals.wood),
      woodBranches:add(treeBranchGeometry,mats.woodTrunk,totals.wood*4),
      woodCrown:add(woodCrownLowerGeometry,mats.woodLeaves,totals.wood),
      woodCrownMid:add(woodCrownMidGeometry,mat(0x286b48,.04,.94),totals.wood),
      woodCrownTop:add(woodCrownTopGeometry,mat(0x398452,.04,.94),totals.wood),
      meatTreeTrunk:add(treeTrunkGeometry,mats.doriTrunk,totals.meatTree),
      meatTreeCrownLower:add(treeLeafGeometry,mat(0x536f3d,.02,.95),totals.meatTree),
      meatTreeCrownMid:add(treeLeafGeometry,mat(0x385b39,.025,.95),totals.meatTree),
      meatTreeCrownTop:add(treeLeafGeometry,mat(0x6a8e4c,.02,.94),totals.meatTree),
      meatTreeFruit:add(doriCrystalGeometry,mat(0xb94f5b,.12,.38,0x64232d),totals.meatTree),
      water:add(waterBlockGeometry,waterMaterial,totals.water),
      ripples:add(rippleGeometry,rippleMaterial,totals.water*3)
    };
    nodeHitMesh=add(nodeHitGeometry,nodeHitMaterial,totals.wood+totals.meatTree+totals.water);
    if(nodeHitMesh)nodeHitMesh.userData.targets=[];
  }
  function commitNodeBatches(){
    for(const mesh of nodeBatchMeshes)if(mesh.count){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}
    if(nodeHitMesh&&nodeHitMesh.count){nodeHitMesh.instanceMatrix.needsUpdate=true;nodeHitMesh.computeBoundingSphere();}
  }
  function addSeenNodeModels(state){
    if(!nodeBatches)createNodeBatches(state);
    for(const [key,node] of Object.entries(state.nodes||{})){
      const existing=nodeGroupsByKey.get(key),visible=!!state.seen?.[key],alive=node.amount>0||node.type==="meatTree";
      if(!visible||!alive){
        if(existing){nodeRoot.remove(existing);clear(existing);nodeGroupsByKey.delete(key);}
        continue;
      }
      if(existing||nodeBatchedKeys.has(key))continue;
      const [x,z]=key.split(",").map(Number),worldX=x*32,worldZ=z*32,y=surfaceY(state,x,z);
      if(node.type==="wood"){
        nodeInstance(nodeBatches.woodTrunk,worldX,y+15,worldZ,1,1,1);
        nodeInstance(nodeBatches.woodBranches,worldX-5,y+17,worldZ,1.1,17,1.1,0,0,-.58);
        nodeInstance(nodeBatches.woodBranches,worldX+5,y+19,worldZ+1,1.1,16,1.1,0,0,.55);
        nodeInstance(nodeBatches.woodBranches,worldX,y+24,worldZ-5,1.05,15,1.05,0,.55,0);
        nodeInstance(nodeBatches.woodBranches,worldX+1,y+25,worldZ+5,1.05,14,1.05,0,-.55,0);
        nodeInstance(nodeBatches.woodCrown,worldX,y+30,worldZ,15,14.5,15);
        nodeInstance(nodeBatches.woodCrownMid,worldX+1.2,y+42,worldZ-.8,11.8,12.5,11.8);
        nodeInstance(nodeBatches.woodCrownTop,worldX-.6,y+53,worldZ+.7,8.2,10,8.2);
      }else if(node.type==="meatTree"){
        createPremiumMeatTreeModel(THREE,nodeRoot,worldX,y,worldZ,{highEndDevice});
      }else if(node.type==="water"){
        nodeInstance(nodeBatches.water,worldX,y+1,worldZ,1,1,1);
        for(let i=0;i<3;i++)nodeInstance(nodeBatches.ripples,worldX+(i-1)*7,y+1.8,worldZ+(i%2?4:-4),1,1,1);
      }else{
        const g=new THREE.Group();g.position.set(worldX,y,worldZ);
        g.userData={cell:{x,z},targetKind:node.type==="mineEntrance"?{kind:"mineEntrance"}:node.type==="wildDori"?{kind:"wildDori",x,z}:node.type==="salesShop"?{kind:"salesShop"}:node.type==="harbor"?{kind:"harbor"}:node.type==="factoryDoor"?{kind:"factoryDoor"}:{kind:"resource",type:node.type},wildDori:null};
        nodeRoot.add(g);nodeGroupsByKey.set(key,g);
        if(node.type==="salesShop"){
          const body=mat(0x29495d,.55,.36),roof=mat(0x162c3b,.68,.3),gold=mat(0xd4ad63,.68,.26),glass=mat(0x58b9cf,.35,.16,0x123d4c);
          makeBox(g,0,15,0,34,25,27,body);makeBox(g,0,29,0,39,4,32,roof);
          makeBox(g,0,22,14,20,12,1.4,glass);makeBox(g,0,35,0,31,3,3,gold);
          for(const x of [-12,12])makeBox(g,x,11,-15,3,22,3,gold);
          makeBox(g,0,42,-2,26,3,2,gold);
          // Separate roller-shutter loading bay, guide rails, safety canopy and dock bollards.
          makeBox(g,9,12.5,14.2,10.6,11.8,.85,roof);
          for(let y=7.5;y<=17.5;y+=1.35)makeBox(g,9,y,14.72,9.9,.16,.12,factoryStainlessMaterial,false);
          for(const x of [3.55,14.45])makeBox(g,x,12.5,14.7,.42,12.6,.42,gold);
          makeBox(g,9,19.2,17.4,13,.65,5.8,factorySafetyMaterial);
          makeBox(g,9,3.5,19,13,1.2,9,factoryConcreteMaterial,false);
          for(const x of [1,17])for(const z of [17,22]){
            makeCyl(g,x,2.3,z,.42,4.6,factorySafetyMaterial,12);
            makeCyl(g,x,4.55,z,.34,.28,factoryStainlessMaterial,12);
          }
          for(const x of [-11,0,11]){
            makeBox(g,x,31.8,-2,4,1.4,5,factoryGraphiteMaterial);
            makeBox(g,x,32.6,-2,3.5,.18,4.6,factoryStainlessMaterial,false);
          }
          makeBox(g,9,42,14.2,18,2.2,1.2,gold);
          if(highEndDevice){
            const lamp=new THREE.PointLight(0x68d9e9,.65,80,2);lamp.position.set(0,27,18);g.add(lamp);
            const dockLamp=new THREE.PointLight(0xffdfa1,.4,38,2);dockLamp.position.set(9,21,19);g.add(dockLamp);
          }
        }else if(node.type==="harbor"){
          const dock=mat(0x4c6571,.42,.7),containerA=mat(0x1f6680,.55,.38),containerB=mat(0x9b5d36,.62,.42),crane=mat(0xd0a75e,.68,.28);
          makeBox(g,0,2,0,54,4,42,dock);
          for(let row=0;row<2;row++)for(let col=0;col<3;col++){
            const cx=-17+col*17,cy=13+row*18,cz=-8+row*13,material=(row+col)%2?containerA:containerB;
            makeBox(g,cx,cy,cz,15,17,13,material);
            // Corrugated container ribs and reinforced corner castings.
            for(let rib=0;rib<8;rib++){
              const x=cx-6.2+rib*1.77;
              makeBox(g,x,cy,cz+6.62,.18,15.8,.12,factoryStainlessMaterial,false);
              makeBox(g,x,cy,cz-6.62,.18,15.8,.12,factoryStainlessMaterial,false);
            }
            for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){
              makeBox(g,cx+sx*7.05,cy+sy*8.05,cz+sz*6.58,.72,.72,.48,crane);
            }
            makeBox(g,cx,cy,cz+6.76,7,2,.15,factorySafetyMaterial,false);
            makeBox(g,cx+3.8,cy,cz+6.8,4.2,1.15,.16,factoryGraphiteMaterial,false);
          }
          makeBox(g,0,43,19,4,70,4,crane);makeBox(g,0,77,0,4,4,42,crane);makeBox(g,0,59,-16,2,34,2,crane);
          // Container-crane lattice, trolley, hoist cable and lifting spreader.
          for(const y of [19,34,49,64]){
            for(const side of [-1,1]){
              const brace=makeBox(g,side*1.45,y,19,.62,14,.62,factoryStainlessMaterial);brace.rotation.z=side*.18;
            }
            makeBox(g,0,y,19,3.8,.55,.55,factorySafetyMaterial,false);
          }
          makeBox(g,0,74,-13,9,2.4,7,factoryGraphiteMaterial);
          for(const x of [-3.5,3.5]){
            const wheel=makeCyl(g,x,75,-13,.72,1.8,crane,16);wheel.rotation.z=Math.PI/2;
          }
          makeCyl(g,0,56,-13,.12,34,factoryStainlessMaterial,10);
          makeBox(g,0,39,-13,17,1.5,4,crane);
          for(const x of [-7,7])makeCyl(g,x,37.6,-13,.18,1.5,factorySafetyMaterial,10);
          makeCyl(g,0,42,-16,1.2,32,crane,10);
          if(highEndDevice){const lamp=new THREE.PointLight(0x5cc8e3,.55,100,2);lamp.position.set(0,28,24);g.add(lamp);}
        }else if(node.type==="factoryDoor"){
          const frame=mat(0x8da8b5,.72,.26),door=mat(0x24465a,.6,.3),signal=mat(0x54c4d8,.35,.2,0x14556b);
          makeBox(g,-15,19,0,3,38,5,frame);makeBox(g,15,19,0,3,38,5,frame);makeBox(g,0,39,0,33,3,6,frame);
          makeBox(g,-7,18,0,12,34,2.5,door);makeBox(g,7,18,0,12,34,2.5,door);makeBox(g,0,42,-1,22,2,2,signal);
        }else if(node.type==="mineEntrance"){
          const stone=mat(0x53616a,.18,.9),glow=mat(0x3c9eaa,.3,.35,0x124f59);
          makeBox(g,-13,13,0,5,29,6,stone);makeBox(g,13,13,0,5,29,6,stone);makeBox(g,0,27,0,31,6,7,stone);
          makeBox(g,0,8,-1,19,19,1.5,mat(0x02070c,.02,.98));makeBox(g,0,30,0,25,1.1,8,glow,false);
          // Reinforced steel portal, tunnel ribs, rail sleepers and guarded approach.
          for(const z of [1,-7,-15]){
            for(const x of [-10.2,10.2])makeBox(g,x,14,z,.62,27,.72,factoryStainlessMaterial);
            makeBox(g,0,27,z,21,.62,.72,factoryStainlessMaterial);
            for(const x of [-10.2,10.2]){
              const foot=makeBox(g,x,1.8,z,1.8,1.1,1.4,factorySafetyMaterial);
              foot.rotation.z=x<0?-.08:.08;
            }
          }
          makeBox(g,-2.7,1.3,-10,.38,.22,22,factoryStainlessMaterial,false);
          makeBox(g,2.7,1.3,-10,.38,.22,22,factoryStainlessMaterial,false);
          for(let z=-19;z<=-1;z+=2.2)makeBox(g,0,1.0,z,7.2,.28,.48,factoryGraphiteMaterial,false);
          for(const x of [-14,14]){
            makeCyl(g,x,17,-3,.45,11,factorySafetyMaterial,12);
            makeBox(g,x,23,-3,2.1,.45,2.1,glow,false);
          }
          makeBox(g,0,34,0,27,1.2,1.4,factorySafetyMaterial,false);
          if(highEndDevice){
            const lamp=new THREE.PointLight(0x56d8da,1.1,88,2);lamp.position.set(0,20,-8);g.add(lamp);
            const innerLight=new THREE.PointLight(0x4ec2d6,.55,44,2);innerLight.position.set(0,10,-15);g.add(innerLight);
          }
        }else if(["birchTree","rubberTree","barkTree","frozenTree","fireTree"].includes(node.type)){
          const trunkColor=node.type==="birchTree"?0xd5d8cc:node.type==="frozenTree"?0x8295a3:node.type==="fireTree"?0x59352b:0x654633;
          const crownColor=node.type==="birchTree"?0x7cae86:node.type==="rubberTree"?0x326a4c:node.type==="barkTree"?0x355b3d:node.type==="frozenTree"?0xb4d9e4:0x9b4d2e;
          const trunk=mat(trunkColor,.18,.9),crown=new THREE.MeshStandardMaterial({color:crownColor,metalness:.02,roughness:.96,flatShading:true,emissive:node.type==="fireTree"?0x45200c:0x000000,emissiveIntensity:.22});
          makeCyl(g,0,15,0,2.8,30,trunk,8);
          makePolySphere(g,-5,27,0,node.type==="barkTree"?11:9,crown,1.05,1.05,.95);
          makePolySphere(g,5,31,1,node.type==="barkTree"?13:10,crown,.95,1.1,1.05);
          makePolySphere(g,0,39,-4,node.type==="barkTree"?10:8,crown,1,1.08,1);
          if(node.type==="fireTree"&&highEndDevice){const glow=new THREE.PointLight(0xff7138,.22,48,2);glow.position.y=30;g.add(glow);}
          if(node.type==="frozenTree"&&highEndDevice){const glow=new THREE.PointLight(0x76d7f5,.18,42,2);glow.position.y=30;g.add(glow);}
        }else if(node.type==="heatCrystalNode"||node.type==="coldCrystalNode"){
          const hot=node.type==="heatCrystalNode",color=hot?0xf0a04c:0x77d8f1;
          const crystal=mat(color,.18,.26,color);
          makeCyl(g,0,2,0,7,2,mats.dark,6);
          makeBox(g,-4,10,0,4,17,4,crystal);makeBox(g,4,8,1,4,13,4,crystal);
          if(highEndDevice){const glow=new THREE.PointLight(color,.52,50,2);glow.position.y=18;g.add(glow);}
        }else if(node.type==="grassPatch"){
          const grass=mat(0x4d9b62,.9,.1);
          makeSphere(g,0,5,0,5,grass);
        }else if(node.type==="oil"){
          const pool=mat(0x101b26,.12,.92),rim=mat(0x5a6d78,.4,.7);
          makeCyl(g,0,1,0,11,2,pool,16);makeCyl(g,0,2,0,12,1,rim,16);
          makeBox(g,0,13,0,3,22,3,mat(0x65727a,.5,.6));
          makeBox(g,0,25,0,17,2,3,rim);
          if(highEndDevice){const glow=new THREE.PointLight(0x557a9c,.25,38,2);glow.position.y=8;g.add(glow);}
        }else if(node.type==="wildDori"){
          // Preserve the established tan-and-white Pembroke corgi identity while
          // replacing the low-poly placeholder with a plush, articulated 3D model.
          const doriModel=createPremiumDoriModel(THREE,g,{scale:.22});
          g.userData.wildDori={tail:doriModel.tail,legs:doriModel.legs,head:doriModel.head,baseX:worldX,baseY:y,baseZ:worldZ,phase:Number(node.roamSeed)||0,hostile:!!node.hostile,stationary:!!node.producerId};
        }else if(node.type==="relaySite"||node.type==="coreSite"){
          makeCyl(g,0,2,0,9,4,mats.dark,8);makeCyl(g,0,12,0,2,18,mats.trim,8);makeSphere(g,0,24,0,node.type==="coreSite"?5:3,mats.crystal);
        }
      }
      if(node.type==="wood"||node.type==="meatTree"||node.type==="water"){
        const index=nodeInstance(nodeHitMesh,worldX,y+(node.type==="water"?4:23),worldZ,27,node.type==="water"?8:48,27);
        if(index>=0)nodeHitMesh.userData.targets[index]={cell:{x,z},targetKind:{kind:"resource",type:node.type}};
      }
      nodeBatchedKeys.add(key);
    }
    commitNodeBatches();
  }
  function disposeMeatDropGroup(group){
    if(!group)return;
    group.traverse(object=>{
      if(object.geometry)object.geometry.dispose();
      if(object.material){const materials=Array.isArray(object.material)?object.material:[object.material];for(const material of materials)material.dispose();}
    });
  }
  function syncMeatDropModels(state){
    const active=new Set();
    if(state?.player?.layer!=="mine"){
      for(const [treeKey,node] of Object.entries(state?.nodes||{})){
        if(node?.type!=="meatTree"||!state.seen?.[treeKey])continue;
        for(const drop of Array.isArray(node.meatDrops)?node.meatDrops:[]){
          if(!drop||typeof drop.id!=="string"||!drop.id)continue;
          active.add(drop.id);
          let group=nodeDropGroups.get(drop.id);
          if(group&&group.parent!==nodeRoot){nodeDropGroups.delete(drop.id);group=null;}
          const groundY=surfaceY(state,Number(drop.x)||0,Number(drop.z)||0);
          if(!group){
            group=new THREE.Group();
            group.userData={targetKind:{kind:"meatDrop",dropId:drop.id},dropID:drop.id,baseY:groundY+4.2,phase:(Number(drop.id.split(":").pop())||1)*1.71};
            const meatModel=createPremiumResourceItemModel(THREE,"doriMeat",{highEndDevice});
            meatModel.scale.setScalar(1.12);
            group.add(meatModel);
            const pickupCollider=new THREE.Mesh(new THREE.SphereGeometry(7.5,16,12),new THREE.MeshBasicMaterial({transparent:true,opacity:0,colorWrite:false,depthWrite:false}));
            pickupCollider.position.y=.3;group.add(pickupCollider);
            if(highEndDevice){
              const glow=new THREE.PointLight(0xe5a4a0,.22,34,2);glow.position.set(0,5,0);group.add(glow);
            }
            nodeRoot.add(group);nodeDropGroups.set(drop.id,group);
          }
          group.position.set((Number(drop.x)||0)*32,group.userData.baseY,(Number(drop.z)||0)*32);
        }
      }
    }
    for(const [id,group] of nodeDropGroups){
      if(active.has(id))continue;
      nodeRoot.remove(group);disposeMeatDropGroup(group);nodeDropGroups.delete(id);
    }
  }
  function createCargoLabelTexture(itemID){
    const key=String(itemID||"unknown");
    if(cargoLabelTextures.has(key))return cargoLabelTextures.get(key);
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=256;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#f4f1e8";ctx.fillRect(0,0,512,256);
    ctx.fillStyle="#17384d";ctx.fillRect(0,0,512,28);ctx.fillRect(0,228,512,28);
    ctx.strokeStyle="#c69b43";ctx.lineWidth=8;ctx.strokeRect(12,12,488,232);
    ctx.fillStyle="#17384d";ctx.font="700 38px Arial,sans-serif";ctx.textAlign="center";ctx.fillText("DORONIUM WORKS",256,92);
    ctx.fillStyle="#324c59";ctx.font="600 31px Arial,sans-serif";ctx.fillText(key.toUpperCase().slice(0,23),256,150);
    ctx.fillStyle="#607783";ctx.font="22px Arial,sans-serif";ctx.fillText("HANDLE WITH CARE",256,190);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    cargoLabelTextures.set(key,texture);return texture;
  }
  function createCargoCrateModel(body){
    const group=new THREE.Group();group.name="physical-cargo-"+body.id;
    const wood=mat(0x9a7048,.08,.82),woodLight=mat(0xc49763,.06,.78),darkBand=mat(0x344955,.68,.35),brass=mat(0xd7ad52,.72,.26);
    const sx=Math.max(4,Number(body.halfX)||11)*2,sy=Math.max(4,Number(body.halfY)||11)*2,sz=Math.max(4,Number(body.halfZ)||11)*2;
    makeBox(group,0,0,0,sx,sy,sz,wood);
    for(const x of [-1,1])for(const z of [-1,1])makeBox(group,x*(sx/2-1.5),0,z*(sz/2-1.5),2.4,sy+1.2,2.4,woodLight);
    for(const y of [-1,1])makeBox(group,0,y*(sy/2-1.3),0,sx+1.2,2.2,sz+1.2,darkBand);
    for(const x of [-1,1])for(const z of [-1,1])for(const y of [-1,1])makeBox(group,x*(sx/2-1.2),y*(sy/2-1.2),z*(sz/2-1.2),3,2.8,3,brass);
    const labelTexture=createCargoLabelTexture(body.itemID);
    const labelMaterial=new THREE.MeshBasicMaterial({map:labelTexture,side:THREE.DoubleSide});
    const label=new THREE.Mesh(new THREE.PlaneGeometry(sx*.68,sy*.53),labelMaterial);
    label.position.set(0,0,sz/2+1.25);group.add(label);
    group.userData={targetKind:{kind:"physicsCrate",bodyId:body.id},bodyID:body.id,carried:!!body.carried,itemID:body.itemID};
    return group;
  }
  function syncCargoCrateModels(state){
    const active=new Set();
    const bodies=Array.isArray(state?.physicsBodies)?state.physicsBodies:[];
    for(const body of bodies){
      if(!body||typeof body.id!=="string"||!body.itemID)continue;
      active.add(body.id);
      let group=cargoGroupsById.get(body.id);
      if(!group){group=createCargoCrateModel(body);cargoRoot.add(group);cargoGroupsById.set(body.id,group);}
      group.userData.carried=!!body.carried;
      if(group.userData.itemID!==body.itemID){
        cargoRoot.remove(group);disposeCargoCrateModel(group);cargoGroupsById.delete(body.id);
        group=createCargoCrateModel(body);cargoRoot.add(group);cargoGroupsById.set(body.id,group);
      }
      group.position.set(Number(body.x)||0,Number(body.y)||0,Number(body.z)||0);
      if(body.rotationQuat&&Number.isFinite(Number(body.rotationQuat.w)))group.quaternion.set(Number(body.rotationQuat.x)||0,Number(body.rotationQuat.y)||0,Number(body.rotationQuat.z)||0,Number(body.rotationQuat.w)||1);
      else group.rotation.set(0,Number(body.angleY)||0,0);
      group.visible=true;
    }
    for(const [id,group] of cargoGroupsById){
      if(active.has(id))continue;
      cargoRoot.remove(group);disposeCargoCrateModel(group);cargoGroupsById.delete(id);
    }
  }
  function disposeCargoCrateModel(group){
    group.traverse(object=>{
      if(object.geometry&&object.geometry!==boxGeo)object.geometry.dispose();
      if(object.material&&object.material!==mats.woodTrunk&&object.material!==mats.trim){
        const list=Array.isArray(object.material)?object.material:[object.material];
        for(const material of list){const texture=material.map;if(texture&&!Array.from(cargoLabelTextures.values()).includes(texture))texture.dispose();material.dispose();}
      }
    });
  }
  let factoryBuildEpoch=0;
  let factoryVisualAudit={profile:"daylight-industrial",roofFrameCount:0,processTankCount:0,pipeRunCount:0,roofLightCount:0,roofFanCount:0,concreteFloor:true,proceduralGLBCount:0,handcraftedGLBAssetFamilies:2,handcraftedGLBAssetInstances:2,glbAssetLoadedCount:0,glbAssetFailedCount:0,machineGlbLoadedInstances:0,machineGlbFailedInstances:0,machineGlbSkippedLowEnd:0,machineGlbFamilies:13,machineLodSwitchCount:0,postProcessingReady:false,bloomActive:false,environmentReflection:!!factoryEnvironmentMap,environmentHDR:factoryEnvironmentHDR,environmentPMREM:factoryEnvironmentPMREM,pluginGeneratedGLBCount:0,gateColumnClearance:true};
  let factoryVentFans=[],factoryVentBladeMesh=null;
  function buildFactoryCampus(ox,oz,plotTiles,tileMeters){
    factoryVisualAudit.glbAssetLoadedCount=0;factoryVisualAudit.glbAssetFailedCount=0;
    const west=(ox+plotTiles)*tileMeters,east=(ox+7*plotTiles)*tileMeters;
    const north=(oz+7*plotTiles+.55)*tileMeters,south=(oz+8*plotTiles-.45)*tileMeters;
    const width=east-west,depth=south-north,cx=(west+east)/2,cz=(north+south)/2;
    const gateX=INDUSTRIAL_GATE.centerX*tileMeters;
    const eaveY=108,ridgeY=132,halfDepth=depth/2+10;
    // Batch static hall components by material to keep the full campus under the WebGL draw-call budget.
    const campusBoxBatches=new Map(),campusBoxDummy=new THREE.Object3D();
    let batchedStructureGroups=0,batchedStructureParts=0;
    const queueCampusBox=(x,y,z,sx,sy,sz,material,quaternion=null)=>{
      let matrices=campusBoxBatches.get(material);
      if(!matrices){matrices=[];campusBoxBatches.set(material,matrices);}
      campusBoxDummy.position.set(x,y,z);campusBoxDummy.scale.set(sx,sy,sz);
      if(quaternion)campusBoxDummy.quaternion.copy(quaternion);else campusBoxDummy.quaternion.identity();
      campusBoxDummy.updateMatrix();matrices.push(campusBoxDummy.matrix.clone());
    };
    const flushCampusBoxBatches=()=>{
      for(const [material,matrices] of campusBoxBatches){
        if(!matrices.length)continue;
        const mesh=new THREE.InstancedMesh(boxGeo,material,matrices.length);
        mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
        matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));
        mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=false;mesh.receiveShadow=true;
        mesh.computeBoundingSphere();worldRoot.add(mesh);
        batchedStructureGroups++;batchedStructureParts+=matrices.length;
      }
    };
    factoryVentFans=[];factoryVentBladeMesh=null;
    const roofAngle=Math.atan2(ridgeY-eaveY,halfDepth),roofPanelDepth=Math.sqrt(halfDepth*halfDepth+(ridgeY-eaveY)**2);
    const beamBetween=(a,b,thickness,material)=>{
      const direction=new THREE.Vector3().subVectors(b,a),length=direction.length();
      const quaternion=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());
      queueCampusBox((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,thickness,length,thickness,material,quaternion);
    };
    const floorPad=makeBox(worldRoot,cx,.71,cz,width,.16,depth,factoryConcreteMaterial,false);
    floorPad.receiveShadow=true;
    // Painted logistics lanes: the main yellow route connects the gate, loading area and production aisle.
    const paintYellow=mat(0xeab735,.04,.86),paintWhite=mat(0xf4f6f2,.02,.92),paintBlue=mat(0x347c9b,.08,.85);
    const laneX=INDUSTRIAL_GATE.centerX*tileMeters;
    queueCampusBox(laneX,.86,cz,9,.16,depth-16,paintYellow);
    queueCampusBox(laneX-7,.83,cz,1.4,.1,depth-20,paintWhite);
    queueCampusBox(laneX+7,.83,cz,1.4,.1,depth-20,paintWhite);
    for(let x=west+26;x<east-8;x+=plotTiles*tileMeters){
      queueCampusBox(x,.85,north+20,1.2,.12,depth-40,paintWhite);
    }
    // Loading apron, wheel-stop blocks and a marked receiving bay near the front opening.
    queueCampusBox(cx,.85,south-17,width*.42,.12,10,paintBlue);
    for(let i=0;i<10;i++){
      const x=cx-width*.2+i*(width*.4/9);
      queueCampusBox(x,.9,south-31,2.5,.18,14,paintYellow);
    }
    for(let side of [-1,1])for(let x=west+52;x<east-30;x+=256){
      const bollard=makeCyl(worldRoot,x,.1,south-7,1.4,15,factorySafetyMaterial,12);
      const cap=makeCyl(worldRoot,x,8,south-7,1.5,1.4,factoryGraphiteMaterial,12);
      bollard.castShadow=true;cap.castShadow=true;
    }
    // A wide, open-sided steel portal hall. The open bays preserve all supplier and player routes.
    const columnPositions=[];
    for(let i=0;i<=6;i++){
      const x=west+20+((width-40)/6)*i;
      // Keep the central loading gate completely clear of vertical portal columns.
      if(Math.abs(x-gateX)>112)columnPositions.push(x);
    }
    columnPositions.push(gateX-150,gateX+150);
    columnPositions.sort((a,b)=>a-b);
    const gateColumnClearance=columnPositions.every(x=>Math.abs(x-gateX)>=150);
    const frontZ=south-9,backZ=north+9,roofFrames=[];
    for(const x of columnPositions){
      for(const z of [frontZ,backZ]){
        queueCampusBox(x,eaveY/2,z,5.4,eaveY,5.4,factoryFrameMaterial);
        queueCampusBox(x,2.2,z,15,3.2,15,factoryGraphiteMaterial);
        queueCampusBox(x,5.1,z,11,3.1,11,factorySafetyMaterial);
        queueCampusBox(x,eaveY-9,z,8,2.2,8,factorySafetyMaterial);
      }
      const left={x,y:eaveY,z:frontZ},right={x,y:eaveY,z:backZ},ridge={x,y:ridgeY,z:cz},bottom={x,y:91,z:cz};
      beamBetween(left,ridge,2.8,factoryFrameMaterial);
      beamBetween(ridge,right,2.8,factoryFrameMaterial);
      beamBetween(left,bottom,2.1,factoryUnderRoofMaterial);
      beamBetween(bottom,right,2.1,factoryUnderRoofMaterial);
      beamBetween({x,y:91,z:frontZ},{x,y:eaveY,z:frontZ},1.8,factoryFrameMaterial);
      beamBetween({x,y:91,z:backZ},{x,y:eaveY,z:backZ},1.8,factoryFrameMaterial);
      beamBetween({x,y:91,z:frontZ},{x,y:ridgeY,z:cz},1.3,factoryUnderRoofMaterial);
      beamBetween({x,y:91,z:backZ},{x,y:ridgeY,z:cz},1.3,factoryUnderRoofMaterial);
      roofFrames.push(x);
    }
    // Continuous eave girders, ridge beam and a bright standing-seam insulated roof.
    for(const z of [frontZ,backZ])queueCampusBox(cx,eaveY,z,width+28,5.4,5.4,factoryFrameMaterial);
    queueCampusBox(cx,ridgeY,cz,width+28,5,6,factoryFrameMaterial);
    const northRoof=makeBox(worldRoot,cx,(eaveY+ridgeY)/2,cz-depth/4,width+32,3.6,roofPanelDepth,factoryRoofMaterial,false);
    const southRoof=makeBox(worldRoot,cx,(eaveY+ridgeY)/2,cz+depth/4,width+32,3.6,roofPanelDepth,factoryRoofMaterial,false);
    northRoof.rotation.x=-roofAngle;southRoof.rotation.x=roofAngle;
    for(let i=0;i<8;i++){
      const z=north+(i+.55)*(depth/8);
      const y= i<4 ? eaveY+((z-north)/depth)*(ridgeY-eaveY) : ridgeY-((z-cz)/depth)*(ridgeY-eaveY);
      queueCampusBox(cx,y+1.8,z,width+30,.9,1.5,factoryUnderRoofMaterial);
    }
    // Translucent skylight ribbons give the production floor soft daylight.
    for(const offset of [-.22,.22]){
      queueCampusBox(cx,ridgeY-4,cz+depth*offset,width-16,1.7,15,factoryGlassMaterial);
    }
    // Five rooftop exhaust modules. Repeated housings and all rotor blades use instancing.
    const ventCount=20;
    const ventHousingGeometry=new THREE.CylinderGeometry(.5,.5,1,18);
    const ventHousingMesh=new THREE.InstancedMesh(ventHousingGeometry,factoryFrameMaterial,ventCount);
    const ventCapGeometry=new THREE.CylinderGeometry(.5,.5,1,16);
    const ventCapMesh=new THREE.InstancedMesh(ventCapGeometry,factorySafetyMaterial,ventCount);
    const bladeGeometry=new THREE.BoxGeometry(3.8,.42,1.05);
    factoryVentBladeMesh=new THREE.InstancedMesh(bladeGeometry,factoryFrameMaterial,ventCount*5);
    ventHousingMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    ventCapMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    factoryVentBladeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const ventDummy=new THREE.Object3D();
    for(let i=1;i<=5;i++){
      const x=west+width*i/6;
      queueCampusBox(x,ridgeY+3,cz,28,7,24,factoryWallMaterial);
      queueCampusBox(x,ridgeY+7,cz,23,2,19,factoryGraphiteMaterial);
      for(let fan=0;fan<4;fan++){
        const px=x-9+(fan%2)*18,pz=cz-7+Math.floor(fan/2)*14;
        ventDummy.position.set(px,ridgeY+8,pz);ventDummy.rotation.set(0,0,0);ventDummy.scale.set(8.4,2.4,8.4);ventDummy.updateMatrix();ventHousingMesh.setMatrixAt(factoryVentFans.length,ventDummy.matrix);
        ventDummy.position.set(px,ridgeY+9.5,pz);ventDummy.scale.set(6.6,.8,6.6);ventDummy.updateMatrix();ventCapMesh.setMatrixAt(factoryVentFans.length,ventDummy.matrix);
        factoryVentFans.push({x:px,y:ridgeY+10.1,z:pz});
      }
    }
    for(let fanIndex=0;fanIndex<factoryVentFans.length;fanIndex++){
      const fan=factoryVentFans[fanIndex];
      for(let blade=0;blade<5;blade++){
        const angle=blade*Math.PI*2/5;
        ventDummy.position.set(fan.x+Math.cos(angle)*1.55,fan.y,fan.z+Math.sin(angle)*1.55);
        ventDummy.rotation.set(0,-angle+.38,0);ventDummy.scale.set(1,1,1);ventDummy.updateMatrix();
        factoryVentBladeMesh.setMatrixAt(fanIndex*5+blade,ventDummy.matrix);
      }
    }
    ventHousingMesh.instanceMatrix.needsUpdate=true;ventCapMesh.instanceMatrix.needsUpdate=true;factoryVentBladeMesh.instanceMatrix.needsUpdate=true;
    worldRoot.add(ventHousingMesh,ventCapMesh,factoryVentBladeMesh);
    const lightRows=[north+depth*.27,cz,south-depth*.27];
    let roofLightCount=0;
    const roofLightTotal=10*lightRows.length;
    const roofLightHousingMesh=new THREE.InstancedMesh(boxGeo,factoryGraphiteMaterial,roofLightTotal);
    const roofLightDiffuserMesh=new THREE.InstancedMesh(boxGeo,factoryLampMaterial,roofLightTotal);
    roofLightHousingMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    roofLightDiffuserMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const roofLightDummy=new THREE.Object3D();
    for(let i=1;i<=10;i++){
      const x=west+width*i/11;
      for(let row=0;row<lightRows.length;row++){
        const z=lightRows[row],index=roofLightCount++;
        roofLightDummy.position.set(x,102,z);roofLightDummy.rotation.set(0,0,0);roofLightDummy.scale.set(13,2,4);roofLightDummy.updateMatrix();roofLightHousingMesh.setMatrixAt(index,roofLightDummy.matrix);
        roofLightDummy.position.set(x,100.5,z);roofLightDummy.scale.set(11,.9,3.1);roofLightDummy.updateMatrix();roofLightDiffuserMesh.setMatrixAt(index,roofLightDummy.matrix);
        // Five local fill lights are sufficient; the other luminaires use emissive diffusers.
        if(highEndDevice&&row===1&&i%2===0){const light=new THREE.PointLight(0xffe5b8,.28,108,2);light.position.set(x,97,z);worldRoot.add(light);}
      }
    }
    roofLightHousingMesh.instanceMatrix.needsUpdate=true;roofLightDiffuserMesh.instanceMatrix.needsUpdate=true;
    worldRoot.add(roofLightHousingMesh,roofLightDiffuserMesh);
    // Pipe bridge and utility rack along the north service edge.
    const rackZ=north+12,rackXs=[];
    for(let x=west+22;x<=east-20;x+=128){
      rackXs.push(x);
      for(const z of [rackZ-8,rackZ+8]){
        queueCampusBox(x,22,z,3,44,3,factoryFrameMaterial);
        queueCampusBox(x,43,z,12,2.4,12,factoryGraphiteMaterial);
      }
    }
    const pipeColors=[0x2586b0,0xe5b332,0x6e8f7c,0xc56a45];
    for(let row=0;row<4;row++){
      const y=31+row*4.3,material=mat(pipeColors[row],.64,.32);
      const pipeMesh=makeCyl(worldRoot,cx,y,rackZ,1.15,width-40,material,14);pipeMesh.rotation.z=Math.PI/2;
      for(const x of rackXs)makeCyl(worldRoot,x,y,rackZ,2.1,1.2,factoryGraphiteMaterial,10);
    }
    // Two real-world style process tanks with stiffeners, gauge faces, ladders and pipe connections.
    const tankPositions=[[west+width*.70,north+depth*.24],[west+width*.80,north+depth*.24]];
    for(let index=0;index<tankPositions.length;index++){
      const [x,z]=tankPositions[index],tank=new THREE.Group();tank.position.set(x,0,z);worldRoot.add(tank);
      makeCyl(tank,0,30,0,13,55,factoryStainlessMaterial,36);
      makeCyl(tank,0,3,0,13.4,3.4,factoryGraphiteMaterial,36);
      makeCyl(tank,0,58,0,13.4,2,factoryStainlessMaterial,36);
      const dome=new THREE.Mesh(new THREE.SphereGeometry(13,32,16,0,Math.PI*2,0,Math.PI/2),factoryStainlessMaterial);
      dome.position.y=58.6;dome.castShadow=true;dome.receiveShadow=true;tank.add(dome);
      for(const y of [12,28,44]){const band=new THREE.Mesh(new THREE.TorusGeometry(12.9,.55,8,36),factoryFrameMaterial);band.rotation.x=Math.PI/2;band.position.y=y;tank.add(band);}
      for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
        const lx=Math.cos(a)*9.5,lz=Math.sin(a)*9.5;
        makeBox(tank,lx,14,lz,2.2,25,2.2,factoryGraphiteMaterial,false);
      }
      // External ladder and elevated handrail.
      makeBox(tank,-12,27,4.2,1.3,48,1.3,factorySafetyMaterial,false);
      makeBox(tank,-8.8,27,4.2,1.1,48,1.1,factoryFrameMaterial,false);
      for(let rung=5;rung<54;rung+=5)makeBox(tank,-10.4,rung,4.2,5.4,1,1.1,factoryFrameMaterial,false);
      makeBox(tank,0,69,0,23,2.2,23,factorySafetyMaterial,false);
      makeCyl(tank,0,74,0,2.1,8,factoryFrameMaterial,12);
      // Sight glass, analog pressure gauge and sanitary nozzles.
      makeBox(tank,10,31,9.8,2.4,19,1.5,factoryBlueMaterial,false);
      makeCyl(tank,11,43,9.9,3.6,1.5,factoryGraphiteMaterial,20);
      makeSphere(tank,11,43,10.8,2.6,factoryGlassMaterial);
      const inlet=makeCyl(tank,15,18,0,2.2,14,factorySafetyMaterial,12);inlet.rotation.z=Math.PI/2;
      const outlet=makeCyl(tank,-15,11,0,2.5,15,factoryBlueMaterial,12);outlet.rotation.z=Math.PI/2;
      makeBox(tank,0,7,0,32,2,32,factoryFrameMaterial,false);
      if(highEndDevice){const lamp=new THREE.PointLight(0xd5f2ff,.16,58,2);lamp.position.set(0,54,0);tank.add(lamp);}
    }
    // Full-size imported GLB equipment is loaded independently; the detailed native
    // Three.js versions remain visible until each corresponding model is ready.
    const assetEpoch=factoryBuildEpoch;
    // The vertical stainless tanks retain their detailed native geometry; only
    // the enclosed production cell and packaging conveyor use imported GLB families.
    const productionX=west+width*.26,packagingX=west+width*.74,equipmentZ=north+depth*.66;
    const productionFallback=new THREE.Group();productionFallback.position.set(productionX,0,equipmentZ);worldRoot.add(productionFallback);
    makeBox(productionFallback,0,3,0,27,6,19,factoryGraphiteMaterial,false);
    makeBox(productionFallback,0,12,0,23,12,17,factoryWallMaterial,false);
    makeBox(productionFallback,0,12,9,13,7,1.2,factoryGlassMaterial,false);
    makeBox(productionFallback,-11,9,0,2,18,18,factorySafetyMaterial,false);
    makeBox(productionFallback,11,9,0,2,18,18,factorySafetyMaterial,false);
    const packagingFallback=new THREE.Group();packagingFallback.position.set(packagingX,0,equipmentZ);worldRoot.add(packagingFallback);
    makeBox(packagingFallback,0,2,0,35,4,12,factoryGraphiteMaterial,false);
    makeBox(packagingFallback,0,4,0,34,1,9,mat(0x252d31,.08,.86),false);
    for(const z of [-7,7])makeBox(packagingFallback,0,8,z,35,2,1.1,factorySafetyMaterial,false);
    makeBox(packagingFallback,-10,10,0,11,10,12,factoryWallMaterial,false);
    makeBox(packagingFallback,9,8,0,8,7,8,factoryBlueMaterial,false);
    attachIndustrialGLB("production",productionX,equipmentZ,1.85,productionFallback,assetEpoch);
    attachIndustrialGLB("packaging",packagingX,equipmentZ,1.8,packagingFallback,assetEpoch);
    // A compact pump skid at the end of the pipe rack.
    const pumpX=east-36,pumpZ=north+depth*.5;
    const pump=new THREE.Group();pump.position.set(pumpX,0,pumpZ);worldRoot.add(pump);
    makeBox(pump,0,3,0,40,5,28,factoryGraphiteMaterial,false);
    makeBox(pump,-8,13,0,16,17,17,factoryBlueMaterial);
    makeCyl(pump,3,13,0,7.5,16,factoryWallMaterial,20);
    makeCyl(pump,3,22,0,5,2.2,factorySafetyMaterial,16);
    const pumpWheel=new THREE.Mesh(new THREE.TorusGeometry(7,1,8,28),factoryFrameMaterial);pumpWheel.rotation.x=Math.PI/2;pumpWheel.position.set(3,13,0);pump.add(pumpWheel);
    makeCyl(pump,16,11,0,2.2,11,factorySafetyMaterial,12).rotation.z=Math.PI/2;
    makeCyl(pump,-17,11,0,2.2,11,factoryBlueMaterial,12).rotation.z=Math.PI/2;
    for(const x of [-16,16])for(const z of [-10,10])makeCyl(pump,x,5,z,2.2,4,factoryFrameMaterial,10);
    // Clean modern wayfinding and industrial signage at the open front of the hall.
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(172,43),factorySignMaterial);
    sign.position.set(cx,82,frontZ+3);sign.rotation.y=Math.PI;sign.castShadow=false;worldRoot.add(sign);
    // Low wall panels and clerestory glazing form a real warehouse silhouette without blocking entry.
    for(const x of [west+width*.16,west+width*.5,west+width*.84]){
      queueCampusBox(x,48,backZ-3,Math.min(150,width*.12),72,5,factoryWallMaterial);
      for(const y of [40,58,76])queueCampusBox(x,y,backZ+.2,Math.min(132,width*.105),7,1.1,factoryGlassMaterial);
    }
    flushCampusBoxBatches();
    factoryVisualAudit={profile:"daylight-industrial",roofFrameCount:roofFrames.length,processTankCount:tankPositions.length,pipeRunCount:4,roofLightCount,roofFanCount:factoryVentFans.length,gateColumnClearance,batchedStructureGroups,batchedStructureParts,concreteFloor:true,proceduralGLBCount:0,handcraftedGLBAssetFamilies:2,handcraftedGLBAssetInstances:2,glbAssetLoadedCount:factoryVisualAudit.glbAssetLoadedCount||0,glbAssetFailedCount:factoryVisualAudit.glbAssetFailedCount||0,machineGlbLoadedInstances:factoryVisualAudit.machineGlbLoadedInstances||0,machineGlbFailedInstances:factoryVisualAudit.machineGlbFailedInstances||0,machineGlbSkippedLowEnd:factoryVisualAudit.machineGlbSkippedLowEnd||0,machineGlbFamilies:13,postProcessingReady:postProcessingReady,bloomActive:bloomActive,environmentHDR:factoryEnvironmentHDR,environmentPMREM:factoryEnvironmentPMREM,environmentReflection:!!factoryEnvironmentMap,pluginGeneratedGLBCount:0,roofPanel:"light-galvanized-gable",industrialMaterials:true,pbrMetalTextures:true,lighting:"daylight",safetyMarkings:true,skylights:2,ventilatorCount:5};
  }

  function attachIndustrialGLB(family,x,z,scale,fallbackGroup,epoch){
    const holder=new THREE.Group();
    holder.name="doronium-glb-instance-"+family;
    holder.position.set(x,0,z);
    holder.scale.setScalar(scale);
    holder.visible=false;
    worldRoot.add(holder);
    loadIndustrialGLBPrototype(family).then(prototype=>{
      if(epoch!==factoryBuildEpoch||holder.parent!==worldRoot)return;
      const instance=prototype.clone(true);
      // worldRoot rebuilds dispose scene-owned resources. Give every GLB
      // placement independent geometry/material resources so the cached
      // immutable prototype remains safe for later scene rebuilds.
      instance.traverse(object=>{
        if(!object.isMesh)return;
        object.geometry=object.geometry.clone();
        object.material=Array.isArray(object.material)
          ?object.material.map(material=>material.clone())
          :object.material.clone();
      });
      instance.visible=true;
      holder.add(instance);
      holder.visible=true;
      if(fallbackGroup)fallbackGroup.visible=false;
      factoryVisualAudit.glbAssetLoadedCount=(factoryVisualAudit.glbAssetLoadedCount||0)+1;
    }).catch(error=>{
      if(epoch!==factoryBuildEpoch||holder.parent!==worldRoot)return;
      holder.visible=false;
      if(fallbackGroup)fallbackGroup.visible=true;
      factoryVisualAudit.glbAssetFailedCount=(factoryVisualAudit.glbAssetFailedCount||0)+1;
      console.warn("Doronium industrial GLB family fallback:",family,error);
    });
  }


  function buildOutdoorSupplierYard(ox,oz,plotTiles,tileMeters){
    const sites=INDUSTRIAL_OUTDOOR_SITES,estateTiles=INDUSTRIAL_ESTATE_TILE_SIZE;
    const minX=ox+INDUSTRIAL_OUTDOOR_YARD.minXOffset;
    const maxX=ox+estateTiles+INDUSTRIAL_OUTDOOR_YARD.maxXOffset;
    const minZ=oz+estateTiles+.5,maxZ=oz+estateTiles+INDUSTRIAL_OUTDOOR_YARD.depth+.5;
    const left=minX*tileMeters,right=maxX*tileMeters,north=minZ*tileMeters,south=maxZ*tileMeters;
    const centerX=(left+right)/2,centerZ=(north+south)/2;
    const asphalt=factoryAsphaltMaterial,walkway=factoryConcreteMaterial;
    const yellow=mat(0xe4b83c,.16,.68),white=mat(0xe8efeb,.08,.78);
    const garden=mat(0x86a77b,.02,.98),gardenEdge=mat(0x516d58,.08,.94);
    const concrete=factoryConcreteMaterial,dockDeck=mat(0x806f52,.22,.82);
    const signFrame=mat(0x213c4e,.72,.34),signPost=mat(0x536a73,.68,.4);

    // A paved external service apron runs beyond the south perimeter wall.
    makeBox(worldRoot,centerX,-.24,centerZ,right-left,.48,south-north,asphalt,false);
    // A wide pedestrian aisle and feeder paths make each outside point reachable.
    const doriX=sites.dori.x*tileMeters,harborX=sites.harbor.x*tileMeters;
    const approachZ=(sites.dori.z-3.1)*tileMeters;
    makeBox(worldRoot,(doriX+harborX)/2,.08,approachZ,harborX-doriX+160,.16,8,walkway,false);
    makeBox(worldRoot,(doriX+harborX)/2,.18,approachZ,(harborX-doriX+160)*.72,.08,.8,yellow,false);
    for(const site of Object.values(sites)){
      const x=site.x*tileMeters,z=site.z*tileMeters;
      makeBox(worldRoot,x,.06,z-42,6,.12,92,walkway,false);
      makeBox(worldRoot,x,.14,z-40,1.2,.08,70,white,false);
    }

    // Dori and the meat tree have distinct landscaped outdoor plots.
    for(const site of [sites.dori,sites.meatTree]){
      const x=site.x*tileMeters,z=site.z*tileMeters;
      makeBox(worldRoot,x,.045,z,206,.09,198,garden,false);
      for(const sx of [-105,105])for(const sz of [-96,96])makeCyl(worldRoot,x+sx,1.2,z+sz,1.8,2.4,gardenEdge,8);
      makeBox(worldRoot,x,.13,z-98,190,.08,2.4,gardenEdge,false);
      makeBox(worldRoot,x,.13,z+98,190,.08,2.4,gardenEdge,false);
    }
    // The shop, mine entrance and harbor each have a separate concrete work pad.
    for(const site of [sites.salesShop,sites.mineEntrance,sites.harbor]){
      const x=site.x*tileMeters,z=site.z*tileMeters;
      makeBox(worldRoot,x,.06,z,150,.12,150,concrete,false);
      for(const side of [-1,1])makeBox(worldRoot,x+side*69,.17,z,2.2,.08,132,yellow,false);
    }

    // The harbor is an outdoor waterfront with a short pier and shallow basin.
    const harborXWorld=sites.harbor.x*tileMeters,harborZWorld=sites.harbor.z*tileMeters;
    const waterMaterial=new THREE.MeshStandardMaterial({color:0x3d9fb5,metalness:.08,roughness:.24,transparent:true,opacity:.88});
    const water=new THREE.Mesh(new THREE.PlaneGeometry(190,156),waterMaterial);
    water.rotation.x=-Math.PI/2;water.position.set(harborXWorld+112,.035,harborZWorld+28);worldRoot.add(water);
    makeBox(worldRoot,harborXWorld+70,.18,harborZWorld+25,112,.36,13,dockDeck,false);
    for(const dx of [-44,44])makeCyl(worldRoot,harborXWorld+70+dx,2,harborZWorld+25,2.4,4,signPost,10);

    const addSign=(site,title,subtitle,accent)=>{
      const x=site.x*tileMeters,z=site.z*tileMeters,canvas=document.createElement("canvas");
      canvas.width=512;canvas.height=224;
      const ctx=canvas.getContext("2d");if(!ctx)return;
      ctx.fillStyle="#10283a";ctx.fillRect(0,0,512,224);
      ctx.strokeStyle="#d8b45d";ctx.lineWidth=9;ctx.strokeRect(10,10,492,204);
      ctx.fillStyle="#8da8b8";ctx.fillRect(24,24,464,12);
      ctx.fillStyle=accent;ctx.fillRect(24,38,8,142);
      ctx.fillStyle="#eaf1f1";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.font='700 50px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';ctx.fillText(title,268,94,420);
      ctx.fillStyle="#b8cbd2";ctx.font='600 23px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';ctx.fillText(subtitle,268,158,420);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
      const board=new THREE.Mesh(new THREE.PlaneGeometry(78,34),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
      board.position.set(x,38,z-54);board.rotation.y=Math.PI;board.renderOrder=3;worldRoot.add(board);
      for(const dx of [-34,34])makeCyl(worldRoot,x+dx,18,z-54,1.4,36,signPost,8);
      makeBox(worldRoot,x,20,z-54,76,2.2,2.8,signFrame,false);
    };
    addSign(sites.dori,"돌이 원료 구역","DORI FUR · 털 채집","#79d7a6");
    addSign(sites.meatTree,"돌이고기 재배 구역","BIO MATERIAL · 자동 생성","#a8d879");
    addSign(sites.salesShop,"산업 판매소","MARKET · 자원 및 제품 판매","#e5c36b");
    addSign(sites.mineEntrance,"광산 입구","MINE · 지하 광맥 채굴","#d6b46b");
    addSign(sites.harbor,"항구 출하장","HARBOR · 포장 도로늄 출하","#67c9dd");

    // Subtle yard lamps guide the approach without expensive animated geometry.
    for(const site of Object.values(sites)){
      const x=site.x*tileMeters,z=site.z*tileMeters;
      for(const side of [-1,1]){
        const lampX=x+side*74,lampZ=z-74;
        makeCyl(worldRoot,lampX,12,lampZ,1.5,24,signPost,8);
        makeBox(worldRoot,lampX,25,lampZ,8,2,8,yellow,false);
        if(highEndDevice){const light=new THREE.PointLight(0xffe8b6,.26,72,2);light.position.set(lampX,25,lampZ);worldRoot.add(light);}
      }
    }
  }

  function buildIndustrialEstate(state){
    const ox=Number(state.industrial?.origin?.x??INDUSTRIAL_ORIGIN.x),oz=Number(state.industrial?.origin?.z??INDUSTRIAL_ORIGIN.z);
    const size=INDUSTRIAL_GRID_SIZE,plotTiles=INDUSTRIAL_PLOT_TILE_SIZE,tileMeters=INDUSTRIAL_TILE_METERS;
    const estateTiles=size*plotTiles,estateMeters=estateTiles*tileMeters;
    const centerX=(ox+(estateTiles-1)/2)*tileMeters,centerZ=(oz+(estateTiles-1)/2)*tileMeters;
    const floorCount=Math.max(1,Math.floor(Number(state.industrial?.unlockedFloors)||1)),floorHeight=38;
    const owned=new Set(state.industrial?.ownedPlots||[]);
    lockedWallHitMeshes=[];gateHitMesh=null;factoryGateLeaves=[];lastGateAnimationAt=0;
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(estateMeters+900,estateMeters+1050),mat(0xd0dde0,.02,.96));
    ground.rotation.x=-Math.PI/2;ground.position.set(centerX,-1.4,centerZ+130);ground.receiveShadow=true;worldRoot.add(ground);terrainChunks.push(ground);
    makeBox(worldRoot,centerX,-3.2,centerZ,estateMeters+24,3.2,estateMeters+24,mat(0xaebdc0,.12,.9),false);

    // Each parcel occupies eight by eight world tiles (256m × 256m).
    const parcelGeometry=new THREE.BoxGeometry(plotTiles*tileMeters-10,.56,plotTiles*tileMeters-10);
    const parcelMaterial=mat(0xffffff,.42,.68);
    const tileInstances=new THREE.InstancedMesh(parcelGeometry,parcelMaterial,size*size*floorCount);
    tileInstances.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const tileMatrix=new THREE.Matrix4(),tileColor=new THREE.Color();let tileIndex=0;
    const starterPlotKeys=new Set(INDUSTRIAL_STARTER_PLOTS.map(plot=>plot.x+","+plot.z));
    for(let floor=0;floor<floorCount;floor++)for(let z=0;z<size;z++)for(let x=0;x<size;x++){
      const key=floor+":"+x+":"+z,isOwned=owned.has(key),isStarter=floor===0&&starterPlotKeys.has(x+","+z);
      const worldX=(ox+x*plotTiles+(plotTiles-1)/2)*tileMeters,worldZ=(oz+z*plotTiles+(plotTiles-1)/2)*tileMeters;
      tileMatrix.makeTranslation(worldX,floor*floorHeight+.26,worldZ);tileInstances.setMatrixAt(tileIndex,tileMatrix);
      tileColor.setHex(isOwned?(isStarter?0xc4d3d4:0xaabbbf):0xd6dfe1);tileInstances.setColorAt(tileIndex,tileColor);tileIndex++;
    }
    tileInstances.instanceMatrix.needsUpdate=true;if(tileInstances.instanceColor)tileInstances.instanceColor.needsUpdate=true;
    tileInstances.computeBoundingSphere();worldRoot.add(tileInstances);

    // One batched grid mesh outlines the 64 large parcels.
    const gridPositions=[];
    for(let floor=0;floor<floorCount;floor++){
      const gridY=floor*floorHeight+.72;
      for(let x=0;x<=size;x++){const px=(ox-.5+x*plotTiles)*tileMeters;gridPositions.push(px,gridY,(oz-.5)*tileMeters,px,gridY,(oz+estateTiles-.5)*tileMeters);}
      for(let z=0;z<=size;z++){const pz=(oz-.5+z*plotTiles)*tileMeters;gridPositions.push((ox-.5)*tileMeters,gridY,pz,(ox+estateTiles-.5)*tileMeters,gridY,pz);}
    }
    const gridGeometry=new THREE.BufferGeometry();gridGeometry.setAttribute("position",new THREE.Float32BufferAttribute(gridPositions,3));
    worldRoot.add(new THREE.LineSegments(gridGeometry,new THREE.LineBasicMaterial({color:0x829397,transparent:true,opacity:.62})));

    // The six owned south-edge plots share one clean industrial work floor and safety-marked frontage.
    const coreX0=(ox+1*plotTiles)*tileMeters,coreX1=(ox+7*plotTiles)*tileMeters;
    const coreZ0=(oz+7*plotTiles)*tileMeters,coreZ1=(oz+8*plotTiles)*tileMeters,corePositions=[];
    for(let floor=0;floor<floorCount;floor++){const coreY=floor*floorHeight+.58;corePositions.push(coreX0,coreY,coreZ0,coreX1,coreY,coreZ0,coreX1,coreY,coreZ0,coreX1,coreY,coreZ1,coreX1,coreY,coreZ1,coreX0,coreY,coreZ1,coreX0,coreY,coreZ1,coreX0,coreY,coreZ0);}
    const coreGeometry=new THREE.BufferGeometry();coreGeometry.setAttribute("position",new THREE.Float32BufferAttribute(corePositions,3));
    worldRoot.add(new THREE.LineSegments(coreGeometry,new THREE.LineBasicMaterial({color:0xf0bd38,transparent:true,opacity:.96})));
    buildFactoryCampus(ox,oz,plotTiles,tileMeters);

    if(floorCount>1){
      const support=mat(0x647e8b,.72,.32),brace=mat(0x9eb2b8,.68,.28);
      for(const [x,z] of [[ox-.36,oz-.36],[ox+estateTiles-.64,oz-.36],[ox-.36,oz+estateTiles-.64],[ox+estateTiles-.64,oz+estateTiles-.64]]){
        makeBox(worldRoot,x*tileMeters,(floorCount-1)*floorHeight/2,z*tileMeters,4,(floorCount-1)*floorHeight,4,support,false);
        for(let floor=1;floor<floorCount;floor++)makeBox(worldRoot,x*tileMeters,floor*floorHeight-2,z*tileMeters,6,2,6,brace,false);
      }
    }

    // Locked parcels get four inset walls each. Instancing keeps the 60+ enclosures inexpensive.
    const lockedSegments=[];
    for(let floor=0;floor<floorCount;floor++)for(let z=0;z<size;z++)for(let x=0;x<size;x++){
      if(owned.has(floor+":"+x+":"+z))continue;
      const left=(ox+x*plotTiles)*tileMeters,right=(ox+(x+1)*plotTiles)*tileMeters;
      const top=(oz+z*plotTiles)*tileMeters,bottom=(oz+(z+1)*plotTiles)*tileMeters;
      const midX=(left+right)/2,midZ=(top+bottom)/2,py=floor*floorHeight+18;
      const targetRecord={kind:"lockedPlot",x,z,floor};
      lockedSegments.push({x:midX,y:py,z:top+2.8,rotation:0,target:targetRecord});
      lockedSegments.push({x:midX,y:py,z:bottom-2.8,rotation:0,target:targetRecord});
      lockedSegments.push({x:left+2.8,y:py,z:midZ,rotation:Math.PI/2,target:targetRecord});
      lockedSegments.push({x:right-2.8,y:py,z:midZ,rotation:Math.PI/2,target:targetRecord});
    }
    if(lockedSegments.length){
      const wallGeometry=new THREE.BoxGeometry(plotTiles*tileMeters-5,36,4);
      const lockedWallMaterial=mat(0x9caeb1,.68,.42);
      const wallMesh=new THREE.InstancedMesh(wallGeometry,lockedWallMaterial,lockedSegments.length);
      const wallDummy=new THREE.Object3D(),wallColor=new THREE.Color(0x9aafba);
      wallMesh.userData.targets=[];
      lockedSegments.forEach((segment,index)=>{
        wallDummy.position.set(segment.x,segment.y,segment.z);wallDummy.rotation.set(0,segment.rotation,0);wallDummy.updateMatrix();
        wallMesh.setMatrixAt(index,wallDummy.matrix);wallMesh.setColorAt(index,wallColor);
        wallMesh.userData.targets[index]=segment.target;
      });
      wallMesh.instanceMatrix.needsUpdate=true;if(wallMesh.instanceColor)wallMesh.instanceColor.needsUpdate=true;
      wallMesh.computeBoundingSphere();worldRoot.add(wallMesh);lockedWallHitMeshes.push(wallMesh);
    }

    // One texture atlas displays an actual "잠금" label and the unlock price on every plot.
    const labelCanvas=document.createElement("canvas");labelCanvas.width=1024;labelCanvas.height=1024;
    const labelCtx=labelCanvas.getContext("2d");
    const signPositions=[],signUvs=[],signIndices=[];let signVertex=0;
    for(let floor=0;floor<floorCount;floor++)for(let z=0;z<size;z++)for(let x=0;x<size;x++){
      if(owned.has(floor+":"+x+":"+z))continue;
      const cellX=x*128,cellY=z*128,price=calculateIndustrialPlotPrice(x,z,floor);
      labelCtx.fillStyle="#f4f7f5";labelCtx.fillRect(cellX+5,cellY+5,118,118);
      labelCtx.strokeStyle="#e2b43c";labelCtx.lineWidth=5;labelCtx.strokeRect(cellX+7,cellY+7,114,114);
      labelCtx.fillStyle="#34464b";labelCtx.textAlign="center";labelCtx.font="bold 38px sans-serif";labelCtx.fillText("잠금",cellX+64,cellY+57);
      labelCtx.fillStyle="#52656a";labelCtx.font="bold 17px sans-serif";labelCtx.fillText(price.toLocaleString("ko-KR")+" D",cellX+64,cellY+88);
      const left=(ox+x*plotTiles)*tileMeters,right=(ox+(x+1)*plotTiles)*tileMeters,top=(oz+z*plotTiles)*tileMeters;
      const y=floor*floorHeight+27,zz=top+5.4,w=84,h=28;
      signPositions.push(left+(right-left)/2-w/2,y-h/2,zz,left+(right-left)/2+w/2,y-h/2,zz,left+(right-left)/2+w/2,y+h/2,zz,left+(right-left)/2-w/2,y+h/2,zz);
      const u0=x/8,u1=(x+1)/8,v0=1-(z+1)/8,v1=1-z/8;
      signUvs.push(u0,v0,u1,v0,u1,v1,u0,v1);
      signIndices.push(signVertex,signVertex+1,signVertex+2,signVertex,signVertex+2,signVertex+3);signVertex+=4;
    }
    if(signVertex){
      const signGeometry=new THREE.BufferGeometry();signGeometry.setAttribute("position",new THREE.Float32BufferAttribute(signPositions,3));
      signGeometry.setAttribute("uv",new THREE.Float32BufferAttribute(signUvs,2));signGeometry.setIndex(signIndices);
      const signTexture=new THREE.CanvasTexture(labelCanvas);signTexture.colorSpace=THREE.SRGBColorSpace;signTexture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      const signMaterial=new THREE.MeshBasicMaterial({map:signTexture,transparent:true,side:THREE.DoubleSide,depthWrite:false});
      const signs=new THREE.Mesh(signGeometry,signMaterial);signs.renderOrder=4;worldRoot.add(signs);
    }

    const wall=mat(0xc5d0d2,.28,.82),wallTrim=mat(0xf0f3f1,.68,.32),sign=mat(0xf3f6f4,.18,.72);
    const north=(oz-.5)*tileMeters,south=(oz+estateTiles-.5)*tileMeters,west=(ox-.5)*tileMeters,east=(ox+estateTiles-.5)*tileMeters;
    const gateX=INDUSTRIAL_GATE.centerX*tileMeters,gateHalfWidth=50;
    makeBox(worldRoot,centerX,18,north,estateMeters+30,36,5,wall,false);
    makeBox(worldRoot,west,18,centerZ,5,36,estateMeters+30,wall,false);
    makeBox(worldRoot,east,18,centerZ,5,36,estateMeters+30,wall,false);
    makeBox(worldRoot,(gateX-gateHalfWidth+west)/2,18,south,gateX-gateHalfWidth-west,36,5,wall,false);
    makeBox(worldRoot,(east+gateX+gateHalfWidth)/2,18,south,east-gateX-gateHalfWidth,36,5,wall,false);
    const gateRail=mat(0x87979b,.76,.32),gateRoller=mat(0x4c5a60,.72,.38);
    makeBox(worldRoot,gateX,33.3,south,gateHalfWidth*2+150,1.8,7,gateRail,false);
    makeBox(worldRoot,gateX,1.8,south,gateHalfWidth*2+150,1.4,7,gateRail,false);
    makeBox(worldRoot,gateX,35.5,south,gateHalfWidth*2+18,2.4,8,wallTrim,false);
    makeBox(worldRoot,gateX-55,17,south,2.2,34,3.2,wallTrim,false);
    makeBox(worldRoot,gateX+55,17,south,2.2,34,3.2,wallTrim,false);
    const gateLeafMaterial=mat(0xb8c6c8,.78,.3),gateFrameMaterial=mat(0xe5ecea,.72,.28);
    const gateLeaves=[];
    for(const side of [-1,1]){
      const leaf=new THREE.Group();
      const panel=new THREE.Mesh(new THREE.BoxGeometry(42,27,3.8),gateLeafMaterial);
      panel.castShadow=true;panel.receiveShadow=true;leaf.add(panel);
      makeBox(leaf,-20,0,0,2.2,30,5.6,gateFrameMaterial,false);
      makeBox(leaf,20,0,0,2.2,30,5.6,gateFrameMaterial,false);
      makeBox(leaf,0,14,0,42,2.2,5.6,gateFrameMaterial,false);
      makeBox(leaf,0,-14,0,42,2.2,5.6,gateFrameMaterial,false);
      for(const y of [-7,0,7])makeBox(leaf,0,y,2.2,36,1.1,1.2,gateFrameMaterial,false);
      makeBox(leaf,0,-3.2,3.1,36,2.2,1,mats.gold,false);
      for(const x of [-14,14]){
        const roller=new THREE.Mesh(new THREE.CylinderGeometry(3.1,3.1,4,12),gateRoller);
        roller.rotation.z=Math.PI/2;roller.position.set(x,-15,0);leaf.add(roller);
      }
      leaf.position.set(gateX+side*24,17,south);leaf.userData={targetKind:{kind:"factoryDoor"}};
      worldRoot.add(leaf);gateLeaves.push({group:leaf,side,closedX:gateX+side*24,openX:gateX+side*86,progress:0});
    }
    factoryGateLeaves=gateLeaves;
    const gateSensor=new THREE.Mesh(new THREE.PlaneGeometry(gateHalfWidth*2,40),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,colorWrite:false}));
    gateSensor.position.set(gateX,19,south+1);gateSensor.userData.targetKind={kind:"factoryDoor"};worldRoot.add(gateSensor);gateHitMesh=gateSensor;
    makeBox(worldRoot,centerX,43,north+4,104,13,3,sign,false);
    makeBox(worldRoot,centerX,43,north+6,76,1.4,1,mats.gold,false);

    // Service road is scaled with the much larger industrial estate.
    const road=mat(0x879599,.08,.92),roadStart=south+8,roadEnd=south+430;
    makeBox(worldRoot,gateX,0,(roadStart+roadEnd)/2,estateMeters*.26,1,roadEnd-roadStart,road,false);
    makeBox(worldRoot,gateX+estateMeters*.24,0,south+80,estateMeters*.48,1,18,road,false);
    makeBox(worldRoot,gateX-estateMeters*.24,0,south+80,estateMeters*.48,1,18,road,false);
    const roadPaint=[];
    for(let z=south+18;z<=south+395;z+=44)roadPaint.push(gateX,.66,z,gateX,.66,z+18);
    const roadPaintGeometry=new THREE.BufferGeometry();roadPaintGeometry.setAttribute("position",new THREE.Float32BufferAttribute(roadPaint,3));
    worldRoot.add(new THREE.LineSegments(roadPaintGeometry,new THREE.LineBasicMaterial({color:0xf5cd47,transparent:true,opacity:.96})));
    buildOutdoorSupplierYard(ox,oz,plotTiles,tileMeters);

    // Perimeter beacons and yard lamps are kept batched and device-aware.
    for(const [x,z] of [[west+8,north+8],[east-8,north+8],[west+8,south-8],[east-8,south-8]]){
      makeCyl(worldRoot,x,4,z,1.5,8,wallTrim,10);makeCyl(worldRoot,x,8.5,z,2.2,1.2,mats.cyan,10);
      if(highEndDevice){const beacon=new THREE.PointLight(0x6bd9dd,.28,42,2);beacon.position.set(x,10,z);worldRoot.add(beacon);}
    }
    for(const [x,z] of [[gateX-160,south+60],[gateX+160,south+60],[gateX-160,south+300],[gateX+160,south+300]]){
      makeCyl(worldRoot,x,15,z,.9,30,wallTrim,8);makeBox(worldRoot,x,30,z,5,1.2,5,mats.dark,false);makeBox(worldRoot,x,28.8,z,4.3,.55,4.3,mats.gold,false);
      if(highEndDevice){const areaLamp=new THREE.PointLight(0xd9c18a,.34,66,2);areaLamp.position.set(x,28,z);worldRoot.add(areaLamp);}
    }
  }
  function rebuild(state){
    factoryBuildEpoch++;
    factoryVisualAudit.machineGlbLoadedInstances=0;factoryVisualAudit.machineGlbFailedInstances=0;factoryVisualAudit.machineGlbSkippedLowEnd=0;factoryVisualAudit.machineLodSwitchCount=0;
    clear(worldRoot);clear(machineRoot);clear(nodeRoot);clear(markerRoot);clear(mineRoot);terrainChunks.length=0;nodeGroupsByKey.clear();nodeDropGroups.clear();nodeBatches=null;nodeHitMesh=null;nodeBatchMeshes.length=0;nodeBatchedKeys.clear();selectionRoot.visible=false;
    if(state.industrialWorldEnabled)buildIndustrialEstate(state);
    else{
      const chunkSize=32;
      const bed=new THREE.Mesh(new THREE.BoxGeometry(WORLD_W*32,180,WORLD_H*32),mat(0x26352f,.02,.99));
      bed.position.set((WORLD_W-1)*16,-138,(WORLD_H-1)*16);bed.receiveShadow=true;worldRoot.add(bed);
      for(let z0=0;z0<WORLD_H;z0+=chunkSize)for(let x0=0;x0<WORLD_W;x0+=chunkSize){
        const chunkWidth=Math.min(chunkSize,WORLD_W-x0),chunkHeight=Math.min(chunkSize,WORLD_H-z0);
        const terrain=buildTerrainChunk(state,x0,z0,chunkWidth,chunkHeight);
        worldRoot.add(terrain);terrainChunks.push(terrain);
      }
    }
    addSeenNodeModels(state);lastVisibilityRevision=state.visibilityRevision;
    for(const key of Object.keys(state.foundation||{})){if(!state.foundation[key])continue;const [x,z]=key.split(",").map(Number);const h=surfaceY(state,x,z);makeBox(worldRoot,x*32,h+1.2,z*32,29,2.2,29,mat(0x65727a,.62,.55),false);}
    for(const key of Object.keys(state.flattened||{})){if(!state.flattened[key])continue;const [x,z]=key.split(",").map(Number);const h=surfaceY(state,x,z);const marker=new THREE.Mesh(new THREE.BoxGeometry(30,.45,30),new THREE.MeshBasicMaterial({color:0x87c4aa,transparent:true,opacity:.12,depthWrite:false}));marker.position.set(x*32,h+.15,z*32);worldRoot.add(marker);}
    for(const b of state.buildings||[])addBuilding(b,state);
    cameraCollisionBuildingByCell=new Map(machineRoot.children.map(group=>{
      const cell=group.userData?.cell;return cell?[Math.max(0,Math.floor(Number(cell.floor)||0))+":"+cell.x+","+cell.z,group]:null;
    }).filter(Boolean));
    addPlayer(state);
    playerRing=new THREE.Mesh(new THREE.TorusGeometry(7,.35,8,40),new THREE.MeshBasicMaterial({color:0xf2d28a,transparent:true,opacity:.7}));playerRing.rotation.x=Math.PI/2;markerRoot.add(playerRing);


    buildMine(state);
  }
  function addBuilding(b,state){
    const g=new THREE.Group();
    g.position.set(b.x*32,surfaceY(state,b.x,b.y)+1+Math.max(0,Math.floor(Number(b.floor)||0))*38,b.y*32);
    g.rotation.y=-(b.dir||0)*Math.PI/2;
    machineRoot.add(g);

    const active=resolveMachinePresentation({status:b.status,condition:b.condition}).operating;
    const main=mat(buildingColor[b.type]||0xc6d0d2,.48,.48);
    const dark=mat(0x59656b,.48,.5),light=mat(0xe2e8e9,.72,.28);
    const anim={uid:b.uid,type:b.type,fan:null,spin:null,rollers:[],rings:[],arms:[],pistons:[],particles:[],orb:null,glow:null,itemGroup:null,outputMesh:null,adaptiveSlope:null,statusBeacon:null};
    const pipe=(x1,y1,z1,x2,y2,z2,r=1,material=light)=>{
      const a=new THREE.Vector3(x1,y1,z1),c=new THREE.Vector3(x2,y2,z2),d=new THREE.Vector3().subVectors(c,a);
      const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),10),material);
      m.position.copy(a).add(c).multiplyScalar(.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
      m.castShadow=true;m.receiveShadow=true;g.add(m);return m;
    };
    const ring=(radius,tube,y,material=mats.cyan)=>{
      const m=new THREE.Mesh(new THREE.TorusGeometry(radius,tube,9,48),material);
      m.rotation.x=Math.PI/2;m.position.y=y;g.add(m);anim.rings.push(m);return m;
    };
    const lamp=(x,y,z,color=0x65dce8,power=.5)=>{
      if(!highEndDevice)return null;
      const p=new THREE.PointLight(color,power,62,2);p.position.set(x,y,z);g.add(p);anim.lights??=[];anim.lights.push(p);return p;
    };
    const legs=[-10,10];
    const isConveyor=b.type==="belt"||b.type==="beltAdaptive"||b.type==="catalog_maglev_conveyor"||String(b.type).startsWith("industrialBelt");
    if(!isConveyor&&b.type!=="fluidPipe"&&b.type!=="fluidValve"){
      // Standard machine skid, isolator feet, service panels and ventilation details.
      makeBox(g,0,1.7,0,29,2.1,29,factoryGraphiteMaterial,false);
      for(const x of [-11.5,11.5])for(const z of [-11.5,11.5]){
        makeCyl(g,x,3,z,1.35,3.8,factoryFrameMaterial,10);
        makeCyl(g,x,1.05,z,2.2,.65,factorySafetyMaterial,12);
        makeBox(g,x,4.8,z,4.1,1.2,4.1,factoryGraphiteMaterial,false);
      }
      // Flush access door with a dark vision screen and three physical status lamps.
      makeBox(g,-14.1,14.5,1.5,1.1,11.5,12.5,factoryFrameMaterial,false);
      makeBox(g,-14.78,15.4,3.0,.28,5.2,8.1,factoryBlueMaterial,false);
      makeBox(g,-14.98,15.4,3.1,.12,3.7,6.3,factoryGlassMaterial,false);
      for(let i=0;i<3;i++){
        const lampMat=mat([0x4fae83,0xe5b63d,0xd65d51][i],.22,.22,[0x0e4530,0x5b3c08,0x4a1111][i]);
        makeSphere(g,-14.92,20.4-i*2.5,-3.0,.68,lampMat);
      }
      // Louvered ventilation grille on the opposite service side.
      makeBox(g,14.15,13.5,-1.5,1.1,10.5,11.5,factoryGraphiteMaterial,false);
      for(let i=0;i<7;i++)makeBox(g,14.78,10.2+i*1.1,-1.5,.3,.34,9.2,factoryFrameMaterial,false);
      // Compact blue drive motor, coupling and cable entry.
      makeBox(g,0,8.8,-16.4,10.5,7.6,5.4,factoryBlueMaterial,false);
      const motor=makeCyl(g,0,9,-19.1,3.1,5.1,factoryGraphiteMaterial,16);motor.rotation.x=Math.PI/2;
      makeCyl(g,0,9,-21.9,2.1,1.0,factorySafetyMaterial,14).rotation.x=Math.PI/2;
      pipe(5,9,-16,-7,9,-16,.62,factoryGraphiteMaterial);
    }
    if(b.type==="belt"||b.type==="beltAdaptive"||String(b.type).startsWith("industrialBelt")){
      const variant=b.conveyorType||({belt:"straight",beltAdaptive:"incline"}[b.type]||"straight");
      const adaptive=b.type==="beltAdaptive"||variant==="incline";
      const wide=variant==="highCapacity";
      const deck=new THREE.Group();g.add(deck);
      if(adaptive){
        const dir=((Number(b.dir)||0)%4+4)%4;
        const localX=[[1,0],[0,1],[-1,0],[0,-1]][dir];
        const localZ=[[0,1],[-1,0],[0,-1],[1,0]][dir];
        const sample=(x,z)=>surfaceY(state,clamp(x,0,WORLD_W-1),clamp(z,0,WORLD_H-1));
        const riseX=sample(b.x+localX[0],b.y+localX[1])-sample(b.x-localX[0],b.y-localX[1]);
        const riseZ=sample(b.x+localZ[0],b.y+localZ[1])-sample(b.x-localZ[0],b.y-localZ[1]);
        const slopeX=Math.atan2(riseX,64),slopeZ=Math.atan2(riseZ,64);
        deck.rotation.z=slopeX;deck.rotation.x=-slopeZ;
        anim.adaptiveSlope={x:slopeX,z:slopeZ};
        for(const x of [-10,10])for(const z of [-8,8]){
          const groundY=Math.tan(slopeX)*x+Math.tan(slopeZ)*z;
          const supportHeight=4.25;
          makeCyl(g,x,groundY+supportHeight/2,z,1.2,supportHeight,mats.gold,8);
          makeCyl(g,x,groundY+.3,z,3,.6,main,10);
        }
      }else{
        makeBox(g,0,2.4,0,27,4,27,mats.dark);
        for(const x of [-10,10])for(const z of [-10,10])makeCyl(g,x,4,z,.9,2.2,mats.gold,8);
      }
      const deckWidth=wide?30:27;
      makeBox(deck,0,5.2,0,deckWidth,1.7,27,mats.steel);
      makeBox(deck,0,7.1,-12.6,deckWidth,3,1.4,mats.trim);
      makeBox(deck,0,7.1,12.6,deckWidth,3,1.4,mats.trim);
      const rollerStep=variant==="ultra"?2:variant==="fast"?3:variant==="highCapacity"?3:4;
      for(let z=-10;z<=10;z+=rollerStep){
        const roller=makeCyl(deck,0,6.4,z,variant==="ultra"?1.1:1.45,deckWidth-5,mats.dark,16);
        roller.rotation.z=Math.PI/2;anim.rollers.push(roller);
        for(const x of (wide?[-11,0,11]:[-9,9]))makeCyl(deck,x,6.4,z,1.6,1,mats.gold,10);
      }
      if(variant==="curved"){
        const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-11,7.8,-11),new THREE.Vector3(-4,7.8,-8),new THREE.Vector3(4,7.8,-1),new THREE.Vector3(10,7.8,9)]);
        deck.add(new THREE.Mesh(new THREE.TubeGeometry(curve,24,.85,7,false),mats.gold));
      }
      if(variant==="incline"){deck.rotation.x=-.18;anim.adaptiveSlope={x:0,z:-.18};}
      if(variant==="vertical"){
        for(const x of [-10,10]){
          makeBox(g,x,19,0,2.2,27,3,mats.trim);
          makeCyl(g,x,19,-2,2,2.2,light,10);makeCyl(g,x,19,2,2,2.2,light,10);
        }
        const loopTop=new THREE.Mesh(new THREE.TorusGeometry(8,1.15,8,24),mats.gold);
        loopTop.position.set(0,28,0);loopTop.rotation.z=Math.PI/2;g.add(loopTop);
      }
      if(wide){makeBox(deck,-10,8,0,2,2,25,mats.gold);makeBox(deck,10,8,0,2,2,25,mats.gold);}
      const track=new THREE.Group();deck.add(track);anim.itemGroup=track;
      syncBeltItemVisual(anim,b);
    } else if(b.type==="solar"){
      for(const x of [-8,8])for(const z of [-6,6])pipe(x,5,z,x,13,z,.65,mats.trim);
      const panel=new THREE.Group();panel.position.set(0,14,0);panel.rotation.x=-.25;g.add(panel);anim.spin=panel;
      makeBox(panel,0,0,0,27,1,19,mat(0x174c80,.78,.2,0x08234d));
      for(let x=-10;x<=10;x+=5)makeBox(panel,x,.7,0,.45,.35,18,mats.cyan);
      for(let z=-6;z<=6;z+=4)makeBox(panel,0,.72,z,26,.35,.45,mats.trim);
      lamp(0,10,0,0x3d9de8,.35);
    } else if(b.type==="wind"){
      makeCyl(g,0,24,0,2,38,mats.trim,12);
      makeCyl(g,0,5,0,5.8,5,dark,12);
      const rotor=new THREE.Group();rotor.position.set(0,44,0);g.add(rotor);anim.fan=rotor;
      makeSphere(rotor,0,0,0,2.8,mats.gold);
      for(let i=0;i<3;i++){
        const blade=new THREE.Group();blade.rotation.z=i*Math.PI*2/3;rotor.add(blade);
        makeBox(blade,0,9,0,2.4,18,1.2,mats.trim);
        makeBox(blade,0,17,0,4.2,3,1.8,mats.glass);
      }
      lamp(0,44,0,0x75d8e8,.25);
    } else if(["minerIron","minerCopper","minerCoal"].includes(b.type)){
      makeBox(g,0,12,0,22,16,22,main);
      for(const x of [-8,8])pipe(x,18,0,x,34,0,1.1,mats.trim);
      makeBox(g,0,34,0,15,3,15,dark);
      const drill=new THREE.Group();drill.position.set(0,9,0);g.add(drill);anim.spin=drill;
      makeCyl(drill,0,-3,0,2.2,15,mats.gold,12);
      for(let i=0;i<4;i++){const bit=new THREE.Mesh(coneGeo,mats.trim);bit.position.y=-12-i*2;bit.scale.set(3.4,3.8,3.4);drill.add(bit);}
      for(const x of [-6,6])pipe(x,7,0,x,0,0,1.3,mats.gold);
      lamp(0,25,0,0xffb65d,.42);
    } else if(b.type==="pump"){
      makeCyl(g,0,17,0,9,24,mats.glass,18);makeCyl(g,0,30,0,7,4,mats.trim,16);
      makeCyl(g,0,35,0,4.5,5,dark,12);
      const impeller=new THREE.Group();impeller.position.y=32;g.add(impeller);anim.fan=impeller;
      makeCyl(impeller,0,0,0,2,2,mats.gold,10);
      for(let i=0;i<6;i++){const a=i*Math.PI/3;const blade=makeBox(impeller,Math.sin(a)*3,0,Math.cos(a)*3,1.6,1,9,mats.cyan);blade.rotation.y=a;}
      pipe(8,11,0,14,11,0,1.5,mats.trim);pipe(14,11,0,14,25,0,1.5,mats.trim);
      lamp(0,23,0,0x31c9eb,.65);
    } else if(b.type==="doriFarm"){
      makeBox(g,0,9,0,22,12,22,mats.green);
      const dome=new THREE.Mesh(new THREE.SphereGeometry(13,20,14,0,Math.PI*2,0,Math.PI/2),mats.glass);dome.position.y=15;g.add(dome);
      makeCyl(g,0,14,0,1.4,22,mats.gold,10);
      const tree=new THREE.Group();tree.position.y=12;g.add(tree);anim.spin=tree;
      makeCyl(tree,0,4,0,1.2,13,mats.gold,8);
      for(let i=0;i<6;i++){const leaf=new THREE.Mesh(new THREE.SphereGeometry(3.6,10,8),mats.green);const a=i*Math.PI/3;leaf.position.set(Math.cos(a)*6,10+Math.sin(a*2),Math.sin(a)*6);leaf.scale.set(1.45,.3,.72);leaf.rotation.y=-a;tree.add(leaf);}
      anim.orb=makeCrystal(tree,"doronium_normal",0,19,0,2.1);
      lamp(0,26,0,0x65eac4,.7);
    } else if(b.type==="smelter"||b.type==="coalgen"){
      makeBox(g,0,15,0,23,22,23,main);makeBox(g,0,28,0,16,4,16,dark);
      for(const x of [-8,8]){pipe(x,8,0,x,25,0,1.4,mats.trim);makeCyl(g,x,30,0,2.1,4,mats.gold,10);}
      const chamber=makeSphere(g,0,20,0,6,mat(0xff713f,.25,.2,0xc83a0a));anim.orb=chamber;
      makeCyl(g,0,36,0,5,10,dark,12);makeCyl(g,0,42,0,3.5,3,mats.trim,12);
      for(let i=0;i<4;i++){const vent=makeBox(g,-8+i*5,32,11,2,5,2,mats.gold);vent.userData.baseY=32;anim.pistons.push(vent);}
      lamp(0,20,0,0xff6a36,1.25);
      if(b.type==="coalgen")for(const x of [-7,7]){makeCyl(g,x,46,0,2.4,10,dark,12);lamp(x,48,0,0x9cb7c6,.25);}
    } else if(b.type==="wiremill"){
      makeBox(g,0,13,0,22,18,22,main);
      for(const x of [-5,5]){const roller=makeCyl(g,x,22,0,3.4,11,mats.trim,20);roller.rotation.z=Math.PI/2;anim.rollers.push(roller);makeCyl(g,x,22,0,1.35,12,mats.gold,12).rotation.z=Math.PI/2;}
      pipe(-10,22,0,-14,22,0,.9,mats.gold);pipe(10,22,0,14,22,0,.9,mats.gold);
      lamp(0,22,0,0xd5ba6b,.4);
    } else if(b.type==="assembler"){
      makeBox(g,0,12,0,22,15,22,main);makeBox(g,0,20,0,18,2,18,dark);
      const armBase=new THREE.Group();armBase.position.set(-5,22,-3);g.add(armBase);anim.arms.push(armBase);
      makeCyl(armBase,0,2,0,3,4,mats.gold,12);
      const upper=makeBox(armBase,0,8,0,2.2,10,2.2,mats.trim);anim.arms.push(upper);
      const claw=makeBox(armBase,0,15,0,5,2,5,mats.cyan);anim.arms.push(claw);
      for(let i=0;i<4;i++)makeBox(g,-8+i*5,24,7,2.8,.7,2.8,mats.gold);
    } else if(b.type==="lab"||b.type==="variantLab"){
      makeBox(g,0,16,0,22,21,22,dark);
      const chamber=new THREE.Mesh(new THREE.CylinderGeometry(7,8,17,8,1,true),mats.glass);chamber.position.y=27;g.add(chamber);
      const orbit=new THREE.Group();orbit.position.y=30;g.add(orbit);anim.spin=orbit;
      const sample=b.type==="variantLab"?(b.variant||"doronium_blue"):"doronium_normal";
      anim.orb=makeCrystal(orbit,sample,0,0,0,4.1);ring(11,.45,30,mats.gold);
      for(let i=0;i<4;i++){const p=makeSphere(g,Math.cos(i*Math.PI/2)*10,29,Math.sin(i*Math.PI/2)*10,1.4,mats.cyan);anim.particles.push(p);}
      lamp(0,30,0,0x6adff3,.85);
    } else if(b.type==="reactor"||b.type==="fusion"){
      makeBox(g,0,12,0,24,16,24,dark);
      for(const x of [-9,9])for(const z of [-9,9])pipe(x,10,z,x,32,z,1.4,mats.gold);
      makeCyl(g,0,25,0,b.type==="fusion"?10.5:8.5,29,main,16);
      makeCyl(g,0,25,0,b.type==="fusion"?8.2:6.2,31,mats.glass,16);
      makeCyl(g,0,40,0,b.type==="fusion"?9.4:7,4,mats.trim,16);
      anim.orb=makeCrystal(g,b.type==="fusion"?"infinity":"doronium_normal",0,34,0,b.type==="fusion"?5:3.8);
      for(let i=0;i<(b.type==="fusion"?4:3);i++)ring(11+i*2,.75,17+i*8,i%2?mats.gold:mats.cyan);
      const coil=new THREE.Group();g.add(coil);anim.spin=coil;
      for(let i=0;i<8;i++){const a=i*Math.PI/4;pipe(Math.cos(a)*12,15,Math.sin(a)*12,Math.cos(a)*12,37,Math.sin(a)*12,1,mats.trim);}
      for(let i=0;i<4;i++)lamp(Math.cos(i*Math.PI/2)*13,30,Math.sin(i*Math.PI/2)*13,0x3ad6ed,.55);
    } else if(b.type==="cooling"){
      makeCyl(g,0,21,0,11,34,mats.glass,18);makeCyl(g,0,38,0,9,4,mats.trim,18);
      const fan=new THREE.Group();fan.position.y=41;g.add(fan);anim.fan=fan;
      makeCyl(fan,0,0,0,2,2,mats.gold,12);
      for(let i=0;i<6;i++){const a=i*Math.PI/3;const blade=makeBox(fan,Math.sin(a)*4,0,Math.cos(a)*4,2,1,11,mats.cyan);blade.rotation.y=a;}
      lamp(0,24,0,0x57c9e9,.45);
    } else if(b.type==="relay"){
      makeBox(g,0,5,0,22,7,22,main);makeCyl(g,0,22,0,1.8,28,mats.trim,12);
      const dish=new THREE.Group();dish.position.set(0,34,0);g.add(dish);anim.spin=dish;
      const reflector=new THREE.Mesh(new THREE.SphereGeometry(7,16,10,0,Math.PI*2,0,Math.PI/2),mats.glass);reflector.rotation.x=Math.PI/2;dish.add(reflector);
      makeCyl(dish,0,3,0,1,8,mats.gold,8);lamp(0,37,0,0x62e6e4,.6);
    } else if(b.type==="core"){
      makeBox(g,0,8,0,23,12,23,main);anim.orb=makeCrystal(g,"infinity",0,26,0,7);
      for(let i=0;i<3;i++)ring(10+i*4,.65,23+i*4,i%2?mats.gold:mats.cyan);
      for(let i=0;i<4;i++)lamp(Math.cos(i*Math.PI/2)*13,18,Math.sin(i*Math.PI/2)*13,0x8c70ff,.55);
    } else if(b.type==="fluidPipe"){
      const pipeMaterial=mat(0x2d9bb4,.62,.28,0x0b526d);
      for(const y of [5,8])pipe(-16,y,0,16,y,0,1.5,pipeMaterial);
      for(const x of [-16,16])pipe(x,5,0,x,8,0,1.5,mats.trim);
      makeCyl(g,0,6.4,0,3.1,.9,mats.gold,12);
      lamp(0,8,0,0x43d8ed,.28);
    } else if(b.type==="fluidTank"){
      makeCyl(g,0,15,0,10,24,main,18);
      makeCyl(g,0,27,0,10.3,1.5,mats.trim,18);
      makeCyl(g,0,3,0,10.3,1.4,dark,18);
      for(const y of [8,21]){const band=new THREE.Mesh(new THREE.TorusGeometry(9.9,.72,8,36),mats.gold);band.position.y=y;band.rotation.x=Math.PI/2;g.add(band);}
      makeCyl(g,0,30,0,2,5,mats.trim,10);
      pipe(0,24,0,0,30,0,1.4,mats.gold);
      lamp(0,17,0,0x54d9e7,.36);
    } else if(b.type==="fluidValve"){
      const brass=mat(0xc18b45,.72,.25);
      pipe(-16,5,0,16,5,0,1.8,mats.cyan);
      makeCyl(g,0,5,0,4,5,brass,12);
      const wheel=new THREE.Mesh(new THREE.TorusGeometry(5,.8,8,24),new THREE.MeshStandardMaterial({color:b.valveOpen===false?0xd46d67:0x5bd6a9,metalness:.68,roughness:.28}));
      wheel.rotation.x=Math.PI/2;wheel.position.y=11;g.add(wheel);
      makeCyl(g,0,9,0,.8,4,mats.trim,8);
      lamp(0,12,0,b.valveOpen===false?0xe56c63:0x58dfb0,.32);
    } else if(b.type==="fluidPump"){
      makeBox(g,0,5,0,24,6,24,dark);
      makeBox(g,0,12,0,18,11,18,main);
      makeCyl(g,0,23,0,5,9,mats.trim,14);
      makeCyl(g,0,28,0,3,2,mats.gold,12);
      pipe(-16,5,0,-7,5,0,2,mats.cyan);
      pipe(7,5,0,16,5,0,2,mats.cyan);
      const rotor=new THREE.Mesh(new THREE.TorusGeometry(6,.7,8,24),new THREE.MeshStandardMaterial({color:0x59dce9,metalness:.55,roughness:.28}));
      rotor.position.y=19;rotor.rotation.x=Math.PI/2;g.add(rotor);anim.rings.push(rotor);
      lamp(0,22,0,0x48cfe5,.52);
    } else if(b.type==="pallet"){
      // Real timber pallet with fork openings, runners, deck slats and individually
      // rendered cargo cartons. The stacks are a visual projection of saved pallet cargo.
      const wood=mat(0x9a7043,.12,.78),woodLight=mat(0xc19a63,.08,.82),woodDark=mat(0x58402c,.08,.88);
      for(const z of [-8,0,8])makeBox(g,0,4,z,27,3.2,4.2,woodDark,false);
      for(let index=0;index<7;index++)makeBox(g,-12+index*4,6.4,0,3,1.8,26,index%2?woodLight:wood,false);
      for(const x of [-10,10])makeBox(g,x,2.8,0,4,1.3,25,woodDark,false);
      const cargo=Array.isArray(b.palletContents)?b.palletContents:[];
      cargo.slice(0,8).forEach((stack,index)=>{
        const x=-8+(index%4)*5.4,z=-5+Math.floor(index/4)*10.5;
        const shade=[0x3f8b9c,0xa77c41,0x6b8794,0x8d9e79,0x596b86,0xb57b63,0x7d7b9a,0x6c947d][index%8];
        const carton=mat(shade,.16,.62);
        makeBox(g,x,11,z,4.8,6.4,8.8,carton,false);
        makeBox(g,x,14.25,z,5,0.45,9,mats.gold,false);
      });
      const capacityBadge=makeBox(g,0,18,13.8,17,1.2,1.2,mats.cyan,false);
      capacityBadge.name="pallet-cargo-status";
    } else if(b.type==="storage"||b.type==="warehouse"){
      makeBox(g,0,13,0,23,18,23,main);makeBox(g,0,23,0,19,2,19,mats.trim);
      for(const x of [-7,0,7])for(const z of [-7,0,7]){makeBox(g,x,8,z,5.5,8,5.5,((x+z)/7)%2?mats.gold:mats.steel);makeBox(g,x,12,z,4.6,.8,4.6,mats.trim);}
      for(const z of [-12,12])makeBox(g,0,9,z,20,3,1.2,dark);
    } else if(b.type==="market"){
      makeBox(g,0,12,0,22,17,22,main);makeBox(g,0,22,0,25,2,25,mats.gold);
      for(const x of [-9,9])pipe(x,5,-9,x,24,-9,1,mats.trim);
      makeBox(g,0,27,0,18,5,3,mats.cyan);
    } else if(attachProfessionalMachineModel(THREE,b,g,anim,{
      makeBox,makeCyl,makeSphere,pipe,ring,lamp,mat,mats,highEndDevice,
      factoryFrameMaterial,factoryGraphiteMaterial,factoryGlassMaterial,factoryBlueMaterial,factorySafetyMaterial
    })) {
      // A dedicated model family was attached; its animated parts use the existing
      // machine status, pause state, and adaptive decoration scheduler.
    } else {
      // Modular industrial machine housing for specialist equipment not covered by a dedicated silhouette.
      makeBox(g,0,4,0,27,5,27,dark);
      for(const x of [-10,10])for(const z of [-10,10]){
        makeBox(g,x,9,z,3,7,3,mats.trim);
        makeCyl(g,x,5,z,2.1,1.2,mats.gold,10);
      }
      makeBox(g,0,17,0,23,18,23,main);
      makeBox(g,0,27,0,19,3,19,mats.trim);
      makeBox(g,0,18,12,14,10,1.4,dark);
      const panelGlass=new THREE.MeshStandardMaterial({color:0x57d7e8,metalness:.34,roughness:.18,emissive:0x0a5064,emissiveIntensity:.82});
      makeBox(g,0,19.5,13,10,5.2,.6,panelGlass,false);
      for(let i=0;i<4;i++){
        const lampMat=mat([0x59d7b2,0x5ec6ed,0xe5bd63,0xd77b68][i],.35,.2,[0x154a39,0x123d59,0x584013,0x501e1b][i]);
        makeSphere(g,-4.2+i*2.8,11,13.2,.75,lampMat);
      }
      for(const x of [-8,8]){
        pipe(x,10,-10,x,30,-10,1.05,mats.trim);
        pipe(x,30,-10,x,33,-5,1.05,mats.gold);
        makeCyl(g,x,33,-5,2.1,2,mats.dark,12);
      }
      for(let row=0;row<4;row++)for(let col=0;col<5;col++){
        makeBox(g,-8+col*4,10+row*2,-13.1,.6,1.1,.55,mats.trim);
      }
      const rotor=new THREE.Group();rotor.position.set(0,30,0);g.add(rotor);anim.spin=rotor;
      makeCyl(rotor,0,0,0,4.8,2,mats.gold,14);
      for(let i=0;i<6;i++){
        const angle=i*Math.PI/3;
        const blade=makeBox(rotor,Math.sin(angle)*5,0,Math.cos(angle)*5,2.1,.9,7,mats.cyan);
        blade.rotation.y=angle;
      }
      ring(13,.45,7,mats.cyan);
      lamp(0,31,0,0x55d7e8,.42);
    }
    enhancePremiumMachineModel(THREE,b,g,anim,{
      makeBox,makeCyl,makeSphere,pipe,ring,lamp,mat,mats,highEndDevice,
      factoryFrameMaterial,factoryGraphiteMaterial,factoryGlassMaterial,factoryBlueMaterial,factorySafetyMaterial
    });
    if(!isConveyor&&b.type!=="fluidPipe"&&b.type!=="fluidValve"){
      // Physical status tower mirrors the authoritative simulation state.
      const tower=new THREE.Group();tower.name="machine-status-beacon";tower.position.set(12.6,0,12.6);g.add(tower);
      makeCyl(tower,0,24,0,1.05,13,factoryFrameMaterial,8);
      makeBox(tower,0,28,0,6.2,13,5.8,factoryGraphiteMaterial,false);
      makeBox(tower,0,28,-3.05,4.8,11,.35,factoryFrameMaterial,false);
      const createLens=(color,y)=>{
        const material=new THREE.MeshStandardMaterial({color:0x26323a,metalness:.12,roughness:.2,emissive:color,emissiveIntensity:.015});
        const lens=makeSphere(tower,0,y,3.05,1.08,material);
        lens.scale.set(1.02,1.12,.72);lens.castShadow=false;lens.receiveShadow=false;
        return lens;
      };
      anim.statusBeacon={
        running:createLens(0x51dfa5,32.0),
        warning:createLens(0xf3c56b,28.0),
        fault:createLens(0xff6874,24.0)
      };
    }
    const glow=new THREE.Mesh(new THREE.TorusGeometry(b.type==="fusion"?15:11,.65,8,40),new THREE.MeshBasicMaterial({color:active?0x5de5d4:0x496c7c,transparent:true,opacity:active ? .88 : .2}));
    glow.rotation.x=Math.PI/2;glow.position.y=5;g.add(glow);anim.glow=glow;
    if(anim.orb)anim.orb.userData.baseScale=anim.orb.scale.clone();
    syncOutputVisual(g,anim,b);
    g.userData={...anim,stateRef:b,cell:{x:b.x,z:b.y,floor:Math.max(0,Math.floor(Number(b.floor)||0))},targetKind:{kind:"building",type:b.type,uid:b.uid}};
    const assetFamily=factoryMachineAssetLoader?.resolve(b.type);
    if(assetFamily){
      const proceduralFallback=new THREE.Group();
      proceduralFallback.name="procedural-machine-fallback";
      const keep=new Set([anim.itemGroup,anim.outputMesh,anim.glow,anim.statusBeacon].filter(Boolean));
      for(const child of [...g.children]){
        if(keep.has(child))continue;
        g.remove(child);proceduralFallback.add(child);
      }
      g.add(proceduralFallback);anim.proceduralFallback=proceduralFallback;
      const buildEpoch=factoryBuildEpoch;
      if(lowEndDevice){
        factoryVisualAudit.machineGlbSkippedLowEnd++;
      }else{
        factoryMachineAssetLoader.load(b.type).then(instance=>{
          if(!instance||buildEpoch!==factoryBuildEpoch||g.parent!==machineRoot)return;
          instance.name="blender-machine-"+assetFamily;
          g.add(instance);
          proceduralFallback.visible=false;
          anim.glbRoot=instance;
          anim.glbAnimatedParts=instance.userData.factoryAnimatedParts||[];
          anim.glbAnimationMixer=instance.userData.factoryAnimationMixer||null;
          anim.glbAnimationActions=instance.userData.factoryAnimationActions||[];
          anim.glbAnimationPlaying=false;
          anim.glbLastAnimationAt=0;
          factoryVisualAudit.machineGlbLoadedInstances++;
        }).catch(error=>{
          if(buildEpoch!==factoryBuildEpoch||g.parent!==machineRoot)return;
          proceduralFallback.visible=true;
          factoryVisualAudit.machineGlbFailedInstances++;
          console.warn("Factory machine GLB fallback retained:",assetFamily,error);
        });
      }
    }
  }
  function addPlayer(state){
    const g=new THREE.Group();g.position.set(state.player.x*32,(state.player.layer==="mine"?mineFloorY(state.player.mineLevel):surfaceY(state,state.player.x,state.player.y)+Math.max(0,Math.floor(Number(state.player.floor)||0))*38)+1,state.player.y*32);markerRoot.add(g);playerModel=g;
    const model=createPremiumEngineerModel(THREE,g);
    g.userData={legs:model.legs,arms:model.arms,head:model.head};
  }
  let trackedNodes=null,trackedMineDeposits=null,trackedFlattened=null,trackedFoundation=null,stateIdentityRevision=0,lastVisibilityRevision=null;
  let trackedBuildings=null,trackedSceneRevision=-1,cachedMachineLayoutSignature="";
  function signature(s){
    if(s.nodes!==trackedNodes||s.mineDeposits!==trackedMineDeposits||s.flattened!==trackedFlattened||s.foundation!==trackedFoundation){trackedNodes=s.nodes;trackedMineDeposits=s.mineDeposits;trackedFlattened=s.flattened;trackedFoundation=s.foundation;stateIdentityRevision++;}
    const sceneVersion=Number(s.sceneRevision)||0,buildings=s.buildings||[];
    if(trackedBuildings!==buildings||trackedSceneRevision!==sceneVersion){
      trackedBuildings=buildings;trackedSceneRevision=sceneVersion;
      cachedMachineLayoutSignature=buildings.map(b=>[b.uid,b.type,b.x,b.y,b.dir,b.variant].join(":")).join("|");
    }
    return [sceneVersion,stateIdentityRevision,s.worldVersion,s.player?.layer,s.player?.mineLevel,cachedMachineLayoutSignature].join(";");
  }
  function render(state){
    if(!state)return;resizeIfNeeded();const sig=signature(state);if(sig!==lastSignature){rebuild(state);lastSignature=sig;rebuildCount++;}
    renderCount++;
    const gateOpen=state.industrial?.doors?.factoryGateOpen===true;
    const now=performance.now(),gateDelta=lastGateAnimationAt?Math.min(.05,Math.max(0,(now-lastGateAnimationAt)/1000)):1/60;
    lastGateAnimationAt=now;
    const reducedMotion=state.settings?.reducedMotion===true,targetProgress=gateOpen?1:0;
    for(const leaf of factoryGateLeaves){
      leaf.progress=reducedMotion?targetProgress:Math.max(0,Math.min(1,leaf.progress+Math.sign(targetProgress-leaf.progress)*gateDelta/.62));
      const eased=leaf.progress*leaf.progress*(3-2*leaf.progress);
      leaf.group.position.x=leaf.closedX+(leaf.openX-leaf.closedX)*eased;
    }
    activeViewMode=state.player?.viewMode==="map"?"map":state.player?.viewMode==="third"?"third":"first";
    const inMine=state.player?.layer==="mine";stateLayerForPicking=inMine?"mine":"surface";
    if(state.visibilityRevision!==lastVisibilityRevision){addSeenNodeModels(state);lastVisibilityRevision=state.visibilityRevision;}
    syncMeatDropModels(state);
    syncCargoCrateModels(state);
    const selectedMachine=!inMine&&state.selectedBuilding?(state.buildings||[]).find(b=>b.uid===state.selectedBuilding):null;
    selectionRoot.visible=!!selectedMachine;
    if(selectedMachine)selectionRoot.position.set(selectedMachine.x*32,surfaceY(state,selectedMachine.x,selectedMachine.y)+3,selectedMachine.y*32);
    worldRoot.visible=!inMine;machineRoot.visible=!inMine;nodeRoot.visible=!inMine;cargoRoot.visible=!inMine;mineRoot.visible=inMine;markerRoot.visible=true;
    const hover=state.hoverCell,showHover=!inMine&&!!hover&&!!(state.selectedBuild||state.selectedLandTool);hoverRoot.visible=showHover;
    if(showHover){const h=surfaceY(state,hover.x,hover.y);hoverRoot.position.set(hover.x*32,h+2.2,hover.y*32);const color=state.canBuildPreview?0x6de4bb:0xf2a46e;hoverFillMaterial.color.setHex(color);hoverEdgeMaterial.color.setHex(color);}
    if(inMine){activeViewMode=state.player?.viewMode==="third"?"third":"first";updateGameCamera(state);if(playerModel)playerModel.visible=activeViewMode!=="first";firstPersonRig.visible=activeViewMode==="first";}
    else if(activeViewMode==="map"){cameraUpdate();camera=mapCamera;scene.fog.density=Math.min(currentTierConfig.fogDensity,.00014);if(playerModel)playerModel.visible=true;firstPersonRig.visible=false;}else{scene.fog.density=currentTierConfig.fogDensity;updateGameCamera(state);}
    const t=performance.now()*.001;if(renderer.shadowMap.enabled)sun.intensity=2.25+Math.sin(t*.08)*.18;
    const animateDecorations=renderCount%currentTierConfig.animationStride===0;
    if(animateDecorations&&highEndDevice&&!state.paused&&factoryVentBladeMesh){
      const ventDummy=new THREE.Object3D();
      for(let fanIndex=0;fanIndex<factoryVentFans.length;fanIndex++){
        const fan=factoryVentFans[fanIndex],spin=now*.001*(fanIndex%2?1.2:-1);
        for(let blade=0;blade<5;blade++){
          const angle=blade*Math.PI*2/5;
          ventDummy.position.set(fan.x+Math.cos(angle)*1.55,fan.y,fan.z+Math.sin(angle)*1.55);
          ventDummy.rotation.set(0,-angle+.38+spin,0);ventDummy.scale.set(1,1,1);ventDummy.updateMatrix();
          factoryVentBladeMesh.setMatrixAt(fanIndex*5+blade,ventDummy.matrix);
        }
      }
      factoryVentBladeMesh.instanceMatrix.needsUpdate=true;
    }
    const animationOrigin=activeViewMode==="map"?target:gameCamera.position;
    const animationRange=Math.max(600,Number(currentTierConfig.animationRange)||1350);
    const animationRangeSquared=animationRange*animationRange;
    if(!inMine)machineRoot.children.forEach(g=>{
      const a=g.userData||{},b=a.stateRef;
      if(a.glbRoot&&a.proceduralFallback){
        const lodDistance=g.position.distanceTo(camera.position);
        const showHighDetail=resolveFactoryMachineLod(lodDistance,currentTierConfig.id)==="glb";
        if(a.glbRoot.visible!==showHighDetail)factoryVisualAudit.machineLodSwitchCount++;
        a.glbRoot.visible=showHighDetail;
        a.proceduralFallback.visible=!showHighDetail;
      }
      const dx=g.position.x-animationOrigin.x,dz=g.position.z-animationOrigin.z;
      if(dx*dx+dz*dz>animationRangeSquared)return;
      if(!b)return;
      syncBeltItemVisual(a,b);syncOutputVisual(g,a,b);
      const presentation=resolveMachinePresentation({status:b.status,condition:b.condition});
      if(a.statusBeacon){
        const signal=presentation.signal==="complete"?"running":presentation.signal;
        const pulse=getMachineSignalIntensity(presentation.signal,t,reducedMotion);
        for(const [name,lens] of Object.entries(a.statusBeacon)){
          const lit=signal===name;
          lens.material.color.setHex(lit?0xf4fbff:0x26323a);
          lens.material.emissiveIntensity=lit?.62+.88*pulse:.015;
          const scale=lit?1+.045*pulse:.86;
          lens.scale.set(1.02*scale,1.12*scale,.72*scale);
        }
      }
      const running=presentation.operating&&!state.paused;
      // Cargo movement is core factory feedback, so it updates on every rendered
      // frame. Only secondary machine decoration is reduced on weaker devices.
      if(animateDecorations){
        if(a.fan&&running){if(a.type==="wind")a.fan.rotation.z=t*2.8;else a.fan.rotation.y=t*2.5;}
        if(a.spin&&running)a.spin.rotation.y=t*1.7;
        if(running){
          for(let i=0;i<(a.rollers||[]).length;i++)a.rollers[i].rotation.x=t*4*(i%2?-1:1);
          for(let i=0;i<(a.rings||[]).length;i++)a.rings[i].rotation.y=t*(i%2?.34:-.27);
          for(let i=0;i<(a.arms||[]).length;i++)a.arms[i].rotation.z=Math.sin(t*1.8+i*.8)*.32;
          for(let i=0;i<(a.pistons||[]).length;i++){const m=a.pistons[i];if(m.geometry?.type==="BoxGeometry"&&Number.isFinite(m.userData.baseY))m.position.y=m.userData.baseY+Math.sin(t*4+i)*.7;else m.rotation.y=t*.8+i;}
          for(let i=0;i<(a.particles||[]).length;i++){const m=a.particles[i];m.position.y=29+Math.sin(t*2.5+i*1.4)*1.2;m.scale.setScalar(.92+Math.sin(t*3+i)*.12);}
        }
        if(a.glbAnimationMixer&&a.glbAnimationActions?.length){
          const delta=a.glbLastAnimationAt?Math.max(0,Math.min(.1,(now-a.glbLastAnimationAt)/1000)):1/60;
          a.glbLastAnimationAt=now;
          if(running){
            if(!a.glbAnimationPlaying){
              for(const action of a.glbAnimationActions)action.reset().play();
              a.glbAnimationPlaying=true;
            }
            a.glbAnimationMixer.update(delta);
          }else if(a.glbAnimationPlaying){
            for(const action of a.glbAnimationActions)action.stop();
            a.glbAnimationMixer.setTime(0);
            a.glbAnimationPlaying=false;
          }
        }else{
          for(const part of a.glbAnimatedParts||[]){
            const object=part.object,role=part.role||"";
            if(/rotor|roller|shaft|reel|drill|ring/.test(role)){
              object.rotation.y=part.baseRotation.y+(running?t*1.45:0);
            }else if(role.includes("gauge_needle")){
              object.rotation.z=part.baseRotation.z+(running?Math.sin(t*1.7)*.24:0);
            }else if(/piston|shutter|press|platform|crystal_core/.test(role)){
              object.position.y=part.basePosition.y+(running?Math.sin(t*3.8)*.18:0);
            }else{
              object.rotation.y=part.baseRotation.y+(running?Math.sin(t*1.2)*.12:0);
            }
          }
        }
        if(a.orb){const p=running?1+Math.sin(t*2.2)*.045:1,v=a.orb.userData.baseScale||new THREE.Vector3(1,1,1);a.orb.scale.set(v.x*p,v.y*p,v.z*p);}
        if(a.outputMesh){const v=a.outputMesh.userData.baseScale||new THREE.Vector3(1,1,1);a.outputMesh.position.y=24+(running?Math.sin(t*2.1)*1.1:0);a.outputMesh.rotation.y=running?t*.65:0;a.outputMesh.scale.set(v.x,v.y,v.z);}
        if(a.glow)a.glow.material.opacity=running ? .66+Math.sin(t*4)*.18 : .18;
      }
      if(a.itemGroup&&b.item){const p=clamp((b.moveTimer||0)/.75,0,1),n=a.itemGroup.children.length,cols=Math.min(6,n),rows=Math.ceil(n/cols);for(let i=0;i<n;i++){const m=a.itemGroup.children[i];m.position.x=((i%cols)-(cols-1)/2)*3.0;m.position.z=-((Math.floor(i/cols)-(rows-1)/2)*3.0)-(p-.5)*18;m.position.y=8.6+Math.sin(t*5+i)*.18;m.rotation.y=t*1.5+i*.45;m.rotation.x=Math.sin(t*2+i)*.1;}}
    });
    if(animateDecorations&&!inMine&&!state.paused)nodeGroupsByKey.forEach(g=>{
      const d=g.userData?.wildDori;if(!d)return;
      const dx=g.position.x-animationOrigin.x,dz=g.position.z-animationOrigin.z;
      if(dx*dx+dz*dz>animationRangeSquared)return;
      const t=performance.now()*.001,angle=t*.52+d.phase;
      const distance=d.hostile?11:34;
      if(!d.stationary){
        g.position.x=d.baseX+Math.sin(angle)*distance;
        g.position.z=d.baseZ+Math.cos(angle*.83)*distance*.76;
        g.rotation.y=Math.cos(angle)>.1?Math.PI/2:Math.cos(angle)<-.1?-Math.PI/2:0;
      }
      d.tail.rotation.z=Math.sin(t*7+d.phase)*.42;
      g.position.y=d.baseY+Math.sin(t*2.8+d.phase)*.08;
    });
    if(animateDecorations&&!inMine)nodeDropGroups.forEach(group=>{const data=group.userData||{};group.position.y=(Number(data.baseY)||0)+Math.sin(t*2.4+(Number(data.phase)||0))*1.05;group.rotation.y=Math.sin(t*.9+(Number(data.phase)||0))*.12;});
    if(playerModel){const m=state.playerMotion||{x:state.player.x,z:state.player.y,moving:false};const base=state.player?.layer==="mine"?mineFloorY(state.player.mineLevel):surfaceY(state,Math.floor(m.x+.5),Math.floor(m.z+.5));const floorOffset=state.player?.layer==="mine"?0:Math.max(0,Math.floor(Number(state.player?.floor)||0))*38;playerModel.position.set(m.x*32,base+floorOffset+1+(Number(m.y)||0)+Math.sin(t*3)*(m.moving ? .13 : .025),m.z*32);if(playerRing){playerRing.position.set(m.x*32,base+floorOffset+2+(Number(m.y)||0),m.z*32);playerRing.visible=state.player?.layer!=="mine";}playerModel.rotation.y=m.yaw??m.facing??0;const swing=m.moving ? Math.sin(t*9)*.48 : Math.sin(t*1.5)*.035;(playerModel.userData.legs||[]).forEach((leg,i)=>leg.rotation.x=swing*(i%2?-1:1));(playerModel.userData.arms||[]).forEach((arm,i)=>arm.rotation.x=m.moving?Math.sin(t*9+i*Math.PI)*.38:0);}
    if(postComposer&&bloomActive&&postRenderPass){postRenderPass.camera=camera;postComposer.render();}
    else renderer.render(scene,camera);
    recordRenderedFrame();
  }
  function resizeIfNeeded(){const r=canvas.getBoundingClientRect();if(Math.abs(r.width-width)>1||Math.abs(r.height-height)>1)resize();}
  function recordRenderedFrame(){
    renderWindowCount++;
    const now=performance.now();
    if(lastRenderTimestamp>0)performanceGovernor.recordRenderFrame(now-lastRenderTimestamp);
    lastRenderTimestamp=now;
    const duration=now-renderWindowStart;
    if(duration>=1000){
      measuredRenderFps=Math.round(renderWindowCount*1000/duration);
      renderWindowCount=0;renderWindowStart=now;
    }
  }
  function adaptPerformanceFrame(frameMs){
    const changed=performanceGovernor.pushFrame(frameMs);
    if(changed){
      const nextTier=PERFORMANCE_TIERS.find(tier=>tier.id===changed.tier);
      if(nextTier)applyPerformanceTier(nextTier);
    }
    return getPerformanceStatus();
  }
  function recordSimulationCost(costMs){performanceGovernor.recordSimulationCost(costMs);}
  async function validateFactoryMachineAsset(type){
    if(!factoryMachineAssetLoader)return {available:false,reason:"renderer-or-loader-unavailable"};
    const family=factoryMachineAssetLoader.resolve(type);
    if(!family)return {available:false,reason:"unsupported-catalogue-type"};
    let model;
    try{model=await factoryMachineAssetLoader.load(type);}
    catch(error){return {available:false,reason:"load-failed",family,error:String(error?.message||error)};}
    if(!model)return {available:false,reason:"asset-not-found",family};
    let meshCount=0,triangleCount=0,textureMapCount=0;
    const materials=new Set(),texturedMaterials=new Set();
    model.traverse(object=>{
      if(!object.isMesh)return;
      meshCount++;
      if(object.geometry?.index)triangleCount+=Math.floor(object.geometry.index.count/3);
      else triangleCount+=Math.floor((object.geometry?.attributes?.position?.count||0)/3);
      for(const material of Array.isArray(object.material)?object.material:[object.material]){
        if(!material)continue;
        materials.add(material);
        for(const slot of ["map","roughnessMap","normalMap","emissiveMap","aoMap"]){
          const texture=material[slot];
          if(texture?.isTexture){
            textureMapCount++;
            texturedMaterials.add(material);
            if(!texture.image||!(texture.image.width>0)||!(texture.image.height>0))throw new Error("Factory GLB has an unloaded "+slot+" texture");
          }
        }
      }
    });
    const bounds=new THREE.Box3().setFromObject(model),size=new THREE.Vector3();
    bounds.getSize(size);
    const animatedParts=model.userData.factoryAnimatedParts||[];
    const animationMixer=model.userData.factoryAnimationMixer;
    const animationActions=model.userData.factoryAnimationActions||[];
    let nativeAnimationMoves=false;
    if(animationMixer&&animationActions.length&&animatedParts.length){
      const before=animatedParts.map(part=>({
        position:part.object.position.clone(),
        quaternion:part.object.quaternion.clone(),
        scale:part.object.scale.clone()
      }));
      animationActions[0].reset().play();
      animationMixer.update(.12);
      nativeAnimationMoves=animatedParts.some((part,index)=>
        before[index].position.distanceTo(part.object.position)>.0001||
        before[index].quaternion.angleTo(part.object.quaternion)>.0001||
        before[index].scale.distanceTo(part.object.scale)>.0001
      );
      animationActions.forEach(action=>action.stop());
      animationMixer.setTime(0);
    }
    return {
      available:true,family,meshCount,triangleCount,materialCount:materials.size,
      texturedMaterialCount:texturedMaterials.size,textureMapCount,
      animatedPartCount:animatedParts.length,
      animationClipCount:model.userData.factoryAnimationClipCount||0,
      animationTrackCount:model.userData.factoryAnimationTrackCount||0,
      animationActionCount:animationActions.length,
      animationMixerAvailable:!!animationMixer,
      nativeAnimationMoves,
      bounds:{width:Number(size.x.toFixed(3)),height:Number(size.y.toFixed(3)),depth:Number(size.z.toFixed(3))},
      grounded:Math.abs(bounds.min.y)<.08
    };
  }
  function getPerformanceStatus(){
    const snapshot=performanceGovernor.snapshot();
    return {
      ...snapshot,backend:"webgl",fps:measuredRenderFps,renderFps:measuredRenderFps,
      rafFps:snapshot.fps,frameP50Ms:snapshot.frameP50Ms,frameP95Ms:snapshot.frameP95Ms,
      pixelRatio:Number(currentPixelRatio.toFixed(2)),basePixelRatio:Number(basePixelRatio.toFixed(2)),
      shadowEnabled:renderer.shadowMap.enabled,drawCalls:renderer.info.render.calls,
      triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,
      textures:renderer.info.memory.textures,terrainChunks:terrainChunks.length,
      nodeBatchDrawCalls:nodeBatchMeshes.filter(m=>m.count>0).length,
      nodeBatchInstances:nodeBatchMeshes.reduce((n,m)=>n+m.count,0),renderCount,rebuildCount
    };
  }
  function pickTile(clientX,clientY){if(stateLayerForPicking==="mine")return null;const r=canvas.getBoundingClientRect();pointer.x=((clientX-r.left)/r.width)*2-1;pointer.y=-((clientY-r.top)/r.height)*2+1;raycaster.setFromCamera(pointer,camera);const hit=terrainChunks.length?raycaster.intersectObjects(terrainChunks,false)[0]:null;if(!hit?.point)return null;const x=Math.floor(hit.point.x/32+.5),z=Math.floor(hit.point.z/32+.5);return x>=0&&z>=0&&x<WORLD_W&&z<WORLD_H?{x,y:z,z}:null;}
  function pan(dx,dy){const scale=1/zoom;target.x=clamp(target.x-dx*1.6*scale,0,(WORLD_W-1)*32);target.z=clamp(target.z-dy*1.6*scale,0,(WORLD_H-1)*32);cameraUpdate();}
  function setZoom(value){zoom=clamp(value,.55,1.8);if(activeViewMode==="map"){cameraUpdate()}else{gameCamera.fov=clamp(74-(zoom-1)*38,52,88);gameCamera.updateProjectionMatrix();}}
  function center(x,y){target.set(x*32,terrainHeightAt(x,y),y*32);cameraUpdate();}
  function orbit(dx,dy){yaw-=dx*0.004;pitch=clamp(pitch+dy*0.003,0.42,1.25);cameraUpdate();}
  applyPerformanceTier(currentTierConfig);
  resize();cameraUpdate();
  return {backend:"webgl",render,pickTile,pickTarget,pickTargetAt,projectWorldPoint,pan,orbit,setZoom,center,refreshCargoVisuals(){let refreshed=0;for(const group of machineRoot.children){const anim=group.userData||{},building=anim.stateRef;if(!building)continue;if(anim.itemGroup)syncBeltItemVisual(anim,building);syncOutputVisual(group,anim,building);refreshed++;}return refreshed;},setViewMode(mode){activeViewMode=mode==="map"?"map":mode==="third"?"third":"first";if(activeViewMode==="map"){camera=mapCamera;cameraUpdate();}else{camera=gameCamera;gameCamera.fov=74;gameCamera.updateProjectionMatrix();}},adaptPerformanceFrame,recordSimulationCost,getRenderIntervalMs:()=>currentTierConfig.renderIntervalMs,getPerformanceStatus,inspect(){const belts=machineRoot.children.filter(g=>g.userData?.itemGroup);return {machineCount:machineRoot.children.length,beltCount:belts.length,beltItemMeshes:belts.reduce((n,g)=>n+g.userData.itemGroup.children.length,0),beltItemPositions:belts.flatMap(g=>g.userData.itemGroup.children.map(m=>m.position.z)),adaptiveBeltTilts:machineRoot.children.filter(g=>g.userData?.type==="beltAdaptive").map(g=>g.userData.adaptiveSlope),viewMode:activeViewMode,lockedPlotWallMeshes:lockedWallHitMeshes.length,factoryVisualAudit:{...factoryVisualAudit,postProcessingReady,bloomActive,environmentHDR:factoryEnvironmentHDR,environmentPMREM:factoryEnvironmentPMREM,machineLodHighDetailInstances:machineRoot.children.filter(g=>g.userData?.glbRoot?.visible).length,machineLodProceduralInstances:machineRoot.children.filter(g=>g.userData?.glbRoot&&g.userData?.proceduralFallback?.visible).length},factoryGateLeafCount:factoryGateLeaves.length,factoryGateProgress:factoryGateLeaves.length?factoryGateLeaves.reduce((sum,leaf)=>sum+leaf.progress,0)/factoryGateLeaves.length:0,factoryGateLeafPositions:factoryGateLeaves.map(leaf=>Number(leaf.group.position.x.toFixed(2))),groundMeatPickupCount:nodeDropGroups.size,groundMeatPickupIDs:[...nodeDropGroups.keys()],cargoCrateCount:cargoGroupsById.size,cargoCrateIDs:[...cargoGroupsById.keys()],carriedCargoCount:[...cargoGroupsById.values()].filter(group=>group.userData?.carried).length,cameraCollision:{...cameraCollisionState,position:{x:gameCamera.position.x,y:gameCamera.position.y,z:gameCamera.position.z}},playerVisible:!!playerModel?.visible,firstPersonHandsVisible:!!firstPersonRig.visible,worldWidth:WORLD_W,worldHeight:WORLD_H,mineLevels:5,terrainChunkCount:terrainChunks.length,terrainGeometryType:terrainChunks[0]?.geometry?.type||"",terrainSurfaceModel:terrainChunks[0]?.geometry?.userData?.surfaceModel||"",terrainVertexCount:terrainChunks.reduce((n,m)=>n+(m.geometry?.attributes?.position?.count||0),0),terrainIndexCount:terrainChunks.reduce((n,m)=>n+(m.geometry?.index?.count||0),0),terrainSubdivisionsPerTile:terrainChunks[0]?.geometry?.userData?.subdivisionsPerTile||0,terrainSampleHeight:terrainHeightAt(32.173,52.417),treeCanopyLayers:nodeBatches?.meatTreeCrownTop?3:nodeBatches?.woodCrownTop?3:0,doriCanopyLayers:nodeBatches?.meatTreeCrownTop?3:0,renderCount,rebuildCount,pixelRatio:renderer.getPixelRatio(),basePixelRatio,shadowEnabled:renderer.shadowMap.enabled,qualityTier:currentTierConfig.id,deviceProfile:{...deviceProfile},undergroundResourceNodes:mineRoot.children.filter(g=>g.userData?.targetKind?.kind==="resource").length,nodeBatchDrawCalls:nodeBatchMeshes.filter(m=>m.count>0).length,nodeBatchInstances:nodeBatchMeshes.reduce((n,m)=>n+m.count,0)};},inspectPerformance(){return getPerformanceStatus();},validateFactoryMachineAsset,get zoom(){return zoom;}};
}
