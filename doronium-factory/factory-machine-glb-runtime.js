const FAMILY_TYPES = Object.freeze({
  compressor:["catalog_compressor","catalog_high_pressure_compressor","catalog_ultra_compressor","catalog_doronium_compressor"],
  furnace:["catalog_furnace","catalog_electric_furnace","catalog_doronium_furnace","catalog_auto_furnace","catalog_auto_electric_furnace","catalog_heater"],
  refinery:["catalog_refinery","catalog_rolling_mill","catalog_oil_drill","catalog_rapid_cooler"],
  sorter:["catalog_sorter","catalog_quality_checker","catalog_auto_quality_checker","catalog_shape_converter"],
  merger:["catalog_merger"],
  distributor:["catalog_distributor","catalog_magnetic_inserter","catalog_item_copier"],
  packager:["catalog_packager_1","catalog_packager_2","catalog_packager_3","catalog_shipping_center","catalog_auto_crafter"],
  conveyor:["catalog_maglev_conveyor","catalog_wood_bridge","catalog_iron_bridge","catalog_concrete_bridge"],
  elevator:["catalog_item_elevator","catalog_water_elevator","catalog_maglev_elevator"],
  generator:["catalog_solar_panel","catalog_wind_turbine","catalog_thermal_generator","catalog_doronium_generator","catalog_air_conditioner","catalog_fan"],
  battery:["catalog_energy_battery","catalog_large_energy_battery","catalog_transformer","catalog_control_computer"],
  fusion:["catalog_doronium_fusion"],
  miner:["catalog_auto_miner","catalog_carbon_extractor","catalog_resource_copier","catalog_dori_harvester"]
});
const TYPE_TO_FAMILY = new Map(Object.entries(FAMILY_TYPES).flatMap(([family,types])=>types.map(type=>[type,family])));
const COMPONENTS = {
  5121:{bytes:1,Type:Uint8Array,read:(v,o)=>v.getUint8(o)},
  5123:{bytes:2,Type:Uint16Array,read:(v,o)=>v.getUint16(o,true)},
  5125:{bytes:4,Type:Uint32Array,read:(v,o)=>v.getUint32(o,true)},
  5126:{bytes:4,Type:Float32Array,read:(v,o)=>v.getFloat32(o,true)}
};
const ITEM_SIZE = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4};

const MACHINE_LOD_DISTANCE = Object.freeze({high:480,balanced:330,performance:210,emergency:120});
export function resolveFactoryMachineLod(distance,tier="balanced"){
  const limit=MACHINE_LOD_DISTANCE[tier]??MACHINE_LOD_DISTANCE.balanced;
  return Number.isFinite(Number(distance))&&Number(distance)<=limit?"glb":"procedural";
}

export const FACTORY_MACHINE_ASSET_FAMILIES = Object.freeze(Object.keys(FAMILY_TYPES));
export function resolveFactoryMachineAssetFamily(type){return TYPE_TO_FAMILY.get(String(type||""))||null;}

export function parseFactoryMachineGLB(input){
  const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
  if(bytes.byteLength<20)throw new Error("Factory GLB is smaller than its header");
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint32(0,true)!==0x46546c67)throw new Error("Factory GLB signature is invalid");
  if(view.getUint32(4,true)!==2)throw new Error("Factory GLB must use glTF 2.0");
  const total=view.getUint32(8,true);
  if(total!==bytes.byteLength)throw new Error("Factory GLB declared length does not match the buffer");
  let offset=12,document=null,binary=null;
  while(offset+8<=total){
    const length=view.getUint32(offset,true),kind=view.getUint32(offset+4,true);offset+=8;
    const end=offset+length;if(end>total)throw new Error("Factory GLB chunk exceeds its boundary");
    if(kind===0x4e4f534a)document=JSON.parse(new TextDecoder().decode(bytes.subarray(offset,end)).trim());
    if(kind===0x004e4942)binary=bytes.subarray(offset,end);
    offset=end;
  }
  if(!document||!binary)throw new Error("Factory GLB requires JSON and BIN chunks");
  if(document.asset?.version!=="2.0")throw new Error("Factory GLB asset metadata is not glTF 2.0");
  return {document,binaryChunk:binary};
}

