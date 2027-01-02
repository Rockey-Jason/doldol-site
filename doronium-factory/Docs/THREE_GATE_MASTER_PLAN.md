# Doronium Factory — Three-Gate Delivery Plan

- Plan version: 2
- Effective date: 2027-01-02
- Canonical product: existing Three.js browser game in `doronium-factory/`
- Main branch is protected from unreviewed direct changes; work proceeds on a feature branch.
- This plan consolidates the former G0–G11 sequence into **three comprehensive gates**. No former scope, test, defect, manual acceptance, or release objective is deleted.

## 1. Mapping: all twelve former gates remain covered

| New gate | Former gates absorbed | Complete scope |
|---|---|---|
| **G1 — Audit, product contract, architecture and save safety** | G0–G1 | Repository/branch/implementation audit; risk and bug register; product requirements and traceability; architecture decisions; compatibility constraints; storage/save schema, slots, backups, recovery, migration and rollback contracts. |
| **G2 — Complete playable runtime and integrated industrial systems** | G2–G7 | Simulation core and all 18 tick stages; deterministic replay and saved RNG; item IDs, stacks, reservations, ownership/provenance/conservation and rollback; player controls, camera, collision, Rapier cargo physics and physical handling; recipes, machine state, output quality, failures, maintenance and save/resume; conveyors, split/merge/sort, routing, storage, pallets, packaging, deadlock/backpressure; power topology, batteries and fluids/pressure/flow; physical sales, intake, shipping, contract settlement and economy. |
| **G3 — Progression, presentation, quality, security and production release** | G8–G11 | Campaign/chapter/missions, rewards, research, skills and Infinity Fusion; 3D assets, animation, UI/UX, PC/mobile responsiveness, audio and accessibility; performance budgets, low-end hardware, long-session stability, security, cloud sync/RLS and cross-device conflict handling; full regression, release review, main merge, production Pages deployment, live route smoke test and rollback evidence. |

The former gate definitions are retained verbatim in `g1-contract.json` under `legacyGateSequence`, and their execution history is retained under `legacyGateExecution`. The mapping is one-to-one and test-enforced: G0/G1 → new G1; G2–G7 → new G2; G8–G11 → new G3.

## 2. Product and engineering invariants

- Preserve the active industrial-estate direction in `Docs/MASTER_PLAN.md`; the retired survival-first loop must not return.
- Keep the existing Three.js/DOM game runtime and Rapier cargo backend. Do not replace the deployed browser game with Unity/Godot or rewrite it wholesale.
- Preserve all working gameplay, account data, save slots, storage keys, ItemStack metadata, progression IDs and unknown Doronium IDs.
- Simulation/domain state is authoritative. Rendering, UI, audio and effects are projections of committed state.
- Keep the 0.1-second fixed simulation step and saved deterministic RNG semantics unless a versioned, proven migration is approved.
- Do not guess canonical Doronium IDs, historical world-scale mappings, power units or Infinity Fusion conversions. Block dependent conversions until evidence/approval exists.
- A visible control is not complete unless it commits a real domain result and has success, blocked, empty and error behavior.
- Unit tests, browser emulation, virtual ticks and synthetic replay must never be described as physical-device, wall-clock soak, authenticated live-cloud or whole-game proof unless those exact tests were actually run.

## 3. Gate acceptance: completion means the whole gate, not a partial feature list

### G1 exit criteria

1. Repository, main baseline, branch ancestry, existing PR/workflow risks and known defects are recorded.
2. All twelve former gates and all twelve `DF-REQ-001…012` requirement areas are preserved and mapped into the three-gate model.
3. Source-of-truth, implementation, tests, current status, acceptance criteria and blocked decisions are traceable.
4. Architecture boundaries and unresolved product decisions are explicit.
5. Save schema v5/runtime schema v5, three slots, three backups per slot, legacy slot-1 key, local/account/cloud keys, table name and transactional write order match source and compatibility evidence.
6. Contract tests and the complete required CI/browser workflow pass on the exact G1 commit.
7. The reviewed change is merged through the approved repository process; the production Pages workflow succeeds and the published route is smoke-checked. Because G1 is a governance/compatibility gate, it must not alter runtime behavior or user data.

### G2 exit criteria

