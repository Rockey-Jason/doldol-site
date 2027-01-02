# G2 — Simulation Core & Item Invariants

- Gate: new G2 of the consolidated 3G sequence (absorbs former G2–G7)
- Working branch: `codex/doronium-3g-g2-complete-runtime-20270102`
- Parent G1 deployment merge: `72e62f36d9ab83aefcb24be16224d147e14ccc59`
- Runtime: existing Three.js browser game; deterministic domain modules; Rapier remains the cargo physics backend
- Save compatibility: schema v5 and all established storage keys remain unchanged
- Scope: deterministic simulation contracts, explicit tick-stage coverage, item quantity conservation, and transactional custody rollback
- Production data: no live player save, account row, Supabase table, or deployed route is modified

## 1. Baseline findings

The existing simulation core already defines a 0.1-second step and 18 ordered stage labels. The game coordinator calls `tick(STEP)` from a fixed-step accumulator. However, `runCanonicalTick` previously invoked only handlers supplied by the caller and silently continued when a handler was absent. It still recorded every stage label in `lastTickStages`, which could make a partially handled tick appear complete.

The current factory coordinator now runs in strict coverage mode. `RESERVATION_RESOLVE` is a direct validation handler; seven machine-process stages use explicit delegation to `PRODUCTION_PROGRESS`, whose live handler calls `tickBuilding` → `tickMachine` and the existing production runtime functions. Delegated stages are reported as `delegated`, never falsely labelled `executed`. If a delegated owner handler fails, its delegated stage results are marked failed and the tick stops.

## 2. Implemented contracts

### 2.1 Tick-stage contracts

- `TICK_STAGE_CONTRACTS` describes the responsibility and phase of all 18 canonical stages.
- `runCanonicalTick` preserves the existing return value and legacy non-strict call behavior, while strict mode accepts only a direct handler or a forward delegation to a real handler.
- Per-call ephemeral `context.stageResults` reports `executed`, `delegated`, `unhandled`, or `failed` for every visited stage.
- `context.unhandledStages` lists missing handlers; `context.delegatedStages` lists explicit delegated stages.
- `requireAllHandlers: true` preflights the entire handler set before running any stage, so a strict tick cannot partially mutate state before discovering a missing handler.
- A thrown stage records its identity and failure result, then stops later stages.
- No new persistent save fields or schema changes are introduced by this tracing.

### 2.2 Deterministic replay and state hashes

New module: `simulation-determinism.js`.

- Canonical serialization sorts plain-object keys while preserving array order.
- Unsupported cyclic or non-plain runtime values are rejected rather than hashed ambiguously.
- State hashes use 32-bit FNV-1a over UTF-8 canonical bytes.
- `replaySimulation` clones a supplied synthetic initial state, applies a deterministic command sequence, executes strict tick handlers, and records a hash after each tick.
- Replay tooling is an in-memory test/runtime utility; it does not read browser storage, cloud saves, or live account data.
- Hashes are regression fingerprints, not cryptographic integrity or security signatures.

### 2.3 Item quantity conservation

New `validateItemConservation` audit in `ownership-runtime.js` verifies:

`after[item] = before[item] + created[item] - consumed[item]`

- Ordinary custody transfers declare no created or consumed items and must conserve totals exactly.
- Recipe transformations must explicitly declare consumed input IDs and created output IDs.
- Invalid, negative, unsafe, missing, duplicated, or silently transformed quantities are reported.
- The audit never mutates or repairs the supplied snapshots.

### 2.4 Transactional custody rollback

- Ownership transfer now reports `ROLLBACK_FAILED` if the supplied restore callback itself fails.
- The response retains both the original failure reason and rollback error.
- Callers must snapshot and restore every authoritative participant, including the custody journal, in one rollback boundary.
- A midway custody-journal failure is covered by a synthetic regression that verifies source, destination, and event sequence are restored together.

## 3. Test coverage added

- Canonical object-key serialization and array-order sensitivity.
- Stable state hashes across insertion-order differences.
- Hash sensitivity to actual simulation state changes.
- Rejection of cycles and non-plain values.
- Strict tick preflight before mutation.
- Explicit reporting of unhandled stages.
- Failed-stage identity and stop-on-failure behavior.
- Identical command streams produce identical per-tick replay hashes.
- Invalid replay delta and incomplete-handler rejection.
- Cross-domain item conservation for ordinary ownership transfers.
- Explicit recipe input/output accounting.
- Missing, duplicated, and silently transformed quantity detection.
- Mid-transaction custody journal failure and rollback.
- Explicit rollback-callback failure reporting.

The new deterministic suite is wired into `.github/workflows/doronium-factory-validation.yml`; the existing ownership and simulation suites remain in the full validation run.

## 4. Remaining G2 blockers

The following are not marked complete:

1. The production game's live tick still has grouped work inside `PRODUCTION_PROGRESS`; each canonical stage needs an explicit implementation or an approved delegation contract with an executable assertion.
2. Replay tests currently prove the deterministic replay harness and synthetic deterministic stage handlers. A whole-game replay fixture must capture real game commands and compare authoritative simulation hashes, including saved RNG state.
3. The ownership snapshot covers declared runtime domains, but the complete live world must be proven to have exactly one authoritative owner for every item, with no unsupported/duplicated storage locations.
4. Property-based and fault-injection coverage must expand across production, inventory, storage, pallets, conveyors, packaging, delivery and save/reload.
5. The current state hash is a deterministic test fingerprint, not a tamper-resistant digest.

These blockers are deliberate. They prevent a unit-level test harness from being presented as proof of complete game-wide determinism or custody.

## 5. Compatibility and rollback

- No save schema, storage key, slot, backup count, cloud table, item ID, world coordinate, or progression ID is changed.
- No production runtime data is migrated.
- New replay/hash helpers are isolated from save/load code.
- Rollback is limited to the G2 module, tests, docs, and workflow additions; no player-data rollback is needed.

## 6. G2 status

**IN PROGRESS — NOT CLOSED.**

G2 implementation now provides explicit tick-stage contracts, strict preflight, deterministic replay/hash primitives, conservation auditing, and stronger custody rollback. Gate closure requires exact-commit CI/browser evidence and the remaining live-tick/whole-game replay/custody integration criteria above.


### 2.5 Live coordinator coverage snapshot

The current `factory.js` tick call explicitly supplies these eleven direct handlers:

- `STATE_READ`
- `RESERVATION_RESOLVE`
- `PRODUCTION_STATE`
- `POWER_RESOLVE`
- `PRODUCTION_PROGRESS`
- `FAILURE_CHECK`
- `FAILURE_RESOLUTION`
- `POWER_STABILITY`
- `CONVEYOR_TRANSFER`
- `METRICS`
- `SAVE_SNAPSHOT_REQUEST`

Seven canonical machine-process stages are explicitly delegated to the real per-machine production coordinator:

- `SPEED_RESOLVE → PRODUCTION_PROGRESS`: `tickBuilding` resolves the local power ratio and `tickMachine` calls `resolveMachinePower`.
- `TEMPERATURE_UPDATE → PRODUCTION_PROGRESS` and `PRESSURE_UPDATE → PRODUCTION_PROGRESS`: `tickMachine` calls `advanceMachineEnvironment`, which updates both values and validates their operating ranges.
- `QUALITY → PRODUCTION_PROGRESS`: the production process computes output quality from actual input and process state.
- `WEAR → PRODUCTION_PROGRESS`: `tickMachine` calls `applyMachineWear` and handles breakage/maintenance recommendation.
- `OUTPUT_QUALITY_PURITY → PRODUCTION_PROGRESS`: the completed recipe computes output quality and purity from consumed input metadata and process state.
- `COMPLETION_BUFFER → PRODUCTION_PROGRESS`: machine output is committed through the existing bounded output path; full completion/blocked-buffer boundary coverage remains a G2 test target.

The coordinator calls `runCanonicalTick(..., { requireAllHandlers: true, delegations })`. A missing or invalid delegation fails before any stage mutates state. Delegation is explicit and reported as `delegated`; it is not represented as an independent handler. Remaining work is to strengthen per-stage behavior tests, capture actual live tick coverage in browser evidence, and prove whole-game replay using real game commands and saved RNG.


## 7. Current 3G G2 execution slice

The new G2 branch selectively reuses audited prototype changes rather than merging the prototype branch wholesale:

- explicit stage contracts and strict delegation support in `simulation-core.js`;
- real coordinator coverage: reservation-ledger validation plus seven named per-machine delegations;
- deterministic replay/hash helper and regression tests;
- cross-domain quantity conservation audit and rollback-failure visibility;
- bounded Rapier fixed-step backlog with overload telemetry;
- rejection of below-ground cargo at physical sales intake.

These are foundational G2 changes, not full G2 completion. Whole-game command replay, global exactly-one-owner runtime reconciliation, complete dense logistics and network acceptance, and end-to-end shipping remain open.


### 2.6 Completed-owner delegation for post-production subphases

The live coordinator performs machine output-quality/purity calculation and bounded completion-buffer commit inside the existing production owner handler. These two canonical trace stages occur later in the global stage order, so they cannot be represented as forward delegations without moving live production mutations or executing them twice.

The strict coordinator now opts into `allowCompletedOwnerDelegation`. A delegated stage may refer to an earlier handler only when that exact owner handler exists; the owner has already completed before the later trace stage is reached. Strict preflight still checks the full set before any mutation. If the owner handler fails, the tick throws immediately and no later delegated stage is reported as successful. The default remains forward-only for all other callers.

A focused regression proves the default rejects backward delegation, the explicit opt-in accepts it, and the owner executes exactly once. The live browser regression must still confirm the actual 18-stage trace.
