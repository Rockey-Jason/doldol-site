import test from "node:test";
import assert from "node:assert/strict";
import {makeMineDeposits,MINE_W,MINE_H,MINE_LEVELS} from "./terrain-system.js";
import {
  MINE_ENTRANCES,createMineRegistry,getMine,getMineLevel,mineIdFromEntrance,
  mineTunnelAt,migrateMineRegistry,validateMineRegistry,
  MINE_EQUIPMENT_CONFIG,scanMineVeins,excavateMineCell,installMineEquipment,
  tickMineEquipment,takeMineTransportBuffer
} from "./mine-system.js";

function pathExists(layer,start=[3,12],goal=[36,12]){
  const queue=[start],seen=new Set([start.join(",")]);
  for(let head=0;head<queue.length;head++){
    const [x,z]=queue[head];
    if(x===goal[0]&&z===goal[1])return true;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,nz=z+dz,key=nx+","+nz;
      if(!seen.has(key)&&mineTunnelAt(layer,nx,nz)){seen.add(key);queue.push([nx,nz]);}
    }
  }
  return false;
}
function tunnelSignature(layer){return Object.keys(layer.tunnels).filter(key=>layer.tunnels[key]).sort().join("|");}
function firstDeposit(layer){
  const [key,node]=Object.entries(layer.deposits)[0]||[];
  assert.ok(key&&node,"Mine level must contain at least one ore deposit");
  return {key,node};
}

test("five entrances create five deterministic independent mine registries",()=>{
  const first=createMineRegistry(827142),second=createMineRegistry(827142),otherSeed=createMineRegistry(827143);
  assert.equal(Object.keys(first).length,5);
  assert.deepEqual(first,second,"The same world seed must reconstruct the same mines");
  assert.notDeepEqual(first,otherSeed,"A different world seed must create a different mine atlas");
  assert.equal(validateMineRegistry(first).valid,true);
  assert.equal(new Set(Object.keys(first)).size,5);
  for(const entrance of MINE_ENTRANCES){
    const id=mineIdFromEntrance(entrance.x,entrance.z);
    assert.equal(first[id].name,entrance.name);
    assert.equal(first[id].currentLevel,1);
    assert.equal(Object.keys(first[id].levels).length,MINE_LEVELS);
  }
});

test("every mine has connected irregular caves, rock strata, underground water and hidden ore veins",()=>{
  const registry=createMineRegistry(827142);
  for(const mine of Object.values(registry)){
    for(let level=1;level<=MINE_LEVELS;level++){
      const layer=getMineLevel(registry,mine.id,level);
      assert.ok(mineTunnelAt(layer,3,12),"The entrance lift cell must be walkable");
      assert.ok(mineTunnelAt(layer,36,12),"The depth lift cell must be walkable");
      assert.equal(pathExists(layer),true,"The entrance and depth lift must connect");
      assert.ok(layer.chambers.length>=2,"Each level must include natural cavern chambers");
      for(const chamber of layer.chambers){
        assert.equal(mineTunnelAt(layer,chamber.x,chamber.z),true,"The cavern center must be excavated");
        assert.equal(pathExists(layer,[chamber.x,chamber.z],[3,12]),true,"Every natural cavern must connect to the entrance tunnel");
      }
      assert.ok(Object.keys(layer.geology).length>=MINE_W*MINE_H,"Rock strata must be stored for every underground cell");
      assert.ok(Object.keys(layer.waterCells).length>0,"Each deep level must include at least one underground water area");
      assert.ok(Object.keys(layer.deposits).length>0,"Each level must contain hidden mineral veins");
      for(const [key,node] of Object.entries(layer.deposits)){
        const [x,z]=key.split(",").map(Number);
        assert.equal(node.mineId,mine.id);
        assert.equal(node.level,level);
        assert.equal(node.x,x);
        assert.equal(node.z,z);
        assert.equal(node.exposed,false,"Natural ore must remain inside rock until excavation");
        assert.equal(node.discovered,false,"New veins must begin undiscovered");
        assert.equal(mineTunnelAt(layer,x,z),false,"Hidden veins must not occupy a walkable tunnel cell");
        assert.ok(node.veinId.startsWith(mine.id+"_"));
        assert.ok(["narrow","wide"].includes(node.veinWidth),"Every generated ore cell must retain its narrow/wide vein class");
        assert.ok([1,2].includes(node.veinSpanCells),"Vein width must be recorded as one or two cells");
        assert.ok(node.amount>0&&node.max>=node.amount);
      }
      const veinWidths=new Set(Object.values(layer.deposits).map(node=>node.veinWidth));
      assert.ok(veinWidths.has("narrow")&&veinWidths.has("wide"),"Every level must generate both narrow and wide vein structures");
    }
  }
  const shapeSignatures=Object.values(registry).map(m=>tunnelSignature(getMineLevel(registry,m.id,1)));
  assert.equal(new Set(shapeSignatures).size,5,"Each entrance must have its own generated cave shape");
});

