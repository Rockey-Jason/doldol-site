# Doronium Factory — Project Audit

- Audit date: 2026-12-19
- Latest reviewed main commit: `36bf82c80629ee5ca7464e3c26750022c37b7ec4`
- Repository: https://github.com/Rockey-Jason/doldol-site
- Live target: https://rockey-jason.github.io/doldol-site/doronium-factory/
- Target specification: `도로늄 공장을 만드는 법.md`, v4.5.0.
- User-approved target: preserve the existing browser game (A). Unity-only deliverables are adapted to Three.js/DOM/Node/Playwright equivalents.

## Runtime baseline

| Area | Current implementation | Status |
|---|---|---|
| Entry | `doronium-factory/index.html` | Implemented |
| Runtime | `factory.js`, ES module | Partial |
| Renderer | `world3d.js`, Three.js 0.180.0 WebGL, compatibility fallback | Partial |
| Terrain | `terrain-system.js`, 192×160 tile world, 8 biomes, 5 mine levels, world generation v6 with deterministic connected mineral veins and v5→v6 save merge | Conflict with canonical 2048m×2048m coordinate world; migration deferred |
| Items | `simulation-core.js`, ItemStack, per-stack reservation, split/merge, metadata-preserving consumption and validation | Partial |
| Data validation | `game-data-validation.js` | Implemented for present static registries; not the complete spec registry |
| Production | `production-runtime.js`, 75 installable building definitions, 294 resource definitions, 273 total recipes (256 catalog recipes) | Partial |
| Failure | `failure-runtime.js`, `factory.js` | Partial; shared validated profile and deterministic RNG are active in the production tick; failures pause/ damage machines and paid repair restores 100%, but per-machine FailureProfile/residue/repair recipes remain incomplete |
| Skill | `skill-runtime.js` | Partial; 20-node graph/runtime and some live modifiers |
| Save | `save-store.js`, schema v5 | Three independently selectable local/cloud slots (slot 1 retains the established key), per-slot checksum/backup/recovery and future-schema protection; authenticated cloud session not exercised |
| Cloud | Supabase `dori_cloud_storage`, existing per-account key | Partial; schema compatibility checked in code, external session not exercised here |
| Power / logistics | `factory-systems.js`, `custody-runtime.js`, local power networks and one-cell-per-tick conveyor reservations | Partial; bounded custody transfer events cover instrumented machine/inventory/conveyor paths, but full cable-port topology and global storage/elevator/shipping balance reconciliation remain open |
| Fluids | `fluid-runtime.js`, pipe-connected networks, 12 L/s network bottleneck, powered pump, tank persistence, valve isolation and recipe-buffer delivery | Partial; pressure/temperature/contamination/leaks/branch routing are not yet simulated |
| Tests | Node tests, systems regressions and Playwright WebGL | Final validation #46267464389, systems #46267464360, quality #46267464359, deploy #46267464508 and Pages #46267463775 all succeeded; desktop/mobile-emulation WebGL, 36,000 fixed ticks and failure/repair/custody browser assertions passed; virtual ticks are not a wall-clock soak |

## Confirmed code facts

