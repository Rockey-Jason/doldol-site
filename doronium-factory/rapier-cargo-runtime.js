/* DORONIUM FACTORY — Rapier 3D cargo rigid-body adapter.
 * Rapier 0.21.0 is loaded lazily from the official compatibility package.
 * The compat build embeds WASM so the no-bundler browser game can initialize it.
 */
export const RAPIER_VERSION = "0.21.0";
export const RAPIER_COMPAT_URL = "https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs";
export const RAPIER_CARGO_STEP = 1 / 60;
export const RAPIER_MAX_SUBSTEPS = 8;
// Retain short frame-stall debt so cargo physics catches up without an unbounded spiral.
export const RAPIER_MAX_ACCUMULATED_SECONDS = 0.5;

const clamp=(v,min,max)=>Math.max(min,Math.min(max,Number(v)||0));
const finite=(v,fallback=0)=>Number.isFinite(Number(v))?Number(v):fallback;
const clone=value=>typeof structuredClone==="function"?structuredClone(value):JSON.parse(JSON.stringify(value));

let singletonPromise=null;

export async function loadRapierModule(importer=()=>import(RAPIER_COMPAT_URL)){
  const loaded=await importer();
  const RAPIER=loaded?.default&&loaded.default.World?loaded.default:loaded;
  if(!RAPIER||typeof RAPIER.init!=="function"||typeof RAPIER.World!=="function")
    throw new Error("Rapier compatibility module does not expose the expected API");
  await RAPIER.init();
  if(typeof RAPIER.RigidBodyDesc?.dynamic!=="function"||typeof RAPIER.ColliderDesc?.cuboid!=="function")
    throw new Error("Rapier 3D rigid-body APIs are unavailable after WASM initialization");
  return RAPIER;
}

export function loadRapierSingleton(importer){
  if(!singletonPromise)singletonPromise=loadRapierModule(importer).catch(error=>{
    singletonPromise=null;
    throw error;
  });
  return singletonPromise;
}

function yawQuaternion(yaw){
  const half=finite(yaw)*.5;
  return {x:0,y:Math.sin(half),z:0,w:Math.cos(half)};
}

function quaternionToYaw(q){
  const x=finite(q?.x),y=finite(q?.y),z=finite(q?.z),w=finite(q?.w,1);
  return Math.atan2(2*(w*y+x*z),1-2*(y*y+z*z));
}

function environmentSignature(environment){
  const colliders=(environment.staticColliders||[]).map(c=>[
    c.x,c.y,c.z,c.halfX,c.halfY,c.halfZ,c.restitution
  ].map(v=>finite(v)).join(",")).sort();
  const conveyors=(environment.conveyorSurfaces||[]).map(c=>[
    c.x,c.z,c.halfX,c.halfZ,c.surfaceY,c.velocityX,c.velocityZ,c.grip
  ].map(v=>finite(v)).join(",")).sort();
  const b=environment.bounds||{};
  return JSON.stringify({colliders,conveyors,bounds:[b.minX,b.maxX,b.minZ,b.maxZ].map(v=>finite(v))});
}

