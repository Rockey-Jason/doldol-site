# Doronium Factory — Implementation Log

- 작업일: 2026-11-03 (기본 구현)
- 최근 반복 점검: 2026-11-29
- Repository: `Rockey-Jason/doldol-site`
- Target: GitHub Pages / Three.js browser game
- Baseline: `도로늄 공장을 만드는 법.md` v4.5.0
- Architecture choice: existing web game retained (user-approved option A).

## 이전까지 존재하던 작업

- 192×160 world / 8 biomes / 5 underground levels / terrain chunks and instanced world props.
- Three.js WebGL renderer and fallback.
- 15 Doronium crystal IDs/models, 18 research nodes, 23 building definitions, 10 main quests, 7-stage Infinity process.
- ItemStack runtime, stable stack identifiers, split/merge, per-stack reservations, atomic recipe ingredient consumption.
- Data-reference/research-dependency validator.
- Machine power ratio, temperature/pressure ramp and safe band, condition wear, single completion buffer.
- Failure hazard/RNG/event journal foundation (not connected to live machine outcome profiles).
- Existing Playwright smoke/regression and Node test workflow.

## This pass — change set

1. Add Engineer Skill Tree runtime: five groups, 20 nodes, 15-point ceiling, unique milestone claims, prerequisite validation and save-state ledger.
2. Wire currently supported bonuses only: scan radius, manual mining repeat rate, explicitly opted-in recipe quality modifier, and 5% Storage/Warehouse currency installation-cost discount.
3. Add skill acquisition confirmation and in-game tree UI under Research.
4. Add versioned save envelope, checksum validation, temporary write/read-back, three rolling backups, latest-valid candidate recovery and future-schema protection.
5. Integrate local-save workflow with existing account-scoped local key and Supabase cloud row; preserve legacy keys.
6. Extend unit tests and Playwright for skill tree, confirmation, save recovery and overlay closure.
7. Correct outdated mine documentation: current static mine deposit table has no natural Doronium ores.

## Validation status

The corresponding commit/Actions/Pages run IDs and their results must be filled after the workflow completes. A source update is not proof of passing tests.

## Verified execution results