function accessor(document,binary,index){
  const a=document.accessors?.[index],b=document.bufferViews?.[a?.bufferView];
  const c=COMPONENTS[a?.componentType],n=ITEM_SIZE[a?.type];
  if(!a||a.sparse||!b||b.buffer!==0||!c||!n)throw new Error("Factory GLB accessor is unsupported");
  const stride=b.byteStride||c.bytes*n,start=(b.byteOffset||0)+(a.byteOffset||0);
  const end=start+Math.max(0,a.count-1)*stride+c.bytes*n;
  if(end>binary.byteLength)throw new Error("Factory GLB accessor exceeds BIN chunk");
  const data=new DataView(binary.buffer,binary.byteOffset,binary.byteLength),array=new c.Type(a.count*n);
  for(let i=0;i<a.count;i++)for(let j=0;j<n;j++)array[i*n+j]=c.read(data,start+i*stride+j*c.bytes);
  return {array,itemSize:n};
}

export function createFactoryMachineMaterial(THREE,definition={},resolveTexture=()=>null){
  const pbr=definition.pbrMetallicRoughness||{},extensions=definition.extensions||{};
  const color=pbr.baseColorFactor||[.72,.78,.8,1],emission=definition.emissiveFactor||[0,0,0];
  const transmission=extensions.KHR_materials_transmission?.transmissionFactor||0;
  const emissiveStrength=extensions.KHR_materials_emissive_strength?.emissiveStrength||1;
  const alpha=Math.max(0,Math.min(1,Number(color[3]??1)));
  const options={
    color:new THREE.Color(color[0],color[1],color[2]),
    metalness:Math.max(0,Math.min(1,Number(pbr.metallicFactor)||0)),
    roughness:Math.max(.04,Math.min(1,Number(pbr.roughnessFactor??.55))),
    emissive:new THREE.Color(emission[0]||0,emission[1]||0,emission[2]||0),
    emissiveIntensity:Math.max(0,Number(emissiveStrength)||1),
    opacity:alpha,
    transparent:definition.alphaMode==="BLEND"||alpha<.999,
    depthWrite:definition.alphaMode!=="BLEND",
    alphaTest:definition.alphaMode==="MASK"?Math.max(0,Math.min(1,Number(definition.alphaCutoff??.5))):0,
    side:definition.doubleSided?THREE.DoubleSide:THREE.FrontSide
  };
  const baseMap=resolveTexture(pbr.baseColorTexture,"color");
  const roughnessMap=resolveTexture(pbr.metallicRoughnessTexture,"linear");
  const normalMap=resolveTexture(definition.normalTexture,"linear");
  const emissiveMap=resolveTexture(definition.emissiveTexture,"color");
  const aoMap=resolveTexture(definition.occlusionTexture,"linear");
  if(baseMap)options.map=baseMap;
  if(roughnessMap){
    // glTF packs metallic into B and roughness into G of one shared texture.
    options.metalnessMap=roughnessMap;
    options.roughnessMap=roughnessMap;
  }
  if(normalMap)options.normalMap=normalMap;
  if(Number.isFinite(Number(definition.normalTexture?.scale))&&THREE.Vector2){
    const normalStrength=Math.max(0,Number(definition.normalTexture.scale));
    options.normalScale=new THREE.Vector2(normalStrength,normalStrength);
  }
  if(emissiveMap)options.emissiveMap=emissiveMap;
  if(aoMap){
    options.aoMap=aoMap;
    options.aoMapIntensity=Math.max(0,Math.min(1,Number(definition.occlusionTexture?.strength??1)));
  }
  if(transmission>0&&THREE.MeshPhysicalMaterial){
    return new THREE.MeshPhysicalMaterial({
      ...options,
      transmission:Math.max(0,Math.min(1,Number(transmission)||0)),
      thickness:Math.max(0,Number(extensions.KHR_materials_volume?.thicknessFactor)||.08),
      ior:Math.max(1,Math.min(2.333,Number(extensions.KHR_materials_ior?.ior)||1.5))
    });
  }
  return new THREE.MeshStandardMaterial(options);
}

