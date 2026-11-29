/* DORONIUM FACTORY — deterministic, independent mine instances. */
import {
  MINE_W, MINE_H, MINE_LEVELS, mineFloorY,
  mineTunnelAt as legacyMineTunnelAt,
  makeMineDeposits as makeLegacyMineDeposits
} from "./terrain-system.js";

export const MINE_ENTRANCES = Object.freeze([
  Object.freeze({ x:72, z:42, name:"중앙 본광산" }),
  Object.freeze({ x:30, z:64, name:"서부 습지광산" }),
  Object.freeze({ x:108, z:56, name:"동부 사막광산" }),
  Object.freeze({ x:160, z:91, name:"수정 고원광산" }),
  Object.freeze({ x:48, z:142, name:"남부 심층광산" })
]);

const LEVEL_POOLS = Object.freeze({
  1:["stone","copperOre","ironOre","leadOre","magnetite"],
  2:["ironOre","coal","quartz","nickelOre","aluminumOre","leadOre"],
  3:["quartz","goldOre","coal","chromiumOre","nickelOre"],
  4:["diamond","goldOre","titaniumOre","magnetite"],
  5:["goldOre","diamond","quartz","coal","neodymiumOre","diamondOre"]
});
const MINE_SPECIALTIES=["copperOre","ironOre","quartz","goldOre","diamond"];
const RARE_ORES=new Set(["diamond","diamondOre","titaniumOre","neodymiumOre","chromiumOre"]);
export const MINE_EQUIPMENT_CONFIG=Object.freeze({
  mineExcavator:Object.freeze({name:"지하 굴착기",icon:"🚜",powerKW:3,cycleSeconds:7,range:5,excavationStrength:2.4,outputCapacity:24,cost:{ironPlate:8,wire:4,circuit:2},description:"탐지된 숨은 광맥 앞의 암석을 굴착해 채굴 공간을 엽니다."}),
  mineDrill:Object.freeze({name:"광맥 드릴",icon:"⛏️",powerKW:2,cycleSeconds:6,range:4,outputCapacity:30,cost:{ironPlate:6,wire:3,circuit:1},description:"노출된 광맥에서 원광을 채취해 출력 버퍼에 보관합니다."}),
  mineCrusher:Object.freeze({name:"광물 분쇄기",icon:"⚙️",powerKW:4,cycleSeconds:4,range:2,outputCapacity:40,cost:{ironPlate:10,wire:5,circuit:2},description:"광맥 드릴의 원광을 분쇄해 선별 공정으로 보냅니다."}),
  mineSorter:Object.freeze({name:"광석 선별기",icon:"▤",powerKW:3,cycleSeconds:5,range:2,outputCapacity:40,cost:{ironPlate:8,wire:5,circuit:1},description:"분쇄 광석을 종류별로 선별하고 품질 정보를 보존합니다."}),
  mineHauler:Object.freeze({name:"광산 운반차",icon:"🚚",powerKW:1,cycleSeconds:2,range:3,outputCapacity:100,cost:{ironPlate:5,wire:3,circuit:1},description:"선별 완료 광석을 광산별 운반 버퍼와 엘리베이터로 옮깁니다."})
});
const GEOLOGY_TYPES=Object.freeze(["granite","limestone","basalt","shale","sandstone"]);
const clampInt=(value,min,max)=>Math.max(min,Math.min(max,Math.floor(Number(value)||0)));
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const cellKey=(x,z)=>String(x)+","+String(z);
const cloneJSON=value=>value==null?value:JSON.parse(JSON.stringify(value));

function hashString(value){
  let hash=2166136261;
  for(let i=0;i<String(value).length;i++){
    hash^=String(value).charCodeAt(i);
    hash=Math.imul(hash,16777619);
  }
  return hash>>>0;
}
function createRandom(seed){
  let state=seed>>>0;
  return ()=>{
    state=(state+0x6D2B79F5)>>>0;
    let value=state;
    value=Math.imul(value^(value>>>15),value|1);
    value^=value+Math.imul(value^(value>>>7),value|61);
    return ((value^(value>>>14))>>>0)/4294967296;
  };
}

export function mineIdFromEntrance(x,z){
  const ix=Math.round(Number(x)),iz=Math.round(Number(z));
  if(!Number.isFinite(ix)||!Number.isFinite(iz))return "";
  return "mine_"+ix+"_"+iz;
}
export function mineCellKey(x,z){return cellKey(Math.round(Number(x)),Math.round(Number(z)));}

