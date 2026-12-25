import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  DORONIUM_CANONICAL_VARIANTS,
  DORONIUM_CANONICAL_IDS,
  DORONIUM_RUNTIME_IDS,
  DORONIUM_CANONICAL_ID_MAP,
  DORONIUM_SPEC_CANONICAL_IDS,
  DORONIUM_SPEC_ID_TO_RUNTIME_ID,
  getCanonicalDoroniumID,
  getRuntimeDoroniumID,
  normalizeDoroniumRuntimeID,
  toStorageItemID,
  LEGACY_DORONIUM_ARCHIVE_IDS,
  DORONIUM_SHARED_MATERIAL_PROFILE,
  validateDoroniumManifest
} from "./doronium-manifest.js";
import { CATALOG_ITEMS, CATALOG_RECIPES, CATALOG_PACKAGE_TARGETS, validateCatalog } from "./catalog.js";
import { CANONICAL_DORONIUM_IDS, migrateDoroniumSave } from "./factory-systems.js";

const modelShapes=Object.fromEntries(DORONIUM_CANONICAL_VARIANTS.map(item=>[item.id,item.shape]));

test("canonical Doronium manifest is exactly 15 unique and ordered production identities",()=>{
  assert.equal(DORONIUM_CANONICAL_VARIANTS.length,15);
  assert.equal(new Set(DORONIUM_CANONICAL_IDS).size,15);
  assert.deepEqual(CANONICAL_DORONIUM_IDS,DORONIUM_CANONICAL_IDS);
  assert.deepEqual(DORONIUM_CANONICAL_VARIANTS.map(item=>item.manifestOrder),Array.from({length:15},(_,index)=>index+1));
  assert.ok(DORONIUM_CANONICAL_VARIANTS.every(item=>item.presentationProfileID&&item.physicalProfileID&&item.materialProfileID));
  assert.ok(DORONIUM_CANONICAL_VARIANTS.every(item=>item.useCaseTags.length>0));
});

test("runtime Doronium IDs map one-to-one to the exact B9 ITEM_DORONUM manifest",()=>{
  const expected=[
    "ITEM_DORONUM_NORMAL","ITEM_DORONUM_YELLOW","ITEM_DORONUM_ULTRA",
    "ITEM_DORONUM_BLUE","ITEM_DORONUM_RED","ITEM_DORONUM_IRON",
    "ITEM_DORONUM_ORANGE","ITEM_DORONUM_SLIGHTLY_RUSTED","ITEM_DORONUM_RUSTED",
    "ITEM_DORONUM_TRANSLUCENT","ITEM_DORONUM_THERMAL_CRYSTAL","ITEM_DORONUM_COLD_CRYSTAL",
    "ITEM_DORONUM_BLACK","ITEM_DORONUM_SPECIAL_EDITION","ITEM_DORONUM_LIMITED_EDITION"
  ];
  assert.deepEqual(DORONIUM_SPEC_CANONICAL_IDS,expected);
  assert.equal(new Set(Object.values(DORONIUM_CANONICAL_ID_MAP)).size,15);
  for(const runtimeID of DORONIUM_RUNTIME_IDS){
    const specID=getCanonicalDoroniumID(runtimeID);
    assert.equal(getRuntimeDoroniumID(specID),runtimeID);
    assert.equal(DORONIUM_SPEC_ID_TO_RUNTIME_ID[specID],runtimeID);
  }
  assert.equal(getCanonicalDoroniumID("doronium_crystal"),null);
  assert.equal(getRuntimeDoroniumID("ITEM_DORONUM_RETIRED_UNKNOWN"),null);\n  assert.equal(normalizeDoroniumRuntimeID("ITEM_DORONUM_NORMAL"),"doronium_normal");\n  assert.equal(normalizeDoroniumRuntimeID("doronium_special"),"doronium_special_edition");\n  assert.equal(toStorageItemID("doronium_thermal"),"ITEM_DORONUM_THERMAL_CRYSTAL");\n  assert.equal(toStorageItemID("doronium_normal"),"ITEM_DORONUM_NORMAL");
});

test("all canonical Doronium IDs have a real resource, output recipe, distinct shape and three-stage packaging",()=>{
  const audit=validateDoroniumManifest({
    resources:CATALOG_ITEMS,
    recipes:CATALOG_RECIPES,
    modelIDs:DORONIUM_CANONICAL_VARIANTS.map(item=>item.id),
    modelShapes,
    packageTargets:CATALOG_PACKAGE_TARGETS
  });
  assert.equal(audit.valid,true,audit.errors.join("\n"));
  assert.deepEqual(audit.errors,[]);
  assert.deepEqual(audit.counts,{
    canonicalVariants:15,
    uniquePresentationProfiles:15,
    uniquePhysicalProfiles:15,
    models:15,
    recipes:17,
    packagedVariants:15
  });
  assert.equal(validateCatalog().valid,true);
});

test("every canonical model shape is implemented by the real Three.js crystal renderer",async()=>{
  const source=await readFile(new URL("./world3d.js",import.meta.url),"utf8");
  assert.match(source,/import \{ DORONIUM_CANONICAL_VARIANTS \} from "\.\/doronium-manifest\.js\?v=2"/);
  assert.match(source,/Object\.fromEntries\(DORONIUM_CANONICAL_VARIANTS\.map/);
  assert.match(source,/export const DORONIUM_CRYSTAL_MODEL_SHAPES/);
  for(const shape of new Set(DORONIUM_CANONICAL_VARIANTS.map(item=>item.shape))){
    assert.ok(source.includes('case "'+shape+'"'),"missing dedicated geometry for "+shape);
  }
});

test("canonical material targets match the specified industrial crystal window",()=>{
  assert.ok(DORONIUM_SHARED_MATERIAL_PROFILE.metallic>=.70&&DORONIUM_SHARED_MATERIAL_PROFILE.metallic<=.90);
  assert.ok(DORONIUM_SHARED_MATERIAL_PROFILE.roughness>=.10&&DORONIUM_SHARED_MATERIAL_PROFILE.roughness<=.25);
  assert.deepEqual(DORONIUM_SHARED_MATERIAL_PROFILE.modelLODs,["LOD0","LOD1","LOD2"]);
  assert.equal(DORONIUM_SHARED_MATERIAL_PROFILE.iconProjection,"orthographic");
});

test("four old Doronium variants remain archive-only and can never enter canonical Infinity inputs",()=>{
  assert.deepEqual([...LEGACY_DORONIUM_ARCHIVE_IDS].sort(),[
    "doronium_crystal","doronium_prismatic","doronium_resonant","doronium_void"
  ]);
  for(const id of LEGACY_DORONIUM_ARCHIVE_IDS){
    assert.equal(CATALOG_ITEMS[id]?.kind,"doronium_legacy",id);
    assert.equal(DORONIUM_CANONICAL_IDS.includes(id),false,id);
  }
  const state={
    inventory:Object.fromEntries(LEGACY_DORONIUM_ARCHIVE_IDS.map(id=>[id,100])),
    runtime:{itemStacks:LEGACY_DORONIUM_ARCHIVE_IDS.map((id,index)=>({runtimeID:"archive-"+index,itemID:id,quantity:100}))}
  };
  const before=JSON.stringify(state);
  const migration=migrateDoroniumSave(state);
  assert.deepEqual(migration.preservedLegacyIDs,[...LEGACY_DORONIUM_ARCHIVE_IDS].sort());
  assert.deepEqual(migration.unmappedIDs,[]);
  assert.equal(JSON.stringify(state),before);
});