export function createRapierCargoEngine(RAPIER,runtime,options={}){
  if(!RAPIER?.World||!RAPIER?.RigidBodyDesc||!RAPIER?.ColliderDesc)
    throw new TypeError("Initialized Rapier 3D bindings are required");
  const world=new RAPIER.World(options.gravity||{x:0,y:-9.81,z:0});
  world.integrationParameters.dt=RAPIER_CARGO_STEP;
  world.integrationParameters.numSolverIterations=Math.max(4,Math.floor(finite(options.solverIterations,8)));
  world.integrationParameters.maxCcdSubsteps=2;
  const bodyRecords=new Map();
  let environmentKey="";
  let environmentColliders=[];
  let accumulator=0,stepIndex=0,disposed=false,droppedTimeSeconds=0;
  let lastEnvironment={};
  let lastStepCostMs=0;

  function createCollider(half,position,friction=.72,restitution=.08,density=0,parent=null){
    const desc=RAPIER.ColliderDesc.cuboid(
      Math.max(.05,finite(half.x,.5)),
      Math.max(.05,finite(half.y,.5)),
      Math.max(.05,finite(half.z,.5))
    ).setTranslation(finite(position.x),finite(position.y),finite(position.z))
      .setFriction(clamp(friction,.02,1))
      .setRestitution(clamp(restitution,0,.8));
    if(density>0)desc.setDensity(density);
    return world.createCollider(desc,parent||undefined);
  }

  function createCrateBody(body){
    const rotation=body.rotationQuat||yawQuaternion(body.angleY);
    const desc=body.carried?RAPIER.RigidBodyDesc.kinematicPositionBased():RAPIER.RigidBodyDesc.dynamic();
    desc.setTranslation(finite(body.x),finite(body.y,20),finite(body.z))
      .setRotation(rotation)
      .setCanSleep(true)
      .setCcdEnabled(!body.carried)
      .setLinearDamping(.08)
      .setAngularDamping(.42);
    if(!body.carried)desc.setLinvel(finite(body.vx),finite(body.vy),finite(body.vz))
      .setAngvel({x:finite(body.angularVelocityX),y:finite(body.angularVelocityY),z:finite(body.angularVelocityZ)});
    const rigidBody=world.createRigidBody(desc);
    const hx=Math.max(.1,finite(body.halfX,11)),hy=Math.max(.1,finite(body.halfY,11)),hz=Math.max(.1,finite(body.halfZ,11));
    const volume=Math.max(.001,8*hx*hy*hz);
    const density=clamp(finite(body.mass,8)/volume,.0001,100);
    createCollider({x:hx,y:hy,z:hz},{x:0,y:0,z:0},body.friction,body.restitution,density,rigidBody);
    return {rigidBody,wasCarried:!!body.carried,itemID:body.itemID};
  }

  function rebuildEnvironment(environment={}){
    const nextKey=environmentSignature(environment);
    if(nextKey===environmentKey)return false;
    for(const collider of environmentColliders){
      try{world.removeCollider(collider,true)}catch{}
    }
    environmentColliders=[];
    const bounds=environment.bounds||{};
    const maxX=finite(bounds.maxX,6144),maxZ=finite(bounds.maxZ,5088);
    const ground=createCollider({x:Math.max(1000,maxX+128),y:.5,z:Math.max(1000,maxZ+128)},
      {x:maxX*.5,y:-.5,z:maxZ*.5},.88,.02,0);
    environmentColliders.push(ground);
    const wallHeight=160,wallThickness=8;
    for(const wall of [
      {x:finite(bounds.minX)-wallThickness,y:wallHeight,z:maxZ*.5,hx:wallThickness,hz:maxZ*.5+wallThickness},
      {x:finite(bounds.maxX,maxX)+wallThickness,y:wallHeight,z:maxZ*.5,hx:wallThickness,hz:maxZ*.5+wallThickness},
      {x:maxX*.5,y:wallHeight,z:finite(bounds.minZ)-wallThickness,hx:maxX*.5+wallThickness,hz:wallThickness},
      {x:maxX*.5,y:wallHeight,z:finite(bounds.maxZ,maxZ)+wallThickness,hx:maxX*.5+wallThickness,hz:wallThickness}
    ]){
      environmentColliders.push(createCollider({x:wall.hx,y:wallHeight,z:wall.hz},
        {x:wall.x,y:wall.y,z:wall.z},.8,.02,0));
    }
    for(const collider of environment.staticColliders||[]){
      if(!collider)continue;
      environmentColliders.push(createCollider(
        {x:collider.halfX,y:collider.halfY,z:collider.halfZ},
        {x:collider.x,y:collider.y,z:collider.z},.78,collider.restitution??.05,0
      ));
    }
    for(const belt of environment.conveyorSurfaces||[]){
      environmentColliders.push(createCollider(
        {x:belt.halfX??14.5,y:.6,z:belt.halfZ??14.5},
        {x:belt.x,y:(belt.surfaceY??8.5)-.6,z:belt.z},.95,.01,0
      ));
    }
    environmentKey=nextKey;lastEnvironment=environment;
    return true;
  }

  function synchronizeRuntime(runtimeState,environment={}){
    if(disposed)throw new Error("Rapier cargo engine is disposed");
    const state=runtimeState?.physics;
    if(!state||!Array.isArray(state.bodies))throw new TypeError("Cargo physics state is required");
    rebuildEnvironment(environment);
    const liveIDs=new Set();
    for(const body of state.bodies){
      if(!body?.id||!body.itemID)continue;
      liveIDs.add(body.id);
      let record=bodyRecords.get(body.id);
      if(!record){
        record=createCrateBody(body);
        bodyRecords.set(body.id,record);
      }else if(record.itemID!==body.itemID){
        world.removeRigidBody(record.rigidBody);
        record=createCrateBody(body);
        bodyRecords.set(body.id,record);
      }else if(body.carried){
        if(!record.wasCarried)record.rigidBody.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);
        const rotation=yawQuaternion(body.angleY);
        record.rigidBody.setNextKinematicTranslation({x:finite(body.x),y:finite(body.y),z:finite(body.z)});
        record.rigidBody.setNextKinematicRotation(rotation);
      }else if(record.wasCarried){
        record.rigidBody.setBodyType(RAPIER.RigidBodyType.Dynamic,true);
        record.rigidBody.setTranslation({x:finite(body.x),y:finite(body.y),z:finite(body.z)},true);
        record.rigidBody.setRotation(body.rotationQuat||yawQuaternion(body.angleY),true);
        record.rigidBody.setLinvel({x:finite(body.vx),y:finite(body.vy),z:finite(body.vz)},true);
        record.rigidBody.setAngvel({x:finite(body.angularVelocityX),y:finite(body.angularVelocityY),z:finite(body.angularVelocityZ)},true);
      }
      record.wasCarried=!!body.carried;
    }
    for(const [id,record] of bodyRecords){
      if(liveIDs.has(id))continue;
      world.removeRigidBody(record.rigidBody);
      bodyRecords.delete(id);
    }
    return {bodyCount:bodyRecords.size,environmentRebuilt:environmentKey!==""};
  }

  function applyConveyorMotion(runtimeState,environment){
    for(const body of runtimeState.physics.bodies){
      if(body.carried)continue;
      const record=bodyRecords.get(body.id),rb=record?.rigidBody;
      if(!rb||!rb.isDynamic())continue;
      const position=rb.translation(),velocity=rb.linvel();
      for(const belt of environment.conveyorSurfaces||[]){
        if(Math.abs(position.x-belt.x)>finite(belt.halfX,14.5)||Math.abs(position.z-belt.z)>finite(belt.halfZ,14.5))continue;
        const bottom=position.y-finite(body.halfY,11);
        if(bottom<(belt.surfaceY??8.5)-1||bottom>(belt.surfaceY??8.5)+2)continue;
        const blend=clamp(finite(belt.grip,.78)*.35,.02,.8);
        rb.setLinvel({
          x:velocity.x+(finite(belt.velocityX)-velocity.x)*blend,
          y:velocity.y,
          z:velocity.z+(finite(belt.velocityZ)-velocity.z)*blend
        },true);
      }
    }
  }

  function pullState(runtimeState){
    for(const body of runtimeState.physics.bodies){
      const record=bodyRecords.get(body.id);
      if(!record||body.carried)continue;
      const rb=record.rigidBody,p=rb.translation(),q=rb.rotation(),v=rb.linvel(),w=rb.angvel();
      body.x=p.x;body.y=p.y;body.z=p.z;
      body.vx=v.x;body.vy=v.y;body.vz=v.z;
      body.angularVelocityX=w.x;body.angularVelocityY=w.y;body.angularVelocityZ=w.z;
      body.rotationQuat={x:q.x,y:q.y,z:q.z,w:q.w};
      body.angleY=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z));
      body.sleeping=rb.isSleeping();
      body.grounded=positionIsNearGround(body);
    }
  }

  function positionIsNearGround(body){
    return finite(body.y)-finite(body.halfY)<=.05;
  }

  function advance(runtimeState,deltaSeconds,environment={}){
    if(disposed)throw new Error("Rapier cargo engine is disposed");
    const delta=clamp(deltaSeconds,0,.25);
    const requestedAccumulator=accumulator+delta;
    if(requestedAccumulator>RAPIER_MAX_ACCUMULATED_SECONDS){
      droppedTimeSeconds+=requestedAccumulator-RAPIER_MAX_ACCUMULATED_SECONDS;
    }
    accumulator=Math.min(requestedAccumulator,RAPIER_MAX_ACCUMULATED_SECONDS);
    let steps=0;
    const start=typeof performance!=="undefined"?performance.now():0;
    while(accumulator+1e-7>=RAPIER_CARGO_STEP&&steps<RAPIER_MAX_SUBSTEPS){
      synchronizeRuntime(runtimeState,environment);
      world.step();
      applyConveyorMotion(runtimeState,environment);
      pullState(runtimeState);
      accumulator=Math.max(0,accumulator-RAPIER_CARGO_STEP);
      steps++;stepIndex++;
    }
    lastStepCostMs=typeof performance!=="undefined"?performance.now()-start:0;
    return {steps,stepIndex,bodyCount:bodyRecords.size,accumulator,droppedTimeSeconds,backend:"rapier-3d",stepCostMs:lastStepCostMs};
  }

  function applyImpulse(runtimeState,bodyID,impulse){
    const record=bodyRecords.get(bodyID);
    if(!record||record.wasCarried)return false;
    record.rigidBody.applyImpulse({x:finite(impulse.x),y:finite(impulse.y),z:finite(impulse.z)},true);
    record.rigidBody.applyTorqueImpulse({x:finite(impulse.angularX),y:finite(impulse.angularY),z:finite(impulse.angularZ)},true);
    return true;
  }

  function inspect(){
    return {
      backend:"rapier-3d",version:RAPIER_VERSION,bodyCount:bodyRecords.size,
      stepIndex,stepCostMs:lastStepCostMs,accumulator,droppedTimeSeconds,
      maxAccumulatedSeconds:RAPIER_MAX_ACCUMULATED_SECONDS,
      solverIterations:world.integrationParameters.numSolverIterations,
      ccdSubsteps:world.integrationParameters.maxCcdSubsteps
    };
  }

  function dispose(){
    if(disposed)return;
    disposed=true;
    bodyRecords.clear();environmentColliders=[];
    world.free();
  }

  return {
    backend:"rapier-3d",version:RAPIER_VERSION,world,
    advance,synchronizeRuntime,pullState,applyImpulse,inspect,dispose,
    get bodyCount(){return bodyRecords.size}
  };
}