- Final source commit under test: `f39aa3f869195cdd9137f209beb0a1ed155614cc`.
- Doronium validation workflow: run [41589409673](https://github.com/Rockey-Jason/doldol-site/actions/runs/41589409673) — **success**.
- Node/static validation job — **success**, all **40/40** unit tests passed; JavaScript syntax and required runtime-contract checks passed.
- Playwright browser regression job — **success**:
  - Desktop WebGL renderer and mobile-emulation WebGL renderer initialized.
  - Static scene rebuild/render budget and crystal preview checks passed.
  - 20-node / 5-group skill tree, confirmation-based skill purchase and one-point accounting passed.
  - Survival eat/drink controls, underground mining, tool guard, standard/adaptive conveyor placement checks passed.
  - Belt cargo visuals, engineer path-to-machine interaction, low-power pause and input preservation passed.
  - Virtual hour: 36,000 fixed 0.1-second ticks; simulation time advanced 3,600 seconds; 296 iron plates produced and delivered to inventory; ore-equivalent ledger balance 50,000 and coal-equivalent ledger balance 30,000 preserved.
  - Mobile viewport 390×844: touch movement pad visible and engineer moved from (72,52) to (73,52).
  - No uncaught browser JavaScript errors; desktop and mobile screenshots uploaded as workflow artifact 13209621174.
- GitHub Pages build/deployment:
  - Pages build run [41589409085](https://github.com/Rockey-Jason/doldol-site/actions/runs/41589409085) — **success**.
  - ROCKEY Pages deployment run [41589409592](https://github.com/Rockey-Jason/doldol-site/actions/runs/41589409592) — **success**.
- This is CI automation evidence. The virtual one-hour simulation is not a real wall-clock 60-minute device soak; mobile verification is browser emulation, not physical Android/iOS hardware.
- The overall v4.5.0 spec status remains **Partial/Conflict**, as listed in `SPEC_GAP_MATRIX.md`. Passing these checks does not imply that fluid networks, power topology, full shipping contracts, live failure profiles, every skill effect, all story/music assets, or the conflicting canonical world/power scales are complete.


## 2026-11-16 — iterative audit / implementation cycles

1. **Infinity Fusion custody** — added per-stack reservations for the existing 15 variants (100 each), quality/purity/synthetic eligibility checks, atomic 1,500-item commit after all seven stages, and release on abort, missing equipment, or invalid reservations.
2. **Player recovery flow** — added stage progress and manual "퓨전 중단 · 원료 반환" action; verified cancellation, restart, and machine-loss recovery.
3. **Reservation bypass audit** — made inventory sales, machine supply, eating/drinking, Dori tree harvest, automated Dori farms, construction materials, foundation materials, research costs, Infinity core installation and coal-generator fuel honor available (unreserved) quantities. Successful spend is now required before currency, building, production or survival effects are granted.
4. **Per-stack provenance** — manual machine supply now transfers metadata from the exact stacks consumed, not the legacy aggregate inventory metadata.
5. **Regression coverage** — added Node tests for reservation accounting and browser tests for Fusion custody/recovery, blocked sales and machine supply, survival/harvest/farm, construction, coal fuel, and quality/purity provenance.

### Verification for this pass

- Code head tested: 6eeafc918065b87a0f7007254f05a6c4a0501573.
- GitHub Actions run [#1125](https://github.com/Rockey-Jason/doldol-site/actions/runs/43893004656) — **both jobs succeeded**.
- Node/static validation — **47/47 unit tests passed**, JavaScript syntax checks and required runtime-contract checks passed.
- Playwright browser regression — **passed** with desktop WebGL and mobile-emulation WebGL; virtual 1-hour test executed exactly **36,000 fixed 0.1-second ticks**, produced 296 iron plates, and preserved ore-equivalent 50,000 and coal-equivalent 30,000 ledger balances.
- Browser regression also passed Fusion cancel/restart/machine-loss recovery, locked-resource sale/supply/consumption/construction/fuel guards, and consumed-stack quality/purity provenance checks.
- Mobile-emulation viewport 390×844 showed the touch pad and verified engineer movement. This remains emulation rather than a physical Android/iOS test.
- This run does not represent a wall-clock 60-minute device soak. The overall v4.5.0 project remains Partial/Conflict as documented below.

## Known remaining scope

See `SPEC_GAP_MATRIX.md`. Overall v4.5.0 Gate remains Partial/Conflict while FluidNetwork, contract shipping, full FailureProfiles/outcomes, power topology, blueprints, all skill effect integrations, Lore/story audio, canonical Infinity power units and real-hardware soak checks remain incomplete.


## 2026-11-29 — Phase 1 foundation hardening

1. **Full reservation-ledger validation** — `commitItemReservations()` now audits every active reservation before any ItemStack is mutated. It checks reservation identity/owner/item, allocation integrity, safe-integer quantities, declared totals, and aggregate reservations per physical stack. Corrupted or overlapping reservations fail closed with no partial inventory deduction.
2. **Input lifecycle recovery** — movement/jump keys and continuous mining are cleared on browser-window blur and hidden-tab transitions. Physical Space is normalized using `KeyboardEvent.code` as well as `key`.
3. **Real browser input regression** — Playwright sends actual W and Space key events, checks movement, jump takeoff and landing, and verifies held inputs are cleared after blur.
4. **Save/reload regression** — Playwright writes a validated local save, reloads the page, and checks currency, player coordinates, survival health, inventory quantity and ItemStack runtime validation.
5. **Cache consistency** — factory entry cache is `factory.js?v=68`, simulation-core module cache is `simulation-core.js?v=7`, and the site runtime validator expects the current factory entry version. Existing save schema, local save key, Supabase table/key and world dimensions were preserved.

### Verification

- Game code commit: `30873105a13f4b5729c906f7334e7d661c441c57`.
- Cache-validator follow-up: `d04a1388b0e8bb4afc34303abc826afa861e4fdf`.
- Doronium Factory validation run [#2078](https://github.com/Rockey-Jason/doldol-site/actions/runs/46255778958) — **success**; Node/static validation **54/54 passed**; Playwright desktop and mobile-emulation WebGL regression **passed**.
- Browser regressions include real W movement, Space jump/landing, blur input reset, local save/reload restore, existing mining/factory/power/conveyor/Fusion/resource checks, and no uncaught browser errors.
- Virtual soak ran **36,000 fixed 0.1-second ticks**, produced **296 iron plates**, and preserved ore/coal equivalent balances at **50,000 / 30,000**. This is accelerated simulation time, not a wall-clock 60-minute device soak.
- Mobile viewport **390×844** verified the touch pad and engineer movement. This is browser emulation, not physical Android/iOS hardware.
- Site quality gate [run 46255892207](https://github.com/Rockey-Jason/doldol-site/actions/runs/46255892207), ROCKEY Pages deployment [run 46255892164](https://github.com/Rockey-Jason/doldol-site/actions/runs/46255892164), and Pages build/deployment [run 46255890191](https://github.com/Rockey-Jason/doldol-site/actions/runs/46255890191) — **success**.
- Separate Doronium systems tests [run 46255779011](https://github.com/Rockey-Jason/doldol-site/actions/runs/46255779011) — **success**.

### Remaining Phase 1 / project boundaries

This pass hardens inventory transaction and player-input foundations; it does not close the entire v4.5.0 specification. All 18 tick stages are not yet independent authoritative handlers, domain-wide ownership/provenance and reward-claim guarantees are incomplete, and external authenticated Supabase behavior was not exercised. The overall specification remains **Partial/Conflict** as tracked in `SPEC_GAP_MATRIX.md`.


## 2026-11-29 — Phase 2 player, camera and recovery hardening

1. **Collision-aware third-person camera** — added a camera-only raycaster against terrain, machine and mine geometry, with a lightweight world-resource occupancy check along the follow path. The camera pulls inward immediately when an obstruction is detected and eases back to its configured follow distance when the path clears.
2. **Safe player restoration** — saved or restored surface positions are checked against walkable cells; a breadth-first search chooses the nearest free tile if the old tile is occupied. Mine exit returns to the saved precise surface position when possible, then applies the same safety check. Respawn now uses a verified walkable tile.
3. **Swept movement collision** — large frame movement deltas are divided into small substeps (at most 0.2 tile per step), preventing a delayed/resumed frame from skipping over a blocked cell while retaining axis sliding along obstacles.
4. **Transition input cleanup** — mine entry/exit, mine depth changes, view changes and respawn clear held movement/mining inputs. Mine entry preserves the player's precise fractional position instead of only the rounded save tile.
5. **Browser regressions** — Playwright verifies a clear follow path, resource-tree camera obstruction and pull-in distance, blocked saved spawn recovery, diagonal movement around an occupied tile, west-edge boundary clamping, and all existing desktop/mobile WebGL movement, jump, save and factory regression cases.
6. **Cache versions** — factory entry is `factory.js?v=69`; the world renderer import is `world3d.js?v=27`; the repository runtime validator expects the new entry version. Save schema, account-scoped local key and Supabase key were unchanged.

### Verification

- Verified source commit: `39eb21133364a819acf4232bd2234f2660a46e8e`.
- Doronium Factory validation run [#2082](https://github.com/Rockey-Jason/doldol-site/actions/runs/46258567652) — **success**: static/runtime contracts and the full Playwright WebGL regression passed.
- Playwright passed on desktop WebGL and mobile-emulation WebGL. The 390×844 mobile-emulation test still verifies touch movement; this is not a physical handset test.
- The browser suite also ran its existing 36,000 fixed-tick virtual hour, produced 296 iron plates and preserved equivalent ore/coal ledgers at 50,000 / 30,000. This is not a wall-clock 60-minute soak.
- Screenshots were uploaded as artifact [15308474583](https://github.com/Rockey-Jason/doldol-site/actions/runs/46258567652#artifacts).
- Doronium systems tests [run #99](https://github.com/Rockey-Jason/doldol-site/actions/runs/46258567682), site quality gate [run #800](https://github.com/Rockey-Jason/doldol-site/actions/runs/46258567709), ROCKEY deployment [run #1105](https://github.com/Rockey-Jason/doldol-site/actions/runs/46258567681), and GitHub Pages build/deployment [run #3832](https://github.com/Rockey-Jason/doldol-site/actions/runs/46258567255) — **success**.

### Remaining Phase 2 boundaries

The camera is now obstruction-aware for tested world geometry and resource occupancy, but this is not a substitute for broad real-device camera testing. Gamepad coverage, physical Android/iOS input, unusual low-frame-rate hardware, and exhaustive camera edge cases remain open. The full v4.5.0 gate therefore stays **Partial**.

## 2026-11-29 — Phase 4 industrial networks

1. **Fluid runtime:** Added `fluid-runtime.js`, a deterministic adjacency-graph runtime for pumps, pipes, tanks and valves. Closed valves separate the connected components; mixed fluids and untyped legacy tank contents reject flow without data loss.
2. **Buildable devices:** Added industrial pipe, 500 L storage tank, open/close valve and powered 8 L/s pump. Pumps can draw water or crude oil from their actual surface resource tile and require at least 80% local power allocation.
3. **Real recipe delivery:** Recipe fluid inputs are supplied over the pipe graph into the receiving machine's input buffer. Flow is bottlenecked at 12 L/s per connected network. Consumer priority is deterministic. Fractional litres accumulate in a per-machine remainder and only whole units are committed to recipe inventory; remainders are saved.
4. **Persistence and interface:** Tank fluid type/amount and machine fractional fluid remainders are persisted with the existing building records, so no save table/key change was required. The detail panel shows network/tank/pump/valve state and exposes the valve toggle.
5. **3D presentation:** Added separate 3D models and colours for pipe, tank, valve and pump, including pump/valve illumination and animated pump rotor.
6. **Power and logistics regression:** Re-ran the existing transformer/local-grid/remote-island, battery and conveyor occupancy/one-segment-transfer tests; these systems were retained rather than replaced.
7. **Regression coverage:** Added nine fluid-runtime unit tests and Playwright checks for powered pump→pipe→valve→tank→refinery, physical source deduction, fractional input buffer save/reload and whole-unit commitment, tank save/reload, and closed-valve isolation.

### Phase 4 verification

- Doronium Factory validation [#2125](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264210898) — **success**; 54/54 existing core Node tests, 6/6 geology tests, 9/9 fluid tests and full Playwright browser regression passed.
- Browser verified WebGL on desktop and mobile emulation; 75 installable building definitions passed data validation with no warnings. Screenshot artifact [15310614493](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264210898#artifacts).
- Doronium Factory Systems Tests [#135](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264210852), Dori Site Quality Gate [#843](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264215113), ROCKEY deployment [#1145](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264215165), and Pages build/deployment [#3872](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264214503) — **success**.
- The virtual soak ran 36,000 fixed 0.1-second ticks and produced 296 iron plates while preserving ore-equivalent 50,000 and coal-equivalent 30,000. It is not a real-time one-hour test; mobile checks are emulation, not physical Android/iOS.

### Remaining Phase 4 scope / Phase 5 final stage

- Advanced fluid pressure, thermal exchange, contamination, leaks/ruptures, one-way valves and per-edge branch flow are not yet simulated.
- Full cable/port-authored power topology, complete multi-port machine routing and a global ownership/provenance ledger for every conveyor/storage/shipping transfer remain open.
- Phase 5 is the **final** stage: cross-system integration, canonical Doronium identifiers/save migration, complete production failure/repair and packaging/contracts, inventory ownership and progression/economy reconciliation, security/performance audits and final release/device sign-off. There is no Phase 6.

## 2026-11-29 — Phase 5 final integration and release verification

1. **Save/runtime schema v5:** new saves advertise `v5.0-final-integration`. Existing local and Supabase keys remain stable. Old runtime saves receive a custody journal during hydration.
2. **Doronium alias migration:** remaps legacy IDs across item stacks, reservation records, quantity/meta/stat maps, machine selection/filter/input/output records and mine elevator buffers. Duplicate quantity keys merge; elevator-stack quality and purity are quantity weighted. Re-running the migration is idempotent.
3. **Live machine failure/repair:** connected the validated shared failure profile and saved deterministic RNG to the actual fixed-step production tick. Failure grade outcome applies condition loss and progress rollback, pauses/breaks the machine, preserves committed inputs and active process metadata, and can be repaired from both machine detail and management views by paying D. Repair restores 100% condition and records the repair tick.
4. **Custody event journal:** added a bounded 512-entry event history with monotonic event IDs, tick, item/quantity, from/to owner, reason, source Stack lineage, quality/purity/synthetic. Instrumented acquisition/spend, machine supply/process/output/collection and committed conveyor segment transfers. The journal is not yet a fully reconciled global inventory ledger for all storage/elevator/shipping and automatic logistics.
5. **Regression additions:** added alias migration/idempotency, conveyor edge custody, bounded-journal and tamper tests, save schema v5 tests, and browser tests for forced failure, preserved in-progress recipe state, paid repair, and machine supply→consume→produce→collect custody.
6. **Final code commit:** `d03912f5eaedb399b2aed9c79d346c8389d822e7`.

### Phase 5 verification

- Doronium Factory validation [#46267464389](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464389) — **success**. Static/runtime contracts and browser regression passed. Desktop and mobile-emulation renderers both reported WebGL; browser result was `PASS`.
- Doronium Factory Systems Tests [#46267464360](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464360) — **success**, including the Phase 5 stability/persistence/provenance/determinism/stress script.
- Dori Site Quality Gate [#46267464359](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464359), ROCKEY deployment [#46267464508](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464508), and Pages build/deployment [#46267463775](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267463775) — **success**.
- Catalog audit: 294 resources, 273 total recipes (256 catalog recipes), 75 buildings, 18 research records, and 0 data warnings.
- Virtual soak: 36,000 fixed 0.1-second ticks (about 32,400 simulated seconds), 296 iron plates, ore-equivalent balance 50,000 and coal-equivalent balance 30,000. This is not a wall-clock hour soak.
- Mobile viewport 390×844 verified touch controls and movement in browser emulation only. It is not physical Android/iOS validation.
- Desktop/mobile-emulation screenshots: artifact [15312905648](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464389/artifacts/15312905648).

### Final release boundary

Phase 5 is the last of the five planned stages and the current game deployment succeeded. The overall v4.5.0 specification remains Partial/Conflict: full B9 canonical Doronium catalog/Infinity manifest alignment, machine-specific FailureProfiles/residue/repair recipes, full global custody reconciliation, advanced power/fluid topology, shipping contracts, 192×160 versus 2048m×2048m world scale, and physical-device performance/soak tests remain open. No Phase 6 is planned.


## 2026-12-19 — Whole-game re-audit

- Audited the current main tree and latest successful workflow evidence after the Academy integration.
- Created the whole-game master plan and the product decision register, and refreshed architecture, roadmap, game-design, testing, performance and known-issue documents.
- No runtime, save schema, item IDs, world coordinates or production/economy values were changed in this documentation pass.
- The overall v4.5.0 project remains Partial/Conflict; the next implementation phase is blocked on the authoritative specification and the P0 product decisions listed in `Docs/PRODUCT_DECISIONS.md`.

## 2026-12-24 — South perimeter starter frontage and animated gate
- Changed fresh estates from four central starter parcels to six contiguous south-edge parcels.
- Moved first-run spawn and supplier/shop/mine/harbor nodes into the playable frontage; removed the duplicate interior door prop.
- Added service-road traversal and pathfinding edge checks so the perimeter gate connects inside and outside in both directions.
- Added upper/lower tracks, reinforced sliding leaves, rollers, safety trim and reduced-motion-aware eased motion.
- Legacy saves retain central parcels and supplier progress, with a two-plot route to the new entrance.

## 2026-12-24 — Daylight industrial visual system
- Rebuilt the visible factory presentation with a bright daylight scene, neutral industrial PBR materials and readable safety markings.
- Added concrete production floor, structural steel portal frames, gable roof, skylights, roof ventilators, distributed roof lighting, process tanks, service pipe racks and pump skid.
- Added consistent machine-base, control-panel, motor and maintenance details while retaining machine placement and animation systems.
- Actual plugin GLB generation was attempted with the connected fal Hunyuan 3D model but was rejected before submission because the linked account had exhausted its credits. No generated GLB is included and no credit cost was incurred.
- This implementation is native procedural Three.js geometry. Full external 3D asset generation is a separate pending enhancement.

## 2026-12-24 — Interior-first spawn and reduced tool overlay
- New games now face into the production hall from the south-edge entrance instead of looking outward through the closed gate.
- Reduced first-person forearm/tool overlay scale and lowered it in the frame to keep the hall and production equipment visible.
- The existing gate interaction, first-person movement and legacy saved orientations remain unchanged.

## 2026-12-24 — Industrial GLB model integration
- Authored a compact glTF 2.0 asset pack with three separate equipment families and seven metallic/roughness PBR materials; the static asset is gzip-compressed and stored as base64 text.
- Integrated an enclosed production cell and a carton packaging line into the daylight industrial hall. The existing stainless process tanks remain native detailed Three.js models.
- The GLB parser validates the container, reads accessors and PBR materials, computes missing vertex normals, and loads models asynchronously. Existing native Three.js models remain as fallbacks until successful loads complete.
- Asset integrity tests cover the complete three-family GLB pack; browser regression assertions verify both imported instances. These are locally authored assets, not plugin-generated models.

## 2026-12-25 · 실물 돌이고기 생산·수집 루프

- Added `meat-tree-runtime.js`: deterministic, save-friendly per-tree drop schedules, eight-item ground capacity, stable drop IDs, nearest-item lookup and exact removal.
- The meat tree now generates real `doriMeat` world drops on the fixed-step simulation clock (first drop after 45 seconds; subsequent drops every 60 seconds). Drops are stored on the tree node so they survive save/load without changing the save schema or resetting existing inventory.
- Added a custom Three.js meat pickup model with a soft ring, highlight and a raycast target. E interaction collects only within pickup range and commits the drop to the existing item-stack/custody ledger.
- Reworked Dori farm / catalogue harvester behavior: a powered collector moves a nearby ground drop into its output buffer; output/backpressure and power checks happen before the world drop is removed.
- Added a compact glass HUD with live ground stock, warehouse stock and next-production timer; the strategy view also shows the tree's ground stock count.
- Added unit and Playwright regression coverage for schedule boundaries, capacity, stable identity/position, save serialization, 3D pickup presence, manual collection, automated output buffering and runtime validity.
- The pickup model is original procedural Three.js geometry authored in this repository. Existing production/packaging GLBs remain hand-authored; no unavailable/paid 3D generation plugin was represented as used.


## 2026-12-28 — Integrated systems completion pass (branch under validation)

1. **Conveyor owner transactions** — all belt and machine-output transfers for a simulation tick share an authority snapshot; any custody journal rejection or exception rolls back the whole movement batch. The idle path avoids cloning the state.
2. **Distributor and deadlock routing** — a distributor searches directed downstream belts for a real sink; occupied closed belt cycles rotate simultaneously and every owner edge is recorded in the same batch.
3. **Doronium manifest** — freeze 15 code-level canonical IDs, keep known aliases idempotently migrated and preserve four unresolved historical identities as archive-only. Keep save envelope v5.
4. **Power and fluid** — power relays extend the current hub graph; fluid networks model branch-specific pipe capacity, source pressure, path loss and minimum consumer pressure.
5. **Failure and skills** — machine family risk profiles are applied during runtime; wear, maintenance speed, sensor/fault diagnostics and material inspection now use skill state.
6. **Blender source pipeline** — five industrial model families are authored with editable source .blend and three GLB LOD tiers; validator checks strictly decreasing triangle counts.
7. **Physical device acceptance** — add a repeatable Windows PC / Samsung Galaxy test protocol. Physical evidence remains pending.

This branch is not considered release-complete until Node/static validation, Blender export validation and the full Playwright WebGL regression pass. Windows/Galaxy hardware verification is a separate manual gate.
