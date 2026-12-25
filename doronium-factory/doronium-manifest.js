/* Single source of truth for the 15 active Doronium / Infinity input types.
 * The four retired historical variants are retained as archive-only item IDs;
 * they are not silently reinterpreted as any of the canonical 15.
 */
export const DORONIUM_CANONICAL_VARIANTS = Object.freeze([
  {id:"doronium_normal",name:"일반 도로늄",shape:"octa",color:0x63d8e8,emissive:0x0a5265,recipeIDs:["basic_doronium","doronium_10_to_1"],useCaseTags:["base-material","energy-storage"]},
  {id:"doronium_yellow",name:"황다 도로늄",shape:"crown",color:0xffd34f,emissive:0x80600b,recipeIDs:["yellow_doronium"],useCaseTags:["power-control","precision-output"]},
  {id:"doronium_ultra",name:"울트라 도로늄",shape:"faceted",color:0x9b85ff,emissive:0x35227f,recipeIDs:["ultra_doronium"],useCaseTags:["high-stress","fusion-preparation"]},
  {id:"doronium_blue",name:"블루 도로늄",shape:"hex",color:0x288ff0,emissive:0x082a70,recipeIDs:["blue_doronium"],useCaseTags:["cooling-stability"]},
  {id:"doronium_red",name:"레드 도로늄",shape:"tetra",color:0xf05a65,emissive:0x6a0b18,recipeIDs:["red_doronium"],useCaseTags:["thermal-resistance"]},
  {id:"doronium_iron",name:"아이언 도로늄",shape:"dodeca",color:0x9aa9b7,emissive:0x343b48,recipeIDs:["iron_doronium"],useCaseTags:["mechanical-strength","wear-resistance"]},
  {id:"doronium_orange",name:"오렌지 도로늄",shape:"pent",color:0xffa344,emissive:0x703007,recipeIDs:["orange_doronium"],useCaseTags:["electrical-conductivity"]},
  {id:"doronium_slightly_rusted",name:"약간 녹슨 도로늄",shape:"block",color:0xb77a48,emissive:0x5c2f16,recipeIDs:["slightly_rusted_doronium"],useCaseTags:["oxidation-study"]},
  {id:"doronium_rusted",name:"녹슨 도로늄",shape:"square",color:0x81523d,emissive:0x3e211b,recipeIDs:["rusted_doronium"],useCaseTags:["purification-study","recovery-research"]},
  {id:"doronium_translucent",name:"반투명 도로늄",shape:"tri",color:0xc7f7ff,emissive:0x427c9b,recipeIDs:["translucent_doronium"],useCaseTags:["optical-sensor","inspection"]},
  {id:"doronium_thermal_crystal",name:"열 도로늄 결정체",shape:"icosa",color:0xff5937,emissive:0x8b1806,recipeIDs:["thermal_doronium_crystal"],useCaseTags:["thermal-stability","heat-exchange"]},
  {id:"doronium_cold_crystal",name:"냉 도로늄 결정체",shape:"spike",color:0x8feaff,emissive:0x17618a,recipeIDs:["cold_doronium_crystal"],useCaseTags:["cooling-loop","cold-stability"]},
  {id:"doronium_black",name:"블랙 도로늄",shape:"void",color:0x343044,emissive:0x401274,recipeIDs:["black_doronium_coal","black_doronium_oil"],useCaseTags:["energy-buffer","peak-load-absorption"]},
  {id:"doronium_special_edition",name:"스페셜 에디션 도로늄",shape:"ring",color:0xf4d66d,emissive:0x76520b,recipeIDs:["special_edition"],useCaseTags:["security-contract","precision-manufacture"]},
  {id:"doronium_limited_edition",name:"리미티드 에디션 도로늄",shape:"knot",color:0x55e1c3,emissive:0x075e54,recipeIDs:["limited_edition"],useCaseTags:["legacy-batch","limited-supply"]}
].map((entry,index)=>Object.freeze({
  ...entry,
  presentationProfileID:"doronium.presentation."+entry.id,
  physicalProfileID:"doronium.physical."+entry.id,
  materialProfileID:"doronium.material.industrial-crystal.v1",
  manifestOrder:index+1
})));