function gltfSamplerValue(value,THREE,axis){
  if(value===33071)return THREE.ClampToEdgeWrapping;
  if(value===33648)return THREE.MirroredRepeatWrapping;
  if(value===10497)return THREE.RepeatWrapping;
  return THREE.RepeatWrapping;
}
function gltfMinFilter(value,THREE){
  return ({
    9728:THREE.NearestFilter,9729:THREE.LinearFilter,
    9984:THREE.NearestMipmapNearestFilter,9985:THREE.LinearMipmapNearestFilter,
    9986:THREE.NearestMipmapLinearFilter,9987:THREE.LinearMipmapLinearFilter
  })[value]??THREE.LinearMipmapLinearFilter;
}
function gltfMagFilter(value,THREE){
  return value===9728?THREE.NearestFilter:THREE.LinearFilter;
}

export async function createFactoryMachineTextureSet(THREE,document,binary,options={}){
  const imageDefs=document.images||[],textureDefs=document.textures||[];
  const bitmaps=[];
  for(const imageDef of imageDefs){
    if(!Number.isInteger(imageDef.bufferView))throw new Error("Factory GLB textures must be embedded in the binary chunk");
    const view=document.bufferViews?.[imageDef.bufferView];
    if(!view||view.buffer!==0)throw new Error("Factory GLB texture references an invalid bufferView");
    const start=Number(view.byteOffset)||0,end=start+Number(view.byteLength||0);
    if(end>binary.byteLength||end<=start)throw new Error("Factory GLB texture image exceeds the binary chunk");
    if(typeof createImageBitmap!=="function"||typeof Blob!=="function")throw new Error("This browser cannot decode embedded factory GLB textures");
    const blob=new Blob([binary.subarray(start,end)],{type:imageDef.mimeType||"image/png"});
    bitmaps.push(await createImageBitmap(blob));
  }
  const textures=new Map(),created=[];
  function resolveTexture(info,role="linear"){
    if(!info)return null;
    if(info.texCoord!==undefined&&info.texCoord!==0)throw new Error("Factory GLB uses an unsupported texture coordinate set");
    const index=info.index,definition=textureDefs[index];
    if(!definition||!Number.isInteger(definition.source)||!bitmaps[definition.source])throw new Error("Factory GLB material references a missing embedded image");
    const key=index+":"+role;
    if(textures.has(key))return textures.get(key);
    const texture=new THREE.Texture(bitmaps[definition.source]);
    texture.flipY=false;
    texture.colorSpace=role==="color"?THREE.SRGBColorSpace:THREE.NoColorSpace;
    const sampler=Number.isInteger(definition.sampler)?document.samplers?.[definition.sampler]||{}:{};
    texture.wrapS=gltfSamplerValue(sampler.wrapS,THREE,"S");
    texture.wrapT=gltfSamplerValue(sampler.wrapT,THREE,"T");
    texture.minFilter=gltfMinFilter(sampler.minFilter,THREE);
    texture.magFilter=gltfMagFilter(sampler.magFilter,THREE);
    texture.anisotropy=Math.max(1,Math.min(Number(options.anisotropy)||1,8));
    texture.needsUpdate=true;
    textures.set(key,texture);created.push(texture);
    return texture;
  }
  return {resolveTexture,textures:created,bitmaps};
}