function carve(tunnels,x,z){
  if(x<1||z<1||x>=MINE_W-1||z>=MINE_H-1)return;
  tunnels[cellKey(x,z)]=true;
}
function carveRoom(tunnels,cx,cz,radius=2,random=null){
  for(let z=cz-radius;z<=cz+radius;z++)for(let x=cx-radius;x<=cx+radius;x++){
    const dx=(x-cx)/Math.max(1,radius),dz=(z-cz)/Math.max(1,radius);
    const edge=random?random()*.18:0;
    if(dx*dx+dz*dz<=1+edge)carve(tunnels,x,z);
  }
}
function generateGeology(seed,level){
  const random=createRandom((seed^(level*0x27d4eb2d)^0x165667b1)>>>0),geology={};
  for(let z=0;z<MINE_H;z++)for(let x=0;x<MINE_W;x++){
    const stratum=(Math.floor((z+level*3)/5)+Math.floor(x/9)+Math.floor(random()*2))%GEOLOGY_TYPES.length;
    geology[cellKey(x,z)]={type:GEOLOGY_TYPES[stratum],hardness:Number((.75+random()*.65+(level-1)*.08).toFixed(2)),depthM:Math.abs(mineFloorY(level))+Math.round(z*.4)};
  }
  return geology;
}
function generateWater(tunnels,seed,level){
  const random=createRandom((seed^(level*0x165667b1)^0xd3a2646c)>>>0),waterCells={},pools=[];
  const candidates=Object.keys(tunnels).map(key=>{const [x,z]=key.split(",").map(Number);return {x,z,key}})
    .filter(p=>p.x>=9&&p.x<=33&&p.z>=5&&p.z<=20);
  if(candidates.length){
    const count=1+Math.floor(random()*2);
    for(let n=0;n<count;n++){
      const point=candidates[Math.floor(random()*candidates.length)],radius=1+Math.floor(random()*2),cells=[];
      for(let z=point.z-radius;z<=point.z+radius;z++)for(let x=point.x-radius;x<=point.x+radius;x++){
        const key=cellKey(x,z);
        if(tunnels[key]&&((x-point.x)**2+(z-point.z)**2)<=radius*radius+1){
          waterCells[key]={type:"undergroundWater",flow:random()<.3?"stream":"still",depth:level*42+z};
          cells.push(key);
        }
      }
      if(cells.length)pools.push({id:"lake_"+level+"_"+n,x:point.x,z:point.z,cells,flowDirection:random()<.5?"east":"south"});
    }
  }
  return {waterCells,pools};
}

function generateTunnels(seed,level){
  const random=createRandom((seed^(level*0x9e3779b9))>>>0);
  const tunnels={},centerline=new Array(MINE_W).fill(12);
  let z=12;
  carveRoom(tunnels,3,12,2);
  for(let x=3;x<=36;x++){
    const previous=z;
    if(x>=31){
      if(z<12)z++;else if(z>12)z--;
    }else if(x>=7&&x<=29){
      const roll=random();
      if(roll<.31)z--;
      else if(roll>.69)z++;
    }
    z=clamp(z,5,19);
    centerline[x]=z;
    const low=Math.min(previous,z)-1,high=Math.max(previous,z)+1;
    for(let lane=low;lane<=high;lane++)carve(tunnels,x,lane);
    for(let offset=-1;offset<=1;offset++)carve(tunnels,x,z+offset);
  }
  carveRoom(tunnels,36,12,2);

  const branchCount=3+Math.floor(random()*4);
  const branches=[];
  for(let branch=0;branch<branchCount;branch++){
    const startX=7+Math.floor(random()*25),direction=random()<.5?-1:1;
    const length=3+Math.floor(random()*8),startZ=centerline[startX]||12;
    let endZ=startZ;
    for(let step=1;step<=length;step++){
      endZ=clamp(startZ+direction*step,3,20);
      for(let offset=-1;offset<=1;offset++)carve(tunnels,startX+offset,endZ);
      carve(tunnels,startX,endZ);
    }
    const roomRadius=1+Math.floor(random()*2);
    carveRoom(tunnels,startX,endZ,roomRadius,random);
    branches.push({x:startX,z:startZ,endZ,length,direction,roomRadius});
  }
  const chambers=[],chamberCount=2+Math.floor(random()*3);
  for(let i=0;i<chamberCount;i++){
    const x=8+Math.floor(random()*27),cz=5+Math.floor(random()*15),radiusX=2+Math.floor(random()*3),radiusZ=2+Math.floor(random()*3);
    const mainZ=centerline[x]||12,step=Math.sign(cz-mainZ);
    if(step)for(let z=mainZ;z!==cz;z+=step)for(let offset=-1;offset<=1;offset++)carve(tunnels,x+offset,z);
    for(let z=cz-radiusZ;z<=cz+radiusZ;z++)for(let cx=x-radiusX;cx<=x+radiusX;cx++){
      const dx=(cx-x)/radiusX,dz=(z-cz)/radiusZ;
      if(dx*dx+dz*dz<=1+random()*.14)carve(tunnels,cx,z);
    }
    chambers.push({x,z:cz,radiusX,radiusZ,kind:i%2?"collapsedGallery":"naturalCavern",connectedTo:{x,z:mainZ}});
  }
  return {tunnels,centerline,branches,chambers};
}

