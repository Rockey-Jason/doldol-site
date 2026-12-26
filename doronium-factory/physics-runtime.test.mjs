import test from "node:test";
import assert from "node:assert/strict";
import {
  CARGO_PHYSICS_MAX_BODIES, CARGO_PHYSICS_STEP,
  createCargoCrate, ensureCargoPhysicsState, createCargoPhysicsState,
  setCargoCarried, removeCargoCrate, applyCargoImpulse, rotateCargoCrate,
  stepCargoPhysics, validateCargoPhysicsState, snapshotCargoPhysics
} from "./physics-runtime.js";

const payload = (id="ironPlate", qty=3) => ({ id, qty, meta: { quality: 96, purity: 94, synthetic: false } });
const runtime = () => ({ physics: createCargoPhysicsState() });

test("cargo crate persists payload identity and metadata", () => {
  const state=runtime();
  const result=createCargoCrate(state,payload(),{x:12,y:30,z:-8});
  assert.equal(result.ok,true);
  assert.equal(result.body.id,"CR-1");
  assert.equal(result.body.itemID,"ironPlate");
  assert.equal(result.body.quantity,3);
  assert.equal(result.body.payload.meta.quality,96);
  assert.equal(validateCargoPhysicsState(state).valid,true);
});

test("rejects empty and malformed payloads without mutating the body list", () => {
  const state=runtime();
  assert.deepEqual(createCargoCrate(state,{id:"ironPlate",qty:0}),{ok:false,reason:"INVALID_PAYLOAD"});
  assert.deepEqual(createCargoCrate(state,{}),{ok:false,reason:"INVALID_PAYLOAD"});
  assert.equal(state.physics.bodies.length,0);
});

test("caps active cargo bodies and refuses overflow", () => {
  const state=runtime();
  for(let i=0;i<CARGO_PHYSICS_MAX_BODIES;i++)assert.equal(createCargoCrate(state,payload(),{x:i*40,y:20,z:0}).ok,true);
  assert.deepEqual(createCargoCrate(state,payload()),{ok:false,reason:"BODY_LIMIT"});
  assert.equal(state.physics.bodies.length,CARGO_PHYSICS_MAX_BODIES);
});

test("fixed-step integration is deterministic for equivalent inputs", () => {
  const a=runtime(),b=runtime();
  for(const state of [a,b])createCargoCrate(state,payload(),{x:0,y:80,z:0},{vx:8,vy:3,vz:-2});
  for(let i=0;i<120;i++){stepCargoPhysics(a,1/60);stepCargoPhysics(b,1/60);}
  const A=a.physics.bodies[0],B=b.physics.bodies[0];
  for(const key of ["x","y","z","vx","vy","vz","angleY"])assert.equal(A[key],B[key]);
  assert.equal(a.physics.stepIndex,120);
});

test("gravity lands crates on the floor and eventually sleeps them", () => {
  const state=runtime();
  createCargoCrate(state,payload(),{x:0,y:110,z:0});
  for(let i=0;i<600;i++)stepCargoPhysics(state,1/60);
  const body=state.physics.bodies[0];
  assert.ok(Math.abs(body.y-body.halfY)<0.01, "ground contact did not settle: "+JSON.stringify({y:body.y,halfY:body.halfY,vy:body.vy,sleeping:body.sleeping,steps:state.physics.stepIndex}));
  assert.equal(body.sleeping,true);
  assert.equal(body.vy,0);
});

test("dynamic crates stack without passing through one another", () => {
  const state=runtime();
  createCargoCrate(state,payload("ironPlate",1),{x:0,y:12,z:0});
  createCargoCrate(state,payload("wire",1),{x:0,y:48,z:0});
  for(let i=0;i<360;i++)stepCargoPhysics(state,1/60);
  const [lower,upper]=state.physics.bodies;
  assert.ok(lower.y>=lower.halfY-0.05);
  assert.ok(upper.y-upper.halfY >= lower.y+lower.halfY-0.15, "crate stack overlap: "+JSON.stringify({lower:{y:lower.y,h:lower.halfY},upper:{y:upper.y,h:upper.halfY},sleeping:[lower.sleeping,upper.sleeping]}));
  assert.ok(lower.y<20);
});

