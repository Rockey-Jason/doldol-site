# Doronium Factory — Project Audit

- Audit date: 2026-11-29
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
| Terrain | `terrain-system.js`, 192×160 tile world, 8 biomes, 5 geological mine levels, seed-generated connected mineral veins, versioned v5→v6 deposit migration | Conflict with canonical 2048m×2048m coordinate world; conversion remains deferred |
| Items | `simulation-core.js`, ItemStack, per-stack reservation, split/merge, metadata-preserving consumption and validation | Partial |
| Data validation | `game-data-validation.js` | Implemented for present static registries; not the complete spec registry |
| Production | `production-runtime.js` | Partial |
| Failure | `failure-runtime.js` | Partial; primitives and deterministic RNG exist, but no live machine profiles/outcomes are active |
| Skill | `skill-runtime.js` | Partial; 20-node graph/runtime and some live modifiers |
| Save | `save-store.js` | Checksum/backup/recovery layer; browser local save/reload restoration verified; authenticated cloud session not exercised |
| Cloud | Supabase `dori_cloud_storage`, existing per-account key | Partial; schema compatibility checked in code, external session not exercised here |
| Tests | Node tests and Playwright WebGL regression | CI run #2082 passed static/runtime checks and desktop/mobile-emulation WebGL regression including camera obstruction and player recovery; virtual soak is not wall-clock soak |

## Confirmed code facts

- Fixed simulation step constant: 0.1 seconds.
- Static Stage order contains 18 entries. Several stages are trace-only/no-op handlers; machine environment, quality, wear and progress are not yet separated into all 18 independent authoritative passes.
- Runtime schema v4 stores ItemStack records, reservation data, failure PRNG state and bounded failure event journal.
- ItemStack split/merge uses a 5000-item stack ceiling. Reservation quantity/allocation invariants are validated. Reservation commits validate the full active ledger and aggregate allocations per physical stack before deduction. Manual machine supply records quality, purity and synthetic state from the exact consumed stacks rather than the aggregate inventory summary.
- Machine processing includes power ratio gating, temperature/pressure ramp and safety bands, condition wear and one-result completion buffer.
- Failure hazard calculation uses reference duration and exposure time. Actual grade outcomes are deliberately not applied without validated profiles.
- Main static data defines 15 legacy Doronium variants, 18 research records, 23 building definitions, 10 main campaign quests and seven Infinity stages. The 15 legacy variant IDs do **not** match the exact B9 canonical Infinity manifest; see `SPEC_GAP_MATRIX.md`.
- Mine generation is version 6: five depth-specific geological profiles create deterministic connected mineral veins on existing tunnel cells, with quality/purity metadata; the original fixed deposits and saved depleted quantities are retained on v5→v6 migration. Current mine ores remain conventional metal/stone/rare minerals; no natural Doronium entries are generated pending canonical item-ID migration.
- Local save key: `doronium_factory_infinite_industry_local_v1`; account suffix remains user-specific.
- Supabase table/key remain `dori_cloud_storage` / `doronium_factory_infinite_industry_v1`.
- Existing `worldVersion` migration logic is still in place. No global world-resize migration was made.
- Third-person follow camera now checks terrain/machine/mine geometry and samples resource occupancy, retracting on obstruction and easing back afterward. Player motion uses ≤0.2-tile substeps; saved/respawned surface positions are repaired to the nearest free walkable cell.

## Major gaps / conflicts

See `SPEC_GAP_MATRIX.md`. Highest-risk open items:
1. 192×160 tiles and legacy coordinate scale do not equal the 2048m×2048m spec world.
2. No full graph-based FluidNetwork, tanks/valves/flow/contamination/reservations.
3. Power uses aggregate generator/consumer totals, not isolated NetworkID topology and battery/transmission graph.
4. Conveyor logic is one-dimensional adjacency transfer, without full sorter/splitter/merger/loop policy and global ownership ledger.
5. Machine failure profiles/outcomes are not connected to live production.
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

## 2026-11-29 — Phase 3 geology and mining update

- World generation now declares version 6 and uses the saved world seed to generate five levels of connected mineral veins within traversable mine tunnels.
- Each geological stratum defines its mineral families, rock/floor palette and mine lighting. The HUD identifies the current stratum.
- Generated ore nodes persist vein identity, cell index/size, quality and purity; mining transfers quality/purity into ItemStack metadata.
- The v5→v6 merge adds missing seeded veins without replacing existing saved deposit records, so a depleted vein remains depleted and partially mined quantities are not reset.
- The original 192×160 surface scale and legacy coordinates remain unchanged. The 2048m×2048m spec conflict and canonical Doronium-ID conflict remain open by design.
- Phase 4 remains the power/fluid/logistics network stage; Phase 5 is the final integration, audit and release stage. Browser/CI status will be appended after verification.
### Phase 3 CI verification evidence

- Doronium Factory validation run [#2099](https://github.com/Rockey-Jason/doldol-site/actions/runs/46260325196) completed successfully: static/runtime checks, six geology unit tests, and the full Playwright browser regression.
- The existing Node core suite passed 54/54; Doronium Factory Systems Tests [#112](https://github.com/Rockey-Jason/doldol-site/actions/runs/46260325209) and Dori Site Quality Gate [#816](https://github.com/Rockey-Jason/doldol-site/actions/runs/46260325186) passed.
- Browser audit recorded 72 generated veins with per-level counts 16/11/16/15/14. Desktop and mobile-emulation WebGL passed; physical-device validation remains outstanding.
- The virtual 36,000-tick soak produced 296 iron plates and passed the ore/coal ledger checks. It must not be described as a real-time 60-minute hardware soak.