function generateDeposits(mineID,level,seed,tunnels,mineIndex){
  const random=createRandom((seed^(level*0x85ebca6b)^0xc2b2ae35)>>>0);
  const pool=[...LEVEL_POOLS[level]],specialty=MINE_SPECIALTIES[mineIndex%MINE_SPECIALTIES.length];
  if(!pool.includes(specialty))pool.push(specialty);
  const frontier=[];
  for(let z=2;z<MINE_H-2;z++)for(let x=2;x<MINE_W-2;x++){
    const key=cellKey(x,z);if(tunnels[key])continue;
    const adjacent=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>tunnels[cellKey(x+dx,z+dz)]);
    if(adjacent&&x>=5&&x<=34)frontier.push({x,z,key});
  }
  for(let i=frontier.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[frontier[i],frontier[j]]=[frontier[j],frontier[i]];}
  const veinCount=5+Math.floor(random()*4),deposits={},placed=[];
  for(const start of frontier){
    if(placed.length>=veinCount)break;
    if(placed.some(p=>Math.abs(p.x-start.x)+Math.abs(p.z-start.z)<4))continue;
    const type=pool[Math.floor(random()*pool.length)],veinId=mineID+"_L"+level+"_V"+String(placed.length+1).padStart(2,"0");
    const veinLength=2+Math.floor(random()*4),veinWidth=placed.length%2===1?"wide":"narrow";
    const veinSpanCells=veinWidth==="wide"?2:1,direction=random()<.5?[1,0]:[0,1];
    const perpendicular=direction[0]?[0,1]:[1,0];
    let x=start.x,z=start.z,added=0;
    for(let step=0;step<veinLength;step++){
      for(let lane=0;lane<veinSpanCells;lane++){
        const vx=x+perpendicular[0]*lane,vz=z+perpendicular[1]*lane,key=cellKey(vx,vz);
        if(vx<1||vz<1||vx>=MINE_W-1||vz>=MINE_H-1||tunnels[key]||deposits[key])continue;
        const amount=RARE_ORES.has(type)?2+Math.floor(random()*5):6+Math.floor(random()*12);
        const depthY=Number((mineFloorY(level)+7+random()*23).toFixed(1));
        deposits[key]={mineId:mineID,level,x:vx,z:vz,type,amount,max:amount,cooldown:0,depthY,
          seed:Math.floor(random()*0xffffffff)>>>0,veinId,veinWidth,veinSpanCells,veinLength,
          discovered:false,exposed:false,hostRock:true};
        added++;
      }
      if(random()<.28)break;
      x+=direction[0]*(random()<.2?2:1);z+=direction[1]*(random()<.2?2:1);
    }
    if(added)placed.push(start);
  }
  return deposits;
}

function generateMineLevel(mineID,level,seed,mineIndex){
  const {tunnels,centerline,branches,chambers}=generateTunnels(seed,level);
  const water=generateWater(tunnels,seed,level);
  return {level,seed:(seed^(level*0x9e3779b9))>>>0,floorY:mineFloorY(level),
    tunnels,centerline,branches,chambers,geology:generateGeology(seed,level),
    waterCells:water.waterCells,waterPools:water.pools,
    deposits:generateDeposits(mineID,level,seed,tunnels,mineIndex),
    equipment:[],transportBuffer:[],excavatedCells:{}};
}

export function createMineRegistry(worldSeed=827142,entrances=MINE_ENTRANCES){
  const registry={};
  const seedBase=Number.isFinite(Number(worldSeed))?Number(worldSeed)>>>0:827142;
  entrances.forEach((entrance,index)=>{
    const x=Math.round(Number(entrance.x)),z=Math.round(Number(entrance.z));
    const id=mineIdFromEntrance(x,z);
    const seed=hashString(seedBase+":"+id);
    const mine={
      id,name:String(entrance.name||("광산 "+(index+1))),
      entrance:{x,z},seed,currentLevel:1,
      stats:{mined:{},totalMined:0,lastMinedAt:null},
      levels:{}
    };
    for(let level=1;level<=MINE_LEVELS;level++){
      mine.levels[String(level)]=generateMineLevel(id,level,seed,index);
    }
    registry[id]=mine;
  });
  return registry;
}