export function createFactoryMachineAnimationClips(THREE,document,binary,nodes,objects){
  const clips=[];
  for(const [animationIndex,definition] of (document.animations||[]).entries()){
    const tracks=[];
    for(const channel of definition.channels||[]){
      const sampler=definition.samplers?.[channel.sampler];
      const nodeIndex=channel.target?.node;
      const targetObject=Number.isInteger(nodeIndex)?objects[nodeIndex]:null;
      const path=channel.target?.path;
      if(!sampler||!targetObject||!["translation","rotation","scale"].includes(path))continue;
      const input=accessor(document,binary,sampler.input);
      const output=accessor(document,binary,sampler.output);
      const expectedSize=path==="rotation"?4:3;
      if(input.itemSize!==1||output.itemSize!==expectedSize||input.array.length<2)continue;
      const property=path==="translation"?"position":path==="rotation"?"quaternion":"scale";
      const trackName=targetObject.name+"."+property;
      const Track=path==="rotation"?THREE.QuaternionKeyframeTrack:THREE.VectorKeyframeTrack;
      if(typeof Track!=="function")continue;
      const interpolation=sampler.interpolation==="STEP"?THREE.InterpolateDiscrete:THREE.InterpolateLinear;
      tracks.push(new Track(trackName,input.array,output.array,interpolation));
    }
    if(tracks.length){
      clips.push(new THREE.AnimationClip(definition.name||("factory-"+animationIndex),-1,tracks));
    }
  }
  return clips;
}

const PROTOTYPE_ANIMATIONS = new WeakMap();
const PROTOTYPE_TEXTURES = new WeakMap();

async function createPrototype(THREE,document,binary,family,options={}){
  const textureSet=await createFactoryMachineTextureSet(THREE,document,binary,options);
  const root=new THREE.Group();root.name="doronium-factory-glb-"+family;
  const nodes=document.nodes||[];
  const objects=nodes.map(node=>{
    const group=new THREE.Group();group.name=String(node.name||"");
    if(Array.isArray(node.matrix)){
      const matrix=new THREE.Matrix4().fromArray(node.matrix);
      matrix.decompose(group.position,group.quaternion,group.scale);
    }else{
      if(Array.isArray(node.translation))group.position.fromArray(node.translation);
      if(Array.isArray(node.rotation))group.quaternion.fromArray(node.rotation);
      if(Array.isArray(node.scale))group.scale.fromArray(node.scale);
    }
    const meshDef=document.meshes?.[node.mesh];
    for(const primitive of meshDef?.primitives||[]){
      if(primitive.mode!==undefined&&primitive.mode!==4)throw new Error("Factory GLB has a non-triangle primitive");
      const positionIndex=primitive.attributes?.POSITION;
      if(!Number.isInteger(positionIndex))throw new Error("Factory GLB mesh has no POSITION");
      const geometry=new THREE.BufferGeometry(),position=accessor(document,binary,positionIndex);
      geometry.setAttribute("position",new THREE.BufferAttribute(position.array,position.itemSize));
      for(const [from,to] of [["NORMAL","normal"],["TEXCOORD_0","uv"]]){
        const index=primitive.attributes?.[from];
        if(Number.isInteger(index)){const data=accessor(document,binary,index);geometry.setAttribute(to,new THREE.BufferAttribute(data.array,data.itemSize));}
      }
      if(Number.isInteger(primitive.indices)){const data=accessor(document,binary,primitive.indices);geometry.setIndex(new THREE.BufferAttribute(data.array,1));}
      if(!geometry.getAttribute("normal"))geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      const material=Number.isInteger(primitive.material)?createFactoryMachineMaterial(THREE,document.materials?.[primitive.material],textureSet.resolveTexture):new THREE.MeshStandardMaterial({color:0x9aaab0,metalness:.25,roughness:.55});
      const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.factorySharedAsset=true;group.add(mesh);
    }
    return group;
  });
  nodes.forEach((node,index)=>(node.children||[]).forEach(child=>objects[index]?.add(objects[child])));
  const roots=document.scenes?.[document.scene||0]?.nodes||nodes.map((_,i)=>i).filter(i=>!nodes.some(n=>(n.children||[]).includes(i)));
  roots.forEach(index=>objects[index]&&root.add(objects[index]));
  const animated=[];
  root.traverse(object=>{
    if(object.name.includes("_ANIM_"))animated.push({name:object.name,role:object.name.split("_ANIM_")[1]?.toLowerCase()||"part",object});
  });
  if(!animated.length)throw new Error("Factory GLB "+family+" has no named animated parts");
  const bounds=new THREE.Box3().setFromObject(root);
  if(bounds.isEmpty())throw new Error("Factory GLB "+family+" is empty");
  const size=new THREE.Vector3(),center=new THREE.Vector3();bounds.getSize(size);bounds.getCenter(center);
  const scale=26/Math.max(size.x,size.y,size.z,.001);
  root.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);root.scale.setScalar(scale);
  root.userData.factoryFamily=family;
  PROTOTYPE_ANIMATIONS.set(root,createFactoryMachineAnimationClips(THREE,document,binary,nodes,objects));
  PROTOTYPE_TEXTURES.set(root,textureSet);
  return root;
}