- Fixed simulation step constant: 0.1 seconds.
- Static Stage order contains 18 entries. Several stages are trace-only/no-op handlers; machine environment, quality, wear and progress are not yet separated into all 18 independent authoritative passes.
- Runtime schema v5 stores ItemStack records, reservation data, deterministic failure PRNG/event journal and a bounded custody transfer journal (max 512 retained events).
- ItemStack split/merge uses a 5000-item stack ceiling. Reservation quantity/allocation invariants are validated. Reservation commits validate the full active ledger and aggregate allocations per physical stack before deduction. Manual machine supply records quality, purity and synthetic state from the exact consumed stacks rather than the aggregate inventory summary.
- Machine processing includes power ratio gating, temperature/pressure ramp and safety bands, condition wear and one-result completion buffer.
- Failure hazard uses reference duration and exposure time. A validated shared profile is connected to the production tick with grade outcomes and paid repair; per-machine authoritative profiles, residue/scrap and repair-material recipes remain unimplemented.
- Main static data defines 15 legacy Doronium variants, 18 research records, 75 installable building definitions (including four fluid-network devices), 10 main campaign quests and seven Infinity stages. The 15 legacy variant IDs do **not** match the exact B9 canonical Infinity manifest; see `SPEC_GAP_MATRIX.md`. The loader now reports unmapped Doronium-prefixed identifiers while preserving those save values.
- World generation is version 6: five geological strata create seeded connected mineral veins on existing tunnel cells, with quality/purity metadata; the v5→v6 merge preserves saved mined/depleted deposit amounts. Natural Doronium deposits remain disabled until canonical item-ID migration.
- Local save key: `doronium_factory_infinite_industry_local_v1`; account suffix remains user-specific.
- Supabase table/key remain `dori_cloud_storage` / `doronium_factory_infinite_industry_v1`.
- Existing `worldVersion` migration logic is still in place. No global world-resize migration was made.
- Third-person follow camera now checks terrain/machine/mine geometry and samples resource occupancy, retracting on obstruction and easing back afterward. Player motion uses ≤0.2-tile substeps; saved/respawned surface positions are repaired to the nearest free walkable cell.

## Major gaps / conflicts

See `SPEC_GAP_MATRIX.md`. Highest-risk open items:
1. 192×160 tiles and legacy coordinate scale do not equal the 2048m×2048m spec world.
2. The delivered FluidNetwork provides pipes/pumps/valves/tanks, network bottleneck and recipe buffer delivery; pressure/temperature/contamination/leak/branch routing and multi-fluid simulation remain incomplete.
3. Power uses aggregate generator/consumer totals, not isolated NetworkID topology and battery/transmission graph.
4. Conveyor logic is one-dimensional adjacency transfer, without full sorter/splitter/merger/loop policy and global ownership ledger.
5. Per-machine MachineData-driven failure profiles/outcomes, residue/scrap and repair-material recipes are not complete; the current shared profile is live.
6. Infinity stage power target units conflict with current power economy. The current legacy 15×100 input set is now transactionally reserved, locked, committed only on success, and returned on cancellation or machine loss; canonical ID migration and end-to-end reload/resume validation remain open.
7. Shipping contracts, packaging stages, Lore Archive and chapter music asset set are incomplete.
8. Engineer skills are partially wired; a node being purchasable does not imply every described bonus is active.


## 2026-11-16 re-audit — changes verified

