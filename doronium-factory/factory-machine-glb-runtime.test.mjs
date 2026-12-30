import test from "node:test";
import assert from "node:assert/strict";
import { PROFESSIONAL_MACHINE_MODEL_TYPES } from "./industrial-machine-models.js";
import {
  FACTORY_MACHINE_ASSET_FAMILIES,
  createFactoryMachineAssetLoader,
  parseFactoryMachineGLB,
  resolveFactoryMachineAssetFamily,
  createFactoryMachineMaterial,
  createFactoryMachineAnimationClips,
  resolveFactoryMachineLod
} from "./factory-machine-glb-runtime.js";

test("GLB PBR material decoding preserves glass transmission and Doronium emissive strength",()=>{
  class TestColor { constructor(r=0,g=0,b=0){this.r=r;this.g=g;this.b=b;} }
  class StandardMaterial { constructor(options){this.options=options;} }
  class PhysicalMaterial extends StandardMaterial {}
  const THREE={Color:TestColor,MeshStandardMaterial:StandardMaterial,MeshPhysicalMaterial:PhysicalMaterial,DoubleSide:2,FrontSide:0};
  const glass=createFactoryMachineMaterial(THREE,{
    pbrMetallicRoughness:{baseColorFactor:[.28,.66,.76,1],metallicFactor:.1,roughnessFactor:.13},
    extensions:{KHR_materials_transmission:{transmissionFactor:.7},KHR_materials_volume:{thicknessFactor:.08},KHR_materials_ior:{ior:1.5}}
  });
  assert.ok(glass instanceof PhysicalMaterial,"Transmissive GLB glass must use MeshPhysicalMaterial");
  assert.equal(glass.options.transmission,.7);
  assert.equal(glass.options.thickness,.08);
  assert.equal(glass.options.ior,1.5);
  const crystal=createFactoryMachineMaterial(THREE,{
    pbrMetallicRoughness:{baseColorFactor:[.035,.42,.65,1]},
    emissiveFactor:[.02,.42,.95],
    extensions:{KHR_materials_emissive_strength:{emissiveStrength:3.6}}
  });
  assert.ok(crystal instanceof StandardMaterial);
  assert.equal(crystal.options.emissiveIntensity,3.6,"Doronium crystal glow strength must survive GLB loading");
});

test("Blender GLB translation and rotation channels become playable Three.js animation clips",()=>{
  const binary=new Uint8Array(64);
  const view=new DataView(binary.buffer);
  [0,1].forEach((v,i)=>view.setFloat32(i*4,v,true));
  [0,0,0,0,1,0].forEach((v,i)=>view.setFloat32(8+i*4,v,true));
  [0,0,0,1,0,.7071068,0,.7071068].forEach((v,i)=>view.setFloat32(32+i*4,v,true));
  class Track {
    constructor(name,times,values,interpolation){this.name=name;this.times=Array.from(times);this.values=Array.from(values);this.interpolation=interpolation;}
  }
  class Clip { constructor(name,duration,tracks){this.name=name;this.duration=duration;this.tracks=tracks;} }
  const THREE={
    VectorKeyframeTrack:Track,QuaternionKeyframeTrack:Track,AnimationClip:Clip,
    InterpolateLinear:2301,InterpolateDiscrete:2300
  };
  const document={
    nodes:[{name:"compressor_ANIM_piston"},{name:"compressor_ANIM_rotor"}],
    bufferViews:[
      {buffer:0,byteOffset:0,byteLength:8},
      {buffer:0,byteOffset:8,byteLength:24},
      {buffer:0,byteOffset:32,byteLength:32}
    ],
    accessors:[
      {bufferView:0,componentType:5126,count:2,type:"SCALAR"},
      {bufferView:1,componentType:5126,count:2,type:"VEC3"},
      {bufferView:2,componentType:5126,count:2,type:"VEC4"}
    ],
    animations:[{
      name:"Compressor operating cycle",
      samplers:[
        {input:0,output:1,interpolation:"LINEAR"},
        {input:0,output:2,interpolation:"STEP"}
      ],
      channels:[
        {sampler:0,target:{node:0,path:"translation"}},
        {sampler:1,target:{node:1,path:"rotation"}}
      ]
    }]
  };
  const clips=createFactoryMachineAnimationClips(THREE,document,binary,document.nodes,document.nodes);
  assert.equal(clips.length,1);
  assert.equal(clips[0].name,"Compressor operating cycle");
  assert.equal(clips[0].tracks.length,2);
  assert.equal(clips[0].tracks[0].name,"compressor_ANIM_piston.position");
  assert.deepEqual(clips[0].tracks[0].times,[0,1]);
  assert.equal(clips[0].tracks[0].interpolation,2301);
  assert.equal(clips[0].tracks[1].name,"compressor_ANIM_rotor.quaternion");
  assert.equal(clips[0].tracks[1].interpolation,2300);
});