test("static AABB obstacles block moving crates", () => {
  const state=runtime();
  createCargoCrate(state,payload(),{x:0,y:11,z:0},{vx:30});
  const wall={x:28,y:18,z:0,halfX:5,halfY:30,halfZ:30,restitution:0.02};
  for(let i=0;i<120;i++)stepCargoPhysics(state,1/60,{staticColliders:[wall]});
  assert.ok(state.physics.bodies[0].x <= 17.1);
  assert.ok(state.physics.bodies[0].x > -20, "crate was incorrectly displaced through the obstacle: "+JSON.stringify(state.physics.bodies[0]));
});

test("world bounds contain cargo and damp boundary impacts", () => {
  const state=runtime();
  createCargoCrate(state,payload(),{x:0,y:20,z:0},{vx:-60});
  for(let i=0;i<90;i++)stepCargoPhysics(state,1/60,{bounds:{minX:-50,maxX:50,minZ:-50,maxZ:50}});
  const body=state.physics.bodies[0];
  assert.ok(body.x >= -39.01 && body.x <= 39.01);
});

test("conveyor surface transports a supported crate", () => {
  const state=runtime();
  createCargoCrate(state,payload(),{x:0,y:19,z:0});
  for(let i=0;i<120;i++)stepCargoPhysics(state,1/60,{conveyorSurfaces:[{x:0,z:0,halfX:25,halfZ:25,surfaceY:8,velocityX:14,velocityZ:0,grip:.85}]});
  const body=state.physics.bodies[0];
  assert.ok(body.x>5);
  assert.ok(Math.abs(body.y-body.halfY-8)<0.1);
});

test("carried cargo is kinematic until it is dropped", () => {
  const state=runtime();
  const created=createCargoCrate(state,payload(),{x:0,y:20,z:0});
  assert.equal(setCargoCarried(state,created.body.id,true),true);
  for(let i=0;i<120;i++)stepCargoPhysics(state,1/60);
  const body=state.physics.bodies[0];
  assert.equal(body.y,20);
  assert.equal(body.carried,true);
  assert.equal(setCargoCarried(state,body.id,false),true);
  for(let i=0;i<120;i++)stepCargoPhysics(state,1/60);
  assert.ok(body.y<20);
});

test("impulse and yaw rotation act only on dropped and carried cargo respectively", () => {
  const state=runtime();
  const created=createCargoCrate(state,payload(),{x:0,y:20,z:0});
  assert.equal(rotateCargoCrate(state,created.body.id),false);
  assert.equal(applyCargoImpulse(state,created.body.id,{x:48,y:20,z:-24}),true);
  stepCargoPhysics(state,CARGO_PHYSICS_STEP);
  assert.ok(state.physics.bodies[0].x>0);
  assert.equal(setCargoCarried(state,created.body.id,true),true);
  assert.equal(rotateCargoCrate(state,created.body.id,Math.PI/2),true);
  assert.ok(Math.abs(state.physics.bodies[0].angleY-Math.PI/2)<1e-9);
  assert.ok(Math.abs(state.physics.bodies[0].carryYawOffset-Math.PI/2)<1e-9, "carried rotation must persist as an offset from the player yaw");
  assert.equal(applyCargoImpulse(state,created.body.id,{x:99}),false);
});

test("removing a carried crate clears the single-carried reference", () => {
  const state=runtime();
  const created=createCargoCrate(state,payload(),{x:0,y:20,z:0});
  setCargoCarried(state,created.body.id,true);
  assert.equal(removeCargoCrate(state,created.body.id),true);
  assert.equal(state.physics.carriedBodyId,null);
  assert.equal(state.physics.bodies.length,0);
});

test("legacy and malformed physics snapshots normalize safely", () => {
  const state={physics:{bodies:[{id:"CR-7",itemID:"ironPlate",quantity:2,x:"12",y:18,z:0,payload:{id:"ironPlate",qty:2}}],nextBodyId:1}};
  const ensured=ensureCargoPhysicsState(state);
  assert.equal(ensured.bodies[0].x,12);
  assert.equal(ensured.nextBodyId,8);
  assert.equal(validateCargoPhysicsState(state).valid,true);
  assert.deepEqual(snapshotCargoPhysics(state).bodies.length,1);
});


test("future cargo physics schema is rejected without modifying the save", () => {
  const state = { physics: { schemaVersion: 2, nextBodyId: 40, unknown: { preserve: true }, bodies: [] } };
  const before = structuredClone(state);
  assert.throws(() => ensureCargoPhysicsState(state), /CARGO_PHYSICS_SCHEMA_NEWER_THAN_RUNTIME/);
  assert.deepEqual(state, before);
});
