import test from "node:test";
import assert from "node:assert/strict";
import {
  FACTORY_MACHINE_ASSET_FAMILIES,
  createFactoryMachineAssetLoader,
  parseFactoryMachineGLB,
  resolveFactoryMachineAssetFamily
} from "./factory-machine-glb-runtime.js";

test("catalogue IDs resolve to the intended machine families",()=>{
  assert.equal(resolveFactoryMachineAssetFamily("catalog_compressor"),"compressor");
  assert.equal(resolveFactoryMachineAssetFamily("catalog_doronium_furnace"),"furnace");
  assert.equal(resolveFactoryMachineAssetFamily("catalog_doronium_fusion"),"fusion");
  assert.equal(resolveFactoryMachineAssetFamily("catalog_maglev_conveyor"),"conveyor");
  assert.equal(resolveFactoryMachineAssetFamily("catalog_auto_miner"),"miner");
  assert.equal(resolveFactoryMachineAssetFamily("unknown"),null);
  assert.equal(FACTORY_MACHINE_ASSET_FAMILIES.length,13);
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