test("mining and changing depth in one mine cannot mutate another mine",()=>{
  const registry=createMineRegistry(827142);
  const [mineA,mineB]=Object.values(registry);
  const aLevel1=getMineLevel(registry,mineA.id,1);
  const bLevel1=getMineLevel(registry,mineB.id,1);
  const a=firstDeposit(aLevel1),b=firstDeposit(bLevel1);
  const bBefore=b.node.amount;
  a.node.amount-=Math.min(2,a.node.amount);
  mineA.currentLevel=3;
  assert.notEqual(a.node.amount,bBefore);
  assert.equal(b.node.amount,bBefore);
  assert.equal(mineB.currentLevel,1);
  assert.notEqual(aLevel1,bLevel1);
  assert.notEqual(aLevel1.tunnels,bLevel1.tunnels);
  assert.notEqual(aLevel1.deposits,bLevel1.deposits);
});

test("legacy shared mine progress migrates to the nearest mine without copying depletion to others",()=>{
  const generated=createMineRegistry(827142),legacy=makeMineDeposits();
  legacy["1:8:12"]={...legacy["1:8:12"],amount:7};
  const targetID=mineIdFromEntrance(30,64);
  const migrated=migrateMineRegistry({
    generatedMines:generated,
    legacyDeposits:legacy,
    player:{layer:"mine",surfacePosition:{x:30,y:64},mineLevel:2},
    mergeLegacyDefaults:true
  });
  const target=getMineLevel(migrated,targetID,1).deposits["8,12"];
  assert.equal(target.amount,7);
  assert.equal(target.mineId,targetID);
  assert.equal(target.level,1);
  assert.equal(migrated[targetID].legacyLayout,true);
  for(const mine of Object.values(migrated)){
    if(mine.id===targetID)continue;
    const other=getMineLevel(migrated,mine.id,1).deposits["8,12"];
    if(other)assert.notEqual(other.amount,7,"Legacy depleted quantity must not leak into another mine");
  }
  assert.equal(validateMineRegistry(migrated).valid,true);
});

test("legacy migration backfills newly registered deposits and keeps stored amounts",()=>{
  const generated=createMineRegistry(827142),legacy=makeMineDeposits();
  const newOre=Object.entries(legacy).find(([,node])=>node.type==="aluminumOre");
  assert.ok(newOre);
  const [key,node]=newOre;
  const stored={...node,amount:7};
  const oldDeposits={...legacy,[key]:stored};
  const migrated=migrateMineRegistry({
    generatedMines:generated,
    legacyDeposits:oldDeposits,
    player:{surfacePosition:{x:72,y:42}},
    mergeLegacyDefaults:true
  });
  const id=mineIdFromEntrance(72,42);
  const [level,x,z]=key.split(":").map(Number);
  const restored=getMineLevel(migrated,id,level).deposits[x+","+z];
  assert.equal(restored.type,"aluminumOre");
  assert.equal(restored.amount,7);
  assert.ok(restored.max>=7);
  assert.ok(Object.keys(getMineLevel(migrated,id,1).deposits).length>=1);
  assert.equal(validateMineRegistry(migrated).valid,true);
});