export function getMine(mineRegistry,mineID){
  return mineRegistry&&typeof mineRegistry==="object"?mineRegistry[mineID]||null:null;
}
export function getMineLevel(mineRegistry,mineID,level){
  const mine=getMine(mineRegistry,mineID);
  const index=clamp(Math.floor(Number(level)||1),1,MINE_LEVELS);
  return mine?.levels?.[String(index)]||null;
}
export function mineTunnelAt(levelState,x,z){
  const ix=Math.round(Number(x)),iz=Math.round(Number(z));
  if(!levelState||!Number.isInteger(ix)||!Number.isInteger(iz)||ix<0||iz<0||ix>=MINE_W||iz>=MINE_H)return false;
  return levelState.tunnels?.[cellKey(ix,iz)]===true;
}
export function findNearestMineID(x,z,mineRegistry){
  const mines=Object.values(mineRegistry||{});
  if(!mines.length)return mineIdFromEntrance(MINE_ENTRANCES[0].x,MINE_ENTRANCES[0].z);
  const px=Number(x),pz=Number(z);
  if(!Number.isFinite(px)||!Number.isFinite(pz))return mines[0].id;
  let best=mines[0],bestDistance=Infinity;
  for(const mine of mines){
    const dx=Number(mine.entrance?.x)-px,dz=Number(mine.entrance?.z)-pz;
    const distance=dx*dx+dz*dz;
    if(distance<bestDistance){best=mine;bestDistance=distance;}
  }
  return best.id;
}
export function resolvePlayerMineID(player,mineRegistry){
  if(player?.mineId&&mineRegistry?.[player.mineId])return player.mineId;
  const location=player?.surfacePosition;
  if(location&&Number.isFinite(Number(location.x))&&Number.isFinite(Number(location.y))){
    return findNearestMineID(Number(location.x),Number(location.y),mineRegistry);
  }
  const primary=mineIdFromEntrance(MINE_ENTRANCES[0].x,MINE_ENTRANCES[0].z);
  return mineRegistry?.[primary]?primary:Object.keys(mineRegistry||{})[0]||primary;
}

function normalizeStoredMine(baseMine,storedMine,id){
  if(!storedMine||typeof storedMine!=="object")return cloneJSON(baseMine);
  const result={
    ...cloneJSON(baseMine),
    ...cloneJSON(storedMine),
    id,
    entrance:cloneJSON(storedMine.entrance||baseMine.entrance),
    currentLevel:clamp(Math.floor(Number(storedMine.currentLevel)||Number(baseMine.currentLevel)||1),1,MINE_LEVELS),
    stats:{mined:{...(baseMine.stats?.mined||{}),...(storedMine.stats?.mined||{})},totalMined:Math.max(0,Number(storedMine.stats?.totalMined)||0),lastMinedAt:storedMine.stats?.lastMinedAt||null},
    levels:{}
  };
  for(let level=1;level<=MINE_LEVELS;level++){
    const key=String(level),base=baseMine?.levels?.[key]||generateMineLevel(id,level,result.seed||baseMine.seed,0);
    const stored=storedMine.levels?.[key];
    if(!stored||typeof stored!=="object"){result.levels[key]=cloneJSON(base);continue;}
    result.levels[key]={
      ...cloneJSON(base),
      ...cloneJSON(stored),
      level,
      tunnels:{...cloneJSON(base.tunnels||{}),...(stored.tunnels&&typeof stored.tunnels==="object"?cloneJSON(stored.tunnels):{})},
      centerline:Array.isArray(stored.centerline)?stored.centerline.slice():base.centerline.slice(),
      branches:Array.isArray(stored.branches)?cloneJSON(stored.branches):cloneJSON(base.branches),
      chambers:Array.isArray(stored.chambers)?cloneJSON(stored.chambers):cloneJSON(base.chambers||[]),
      geology:{...cloneJSON(base.geology||{}),...(stored.geology&&typeof stored.geology==="object"?cloneJSON(stored.geology):{})},
      waterCells:{...cloneJSON(base.waterCells||{}),...(stored.waterCells&&typeof stored.waterCells==="object"?cloneJSON(stored.waterCells):{})},
      waterPools:Array.isArray(stored.waterPools)?cloneJSON(stored.waterPools):cloneJSON(base.waterPools||[]),
      excavatedCells:{...cloneJSON(stored.excavatedCells||{})},
      equipment:Array.isArray(stored.equipment)?cloneJSON(stored.equipment):[],
      transportBuffer:Array.isArray(stored.transportBuffer)?cloneJSON(stored.transportBuffer):[],
      deposits:{...cloneJSON(base.deposits||{}),...(stored.deposits&&typeof stored.deposits==="object"?cloneJSON(stored.deposits):{})}
    };
    for(const deposit of Object.values(result.levels[key].deposits)){
      if(deposit.exposed===undefined)deposit.exposed=!!result.levels[key].tunnels[cellKey(deposit.x,deposit.z)];
      if(deposit.discovered===undefined)deposit.discovered=deposit.exposed;
      if(!deposit.veinId)deposit.veinId=id+"_LEGACY_L"+level+"_"+deposit.x+"_"+deposit.z;
      if(deposit.exposed)result.levels[key].tunnels[cellKey(deposit.x,deposit.z)]=true;
    }
  }
  return result;
}

