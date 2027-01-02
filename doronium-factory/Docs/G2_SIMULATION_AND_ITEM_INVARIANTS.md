# G2 — Simulation Core & Item Invariants

- Gate: new G2 of the consolidated 3G sequence (absorbs former G2–G7)
- Working branch: `codex/doronium-3g-g2-complete-runtime-20270102`
- Parent G1 deployment merge: `72e62f36d9ab83aefcb24be16224d147e14ccc59`
- Runtime: existing Three.js browser game; deterministic domain modules; Rapier remains the cargo physics backend
- Save compatibility: schema v5 and all established storage keys remain unchanged
- Scope: all absorbed former G2–G7 runtime domains — deterministic simulation, player/Rapier cargo, global custody, production/failure, logistics/storage, power/fluid, physical sales, packaging and shipping
- Production data: no live player save, account row, Supabase table, or deployed route is modified

## 1. Baseline findings

The existing simulation core already defines a 0.1-second step and 18 ordered stage labels. The game coordinator calls `tick(STEP)` from a fixed-step accumulator. However, `runCanonicalTick` previously invoked only handlers supplied by the caller and silently continued when a handler was absent. It still recorded every stage label in `lastTickStages`, which could make a partially handled tick appear complete.

The current factory coordinator now runs in strict coverage mode. `RESERVATION_RESOLVE` is a direct validation handler; five machine-process stages use explicit delegation to `PRODUCTION_PROGRESS`, whose live handler calls `tickBuilding` → `tickMachine` and the existing production runtime functions. Delegated stages are reported as `delegated`, never falsely labelled `executed`. If a delegated owner handler fails, its delegated stage results are marked failed and the tick stops.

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

The following requirements are still open. Passing unit tests or a deterministic scripted scenario does not close them.

1. **Whole-game command capture and replay:** the browser scenario invokes the actual game's starter-resource, Dori meat/fur, enrichment, Doronium production, fixed-tick, failure-RNG and Rapier cargo paths twice and compares authoritative state fingerprints. It remains a fixed regression scenario, not a general event recorder/replay system for arbitrary player input and persisted RNG across save/reload.
2. **Global exactly-one-owner proof:** the audit declares thirteen item domains, including `MERGER_QUEUE`, and separately audits litre-based fluid storage. It still reports validity only for declared paths; a complete authoritative live-item registry, unique physical ItemStack identity and exhaustive fault injection across all runtime stores/save boundaries are not yet proven.
3. **Power topology:** the current power resolver joins generators, batteries and transformers by spatial range, then assigns consumers to the nearest eligible hub. It does not yet implement the specification's explicit port/NetworkID graph, connector compatibility, route-based transmission loss or network-edge fault isolation.
4. **Fluid engineering:** the current pipe graph supports adjacent pipe islands, pumps, valves, tanks, mixed-fluid rejection and a fixed 12 L/s network limit. It does not yet simulate per-segment pressure gradients, temperature, contamination, leaks, multi-fluid state and per-edge volume conservation. The litre audit deliberately reports pipe-segment custody as unsupported.
5. **General logistics recovery:** atomic rotation resolves a fully occupied closed directed belt cycle when every edge is eligible and custody-preflight passes. It does not resolve arbitrary multi-input graph cycles, sorter/distributor competition, all splitter/merger backpressure states or large-network deadlocks.
6. **Production and maintenance:** the live coordinator has 13 direct handlers and five tested forward delegations, but machine-family failure profiles, grade-specific residue/scrap, repair-material recipes, complete fault recovery and all in-progress machine save/resume paths remain incomplete.
7. **Construction and shipping integration:** multi-tile blueprint footprint/port placement, atomic cancellation/refund, and the full three-stage package → pallet → shipment → receipt/provenance path still require end-to-end acceptance across save/reload and fault injection.
8. **Physical-device and operational proof:** desktop Chromium and mobile browser emulation are CI evidence only. Real Android/iOS, low-end PC GPU/CPU/RAM frame-time budgets, authenticated cross-device cloud conflict handling and a real wall-clock 60-minute stability run remain manual release gates.
9. **Unresolved specification conflicts:** the GDD's canonical Doronium identifier manifest, current legacy identifiers, 192×160 world geometry versus the historical 2048m target, and the Infinity Fusion power-scale conflict are not converted by guesswork. They require an approved, fixture-backed migration/units decision.