1. Every canonical tick stage is explicitly executed or covered by a named, executable delegation contract; no grouped work is silently labelled as an independent stage.
2. Real-game command replay uses authoritative game state and saved RNG, and matching command streams reproduce matching state fingerprints.
3. Every live item has exactly one authoritative owner; all supported inventory, machine, belt, warehouse, pallet, package, delivery and save/load transfers conserve quantity and metadata with atomic rollback.
4. Player controls, camera, world interaction and cargo carry/rotate/drop/throw/collision/intake/persistence pass on the actual Rapier backend. Fallback results are labelled separately.
5. Production, recipe reservations, quality/purity, buffers, machine failures, maintenance and in-progress save/resume pass integrated tests.
6. Conveyor routing, split/merge/sort, loops, capacity, backpressure, deadlock prevention/recovery, storage and pallet custody pass representative dense-network tests.
7. Power and fluid networks pass topology, isolation, port, flow/pressure/loss/contamination and resource-conservation tests; unresolved unit decisions remain blocked rather than guessed.
8. Physical packing, handling, sale intake, shipping contracts, settlement, insurance/receipts and duplicate prevention pass end-to-end.
9. Desktop/mobile-emulation browser regression and focused domain suites pass on the exact commit; no real player save is used as a test fixture.

### G3 exit criteria

1. Campaign, missions, reward claims, research, all skill effects, economy progression and Infinity Fusion work end-to-end and survive save/reload.
2. Visual assets, animation, responsive UI, input/focus, keyboard/screen-reader behavior, contrast, reduced motion and audio pass automated and human review.
3. Performance budgets are measured across starter, medium and dense factories; memory/frame-time/CPU/GPU behavior is recorded on representative real low-end hardware.
4. Security review covers client-source secrets, save validation, cloud/RLS, offline/reconnect, authenticated cross-device conflict and safe recovery.
5. Full CI, browser regression, fault injection, long-session tests and required manual/device acceptance pass or are precisely listed as release blockers.
6. A reviewed release candidate is merged; Pages deployment succeeds; the live game route and critical new/continue/save/load flows are checked; rollback target and evidence are recorded.

## 4. Execution protocol for each of the three gates

For every gate, in this order:

1. **Audit first:** inspect the exact current branch, diff, existing behavior, tests, known bugs and product decisions before editing.
2. **Implement end-to-end:** preserve working code and data; make the smallest safe integrated changes; do not replace real functionality with stubs or cosmetic controls.
3. **Test quickly after each change:** run focused tests and syntax checks; fix failures before continuing.
4. **Run full gate validation:** run the canonical Node suites, browser/WebGL interaction regression and relevant site quality/build checks on the exact candidate commit.
5. **Review evidence:** record commit SHA, workflow run, job conclusions, screenshots/artifacts and any untestable manual conditions. A test is not a pass because it was merely started.
6. **Release only a passing candidate:** open/review a PR, merge using the repository's approved process, run the production Pages deployment, then verify the live route and critical flows.
7. **Rollback on a failed release:** use the last known-good main commit and preserve save compatibility. Never call a feature branch a deployment.
8. **Close the gate honestly:** all required criteria must pass. Any unresolved manual/device/security item remains an explicit blocker; do not mark the entire gate complete.

## 5. Current boundary and data safety

- **G1 is completed and deployed.** PR #170 candidate `5e8a01a435536eca5b85ad0a97bed22a591fda29` passed Doronium validation/browser regression, systems tests and site quality. Merge `72e62f36d9ab83aefcb24be16224d147e14ccc59` was deployed; the Pages job passed the live homepage/game/manifest/runtime smoke test.
- **G2 is active** on `codex/doronium-3g-g2-complete-runtime-20270102`. The earlier G2 prototype `codex/doronium-g2-simulation-invariants-20270102` remains an audit source only; selectively re-implement or integrate changes after source-level review and tests. No wholesale merge.
- G3 is not started.
- Current save schema/runtime schema remain v5; 3 slots and 3 backups per slot remain unchanged. No live save, account row, Supabase data or player progression is to be edited during this plan-consolidation gate.
- No physical Android/iOS or low-end PC test is claimed by desktop/mobile browser emulation.

## 6. Authoritative references

- Product direction: `Docs/MASTER_PLAN.md`
- Requirement and decision ledger: `g1-contract.json`
- Former twelve-gate archive: `g1-contract.json → legacyGateSequence`
- Known implementation gaps and spec conflicts: `Docs/SPEC_GAP_MATRIX.md`, `Docs/PROJECT_AUDIT.md`, `Docs/BUG_REGISTRY.md`
- Save contract: `Docs/SAVE_COMPATIBILITY_REPORT.md`, `save-store.js`
- Test evidence policy: `Docs/TESTING.md`
- Deployment and rollback: `Docs/DEPLOYMENT.md`