function parseLegacyDepositKey(key){
  const match=/^(\d+):(\d+):(\d+)$/.exec(String(key));
  if(!match)return null;
  return {level:Number(match[1]),x:Number(match[2]),z:Number(match[3])};
}

export function migrateMineRegistry({
  generatedMines,
  incomingMines,
  legacyDeposits,
  player,
  mergeLegacyDefaults=false
}={}){
  const registry=cloneJSON(generatedMines||createMineRegistry());
  if(incomingMines&&typeof incomingMines==="object"&&!Array.isArray(incomingMines)&&Object.keys(incomingMines).length){
    for(const [id,stored] of Object.entries(incomingMines)){
      if(registry[id])registry[id]=normalizeStoredMine(registry[id],stored,id);
      else if(stored&&typeof stored==="object"&&stored.entrance&&stored.levels){
        registry[id]=normalizeStoredMine(stored,stored,id);
      }
    }
    return registry;
  }
  if(!legacyDeposits||typeof legacyDeposits!=="object"||Array.isArray(legacyDeposits))return registry;

  const targetID=resolvePlayerMineID(player,registry);
  const target=registry[targetID];
  if(!target)return registry;
  const legacyDefaults=mergeLegacyDefaults?makeLegacyMineDeposits():{},generatedHiddenByLevel={};
  for(let level=1;level<=MINE_LEVELS;level++){
    const levelState=target.levels[String(level)];
    generatedHiddenByLevel[String(level)]=Object.fromEntries(Object.entries(levelState.deposits||{}).filter(([,node])=>node.exposed===false));
    levelState.deposits={};
    levelState.tunnels={};
    for(let z=0;z<MINE_H;z++)for(let x=0;x<MINE_W;x++){
      if(legacyMineTunnelAt(x,z))levelState.tunnels[cellKey(x,z)]=true;
    }
    if(mergeLegacyDefaults){
      for(const node of Object.values(legacyDefaults)){
        if(node.level!==level)continue;
        const key=cellKey(node.x,node.z);
        levelState.deposits[key]={...cloneJSON(node),mineId:targetID,discovered:true,exposed:true,hostRock:false,
          veinId:targetID+"_LEGACY_L"+level+"_"+node.x+"_"+node.z};
      }
    }
  }
  for(const [legacyKey,legacyNode] of Object.entries(legacyDeposits)){
    const coordinates=parseLegacyDepositKey(legacyKey);
    if(!coordinates||!legacyNode||typeof legacyNode!=="object")continue;
    const {level,x,z}=coordinates;
    if(level<1||level>MINE_LEVELS||x<0||z<0||x>=MINE_W||z>=MINE_H)continue;
    const levelState=target.levels[String(level)],key=cellKey(x,z);
    levelState.tunnels[key]=true;
    const fallback=levelState.deposits[key]||{};
    levelState.deposits[key]={
      ...fallback,...cloneJSON(legacyNode),
      mineId:targetID,level,x,z,
      amount:Math.max(0,Number(legacyNode.amount)||0),
      max:Math.max(0,Number(legacyNode.max??legacyNode.amount)||0),
      discovered:true,exposed:true,hostRock:false,
      veinId:legacyNode.veinId||targetID+"_LEGACY_L"+level+"_"+x+"_"+z
    };
  }
  for(let level=1;level<=MINE_LEVELS;level++){
    const layer=target.levels[String(level)];
    for(const [key,deposit] of Object.entries(generatedHiddenForLevel(level,registry,targetID))) {
      if(layer.deposits[key]||layer.tunnels[key])continue;
      layer.deposits[key]=deposit;
    }
  }
  for(let level=1;level<=MINE_LEVELS;level++){
    const layer=target.levels[String(level)];
    for(const [key,deposit] of Object.entries(generatedHiddenByLevel[String(level)]||{})){
      if(layer.deposits[key]||layer.tunnels[key])continue;
      layer.deposits[key]=deposit;
    }
  }
  target.legacyLayout=true;
  return registry;
}