test("modern mine saves merge into generated defaults and preserve independent level progress",()=>{
  const generated=createMineRegistry(827142);
  const [mineA,mineB]=Object.values(generated);
  const stored=structuredClone(mineA);
  const layer=stored.levels["4"];
  const {node}=firstDeposit(layer);
  const savedAmount=Math.max(0,node.amount-3);
  node.amount=savedAmount;
  stored.currentLevel=4;
  const restored=migrateMineRegistry({
    generatedMines:generated,
    incomingMines:{[mineA.id]:stored}
  });
  assert.equal(restored[mineA.id].currentLevel,4);
  assert.equal(firstDeposit(getMineLevel(restored,mineA.id,4)).node.amount,savedAmount);
  assert.ok(getMine(restored,mineB.id),"Mines missing from a partial save must be restored from deterministic defaults");
  assert.equal(restored[mineB.id].currentLevel,1);
  assert.notEqual(restored[mineA.id].levels["1"],restored[mineB.id].levels["1"]);
  assert.equal(validateMineRegistry(restored).valid,true);
});

test("invalid entrance and off-map tunnel coordinates are never walkable",()=>{
  const registry=createMineRegistry(827142),mine=Object.values(registry)[0],level=getMineLevel(registry,mine.id,1);
  assert.equal(mineTunnelAt(level,-1,12),false);
  assert.equal(mineTunnelAt(level,40,12),false);
  assert.equal(mineTunnelAt(null,3,12),false);
  assert.equal(mineTunnelAt(level,3.2,12),true);
});


test("scanner discovers buried veins without exposing them; adjacent excavation reveals the exact ore cell",()=>{
  const registry=createMineRegistry(918273),mine=Object.values(registry)[0],layer=getMineLevel(registry,mine.id,1);
  const [key,deposit]=Object.entries(layer.deposits)[0];
  assert.equal(layer.tunnels[key],undefined);
  const first=scanMineVeins(layer,deposit.x,deposit.z,1);
  assert.ok(first.found>=1);
  assert.ok(first.veins.includes(deposit.veinId));
  assert.equal(deposit.discovered,true);
  assert.equal(deposit.exposed,false,"Scanning must not excavate or transfer the ore");
  assert.equal(mineTunnelAt(layer,deposit.x,deposit.z),false);
  const result=excavateMineCell(layer,deposit.x,deposit.z,2.4);
  assert.equal(result.ok,true);
  assert.equal(result.deposit.type,deposit.type);
  assert.equal(deposit.exposed,true);
  assert.equal(mineTunnelAt(layer,deposit.x,deposit.z),true);
  assert.equal(validateMineRegistry(registry).valid,true);
});

test("excavation respects adjacency and rock strength and leaves unreachable cells intact",()=>{
  const registry=createMineRegistry(123456),mine=Object.values(registry)[0],layer=getMineLevel(registry,mine.id,1);
  const [key,deposit]=Object.entries(layer.deposits)[0];
  const [x,z]=key.split(",").map(Number);
  const result=excavateMineCell(layer,0,0);
  assert.equal(result.ok,false);
  assert.equal(result.reason,"OUT_OF_BOUNDS");
  const isolated={tunnels:{"3,12":true},geology:{"8,8":{hardness:1}},deposits:{},excavatedCells:{}};
  assert.equal(excavateMineCell(isolated,8,8).reason,"NO_ACCESS");
  const adjacent=[[x+1,z],[x-1,z],[x,z+1],[x,z-1]].find(([nx,nz])=>mineTunnelAt(layer,nx,nz));
  assert.ok(adjacent);
  layer.geology[key]={type:"basalt",hardness:2.2,depthM:42};
  const blocked=excavateMineCell(layer,x,z,1.35);
  assert.equal(blocked.ok,false);
  assert.equal(blocked.reason,"ROCK_TOO_HARD");
  assert.equal(deposit.exposed,false);
  assert.equal(excavateMineCell(layer,x,z,2.4).ok,true);
  assert.equal(validateMineRegistry(registry).valid,true);
});