export const DORONIUM_RUNTIME_IDS = Object.freeze(DORONIUM_CANONICAL_VARIANTS.map(item=>item.id));

export const DORONIUM_CANONICAL_ID_MAP = Object.freeze({
  doronium_normal:"ITEM_DORONUM_NORMAL",
  doronium_yellow:"ITEM_DORONUM_YELLOW",
  doronium_ultra:"ITEM_DORONUM_ULTRA",
  doronium_blue:"ITEM_DORONUM_BLUE",
  doronium_red:"ITEM_DORONUM_RED",
  doronium_iron:"ITEM_DORONUM_IRON",
  doronium_orange:"ITEM_DORONUM_ORANGE",
  doronium_slightly_rusted:"ITEM_DORONUM_SLIGHTLY_RUSTED",
  doronium_rusted:"ITEM_DORONUM_RUSTED",
  doronium_translucent:"ITEM_DORONUM_TRANSLUCENT",
  doronium_thermal_crystal:"ITEM_DORONUM_THERMAL_CRYSTAL",
  doronium_cold_crystal:"ITEM_DORONUM_COLD_CRYSTAL",
  doronium_black:"ITEM_DORONUM_BLACK",
  doronium_special_edition:"ITEM_DORONUM_SPECIAL_EDITION",
  doronium_limited_edition:"ITEM_DORONUM_LIMITED_EDITION"
});
export const DORONIUM_SPEC_CANONICAL_IDS = Object.freeze(DORONIUM_CANONICAL_VARIANTS.map(item=>DORONIUM_CANONICAL_ID_MAP[item.id]));
export const DORONIUM_CANONICAL_IDS = DORONIUM_SPEC_CANONICAL_IDS;
export const DORONIUM_SAVE_ALIASES = Object.freeze({
  doronium_thermal:"doronium_thermal_crystal",
  doronium_cold:"doronium_cold_crystal",
  doronium_clear:"doronium_translucent",
  doronium_special:"doronium_special_edition",
  doronium_limited:"doronium_limited_edition"
});
export const DORONIUM_SPEC_ID_TO_RUNTIME_ID = Object.freeze(Object.fromEntries(
  Object.entries(DORONIUM_CANONICAL_ID_MAP).map(([runtimeID,specID])=>[specID,runtimeID])
));
export function normalizeDoroniumRuntimeID(itemID){
  const value=String(itemID??"");
  return DORONIUM_SPEC_ID_TO_RUNTIME_ID[value]||DORONIUM_SAVE_ALIASES[value]||value;
}
export function getCanonicalDoroniumID(runtimeID){
  const value=String(runtimeID??"");
  if(DORONIUM_SPEC_CANONICAL_IDS.includes(value))return value;
  const normalized=normalizeDoroniumRuntimeID(value);
  return DORONIUM_CANONICAL_ID_MAP[normalized]||null;
}
export function getRuntimeDoroniumID(specID){
  const value=String(specID??"");
  return DORONIUM_SPEC_ID_TO_RUNTIME_ID[value]||
    (DORONIUM_RUNTIME_IDS.includes(value)?value:(DORONIUM_SAVE_ALIASES[value]||null));
}
export function toStorageItemID(itemID){
  const value=String(itemID??"");
  return getCanonicalDoroniumID(value)||value;
}

/* These IDs were present in released legacy saves. Their precise canonical
 * identity was never specified, so preserve them as non-Fusion archive items.
 */
export const LEGACY_DORONIUM_ARCHIVE_IDS = Object.freeze([
  "doronium_crystal",
  "doronium_resonant",
  "doronium_prismatic",
  "doronium_void"
]);

