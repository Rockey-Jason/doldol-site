import test from "node:test";
import assert from "node:assert/strict";
import {activateMineInstance,ensureMineInstance,mineInstanceIDForEntrance,saveActiveMineInstance} from "./mine-instance-runtime.js";

const defaults=()=>({mineDeposits:{"1:1:1":{amount:50}},mineEnvironment:{1:{waterDepth:.1}},mineInfrastructure:{supports:{},closures:{},events:[],railRoutes:{}}});

test("entrance coordinates produce stable, distinct mine identities",()=>{
 assert.equal(mineInstanceIDForEntrance(12,34),"mine:12:34");
 assert.equal(mineInstanceIDForEntrance(12,35),"mine:12:35");
 assert.equal(mineInstanceIDForEntrance(12.9,34.8),"mine:12:34");
});

test("first instance safely inherits legacy mine state; next instance gets isolated state",()=>{
 const state={player:{layer:"surface"},mineDeposits:{"1:8:12":{amount:0}},mineEnvironment:{1:{waterDepth:.6}},mineInfrastructure:{supports:{legacy:true},closures:{},events:[],railRoutes:{}},buildings:[{layer:"mine",mineLevel:1,uid:"legacy-miner"}],worldDrops:[{dropID:"legacy-mine-drop",layer:"mine",mineLevel:1}]};
 const first=activateMineInstance(state,"mine:10:20",defaults);
 assert.equal(first.mineDeposits["1:8:12"].amount,0,"depleted legacy deposit must remain depleted");
 assert.equal(state.buildings[0].mineInstanceID,"mine:10:20","legacy mine machinery must migrate with the legacy mine state");
 assert.equal(state.worldDrops[0].mineInstanceID,"mine:10:20","legacy mine drops must migrate with the legacy mine state");
 first.mineEnvironment[1].waterDepth=.72;
 const second=activateMineInstance(state,"mine:30:40",defaults);
 assert.equal(second.mineDeposits["1:1:1"].amount,50);
 assert.notEqual(second.mineEnvironment[1].waterDepth,.72);
 second.mineDeposits["1:1:1"].amount=9;
 activateMineInstance(state,"mine:10:20",defaults);
 assert.equal(state.mineDeposits["1:8:12"].amount,0);
 assert.equal(state.mineEnvironment[1].waterDepth,.72);
 assert.equal(state.mineInstanceMigrationComplete,true);
});

test("active mine state persists and reopens without aliasing another instance",()=>{
 const state={player:{layer:"surface"},mineDeposits:{old:{amount:1}},mineEnvironment:{1:{waterDepth:.2}},mineInfrastructure:{supports:{},closures:{},events:[],railRoutes:{}}};
 activateMineInstance(state,"mine:1:2",defaults);
 state.mineDeposits["1:1:1"].amount=3;
 saveActiveMineInstance(state);
 activateMineInstance(state,"mine:3:4",defaults);
 state.mineDeposits["1:1:1"].amount=41;
 activateMineInstance(state,"mine:1:2",defaults);
 assert.equal(state.mineDeposits["1:1:1"].amount,3);
 assert.notEqual(state.mineDeposits,state.mineInstances["mine:3:4"].mineDeposits);
});