test("distance-based LOD switches from detailed GLB to procedural models per quality tier",()=>{
  assert.equal(resolveFactoryMachineLod(100,"high"),"glb");
  assert.equal(resolveFactoryMachineLod(480,"high"),"glb");
  assert.equal(resolveFactoryMachineLod(481,"high"),"procedural");
  assert.equal(resolveFactoryMachineLod(330,"balanced"),"glb");
  assert.equal(resolveFactoryMachineLod(331,"balanced"),"procedural");
  assert.equal(resolveFactoryMachineLod(210,"performance"),"glb");
  assert.equal(resolveFactoryMachineLod(211,"performance"),"procedural");
  assert.equal(resolveFactoryMachineLod(120,"emergency"),"glb");
  assert.equal(resolveFactoryMachineLod(121,"emergency"),"procedural");
  assert.equal(resolveFactoryMachineLod(1,"unknown"),"glb");
  assert.equal(resolveFactoryMachineLod(Infinity,"high"),"procedural");
});

test("catalogue IDs resolve to the intended machine families",()=>{
  assert.equal(resolveFactoryMachineAssetFamily("catalog_compressor"),"compressor");
  assert.equal(resolveFactoryMachineAssetFamily("catalog_doronium_furnace"),"furnace");
  assert.equal(resolveFactoryMachineAssetFamily("catalog_doronium_fusion"),"fusion");
  assert.equal(resolveFactoryMachineAssetFamily("catalog_maglev_conveyor"),"conveyor");
  assert.equal(resolveFactoryMachineAssetFamily("catalog_auto_miner"),"miner");
  assert.equal(resolveFactoryMachineAssetFamily("unknown"),null);
  assert.equal(FACTORY_MACHINE_ASSET_FAMILIES.length,13);
  assert.equal(PROFESSIONAL_MACHINE_MODEL_TYPES.length,49,"the existing professional catalogue coverage contract must remain unchanged");
  for (const type of PROFESSIONAL_MACHINE_MODEL_TYPES) {
    assert.ok(resolveFactoryMachineAssetFamily(type), "the Blender asset families must cover dedicated catalogue machine: "+type);
  }
});

function makeGlb(document){
  const jsonText=JSON.stringify(document);
  const jsonRaw=new TextEncoder().encode(jsonText);
  const jsonLength=Math.ceil(jsonRaw.length/4)*4;
  const binaryLength=4;
  const total=12+8+jsonLength+8+binaryLength;
  const bytes=new Uint8Array(total),view=new DataView(bytes.buffer);
  view.setUint32(0,0x46546c67,true);view.setUint32(4,2,true);view.setUint32(8,total,true);
  view.setUint32(12,jsonLength,true);view.setUint32(16,0x4e4f534a,true);
  bytes.set(jsonRaw,20);bytes.fill(0x20,20+jsonRaw.length,20+jsonLength);
  const binHeader=20+jsonLength;view.setUint32(binHeader,binaryLength,true);
  view.setUint32(binHeader+4,0x004e4942,true);
  return bytes;
}

test("GLB parser reads valid glTF 2.0 JSON and binary chunks",()=>{
  const document={asset:{version:"2.0",generator:"Doroniun test"},scene:0,scenes:[{nodes:[]}],buffers:[{byteLength:4}]};
  const parsed=parseFactoryMachineGLB(makeGlb(document));
  assert.equal(parsed.document.asset.version,"2.0");
  assert.equal(parsed.document.asset.generator,"Doroniun test");
  assert.equal(parsed.binaryChunk.byteLength,4);
});

test("GLB parser rejects bad signatures, versions, lengths, and truncated chunks",()=>{
  assert.throws(()=>parseFactoryMachineGLB(new Uint8Array(12)),/smaller than its header/);
  const badSignature=new Uint8Array(20);
  assert.throws(()=>parseFactoryMachineGLB(badSignature),/signature is invalid/);
  const badVersion=new Uint8Array(20),view=new DataView(badVersion.buffer);
  view.setUint32(0,0x46546c67,true);view.setUint32(4,1,true);view.setUint32(8,20,true);
  assert.throws(()=>parseFactoryMachineGLB(badVersion),/glTF 2.0/);
  const badLength=new Uint8Array(20),lengthView=new DataView(badLength.buffer);
  lengthView.setUint32(0,0x46546c67,true);lengthView.setUint32(4,2,true);lengthView.setUint32(8,24,true);
  assert.throws(()=>parseFactoryMachineGLB(badLength),/declared length/);
});

test("missing GLB downloads remain errors that the renderer can recover from with procedural models",async()=>{
  const THREE={};
  const loader=createFactoryMachineAssetLoader(THREE,{
    baseUrl:"https://example.test/models/",
    fetch:async()=>({ok:false,status:404})
  });
  await assert.rejects(loader.load("catalog_compressor"),/request failed \(404\)/);
  assert.deepEqual(loader.stats().failedFamilies,["compressor"]);
  assert.equal(await loader.load("unsupported-machine"),null);
  loader.clearFailure("compressor");
  assert.deepEqual(loader.stats().failedFamilies,[]);
});
