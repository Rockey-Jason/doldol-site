/* DORONIUM FACTORY — portable, versioned factory blueprints. */
export const BLUEPRINT_SCHEMA_VERSION = 1;
export const BLUEPRINT_MAX_COUNT = 20;
export const BLUEPRINT_MAX_BUILDINGS = 64;
const COPY_FIELDS = Object.freeze([
 "dir","outputDir","variant","recipeId","sorterRule","sorterPassDir","sorterRejectDir",
 "distributionCursor","conveyorSpeed","conveyorCapacity","conveyorType","liftLevel",
 "liftDirection","valveOpen","copyItemId","filterItemId","autoFeed"
]);

const clone = value => typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value));
const integer = value => Number.isSafeInteger(Number(value)) ? Number(value) : null;

export function captureFactoryBlueprint({ buildings = [], id, name = "Factory Blueprint", tick = 0, floor = 0 } = {}) {
 const blueprintID=String(id||"").trim();
 if(!blueprintID)return {ok:false,reason:"BLUEPRINT_ID_REQUIRED"};
 if(!Array.isArray(buildings)||!buildings.length)return {ok:false,reason:"NO_BUILDINGS"};
 const selected=buildings.filter(row=>row&&Number(row.floor||0)===Number(floor||0));
 if(!selected.length)return {ok:false,reason:"NO_BUILDINGS_ON_SELECTED_FLOOR"};
 if(selected.length>BLUEPRINT_MAX_BUILDINGS)return {ok:false,reason:"BLUEPRINT_TOO_LARGE",limit:BLUEPRINT_MAX_BUILDINGS};
 const coords=selected.map(row=>({x:integer(row.x),y:integer(row.y)}));
 if(coords.some(point=>point.x===null||point.y===null))return {ok:false,reason:"INVALID_BUILDING_COORDINATE"};
 const minX=Math.min(...coords.map(row=>row.x)),minY=Math.min(...coords.map(row=>row.y));
 const entries=[];
 const occupied=new Set();
 for(const building of selected){
  const type=String(building.type||"");
  if(!type)return {ok:false,reason:"INVALID_BUILDING_TYPE"};
  const x=Number(building.x)-minX,y=Number(building.y)-minY,key=x+":"+y;
  if(occupied.has(key))return {ok:false,reason:"OVERLAPPING_BLUEPRINT_BUILDINGS"};
  occupied.add(key);
  const settings={};
  for(const field of COPY_FIELDS){
   const value=building[field];
   if(value===undefined)continue;
   if(field==="sorterRule"&&value&&typeof value==="object")settings[field]=clone(value);
   else if(["string","number","boolean"].includes(typeof value))settings[field]=value;
  }
  entries.push({type,x,y,settings});
 }
 entries.sort((a,b)=>a.y-b.y||a.x-b.x||a.type.localeCompare(b.type));
 const maxX=Math.max(...entries.map(row=>row.x)),maxY=Math.max(...entries.map(row=>row.y));
 return {ok:true,blueprint:{
  schemaVersion:BLUEPRINT_SCHEMA_VERSION,id:blueprintID,
  name:String(name||"Factory Blueprint").trim().slice(0,48)||"Factory Blueprint",
  createdTick:Math.max(0,Math.floor(Number(tick)||0)),
  sourceFloor:Math.max(0,Math.floor(Number(floor)||0)),
  width:maxX+1,height:maxY+1,buildingCount:entries.length,entries
 }};
}

export function validateFactoryBlueprint(blueprint) {
 const errors=[];
 if(!blueprint||typeof blueprint!=="object")return {valid:false,errors:["INVALID_BLUEPRINT"]};
 if(Number(blueprint.schemaVersion||BLUEPRINT_SCHEMA_VERSION)>BLUEPRINT_SCHEMA_VERSION)errors.push("BLUEPRINT_SCHEMA_NEWER_THAN_RUNTIME");
 if(!blueprint.id)errors.push("BLUEPRINT_ID_REQUIRED");
 if(!Array.isArray(blueprint.entries)||!blueprint.entries.length)errors.push("BLUEPRINT_ENTRIES_REQUIRED");
 if((blueprint.entries||[]).length>BLUEPRINT_MAX_BUILDINGS)errors.push("BLUEPRINT_TOO_LARGE");
 const cells=new Set();
 for(const entry of blueprint.entries||[]){
  if(!entry?.type)errors.push("BLUEPRINT_ENTRY_TYPE_REQUIRED");
  const x=integer(entry?.x),y=integer(entry?.y);
  if(x===null||y===null||x<0||y<0)errors.push("BLUEPRINT_ENTRY_COORDINATE_INVALID");
  const key=x+":"+y;if(cells.has(key))errors.push("BLUEPRINT_ENTRY_OVERLAP");cells.add(key);
  if(entry?.settings!==undefined&&(!entry.settings||typeof entry.settings!=="object"||Array.isArray(entry.settings)))errors.push("BLUEPRINT_ENTRY_SETTINGS_INVALID");
 }
 const width=integer(blueprint.width),height=integer(blueprint.height);
 if(width===null||height===null||width<=0||height<=0)errors.push("BLUEPRINT_DIMENSIONS_INVALID");
 return {valid:errors.length===0,errors,buildingCount:blueprint.entries?.length||0};
}

export function planFactoryBlueprintPlacement({
 blueprint,originX,originY,floor=0,existingBuildings=[],maxBuildings=64,
 bounds={minX:0,minY:0,maxX:191,maxY:159},canPlaceCell=()=>true
}={}) {
 const validation=validateFactoryBlueprint(blueprint);
 if(!validation.valid)return {ok:false,reason:"INVALID_BLUEPRINT",errors:validation.errors};
 const ox=integer(originX),oy=integer(originY),f=integer(floor);
 if(ox===null||oy===null||f===null||f<0)return {ok:false,reason:"INVALID_PLACEMENT_ORIGIN",errors:["INVALID_PLACEMENT_ORIGIN"]};
 if(existingBuildings.length+blueprint.entries.length>maxBuildings)return {ok:false,reason:"BUILDING_LIMIT",errors:["BUILDING_LIMIT"]};
 const occupied=new Set((existingBuildings||[]).filter(row=>Number(row.floor||0)===f).map(row=>Number(row.x)+":"+Number(row.y)));
 const placements=[],errors=[];
 for(const entry of blueprint.entries){
  const x=ox+entry.x,y=oy+entry.y,key=x+":"+y;
  if(x<bounds.minX||y<bounds.minY||x>bounds.maxX||y>bounds.maxY){errors.push("OUT_OF_BOUNDS:"+entry.type+":"+x+":"+y);continue}
  if(occupied.has(key)){errors.push("CELL_OCCUPIED:"+entry.type+":"+x+":"+y);continue}
  if(!canPlaceCell(entry,{x,y,floor:f})){errors.push("CELL_NOT_BUILDABLE:"+entry.type+":"+x+":"+y);continue}
  occupied.add(key);placements.push({type:entry.type,x,y,floor:f,dir:entry.settings?.dir??1,settings:clone(entry.settings||{})});
 }
 return errors.length?{ok:false,reason:"PLACEMENT_REJECTED",errors}:{ok:true,placements,blueprintID:blueprint.id,origin:{x:ox,y:oy,floor:f}};
}
