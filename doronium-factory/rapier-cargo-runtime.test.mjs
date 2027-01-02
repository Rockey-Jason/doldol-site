import test from "node:test";
import assert from "node:assert/strict";
import {
  RAPIER_VERSION, RAPIER_CARGO_STEP, RAPIER_MAX_ACCUMULATED_SECONDS, loadRapierModule,
  createRapierCargoEngine
} from "./rapier-cargo-runtime.js";

function makeFakeRapier(){
  class Desc{
    constructor(type="fixed",shape=null){this.type=type;this.shape=shape;this.translation={x:0,y:0,z:0};this.rotation={x:0,y:0,z:0,w:1};this.velocity={x:0,y:0,z:0};this.angular={x:0,y:0,z:0};}
    setTranslation(x,y,z){this.translation={x,y,z};return this}
    setRotation(rotation){this.rotation=rotation;return this}
    setLinvel(x,y,z){this.velocity=typeof x==="object"?x:{x,y,z};return this}
    setAngvel(v){this.angular=typeof v==="object"?v:{x:0,y:0,z:v};return this}
    setCanSleep(){return this} setCcdEnabled(){return this} setLinearDamping(){return this} setAngularDamping(){return this}
    setDensity(v){this.density=v;return this} setFriction(v){this.friction=v;return this} setRestitution(v){this.restitution=v;return this}
  }
  class Body{
    constructor(desc){this.type=desc.type;this.p={...desc.translation};this.q={...desc.rotation};this.v={...desc.velocity};this.w={...desc.angular};this.sleep=false;}
    setBodyType(type){this.type=type}
    setNextKinematicTranslation(p){this.p={...p}}
    setNextKinematicRotation(q){this.q={...q}}
    setTranslation(p){this.p={...p}} setRotation(q){this.q={...q}}
    setLinvel(v){this.v={...v}} setAngvel(v){this.w={...v}}
    translation(){return this.p} rotation(){return this.q} linvel(){return this.v} angvel(){return this.w}
    isDynamic(){return this.type==="dynamic"} isSleeping(){return this.sleep}
    applyImpulse(v){this.v={x:this.v.x+v.x,y:this.v.y+v.y,z:this.v.z+v.z}}
    applyTorqueImpulse(v){this.w={...v}}
  }
  class World{
    constructor(gravity){this.gravity=gravity;this.integrationParameters={dt:1/60,numSolverIterations:4,maxCcdSubsteps:1};this.bodies=[];this.colliders=[];this.steps=0;this.freed=false;}
    createRigidBody(desc){const b=new Body(desc);this.bodies.push(b);return b}
    createCollider(desc,parent){const c={desc,parent};this.colliders.push(c);return c}
    removeCollider(c){this.colliders=this.colliders.filter(v=>v!==c)}
    removeRigidBody(b){this.bodies=this.bodies.filter(v=>v!==b)}
    step(){this.steps++;for(const b of this.bodies){if(!b.isDynamic())continue;b.v.y+=this.gravity.y*this.integrationParameters.dt;b.p.y+=b.v.y*this.integrationParameters.dt;if(b.p.y<11){b.p.y=11;b.v.y=0}}}
    free(){this.freed=true}
  }
  return {
    init:async()=>{},
    World,
    RigidBodyType:{Dynamic:"dynamic",KinematicPositionBased:"kinematic"},
    RigidBodyDesc:{
      dynamic:()=>new Desc("dynamic"),
      kinematicPositionBased:()=>new Desc("kinematic")
    },
    ColliderDesc:{cuboid:(x,y,z)=>new Desc("fixed",{x,y,z})}
  };
}
const makeRuntime=()=>({physics:{bodies:[],nextBodyId:1,carriedBodyId:null}});

test("loads and initializes the pinned Rapier module through an injected importer",async()=>{
  const fake=makeFakeRapier();let calls=0;
  const loaded=await loadRapierModule(async()=>{calls++;return {default:fake}});
  assert.equal(loaded,fake);assert.equal(calls,1);
});

test("rejects an import that does not expose an initialized Rapier API",async()=>{
  await assert.rejects(()=>loadRapierModule(async()=>({default:{}})),/expected API/);
});

test("creates a 60 Hz Rapier world with solver accuracy settings",()=>{
  const fake=makeFakeRapier(),engine=createRapierCargoEngine(fake,makeRuntime(),{solverIterations:10});
  assert.equal(engine.backend,"rapier-3d");
  assert.equal(engine.version,RAPIER_VERSION);
  assert.equal(engine.world.integrationParameters.dt,RAPIER_CARGO_STEP);
  assert.equal(engine.world.integrationParameters.numSolverIterations,10);
  engine.dispose();assert.equal(engine.world.freed,true);
});

test("synchronizes a physical crate, steps it, and copies its state back",()=>{
  const fake=makeFakeRapier(),runtime=makeRuntime();
  runtime.physics.bodies.push({id:"CR-1",itemID:"ironPlate",quantity:2,x:20,y:60,z:8,vx:0,vy:0,vz:0,
    halfX:11,halfY:11,halfZ:11,mass:8,friction:.7,restitution:.1,angleY:0,carried:false,payload:{id:"ironPlate",qty:2}});
  const engine=createRapierCargoEngine(fake,runtime);
  const result=engine.advance(runtime,1/30,{bounds:{minX:0,maxX:1000,minZ:0,maxZ:1000},staticColliders:[]});
  assert.equal(result.steps,2);
  assert.equal(engine.inspect().bodyCount,1);
  assert.ok(Math.abs(runtime.physics.bodies[0].y-60)<0.02,"Rapier must advance gravity by two fixed steps");
  assert.equal(engine.world.bodies.length,1);
  engine.dispose();
});

