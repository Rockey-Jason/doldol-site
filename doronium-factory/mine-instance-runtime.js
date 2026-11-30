/* DORONIUM FACTORY — save-safe, independent mine instance state. */
const isObject=value=>value&&typeof value==="object"&&!Array.isArray(value);
const coordinate=value=>Number.isFinite(Number(value))?Math.floor(Number(value)):0;
function cloneSerializable(value){
  if(Array.isArray(value))return value.map(cloneSerializable);
  if(!isObject(value))return value;
  const copy={};
  for(const [key,entry] of Object.entries(value))copy[key]=cloneSerializable(entry);
  return copy;
}
export function mineInstanceIDForEntrance(x,y){
  return "mine:"+coordinate(x)+":"+coordinate(y);
}
export function createMineInstanceState({mineDeposits,mineEnvironment,mineInfrastructure,powerTopology}={}){
  return {
    version:1,
    mineDeposits:isObject(mineDeposits)?mineDeposits:{},
    mineEnvironment:isObject(mineEnvironment)?mineEnvironment:{},
    mineInfrastructure:isObject(mineInfrastructure)?mineInfrastructure:{version:1,supports:{},closures:{},events:[],railRoutes:{},lastUpdated:0},
    powerTopology:isObject(powerTopology)?cloneSerializable(powerTopology):{}
  };
}
export function ensureMineInstance(state,id,createDefault){
  if(!isObject(state))throw new TypeError("mine-state-required");
  const key=String(id||"").trim();
  if(!key)throw new TypeError("mine-instance-id-required");
  if(!isObject(state.mineInstances))state.mineInstances={};
  let instance=state.mineInstances[key];
  if(!isObject(instance)){
    // One-time, non-destructive migration: the first visited entrance inherits
    // the player's existing mine save. Later entrances receive fresh state.
    const canMigrate=state.mineInstanceMigrationComplete!==true&&
      isObject(state.mineDeposits)&&isObject(state.mineEnvironment);
    if(canMigrate){
      instance=createMineInstanceState({
        mineDeposits:state.mineDeposits,
        mineEnvironment:state.mineEnvironment,
        mineInfrastructure:state.mineInfrastructure,
        powerTopology:state.powerTopologyLayers?.mine
      });
      state.mineInstanceMigrationComplete=true;
      for(const building of state.buildings||[])if(building?.layer==="mine"&&!building.mineInstanceID)building.mineInstanceID=key;
      for(const drop of state.worldDrops||[])if(drop?.layer==="mine"&&!drop.mineInstanceID)drop.mineInstanceID=key;
    }else{
      const defaults=typeof createDefault==="function"?createDefault():{};
      instance=createMineInstanceState(defaults);
    }
    state.mineInstances[key]=instance;
  }else{
    instance=createMineInstanceState(instance);
    state.mineInstances[key]=instance;
  }
  return instance;
}
export function saveActiveMineInstance(state){
  if(!isObject(state)||state.player?.layer!=="mine")return null;
  const id=state.mineInstanceID||state.player.mineInstanceID;
  if(!id)return null;
  const instance=ensureMineInstance(state,id);
  instance.mineDeposits=state.mineDeposits;
  instance.mineEnvironment=state.mineEnvironment;
  instance.mineInfrastructure=state.mineInfrastructure;
  instance.powerTopology=cloneSerializable(state.powerTopologyLayers?.mine||instance.powerTopology||{});
  return instance;
}
export function activateMineInstance(state,id,createDefault){
  if(!isObject(state))throw new TypeError("mine-state-required");
  if(state.player?.layer==="mine")saveActiveMineInstance(state);
  const instance=ensureMineInstance(state,id,createDefault);
  state.mineInstanceID=String(id);
  if(!isObject(state.player))state.player={};
  state.player.mineInstanceID=String(id);
  state.mineDeposits=instance.mineDeposits;
  state.mineEnvironment=instance.mineEnvironment;
  state.mineInfrastructure=instance.mineInfrastructure;
  if(!isObject(state.powerTopologyLayers))state.powerTopologyLayers={surface:false,mine:{}};
  state.powerTopologyLayers.mine=instance.powerTopology;
  return instance;
}