test("nested mine power topology configuration is deeply isolated per entrance",()=>{
 const makeDefaults=()=>({
  mineDeposits:{},
  mineEnvironment:{1:{waterDepth:.1}},
  mineInfrastructure:{supports:{},closures:{},events:[],railRoutes:{}},
  powerTopology:{nodes:{pump:{priority:2,limits:{maxKW:40}}}}
 });
 const state={player:{layer:"surface"}};
 const first=activateMineInstance(state,"mine:10:10",makeDefaults);
 first.powerTopology.nodes.pump.limits.maxKW=5;
 first.powerTopology.nodes.pump.priority=9;
 const second=activateMineInstance(state,"mine:20:20",makeDefaults);
 assert.equal(second.powerTopology.nodes.pump.limits.maxKW,40,"nested power limits must not leak from another mine");
 assert.equal(second.powerTopology.nodes.pump.priority,2,"node priority must remain mine-local");
 state.player.layer="mine";
 first.powerTopology.nodes.pump.limits.maxKW=12;
 saveActiveMineInstance(state);
 state.player.layer="surface";
 activateMineInstance(state,"mine:20:20",makeDefaults);
 assert.equal(state.powerTopologyLayers.mine.nodes.pump.limits.maxKW,40,"saving one mine must not mutate another mine's nested topology");
 activateMineInstance(state,"mine:10:10",makeDefaults);
 assert.equal(state.powerTopologyLayers.mine.nodes.pump.limits.maxKW,12,"the owning mine must retain its own nested topology edits");
});

test("legacy state migrates only once and malformed instance map is normalized",()=>{
 const state={mineInstances:[],mineDeposits:{legacy:{amount:0}},mineEnvironment:{1:{}},player:{layer:"surface"}};
 const migrated=ensureMineInstance(state,"mine:1:1",defaults);
 assert.equal(migrated.mineDeposits.legacy.amount,0);
 assert.equal(state.mineInstanceMigrationComplete,true);
 const other=ensureMineInstance(state,"mine:2:2",defaults);
 assert.equal(other.mineDeposits["1:1:1"].amount,50);
});


test("mine power topology settings are isolated and restored per entrance",()=>{
 const state={
  player:{layer:"surface"},
  mineDeposits:{"1:8:12":{amount:0}},
  mineEnvironment:{1:{waterDepth:.4}},
  mineInfrastructure:{supports:{},closures:{},events:[],railRoutes:{}},
  powerTopologyLayers:{surface:true,mine:{1:true,2:false}}
 };
 const first=activateMineInstance(state,"mine:10:10",defaults);
 assert.deepEqual(first.powerTopology,{1:true,2:false});
 state.player.layer="mine";
 state.powerTopologyLayers.mine[1]=false;
 saveActiveMineInstance(state);
 state.player.layer="surface";
 const second=activateMineInstance(state,"mine:20:20",defaults);
 assert.deepEqual(state.powerTopologyLayers.mine,{});
 state.player.layer="mine";
 state.powerTopologyLayers.mine[1]=true;
 saveActiveMineInstance(state);
 state.player.layer="surface";
 activateMineInstance(state,"mine:10:10",defaults);
 assert.deepEqual(state.powerTopologyLayers.mine,{1:false,2:false});
 activateMineInstance(state,"mine:20:20",defaults);
 assert.deepEqual(state.powerTopologyLayers.mine,{1:true});
 assert.equal(state.powerTopologyLayers.surface,true,"surface topology remains shared and unchanged");
});

test("saving active mine deep-clones nested power topology snapshot",()=>{
 const state={player:{layer:"surface"},powerTopologyLayers:{surface:false,mine:{nodes:{pump:{priority:3,limits:{maxKW:65}}}}}};
 const mine=activateMineInstance(state,"mine:5:6",defaults);
 state.player.layer="mine";
 saveActiveMineInstance(state);
 const saved=state.mineInstances["mine:5:6"].powerTopology;
 state.powerTopologyLayers.mine.nodes.pump.limits.maxKW=1;
 state.powerTopologyLayers.mine.nodes.pump.priority=99;
 assert.equal(saved.nodes.pump.limits.maxKW,65,"saved snapshot must not alias active nested nodes");
 assert.equal(saved.nodes.pump.priority,3,"saved priority must remain immutable after active topology edits");
 state.player.layer="surface";
 activateMineInstance(state,"mine:7:8",defaults);
 state.powerTopologyLayers.mine.nodes.pump.limits.maxKW=7;
 activateMineInstance(state,"mine:5:6",defaults);
 assert.equal(state.powerTopologyLayers.mine.nodes.pump.limits.maxKW,65,"re-entering a mine restores its own saved topology");
});
