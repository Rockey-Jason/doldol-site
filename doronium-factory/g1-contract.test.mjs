import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here=dirname(fileURLToPath(import.meta.url));
const root=resolve(here,"..");
const contract=JSON.parse(readFileSync(resolve(here,"g1-contract.json"),"utf8"));
const read=(path)=>readFileSync(resolve(root,path),"utf8");

test("G1 contract contains the complete ordered 12-gate delivery sequence",()=>{
  assert.equal(contract.gate,"G1");
  assert.equal(contract.gateSequence.length,12);
  assert.deepEqual(contract.gateSequence.map(g=>g.id),Array.from({length:12},(_,i)=>"G"+i));
  for(const gate of contract.gateSequence){
    assert.ok(gate.name,gate.id+" must have a name");
    assert.ok(Array.isArray(gate.exitCriteria)&&gate.exitCriteria.length>=2,gate.id+" must have measurable exit criteria");
  }
});

test("every requirement has traceable source, implementation, tests, status and acceptance",()=>{
  assert.equal(contract.requirements.length,12);
  const ids=new Set();
  for(const requirement of contract.requirements){
    assert.ok(requirement.id);
    assert.ok(!ids.has(requirement.id),"duplicate requirement "+requirement.id);
    ids.add(requirement.id);
    assert.ok(["accepted","partial","blocked"].includes(requirement.status),requirement.id+" has invalid status");
    assert.ok(requirement.area&&requirement.acceptance);
    for(const path of [...requirement.sourceOfTruth,...requirement.implementation,...requirement.tests]){
      assert.ok(existsSync(resolve(root,path)),requirement.id+" references missing file "+path);
    }
    assert.ok(requirement.sourceOfTruth.length>0,requirement.id+" needs a source of truth");
    assert.ok(requirement.implementation.length>0,requirement.id+" needs implementation references");
    assert.ok(requirement.tests.length>0,requirement.id+" needs test references");
  }
});

test("architecture decisions explicitly protect the existing runtime and user data",()=>{
  const decisions=contract.architectureDecisions;
  assert.equal(decisions.length,8);
  assert.equal(new Set(decisions.map(d=>d.id)).size,decisions.length);
  for(const decision of decisions){
    assert.equal(decision.status,"accepted");
    assert.ok(decision.reason&&decision.consequence);
  }
  assert.ok(contract.productInvariants.some(v=>v.includes("Three.js")));
  assert.ok(contract.productInvariants.some(v=>v.includes("account data")));
  assert.ok(contract.productInvariants.some(v=>v.includes("feature branch")));
});

test("G1 save contract matches the implemented schema, slots and recovery policy",()=>{
  const save=contract.saveContract;
  const source=read("doronium-factory/save-store.js");
  const compatibility=read("doronium-factory/Docs/SAVE_COMPATIBILITY_REPORT.md");
  const factory=read("doronium-factory/factory.js");
  assert.match(source,/SAVE_SCHEMA_VERSION=5/);
  assert.match(source,/SAVE_BACKUP_COUNT=3/);
  assert.match(source,/SAVE_SLOT_COUNT=3/);
  assert.equal(save.schemaVersion,5);
  assert.equal(save.runtimeSchemaVersion,5);
  assert.equal(save.backupCountPerSlot,3);
  assert.equal(save.slotCount,3);
  assert.equal(save.slotOneKeepsLegacyKey,true);
  assert.ok(compatibility.includes(save.localBaseKey));
  assert.ok(compatibility.includes(save.accountLocalKeyPattern));
  assert.ok(compatibility.includes(save.cloudTable));
  assert.ok(compatibility.includes(save.cloudBaseKey));
  assert.ok(factory.includes(save.cloudTable));
  assert.ok(factory.includes(save.cloudBaseKey));
  assert.equal(save.requiredWriteOrder[0],"immutable state snapshot");
  assert.ok(save.requiredWriteOrder.indexOf("temporary read-back validation")<save.requiredWriteOrder.indexOf("backup rotation"));
  assert.ok(save.failClosedRules.some(v=>v.includes("future schemas")));
  assert.ok(save.failClosedRules.some(v=>v.includes("real player save")));
});

test("unresolved product decisions remain blocked rather than being guessed",()=>{
  const decisions=read("doronium-factory/Docs/PRODUCT_DECISIONS.md");
  const gaps=read("doronium-factory/Docs/SPEC_GAP_MATRIX.md");
  assert.match(decisions,/DEC-002/);
  assert.match(decisions,/DEC-003/);
  assert.match(decisions,/DEC-004/);
  assert.match(gaps,/canonical/i);
  assert.match(gaps,/Partial|Conflict|Missing/);
  assert.ok(contract.requirements.some(r=>r.id==="DF-REQ-002"&&r.status==="partial"));
  assert.ok(contract.requirements.some(r=>r.id==="DF-REQ-007"&&r.status==="partial"));
});