G2 remains **IN PROGRESS — NOT CLOSED** until these criteria are implemented or accepted through explicit, evidence-backed product decisions and the exact final candidate passes all required tests.
## 5. Compatibility and rollback

- No save schema, storage key, slot, backup count, cloud table, item ID, world coordinate, or progression ID is changed.
- No production runtime data is migrated.
- New replay/hash helpers are isolated from save/load code.
- Rollback is limited to the G2 module, tests, docs, and workflow additions; no player-data rollback is needed.

## 6. G2 status

**IN PROGRESS — NOT CLOSED.**

G2 implementation now provides explicit tick-stage contracts, strict preflight, deterministic replay/hash primitives, conservation auditing, and stronger custody rollback. Gate closure requires exact-commit CI/browser evidence and the remaining live-tick/whole-game replay/custody integration criteria above.


### 2.5 Live coordinator coverage snapshot

The current `factory.js` tick call has thirteen direct handlers:

- `STATE_READ`
- `RESERVATION_RESOLVE`
- `PRODUCTION_STATE`
- `POWER_RESOLVE`
- `PRODUCTION_PROGRESS`
- `FAILURE_CHECK`
- `FAILURE_RESOLUTION`
- `POWER_STABILITY`
- `OUTPUT_QUALITY_PURITY`
- `COMPLETION_BUFFER`
- `CONVEYOR_TRANSFER`
- `METRICS`
- `SAVE_SNAPSHOT_REQUEST`

Five machine-process stages are explicitly delegated to the real production coordinator:

- `SPEED_RESOLVE → PRODUCTION_PROGRESS`
- `TEMPERATURE_UPDATE → PRODUCTION_PROGRESS`
- `PRESSURE_UPDATE → PRODUCTION_PROGRESS`
- `QUALITY → PRODUCTION_PROGRESS`
- `WEAR → PRODUCTION_PROGRESS`

Machine and resource producers enqueue completion intents during `PRODUCTION_PROGRESS`. After failure checks and resolution, `OUTPUT_QUALITY_PURITY` computes output metadata from captured process inputs, and `COMPLETION_BUFFER` commits through the bounded, custody-recorded output path. Infinity Fusion output uses the same two canonical stages. This avoids pretending that output commit happened earlier than the declared stage and prevents duplicate commits.

The strict coordinator requires every stage to execute or have a validated explicit delegation before any mutation. Browser regression asserts 18 stage results, 13 direct executions and five delegations. The deterministic whole-game replay test uses live factory command/production/cargo functions and checks saved RNG progression, runtime validity, custody, cargo and ownership audit results.


## 7. Current 3G G2 execution slice

The new G2 branch selectively reuses audited prototype changes rather than merging the prototype branch wholesale:

- explicit stage contracts and strict delegation support in `simulation-core.js`;
- real coordinator coverage: reservation-ledger validation plus five named per-machine delegations;
- deterministic replay/hash helper and regression tests;
- cross-domain quantity conservation audit and rollback-failure visibility;
- bounded Rapier fixed-step backlog with overload telemetry;
- rejection of below-ground cargo at physical sales intake.

These are foundational G2 changes, not full G2 completion. Whole-game command replay, global exactly-one-owner runtime reconciliation, complete dense logistics and network acceptance, and end-to-end shipping remain open.


### 2.6 Direct post-failure output stages

The live coordinator owns output quality/purity and completion-buffer commits as distinct direct stages after failure resolution. They are not delegated backwards to the earlier production-progress handler. The strict tick runner accepts only forward delegations, rejects a missing handler before any mutation, and reports all 18 stage results without falsely attributing later work to an already completed stage.