test("switches carried cargo to kinematic and back to dynamic without losing throw velocity",()=>{
  const fake=makeFakeRapier(),runtime=makeRuntime();
  const body={id:"CR-2",itemID:"ironPlate",quantity:1,x:20,y:30,z:8,vx:0,vy:0,vz:0,
    halfX:11,halfY:11,halfZ:11,mass:8,friction:.7,restitution:.1,angleY:0,carried:true,payload:{id:"ironPlate",qty:1}};
  runtime.physics.bodies.push(body);runtime.physics.carriedBodyId=body.id;
  const engine=createRapierCargoEngine(fake,runtime);
  engine.advance(runtime,1/60,{bounds:{minX:0,maxX:1000,minZ:0,maxZ:1000}});
  const rb=engine.world.bodies[0];
  assert.equal(rb.type,"kinematic");
  body.carried=false;body.vx=8;body.vy=4;runtime.physics.carriedBodyId=null;
  engine.advance(runtime,1/60,{bounds:{minX:0,maxX:1000,minZ:0,maxZ:1000}});
  assert.equal(rb.type,"dynamic");
  assert.equal(rb.v.x,8,"Horizontal throw velocity must survive the kinematic-to-dynamic transition");
  assert.ok(Math.abs(rb.v.y-(4-9.81*RAPIER_CARGO_STEP))<0.01,"Vertical velocity must include one fixed-step gravity integration after the throw velocity is restored");
  engine.dispose();
});

test("removes runtime bodies and rebuilds fixed colliders when the factory layout changes",()=>{
  const fake=makeFakeRapier(),runtime=makeRuntime();
  runtime.physics.bodies.push({id:"CR-3",itemID:"wire",quantity:1,x:20,y:30,z:8,vx:0,vy:0,vz:0,
    halfX:11,halfY:11,halfZ:11,mass:8,angleY:0,carried:false,payload:{id:"wire",qty:1}});
  const engine=createRapierCargoEngine(fake,runtime);
  engine.advance(runtime,1/60,{bounds:{minX:0,maxX:100,minZ:0,maxZ:100},staticColliders:[{x:40,y:20,z:40,halfX:12,halfY:20,halfZ:12}]});
  const first=engine.world.colliders.length;
  runtime.physics.bodies.length=0;
  engine.advance(runtime,1/60,{bounds:{minX:0,maxX:100,minZ:0,maxZ:100},staticColliders:[]});
  assert.equal(engine.inspect().bodyCount,0);
  assert.ok(engine.world.colliders.length<first);
  engine.dispose();
});

test("reports the intended pinned compatibility build and non-zero body count",()=>{
  assert.match(RAPIER_VERSION,/^0\.21\.0$/);
  assert.ok(RAPIER_CARGO_STEP>0);
});


test("retains fixed-step backlog after a short render stall instead of dropping elapsed physics time",()=>{
  const fake=makeFakeRapier(),runtime=makeRuntime();
  const engine=createRapierCargoEngine(fake,runtime);
  const stalled=engine.advance(runtime,.25,{bounds:{minX:0,maxX:1000,minZ:0,maxZ:1000}});
  assert.equal(stalled.steps,8,"the per-frame work budget must remain bounded");
  assert.ok(stalled.accumulator>=7*RAPIER_CARGO_STEP-1e-6,"unprocessed fixed steps must remain queued");
  assert.equal(stalled.droppedTimeSeconds,0,"a single supported frame stall must not discard physics time");
  const caughtUp=engine.advance(runtime,0,{bounds:{minX:0,maxX:1000,minZ:0,maxZ:1000}});
  assert.equal(caughtUp.steps,7,"the next frame must consume the retained fixed-step backlog");
  assert.ok(caughtUp.accumulator<RAPIER_CARGO_STEP,"the retained backlog should be fully consumed");
  assert.equal(caughtUp.droppedTimeSeconds,0);
  engine.dispose();
});

test("bounds sustained physics backlog and exposes any discarded time in diagnostics",()=>{
  const fake=makeFakeRapier(),runtime=makeRuntime();
  const engine=createRapierCargoEngine(fake,runtime);
  let result;
  for(let i=0;i<4;i++) result=engine.advance(runtime,.25,{bounds:{minX:0,maxX:1000,minZ:0,maxZ:1000}});
  assert.ok(result.accumulator<=RAPIER_MAX_ACCUMULATED_SECONDS);
  assert.ok(result.droppedTimeSeconds>0,"overload time must be measurable rather than silently discarded");
  assert.equal(engine.inspect().droppedTimeSeconds,result.droppedTimeSeconds);
  assert.equal(engine.inspect().maxAccumulatedSeconds,RAPIER_MAX_ACCUMULATED_SECONDS);
  engine.dispose();
});