function generatedHiddenForLevel(level,registry,mineID){
  const layer=registry[mineID]?.levels?.[String(level)];
  return Object.fromEntries(Object.entries(layer?.deposits||{}).filter(([,deposit])=>deposit.exposed===false));
}
export function scanMineVeins(levelState,x,z,radius=6){
  if(!levelState||!Number.isFinite(Number(x))||!Number.isFinite(Number(z)))return {found:0,veins:[],deposits:[]};
  const cx=Math.round(Number(x)),cz=Math.round(Number(z)),range=clamp(radius,1,14),veins=new Set(),deposits=[];
  for(const node of Object.values(levelState.deposits||{})){
    if(node.amount<=0||node.discovered)continue;
    const distance=Math.hypot(node.x-cx,node.z-cz);
    if(distance>range)continue;
    node.discovered=true;veins.add(node.veinId);
    deposits.push({x:node.x,z:node.z,type:node.type,veinId:node.veinId,distance:Number(distance.toFixed(2))});
  }
  return {found:deposits.length,veins:[...veins],deposits};
}
export function excavateMineCell(levelState,x,z,strength=1.35){
  const cx=Math.round(Number(x)),cz=Math.round(Number(z)),key=cellKey(cx,cz);
  if(!levelState||!Number.isInteger(cx)||!Number.isInteger(cz)||cx<1||cz<1||cx>=MINE_W-1||cz>=MINE_H-1)return {ok:false,reason:"OUT_OF_BOUNDS"};
  if(mineTunnelAt(levelState,cx,cz))return {ok:false,reason:"ALREADY_OPEN"};
  const adjacent=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>mineTunnelAt(levelState,cx+dx,cz+dz));
  if(!adjacent)return {ok:false,reason:"NO_ACCESS"};
  const geology=levelState.geology?.[key]||{hardness:1};
  if(Number(geology.hardness)>clamp(Number(strength)||1.35,1,3))return {ok:false,reason:"ROCK_TOO_HARD",hardness:geology.hardness};
  levelState.tunnels[key]=true;levelState.excavatedCells??={};levelState.excavatedCells[key]=true;
  const deposit=levelState.deposits?.[key]||null;
  if(deposit){deposit.discovered=true;deposit.exposed=true;deposit.hostRock=false;}
  return {ok:true,key,deposit:deposit?{type:deposit.type,amount:deposit.amount,veinId:deposit.veinId}:null,water:!!levelState.waterCells?.[key]};
}
export function installMineEquipment(levelState,type,x,z,id){
  const config=MINE_EQUIPMENT_CONFIG[type],cx=Math.round(Number(x)),cz=Math.round(Number(z));
  if(!levelState||!config)return {ok:false,reason:"INVALID_EQUIPMENT"};
  if(!mineTunnelAt(levelState,cx,cz))return {ok:false,reason:"NOT_WALKABLE"};
  if((levelState.equipment||[]).some(machine=>machine.x===cx&&machine.z===cz))return {ok:false,reason:"OCCUPIED"};
  const equipment={id:String(id||("ME-"+type+"-"+cx+"-"+cz)),type,x:cx,z:cz,condition:100,progress:0,status:"IDLE",
    outputBuffer:[],inputBuffer:[],lastOutputAt:null,totalProcessed:0,totalMoved:0};
  levelState.equipment??=[];levelState.equipment.push(equipment);
  return {ok:true,equipment};
}
function nearbyEquipment(levelState,machine,types,radius=2){
  return (levelState.equipment||[]).filter(other=>other!==machine&&types.includes(other.type)&&
    Math.abs(other.x-machine.x)+Math.abs(other.z-machine.z)<=radius);
}
function bufferUnits(buffer){return (buffer||[]).reduce((sum,item)=>sum+Math.max(0,Number(item.quantity)||0),0);}
function takeEquipmentPacket(machine){
  const packets=machine.outputBuffer||[];
  while(packets.length&&Number(packets[0].quantity)<=0)packets.shift();
  if(!packets.length)return null;
  const packet=packets[0];packet.quantity--;
  const copy={...packet,quantity:1};
  if(packet.quantity<=0)packets.shift();
  return copy;
}
function addEquipmentPacket(machine,packet,stage){
  const buffer=machine.outputBuffer??(machine.outputBuffer=[]);
  const existing=buffer.find(item=>item.itemID===packet.itemID&&item.stage===stage&&item.quality===packet.quality&&item.purity===packet.purity);
  if(existing)existing.quantity+=1;
  else buffer.push({...packet,quantity:1,stage});
}
export function tickMineEquipment(mine,levelState,deltaSeconds,powerRatio=1,now=0){
  if(!mine||!levelState)return {changed:false,produced:0,moved:0,paused:0};
  const dt=clamp(Number(deltaSeconds)||0,0,1),power=clamp(Number(powerRatio)||0,0,1);
  const machines=[...(levelState.equipment||[])].sort((a,b)=>a.z-b.z||a.x-b.x||a.id.localeCompare(b.id));
  let changed=false,terrainChanged=false,produced=0,moved=0,paused=0;
  for(const machine of machines){
    const config=MINE_EQUIPMENT_CONFIG[machine.type];if(!config)continue;
    if(machine.condition<=0){machine.status="BROKEN";continue}
    if(power<.8){machine.status="PAUSED_POWER";paused++;continue}
    if(machine.type==="mineExcavator"){
      const target=Object.values(levelState.deposits||{}).filter(node=>node.amount>0&&node.discovered&&!node.exposed&&
        Math.abs(node.x-machine.x)+Math.abs(node.z-machine.z)<=config.range&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>mineTunnelAt(levelState,node.x+dx,node.z+dz))).sort((a,b)=>Math.hypot(a.x-machine.x,a.z-machine.z)-Math.hypot(b.x-machine.x,b.z-machine.z)||a.veinId.localeCompare(b.veinId))[0];
      if(!target){machine.status="WAITING_VEIN";machine.progress=0;continue}
      machine.progress+=dt;machine.status="EXCAVATING";
      if(machine.progress>=config.cycleSeconds){
        const result=excavateMineCell(levelState,target.x,target.z,config.excavationStrength);machine.progress=0;
        if(result.ok){machine.totalProcessed++;produced++;changed=true;terrainChanged=true;machine.status="RUNNING"}
        else machine.status=result.reason==="ROCK_TOO_HARD"?"BLOCKED_ROCK":"WAITING_ACCESS";
      }
      continue;
    }
    if(machine.type==="mineDrill"){
      if(bufferUnits(machine.outputBuffer)>=config.outputCapacity){machine.status="PAUSED_OUTPUT";continue}
      const target=Object.values(levelState.deposits||{}).filter(node=>node.amount>0&&node.discovered&&node.exposed&&
        Math.abs(node.x-machine.x)+Math.abs(node.z-machine.z)<=config.range&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>mineTunnelAt(levelState,node.x+dx,node.z+dz))).sort((a,b)=>Math.hypot(a.x-machine.x,a.z-machine.z)-Math.hypot(b.x-machine.x,b.z-machine.z)||a.veinId.localeCompare(b.veinId))[0];
      if(!target){machine.status="WAITING_VEIN";machine.progress=0;continue}
      machine.progress+=dt;machine.status="DRILLING";
      if(machine.progress>=config.cycleSeconds){
        machine.progress=0;target.amount--;
        mine.stats??={mined:{},totalMined:0,lastMinedAt:null};mine.stats.mined??={};
        mine.stats.mined[target.type]=(Number(mine.stats.mined[target.type])||0)+1;
        mine.stats.totalMined=(Number(mine.stats.totalMined)||0)+1;mine.stats.lastMinedAt=now;
        addEquipmentPacket(machine,{itemID:target.type,quality:clamp(82+target.level*2,80,99),purity:clamp(86+target.level*2,80,99),veinId:target.veinId},"raw");
        machine.totalProcessed++;produced++;changed=true;if(target.amount<=0)machine.status="DEPLETED";
      }
      continue;
    }
    if(machine.type==="mineCrusher"||machine.type==="mineSorter"){
      const inputTypes=machine.type==="mineCrusher"?["mineDrill"]:["mineCrusher"];
      if(bufferUnits(machine.outputBuffer)>=config.outputCapacity){machine.status="PAUSED_OUTPUT";continue}
      const source=nearbyEquipment(levelState,machine,inputTypes,config.range).find(other=>bufferUnits(other.outputBuffer)>0);
      if(!source){machine.status="WAITING_INPUT";machine.progress=0;continue}
      machine.progress+=dt;machine.status=machine.type==="mineCrusher"?"CRUSHING":"SORTING";
      if(machine.progress>=config.cycleSeconds){
        machine.progress=0;const packet=takeEquipmentPacket(source);
        if(packet){
          if(machine.type==="mineSorter"){packet.purity=clamp(packet.purity+4,0,100);packet.quality=clamp(packet.quality+2,0,100);}
          addEquipmentPacket(machine,packet,machine.type==="mineCrusher"?"crushed":"sorted");
          machine.totalProcessed++;produced++;changed=true;
        }
      }
      continue;
    }
    if(machine.type==="mineHauler"){
      const source=nearbyEquipment(levelState,machine,["mineSorter"],config.range).find(other=>bufferUnits(other.outputBuffer)>0);
      if(!source){machine.status="WAITING_CARGO";continue}
      if(bufferUnits(levelState.transportBuffer)>=config.outputCapacity){machine.status="PAUSED_OUTPUT";continue}
      machine.progress+=dt;machine.status="HAULING";
      if(machine.progress>=config.cycleSeconds){
        machine.progress=0;const packet=takeEquipmentPacket(source);
        if(packet){levelState.transportBuffer??=[];levelState.transportBuffer.push(packet);machine.totalMoved++;moved++;changed=true;}
      }
    }
  }
  return {changed,terrainChanged,produced,moved,paused};
}
export function takeMineTransportBuffer(levelState,maxQuantity=99999){
  if(!levelState)return [];
  const buffer=levelState.transportBuffer||[],limit=Math.max(0,Math.floor(Number(maxQuantity)||0)),out=[];
  let remaining=limit;
  while(remaining>0&&buffer.length){
    const packet=buffer[0],quantity=Math.min(remaining,Math.max(0,Math.floor(Number(packet.quantity)||0)));
    if(quantity<=0){buffer.shift();continue}
    out.push({...packet,quantity});packet.quantity-=quantity;remaining-=quantity;
    if(packet.quantity<=0)buffer.shift();
  }
  return out;
}