The browser regression checks 13 directly executed stages and five forward delegations.

## 8. Fluid-volume ownership audit (read-only)

New helpers in `ownership-runtime.js` keep litres separate from integer ItemStack counts:

- `snapshotFluidOwnershipByLocation` samples world water/oil deposits, tank contents, and machine fluid inputs. A machine's whole-litre input and fractional `fluidRemainders` are combined into one owner entry so the fractional carry is not omitted or double-counted.
- `validateFluidOwnershipSnapshot` checks owner uniqueness, finite non-negative litre values, tank/source capacities, and the reported per-fluid totals.
- `validateFluidConservation` checks `after L = before L + created L - consumed L` using an explicit numeric tolerance.
- `reconcileWorldOwnership` now includes a separate `fluidAudit` report; fluid litres are never added to the ItemStack quantity ledger.
- The audit does not mutate state or alter the save schema.

**Still not complete:** the existing pipe graph treats pipes as connectors and does not persist per-segment volume/temperature/pressure/contamination or leak state. The new report therefore returns `complete=false` when a live fluid network exists and lists `PIPE_SEGMENT_VOLUME_AND_STATE` as unsupported. This closes an audit blind spot, not the full fluid-network G2 requirement.

The earlier seven-stage wording in this document is corrected: the live coordinator has thirteen direct stage handlers and five validated forward delegations.


## 9. Atomic recovery for fully occupied conveyor cycles

`transferConveyorItems` now preflights eligible occupied-belt edges and identifies closed one-in/one-out cycles. If every edge passes the custody preflight and no extra source competes for a destination, the cycle rotates all payloads simultaneously in one atomic in-memory step. Every moved payload still emits its own `BELT:source → BELT:target` custody event. A denied edge, partial loop, duplicate inbound edge, or open-ended path is not rotated; ordinary backpressure behavior remains in force.

Focused tests verify a four-belt fully occupied ring rotates without changing total quantity or stack provenance, and that one denied custody edge leaves the entire ring unchanged. This resolves the specific closed-loop full-occupancy deadlock pattern; it does **not** claim general large-network routing/deadlock recovery or solve merge conflicts across arbitrary graph topologies.

## 10. Ownership audit boundary

The ItemStack snapshot has thirteen declared domains, including the explicit `MERGER_QUEUE` owner used by the custody journal. It is still a declared-location audit, not a proof that every current/future object capable of holding a live ItemStack has been exhaustively registered; G2 closure still requires a complete authoritative live-store registry and fault-injection coverage.

Machine fluid buffers retain both `wholeInput` and `fractionalRemainder` components in the read-only litre audit. Each component is validated separately before their sum is accepted, so a negative whole-litre input cannot be hidden by a positive fractional carry.


The fluid audit also retains machine-buffer rows when individual input/remainder components are nonzero even if their signed sum is zero. It validates recognized fluid IDs as well as numeric values, preventing an invalid amount or unknown fluid type from disappearing from the audit.


## 11. Partial exact-commit validation evidence

Commit `8e68a0ffa78ff3f7942f3d2f2f3cab328aa349f9` passed:

- Doronium validation run [#53250132482](https://github.com/Rockey-Jason/doldol-site/actions/runs/53250132482): static/runtime contract and full Playwright WebGL/interaction/virtual-one-hour regression succeeded.
- Systems test run [#53250132510](https://github.com/Rockey-Jason/doldol-site/actions/runs/53250132510): success.
- Site quality run [#53250132492](https://github.com/Rockey-Jason/doldol-site/actions/runs/53250132492): success.
- PWA cross-browser install run [#53250132486](https://github.com/Rockey-Jason/doldol-site/actions/runs/53250132486): success; Android Chrome install job was skipped for the pull-request event.

These results verify the exact implementation candidate only. Newer zero-sum and unknown-fluid edge-case hardening is still being validated at the current branch head. No G2 merge, Pages deployment, live save edit or account-data change has been made.
