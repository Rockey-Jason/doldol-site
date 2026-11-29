import test from "node:test";
import assert from "node:assert/strict";
import {
  WORLD_W, WORLD_H, MINE_W, MINE_H, MINE_LEVELS,
  WORLD_GENERATION_VERSION, MINE_GEOLOGY,
  mineDepositKey, mineFloorY, mineGeologyForLevel, mineTunnelAt,
  makeMineDeposits
} from "./terrain-system.js";

test("the legacy surface and five-layer mine dimensions remain save-compatible",()=>{
  assert.equal(WORLD_W,192);
  assert.equal(WORLD_H,160);
  assert.equal(MINE_W,40);
  assert.equal(MINE_H,24);
  assert.equal(MINE_LEVELS,5);
  assert.equal(WORLD_GENERATION_VERSION,6);
});

test("each mine depth has a distinct immutable geology profile",()=>{
  assert.equal(MINE_GEOLOGY.length,5);
  assert.equal(new Set(MINE_GEOLOGY.map(profile=>profile.name)).size,5);
  for(let level=1;level<=MINE_LEVELS;level++){
    const profile=mineGeologyForLevel(level);
    assert.equal(profile.level,level);
    assert.ok(profile.oreTypes.length>=3);
    assert.ok(Object.isFrozen(profile));
    assert.ok(Object.isFrozen(profile.oreTypes));
    assert.ok(profile.oreTypes.every(type=>typeof type==="string"&&type.length>0));
  }
  assert.equal(mineGeologyForLevel(0).level,1);
  assert.equal(mineGeologyForLevel(99).level,5);
});

test("generated mineral veins are deterministic for a world seed and vary across seeds",()=>{
  const first=makeMineDeposits(827142);
  const second=makeMineDeposits(827142);
  const other=makeMineDeposits(827143);
  assert.deepEqual(first,second);
  const keysFor=deposits=>Object.entries(deposits).filter(([,node])=>node.generated)
    .map(([key,node])=>key+":"+node.type+":"+node.veinId).sort();
  assert.notDeepEqual(keysFor(first),keysFor(other));
  assert.ok(keysFor(first).length>=50,"The five layers should contain multiple new clustered veins");
});

test("all generated deposits use registered geological ores in walkable mine tunnels",()=>{
  const deposits=makeMineDeposits(827142);
  const generated=Object.entries(deposits).filter(([,node])=>node.generated);
  assert.ok(generated.length>0);
  const keys=new Set();
  for(const [key,node] of generated){
    const geology=mineGeologyForLevel(node.level);
    assert.equal(key,mineDepositKey(node.level,node.x,node.z));
    assert.ok(node.level>=1&&node.level<=MINE_LEVELS);
    assert.ok(mineTunnelAt(node.x,node.z),"Generated vein must be reachable in an existing tunnel");
    assert.ok(geology.oreTypes.includes(node.type),"Generated ore must belong to its depth's geological profile");
    assert.ok(!node.type.startsWith("doronium_"),"Unresolved legacy Doronium IDs must not become natural deposits");
    assert.ok(Number.isSafeInteger(node.amount)&&node.amount>0&&node.max>=node.amount);
    assert.ok(Number.isFinite(node.depthY)&&node.depthY>=mineFloorY(node.level)+7&&node.depthY<=mineFloorY(node.level)+25);
    assert.ok(node.quality>=80&&node.quality<=99);
    assert.ok(node.purity>=80&&node.purity<=99);
    assert.ok(node.veinId&&node.veinSize>=2&&node.veinSize<=4);
    assert.ok(!keys.has(key),"Two deposits cannot occupy the same level and tile");
    keys.add(key);
  }
  for(let level=1;level<=MINE_LEVELS;level++){
    assert.ok(generated.some(([,node])=>node.level===level),"Every mine level needs generated mineral deposits");
  }
});

test("members of each generated vein form a connected cluster",()=>{
  const deposits=makeMineDeposits(827142);
  const generated=Object.values(deposits).filter(node=>node.generated);
  const groups=new Map();
  for(const node of generated){
    if(!groups.has(node.veinId))groups.set(node.veinId,[]);
    groups.get(node.veinId).push(node);
  }
  for(const [veinId,nodes] of groups){
    assert.equal(nodes.length,nodes[0].veinSize,"The saved vein size must match its physical nodes: "+veinId);
    const remaining=new Set(nodes.map(node=>node.x+","+node.z));
    const queue=[nodes[0]],visited=new Set([nodes[0].x+","+nodes[0].z]);
    while(queue.length){
      const current=queue.shift();
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const key=(current.x+dx)+","+(current.z+dz);
        if(remaining.has(key)&&!visited.has(key)){
          visited.add(key);
          queue.push(nodes.find(node=>node.x+","+node.z===key));
        }
      }
    }
    assert.equal(visited.size,nodes.length,"A generated mineral vein must be a single connected cluster");
  }
});

test("the original fixed starter vein coordinates and quantities are unchanged",()=>{
  const deposits=makeMineDeposits(827142);
  assert.deepEqual(
    {level:deposits["1:8:12"].level,x:deposits["1:8:12"].x,z:deposits["1:8:12"].z,type:deposits["1:8:12"].type,amount:deposits["1:8:12"].amount,max:deposits["1:8:12"].max,depthY:deposits["1:8:12"].depthY},
    {level:1,x:8,z:12,type:"stone",amount:48,max:48,depthY:-18}
  );
});