export function validateMineRegistry(registry){
  const errors=[],ids=Object.keys(registry||{}),entrances=new Set();
  if(!ids.length)errors.push("mine-registry-empty");
  for(const id of ids){
    const mine=registry[id];
    if(!mine||mine.id!==id||!mine.entrance){errors.push("mine-invalid:"+id);continue;}
    const entranceX=Number(mine.entrance.x),entranceZ=Number(mine.entrance.z);
    if(!Number.isInteger(entranceX)||!Number.isInteger(entranceZ)||
      mineIdFromEntrance(entranceX,entranceZ)!==id)errors.push("mine-entrance-id-mismatch:"+id);
    const entranceKey=cellKey(entranceX,entranceZ);
    if(entrances.has(entranceKey))errors.push("mine-entrance-duplicate:"+id);
    entrances.add(entranceKey);
    if(!Number.isInteger(mine.currentLevel)||mine.currentLevel<1||mine.currentLevel>MINE_LEVELS){
      errors.push("mine-current-level-invalid:"+id);
    }
    for(let level=1;level<=MINE_LEVELS;level++){
      const layer=mine.levels?.[String(level)];
      if(!layer){errors.push("mine-level-missing:"+id+":"+level);continue;}
      if(layer.level!==level||Number(layer.floorY)!==mineFloorY(level))errors.push("mine-level-metadata-invalid:"+id+":"+level);
      if(!mineTunnelAt(layer,3,12))errors.push("mine-entry-not-walkable:"+id+":"+level);
      if(!mineTunnelAt(layer,36,12))errors.push("mine-descend-not-walkable:"+id+":"+level);
      const keys=Object.keys(layer.tunnels||{});
      if(!keys.length)errors.push("mine-tunnels-empty:"+id+":"+level);
      for(const key of keys){
        const match=/^(\d+),(\d+)$/.exec(key),x=match?Number(match[1]):NaN,z=match?Number(match[2]):NaN;
        if(!match||x<0||z<0||x>=MINE_W||z>=MINE_H||layer.tunnels[key]!==true){
          errors.push("mine-tunnel-cell-invalid:"+id+":"+level+":"+key);
        }
      }
      const startKey=cellKey(3,12),visited=new Set([startKey]),queue=[[3,12]];
      for(let head=0;head<queue.length;head++){
        const [x,z]=queue[head];
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const nx=x+dx,nz=z+dz,key=cellKey(nx,nz);
          if(!visited.has(key)&&mineTunnelAt(layer,nx,nz)){visited.add(key);queue.push([nx,nz]);}
        }
      }
      if(!visited.has(cellKey(36,12)))errors.push("mine-level-disconnected:"+id+":"+level);
      for(const [key,deposit] of Object.entries(layer.deposits||{})){
        const match=/^(\d+),(\d+)$/.exec(key),x=match?Number(match[1]):NaN,z=match?Number(match[2]):NaN;
        if(!match||!deposit||!Number.isInteger(x)||!Number.isInteger(z)||
          deposit.mineId!==id||deposit.level!==level||deposit.x!==x||deposit.z!==z||
          !deposit.type||!Number.isSafeInteger(Number(deposit.amount))||Number(deposit.amount)<0||
          !Number.isSafeInteger(Number(deposit.max))||Number(deposit.max)<Number(deposit.amount)||
          !Number.isFinite(Number(deposit.depthY))||!Number.isSafeInteger(Number(deposit.seed))||
          typeof deposit.discovered!=="boolean"||typeof deposit.exposed!=="boolean"||
          !String(deposit.veinId||"").startsWith(id+"_")||
          (deposit.exposed&&!mineTunnelAt(layer,x,z))||(!deposit.exposed&&mineTunnelAt(layer,x,z))){
          errors.push("mine-deposit-invalid:"+id+":"+level+":"+key);
        }
      }
      for(const machine of layer.equipment||[]){
        if(!MINE_EQUIPMENT_CONFIG[machine.type]||!mineTunnelAt(layer,machine.x,machine.z)||
          !Number.isFinite(Number(machine.condition))||machine.condition<0||machine.condition>100||
          !Array.isArray(machine.outputBuffer)||!Array.isArray(machine.inputBuffer)){
          errors.push("mine-equipment-invalid:"+id+":"+level+":"+String(machine.id));
        }
      }
      for(const packet of layer.transportBuffer||[]){
        if(!packet.itemID||!Number.isSafeInteger(Number(packet.quantity))||Number(packet.quantity)<=0){
          errors.push("mine-transport-packet-invalid:"+id+":"+level);
        }
      }
    }
  }
  return {valid:errors.length===0,errors,mineCount:ids.length};
}
