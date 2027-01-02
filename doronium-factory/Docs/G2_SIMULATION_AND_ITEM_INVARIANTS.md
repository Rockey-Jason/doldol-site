# G2 scope — Simulation Core & Item Invariants (within the new 3G plan)

- Gate: new G2, which absorbs former G2–G7
- Working branch: `codex/doronium-3g-g1-core-completion-20270102`
- Parent G1 evidence commit: `1dbf72687e243f28e187b6e64a90534447cfb414`
- Runtime: existing Three.js browser game; deterministic domain modules; Rapier remains the cargo physics backend
- Save compatibility: schema v5 and all established storage keys remain unchanged
- Scope: deterministic simulation contracts, explicit tick-stage coverage, item quantity conservation, and transactional custody rollback
- Production data: no live player save, account row, Supabase table, or deployed route is modified

## 1. Baseline findings

The existing simulation core already defines a 0.1-second step and 18 ordered stage labels. The game coordinator calls `tick(STEP)` from a fixed-step accumulator. However, `runCanonicalTick` previously invoked only handlers supplied by the caller and silently continued when a handler was absent. It still recorded every stage label in `lastTickStages`, which could make a partially handled tick appear complete.

The current factory coordinator supplies handlers for the stages it currently owns. Several stage responsibilities are grouped inside the production coordinator / machine tick path rather than implemented as independent global passes. G2 must not mislabel these grouped or missing stages as independently executed.

## 2. Implemented contracts

### 2.1 Tick-stage contracts

- `TICK_STAGE_CONTRACTS` now describes the responsibility and phase of all 18 canonical stages.
- `runCanonicalTick` preserves the existing return value and legacy non-strict call behavior.
- Per-call ephemeral `context.stageResults` reports `executed`, `unhandled`, or `failed` for every visited stage.
- `context.unhandledStages` lists missing handlers.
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

The current `factory.js` tick call explicitly supplies these ten handlers:

- `STATE_READ`
- `PRODUCTION_STATE`
- `POWER_RESOLVE`
- `PRODUCTION_PROGRESS`
- `FAILURE_CHECK`
- `FAILURE_RESOLUTION`
- `POWER_STABILITY`
- `CONVEYOR_TRANSFER`
- `METRICS`
- `SAVE_SNAPSHOT_REQUEST`

These eight canonical stages do not yet have independent handlers at the coordinator boundary:

- `RESERVATION_RESOLVE`
- `SPEED_RESOLVE`
- `TEMPERATURE_UPDATE`
- `PRESSURE_UPDATE`
- `QUALITY`
- `WEAR`
- `OUTPUT_QUALITY_PURITY`
- `COMPLETION_BUFFER`

Some process/environment behavior is performed inside the existing machine-production call path, but the coordinator does not expose those responsibilities as separately verified stages. The strict mode and stage-result trace make this gap explicit; they do not pretend the production path is already split. New G2 remains open until each stage has a tested handler or a documented, executable delegation contract.