- Infinity Fusion no longer deducts its 1,500 inputs at the start. It reserves each of the 15 existing variants at 100 per variant, validates every allocated stack's quality, purity and synthetic flag, and commits the full reservation only after all seven stages finish.
- The Fusion detail panel displays stage progress and offers **퓨전 중단 · 원료 반환** for new reserved jobs. Cancelling, losing the machine, or failing reservation validation releases the held inputs. A player can restart the process after cancellation.
- Reservation-aware spending now protects manual machine supply, direct sale, food/water consumption, Dori tree harvest, automated Dori farms, construction, foundation placement, research, core installation, and coal-generator fuel.
- takeItemDetailed carries metadata from the actually consumed stacks into manually supplied machine buffers; a reserved high-grade stack can no longer contaminate the metadata of a different free stack.
- E2E regression coverage verifies reserved materials cannot be sold, supplied, eaten, harvested, used for construction, or burned as fuel. It also verifies exact per-stack quality/purity transfer.
- Latest verified code commit: 6eeafc918065b87a0f7007254f05a6c4a0501573. Validation run [#1125](https://github.com/Rockey-Jason/doldol-site/actions/runs/43893004656) passed both jobs.

## Verification boundaries

- GitHub source audit is not a substitute for opening the live game on multiple real devices.
- Playwright's mobile profile is emulation, not an actual Android/iOS test.
- The virtual one-hour test executes 36,000 fixed simulation ticks; it does not observe the app for a real wall-clock hour.
- CI and Pages deployment results must be recorded from their actual workflow runs.
- No Unity project/build is part of the approved browser-game target.


## 2026-11-29 — Phase 2 player / camera / recovery verification

- Third-person camera now raycasts terrain and machine/mineshaft geometry and checks resource occupancy along the follow ray. It immediately moves closer when blocked and eases back out after clearance.
- Player save restoration, mine return and respawn validate walkability and choose a nearby safe cell when required. Mine transitions and view changes clear held movement/mining inputs.
- Movement collision is swept in substeps no larger than 0.2 tile, avoiding high-delta tunneling and allowing movement to slide along occupied cells.
- Verified commit: `39eb21133364a819acf4232bd2234f2660a46e8e`.
- Doronium Factory CI run [#2082](https://github.com/Rockey-Jason/doldol-site/actions/runs/46258567652) passed both static checks and desktop/mobile-emulation WebGL Playwright regression, including camera obstruction, safe spawn, diagonal collision and world-boundary tests.
- The same Playwright run retained the existing 36,000-tick virtual soak (296 iron plates; conserved 50,000 ore-equivalent and 30,000 coal-equivalent). It is not a real-time hour-long soak.
- The screenshot artifact is [15308474583](https://github.com/Rockey-Jason/doldol-site/actions/runs/46258567652#artifacts). Site quality, ROCKEY and Pages deployment workflows also passed; see the implementation log for exact run IDs.
- Physical Android/iOS devices and gamepads remain untested. Phase 2 remains **Partial** for real hardware and wider edge-case coverage.

## 2026-11-29 — Phase 4 industrial network verification

- Four installable fluid devices are now part of the 75-building runtime: pipe, 500 L tank, open/close valve, and powered pump on water or oil source tiles.
- `fluid-runtime.js` builds adjacency-connected pipe networks. Closed valves split networks; mixed-fluid and unknown legacy tank contents fail closed. A connected network is bottlenecked at 12 L/s rather than incorrectly multiplying throughput by serial pipe count.
- Pumps debit real surface resource amounts and require at least 80% local power. Fluid is delivered into recipe input buffers in whole units; fractional litres persist as per-building remainders and survive save hydration. Tanks retain fluid type and level in the ordinary building save record.
- `world3d.js` adds recognisable 3D pipe, tank, valve and pump models. The machine detail view shows network state, tank amount, pump source/power and offers a live valve toggle.
- Automated regressions cover fluid type checks, powered source-to-refinery transfer, storage and tank reload, closed-valve isolation, mixed-fluid rejection, pipe requirement, per-network flow bottleneck, priority allocation, tank capacity, and unknown legacy tank safety.
- Doronium Factory validation [#2125](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264210898) — **success**; core tests 54/54, geology 6/6, fluid 9/9 and browser Playwright passed.
- Doronium Factory Systems Tests [#135](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264210852), Dori Site Quality Gate [#843](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264215113), ROCKEY deployment [#1145](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264215165), and Pages build/deployment [#3872](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264214503) — **success**.
- Artifact [15310614493](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264210898#artifacts) contains desktop/mobile-emulation screenshots. Browser mobile is emulation, not a physical-device test; the 36,000-tick soak is not a real-time hour.
- Phase 4 implementation is verified for its delivered foundation, but the full network specification remains Partial: pressure/thermal/contamination/leak dynamics, per-edge branch routing, complete cable-port topology and the global item ownership ledger are not closed. Phase 5 is the final integration/release stage.

## 2026-11-29 — Phase 5 final integration audit

- Save/runtime schema is v5 (`v5.0-final-integration`). Legacy Doronium alias migration covers ItemStacks/reservations, inventory/meta/stats, machine input/output/filter/variant settings and mine elevator buffers. The migration is idempotent, but full catalog/B9 canonical manifest alignment remains a separate Conflict.
- Failure runtime is now live in the canonical production tick. The shared validated profile uses temperature, pressure, power, wear/condition and load risk. Failure grade outcomes pause/damage machines while preserving committed inputs and active process metadata. In-game repair charges D, restores 100% condition and logs repair tick.
- `custody-runtime.js` records a bounded 512-event history for instrumented inventory, machine recipe/output and conveyor segment transitions. This is not a global ledger reconciling all stores and shipping balances.
- Final code commit `d03912f5eaedb399b2aed9c79d346c8389d822e7` passed Doronium validation [#46267464389](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464389), systems [#46267464360](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464360), quality [#46267464359](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464359), deploy [#46267464508](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464508) and Pages [#46267463775](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267463775).
- Browser audit: desktop/mobile-emulation WebGL passed, 294 resources, 273 total recipes, 75 buildings, 18 research rows, zero registry warnings. The 36,000 fixed-tick run approximated 32,400 simulated seconds and produced 296 iron plates while preserving ore/coal-equivalent balances 50,000/30,000. Mobile 390×844 is emulation, not real hardware.
- Screenshot artifact: [15312905648](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464389/artifacts/15312905648).
- The roadmap now tracks the blueprint's Phases 0–8. The web product remains Partial/Conflict for world-scale migration, the B9 canonical Doronium manifest, advanced fluid/power topology, the full custody ledger, packaging/contracts, and physical-device/performance verification.


## 2026-12-12 — Non-destructive save compatibility diagnostics

- The save migration now returns a sorted list of unknown `doronium_*` identifiers found in inventory/runtime stacks, machine buffers, statistics, and elevator buffers after known aliases are migrated.
- The loader writes these identifiers to the browser console as a compatibility warning; it does not guess a canonical mapping or modify the unknown values.
- Synthetic regression coverage confirms that `doronium_crystal`, `doronium_resonant`, `doronium_prismatic`, and `doronium_void` are reported and preserved byte-for-byte in the test fixture. This does not inspect or rewrite any user's live save.


## 2026-12-12 — Multi-slot save gameplay feature

- Added three selectable save slots to the main menu and isolated each slot's local and per-user cloud key while retaining the old slot-1 keys.
- Slot switching saves the current slot first, restores the selected slot, and pauses automatic cloud polling during the switch. Each slot retains its own schema protection and recovery snapshots.
- Added storage-unit coverage and a browser round-trip test that stores different currency values in slots 1 and 2, switches twice, and verifies separate progress.
- Code and automation evidence do not replace real multi-device account conflict testing.


## 2026-12-19 — Whole-game re-audit and delivery plan

- Baseline main commit: `36bf82c80629ee5ca7464e3c26750022c37b7ec4`.
- Re-audited the full 63-path game directory, current runtime modules, data registries, save contract, Academy integration and latest GitHub Actions evidence.
- Latest successful baseline checks: Doronium validation #2238, Systems Tests #190, Site Quality Gate #1112, ROCKEY deployment #1294, and Pages build/deployment #4021. All ran on the baseline main commit above.
- Added `Docs/MASTER_PLAN.md` with the ordered whole-game delivery plan, phase dependencies, acceptance criteria, test gates and definition of done.
- Added `Docs/PRODUCT_DECISIONS.md` to record the blocking decisions for the missing authoritative v4.5.0 source, world coordinate scale, Doronium identity, power/Fusion units and campaign/reward mapping.
- Integrated the Academy as a separate learning layer: 18 lessons across six phases, six-step learning flow, BOM/Takt/capacity/layout exercises and browser-local learning progress. Its local learning state does not mutate game inventory or production saves.
- The 2026-12-19 re-audit does not promote existing Partial/Conflict items to Implemented. The world-scale, canonical-ID, global custody, full network topology, per-machine failure, skill-effect, story/audio, real-device, live cloud and wall-clock soak gates remain open.
- The referenced source file `도로늄 공장을 만드는 법.md` v4.5.0 was not found in the current main tree. The plan therefore uses repository code and existing audit documents as provisional evidence, not as proof of line-by-line compliance with that absent source.
- No game save key, save schema, Supabase schema, world generation, item ID, production value or live user data was modified during this audit/plan pass.


## Direction change recorded 2026-12-23

The survival-first baseline above is historical. The active, user-directed product target is now the industrial-estate design documented in `PRODUCT_VISION.md` and `GAME_DESIGN.md`: an 8×8 purchasable plot grid, Dori Fur and Dori Meat suppliers, factory automation, three-stage packaging, harbor shipping and Infinity Fusion. Health/hunger/thirst/eating/drinking and surface terrain preparation are retired from active play. This is a gameplay-direction change, not evidence that the entire v4.5.0 technical specification has been completed. The canonical Doronium ID mismatch and other technical gaps remain explicitly tracked.