export const DORONIUM_SHARED_MATERIAL_PROFILE = Object.freeze({
  metallicMin:0.70,
  metallicMax:0.90,
  metallic:0.80,
  roughnessMin:0.10,
  roughnessMax:0.25,
  roughness:0.18,
  modelLODs:Object.freeze(["LOD0","LOD1","LOD2"]),
  iconProjection:"orthographic"
});

export function validateDoroniumManifest({
  resources={},
  recipes={},
  modelIDs=[],
  modelShapes={},
  packageTargets=[]
}={}){
  const errors=[];
  const rows=DORONIUM_CANONICAL_VARIANTS;
  const ids=rows.map(row=>row.id);
  const packageRows=Array.isArray(packageTargets)?packageTargets:[];
  const modelRows=Array.isArray(modelIDs)?modelIDs:[];
  const packages=new Set(packageRows.map(row=>Array.isArray(row)?row[0]:row));
  const modelSet=new Set(modelRows);
  const presentationIDs=new Set();
  const physicalIDs=new Set();

  if(rows.length!==15)errors.push("canonical-count:"+rows.length);
  if(new Set(ids).size!==15)errors.push("canonical-duplicate-id");
  const specIDs=rows.map(row=>DORONIUM_CANONICAL_ID_MAP[row.id]);
  if(specIDs.some(id=>typeof id!=="string"||!/^ITEM_DORONUM_[A-Z0-9_]+$/.test(id)))errors.push("invalid-spec-canonical-id");
  if(new Set(specIDs).size!==15)errors.push("spec-canonical-id-collision");
  if(Object.keys(DORONIUM_CANONICAL_ID_MAP).length!==15)errors.push("spec-canonical-map-count");

  if(!Array.isArray(modelIDs))errors.push("model-ids-invalid");
  if(!Array.isArray(packageTargets))errors.push("package-targets-invalid");

  for(const item of rows){
    if(!resources[item.id])errors.push("missing-resource:"+item.id);
    if(!DORONIUM_CANONICAL_ID_MAP[item.id])errors.push("missing-spec-canonical-id:"+item.id);
    if(!item.presentationProfileID||presentationIDs.has(item.presentationProfileID))errors.push("presentation-profile-invalid:"+item.id);
    if(!item.physicalProfileID||physicalIDs.has(item.physicalProfileID))errors.push("physical-profile-invalid:"+item.id);
    presentationIDs.add(item.presentationProfileID);
    physicalIDs.add(item.physicalProfileID);
    if(!modelSet.has(item.id))errors.push("missing-3d-model:"+item.id);
    if(!modelShapes[item.id]||modelShapes[item.id]!==item.shape)errors.push("model-shape-mismatch:"+item.id);
    if(!Array.isArray(item.recipeIDs)||item.recipeIDs.length===0)errors.push("missing-recipe-refs:"+item.id);
    else for(const recipeID of item.recipeIDs){
      const recipe=recipes[recipeID];
      if(!recipe)errors.push("missing-recipe:"+item.id+":"+recipeID);
      else {
        if(recipe.output!==item.id)errors.push("recipe-output-mismatch:"+item.id+":"+recipeID);
        if(recipe.allowSyntheticInput===true||recipe.requiresNonSynthetic!==true)errors.push("synthetic-policy-not-strict:"+item.id+":"+recipeID);
      }
    }
    if(!packages.has(item.id))errors.push("missing-three-stage-packaging:"+item.id);
    if(!Array.isArray(item.useCaseTags)||item.useCaseTags.length===0)errors.push("missing-use-case-tags:"+item.id);
  }

  return {
    valid:errors.length===0,
    errors,
    counts:{
      canonicalVariants:rows.length,
      uniquePresentationProfiles:presentationIDs.size,
      uniquePhysicalProfiles:physicalIDs.size,
      models:rows.filter(row=>modelSet.has(row.id)).length,
      recipes:rows.reduce((sum,row)=>sum+row.recipeIDs.filter(id=>!!recipes[id]&&recipes[id].output===row.id).length,0),
      packagedVariants:rows.filter(row=>packages.has(row.id)).length
    }
  };
}