export function createFactoryMachineAssetLoader(THREE,options={}){
  if(!THREE)throw new TypeError("Three.js is required");
  const baseUrl=options.baseUrl||new URL("./assets/models/machines/",import.meta.url).href;
  const fetcher=options.fetch||globalThis.fetch?.bind(globalThis);
  if(typeof fetcher!=="function")throw new TypeError("fetch implementation is required");
  const cache=new Map(),failures=new Map();
  async function loadPrototype(family){
    if(failures.has(family))throw failures.get(family);
    if(!cache.has(family)){
      const pending=(async()=>{
        const response=await fetcher(new URL(family+"-v1.glb",baseUrl).href,{cache:"force-cache"});
        if(!response.ok)throw new Error("Factory model request failed ("+response.status+"): "+family);
        const parsed=parseFactoryMachineGLB(await response.arrayBuffer());
        return await createPrototype(THREE,parsed.document,parsed.binaryChunk,family,options);
      })().catch(error=>{cache.delete(family);failures.set(family,error);throw error;});
      cache.set(family,pending);
    }
    return cache.get(family);
  }
  return {
    resolve:resolveFactoryMachineAssetFamily,
    async load(type){
      const family=resolveFactoryMachineAssetFamily(type);if(!family)return null;
      const prototype=await loadPrototype(family),instance=prototype.clone(true),animated=[];
      instance.traverse(object=>{
        if(object.name.includes("_ANIM_"))animated.push({
          name:object.name,role:object.name.split("_ANIM_")[1]?.toLowerCase()||"part",object,
          basePosition:object.position.clone(),baseRotation:object.rotation.clone(),baseScale:object.scale.clone()
        });
      });
      const clips=PROTOTYPE_ANIMATIONS.get(prototype)||[];
      const mixer=clips.length&&THREE.AnimationMixer?new THREE.AnimationMixer(instance):null;
      const actions=mixer?clips.map(clip=>{
        const action=mixer.clipAction(clip);
        action.enabled=true;
        if(THREE.LoopRepeat!==undefined)action.setLoop(THREE.LoopRepeat,Infinity);
        action.stop();
        return action;
      }):[];
      instance.userData.factoryFamily=family;
      instance.userData.factoryAnimatedParts=animated;
      instance.userData.factoryAnimationClipCount=clips.length;
      instance.userData.factoryAnimationTrackCount=clips.reduce((sum,clip)=>sum+clip.tracks.length,0);
      instance.userData.factoryAnimationMixer=mixer;
      instance.userData.factoryAnimationActions=actions;
      return instance;
    },
    clearFailure(family){failures.delete(String(family||""));},
    stats(){return {cachedFamilies:cache.size,failedFamilies:[...failures.keys()]};},
    dispose(){
      for(const pending of cache.values())pending.then(root=>{
        root.traverse(object=>{
          if(object.geometry)object.geometry.dispose();
          if(object.material)(Array.isArray(object.material)?object.material:[object.material]).forEach(m=>m.dispose());
        });
        const textureSet=PROTOTYPE_TEXTURES.get(root);
        if(textureSet){
          textureSet.textures.forEach(texture=>texture.dispose());
          textureSet.bitmaps.forEach(bitmap=>bitmap.close?.());
          PROTOTYPE_TEXTURES.delete(root);
        }
      }).catch(()=>{});
      cache.clear();failures.clear();
    }
  };
}