test("mine equipment forms a powered drill-crusher-sorter-hauler chain and moves cargo to its own elevator buffer",()=>{
  const mineID=mineIdFromEntrance(MINE_ENTRANCES[0].x,MINE_ENTRANCES[0].z);
  const mine={id:mineID,stats:{mined:{},totalMined:0,lastMinedAt:null}};
  const layer={
    level:1,tunnels:{"3,12":true,"4,12":true,"5,12":true,"6,12":true,"3,13":true},
    geology:{"3,13":{type:"granite",hardness:1,depthM:42}},
    deposits:{"3,13":{mineId:mineID,level:1,x:3,z:13,type:"ironOre",amount:8,max:8,depthY:-34,seed:123,veinId:mineID+"_L1_FIX",discovered:true,exposed:true,hostRock:false}},
    equipment:[],transportBuffer:[],excavatedCells:{}
  };
  const placements=[
    ["mineDrill",3,12],["mineCrusher",4,12],["mineSorter",5,12],["mineHauler",6,12]
  ];
  for(const [type,x,z] of placements)assert.equal(installMineEquipment(layer,type,x,z).ok,true);
  assert.equal(installMineEquipment(layer,"mineDrill",3,12).reason,"OCCUPIED");
  for(let i=0;i<500;i++)tickMineEquipment(mine,layer,.1,1,i*.1);
  assert.ok(mine.stats.totalMined>0,"The drill must mine exposed ore into a finite output buffer");
  assert.ok(layer.equipment.find(m=>m.type==="mineCrusher").totalProcessed>0);
  assert.ok(layer.equipment.find(m=>m.type==="mineSorter").totalProcessed>0);
  assert.ok(layer.equipment.find(m=>m.type==="mineHauler").totalMoved>0);
  const cargo=takeMineTransportBuffer(layer,10);
  assert.ok(cargo.length>0);
  assert.ok(cargo.every(packet=>packet.stage==="sorted"&&packet.itemID==="ironOre"));
  assert.equal(layer.transportBuffer.reduce((sum,packet)=>sum+packet.quantity,0),0);
  const registry=createMineRegistry(827142),registryMine=registry[mineID],registryLayer=getMineLevel(registry,mineID,1);
  registryLayer.equipment=structuredClone(layer.equipment);
  registryLayer.transportBuffer=structuredClone(layer.transportBuffer);
  registryLayer.tunnels["3,13"]=true;
  registryLayer.deposits["3,13"]={...layer.deposits["3,13"]};
  registryMine.stats=structuredClone(mine.stats);
  assert.equal(validateMineRegistry(registry).valid,true);
});

test("mine equipment pauses below the power threshold and the excavator only opens a discovered adjacent vein",()=>{
  const mineID=mineIdFromEntrance(MINE_ENTRANCES[0].x,MINE_ENTRANCES[0].z);
  const mine={id:mineID,stats:{mined:{},totalMined:0,lastMinedAt:null}};
  const layer={level:1,tunnels:{"3,12":true,"4,12":true},geology:{"3,13":{type:"limestone",hardness:1.1,depthM:42}},
    deposits:{"3,13":{mineId:mineID,level:1,x:3,z:13,type:"copperOre",amount:6,max:6,depthY:-31,seed:99,veinId:mineID+"_L1_TEST",discovered:false,exposed:false}},
    equipment:[],transportBuffer:[],excavatedCells:{}};
  const scan=scanMineVeins(layer,3,12,2);
  assert.equal(scan.found,1);
  const rig=installMineEquipment(layer,"mineExcavator",3,12);
  assert.equal(rig.ok,true);
  const paused=tickMineEquipment(mine,layer,10,.79);
  assert.equal(paused.paused,1);
  assert.equal(layer.deposits["3,13"].exposed,false);
  for(let i=0;i<80;i++)tickMineEquipment(mine,layer,.1,1,i*.1);
  assert.equal(layer.deposits["3,13"].exposed,true);
  assert.equal(layer.tunnels["3,13"],true);
});

test("legacy migration preserves existing mined amounts and backfills new hidden veins",()=>{
  const generated=createMineRegistry(827142),legacy=makeMineDeposits(),mineID=mineIdFromEntrance(72,42);
  const migrated=migrateMineRegistry({generatedMines:generated,legacyDeposits:legacy,player:{surfacePosition:{x:72,y:42}},mergeLegacyDefaults:true});
  const layer=getMineLevel(migrated,mineID,1);
  assert.equal(layer.deposits["8,12"].exposed,true);
  assert.ok(Object.values(layer.deposits).some(node=>node.exposed===false&&node.discovered===false),
    "New generated hidden veins must survive a legacy save migration");
  assert.equal(validateMineRegistry(migrated).valid,true);
});
