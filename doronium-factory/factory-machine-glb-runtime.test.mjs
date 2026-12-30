import test from "node:test";
import assert from "node:assert/strict";
import { PROFESSIONAL_MACHINE_MODEL_TYPES } from "./industrial-machine-models.js";
import {
  FACTORY_MACHINE_ASSET_FAMILIES,
  createFactoryMachineAssetLoader,
  parseFactoryMachineGLB,
  resolveFactoryMachineAssetFamily,
  createFactoryMachineMaterial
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
