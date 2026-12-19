# Architecture and ownership boundaries

## Canonical product
The canonical product is the existing single-player Three.js browser game under this directory, published as part of the ROCKEY static site. The Academy is an additional learning area inside the same game shell; it is not a second game runtime.

## Runtime layers

| Layer | Files | Responsibility | Boundary |
|---|---|---|---|
| Page shell | `index.html`, `factory.css`, `academy.css` | Menus, panels, responsive UI shell and game overlays | Must not own simulation results |
| Application coordinator | `factory.js` | Player input, world state, UI coordination, tick scheduling, interaction commands | Large legacy coordinator; refactor incrementally behind tests |
| World renderer | `world3d.js` | Three.js scene, models, camera, picking and presentation sync | Renderer is a projection of game state, never the source of inventory/production truth |
| Simulation core | `simulation-core.js`, `production-runtime.js`, `failure-runtime.js`, `fusion-runtime.js` | ItemStacks, reservations, production physics helpers, failure hazard, Fusion input reservation | Deterministic and renderer-independent |
| Factory networks | `factory-systems.js`, `fluid-runtime.js`, `custody-runtime.js`, `delivery-runtime.js` | Power/logistics helpers, pipe networks, recorded material transfers, shipment state | Topology and ownership coverage remain partial |
| World generation | `terrain-system.js` | Deterministic 192×160 surface and five-level mine geology | World-scale conflict blocks destructive remapping |
| Catalog and validation | `catalog.js`, `game-data-validation.js` | Resource/item/machine/recipe/research registries and static reference checks | Canonical B9 conformance is not closed |
| Progression | `skill-runtime.js`, campaign logic in `factory.js` | Research, skills, quests, Fusion and rewards | Some effects/reward/chapter contracts remain partial |
| Saving | `save-store.js` and adapter in `factory.js` | Schema-v5 envelope, checksum, backups, slot restoration, local/cloud adapter | Preserve established keys and migrations |
| Education | `academy-core.js`, `academy.js` | 18 industrial lessons, BOM/capacity/layout exercises, local learning record | Must stay isolated from game inventory/economy |
| Rendering verification | Node tests, Playwright E2E and GitHub Actions | Unit/integration/browser contracts | Emulation is not physical-device evidence |

## Runtime state and tick contract

- Fixed simulation step is 0.1 seconds; rendering runs separately.
- `TICK_STAGE_ORDER` lists 18 intended stage labels, but a label is not proof that an independent global pass exists. Some per-machine operations are currently grouped inside production progress.
- The next runtime phase must define each stage's preconditions, inputs, mutations, outputs, ordering, failure behavior and test. Missing handlers must be visible rather than silently counted as implemented.
- Random outcomes must use saved deterministic RNG state. Every command that changes resources/rewards must be transactional and idempotent.
- UI rendering and notifications must be downstream projections of committed state.

## Persistent data contracts

- Save schema/runtime schema v5.
- Slot 1 retains legacy local and cloud keys; slots 2 and 3 have separate suffix keys.
- Existing cloud path uses Supabase `dori_cloud_storage` and `doronium_factory_infinite_industry_v1` (with slot suffixes for additional slots).
- Future schema is write-protected; checksum/read-back and three backups per slot remain required.
- New save fields need defaults/migration tests. Renaming item IDs, coordinates, keys, reward IDs or world generation versions needs a separate compatibility plan and rollback proof.

## Change rules

1. Add tests before changing a persistent contract.
2. Keep renderers and DOM controls out of authoritative domain modules.
3. Keep a single source of truth for catalog IDs, recipe data, network ownership and balance constants.
4. Use pure helpers for graph resolution, calculations and state transitions where practical.
5. Prefer narrow modules over further growth of `factory.js` / `world3d.js`; do not perform a wholesale rewrite.
6. Never claim multiplayer, infinite-world streaming, native builds or physical-device support unless implemented and independently tested.

## Reference documents

- `MASTER_PLAN.md` — ordered whole-game work packages and exit criteria.
- `PRODUCT_DECISIONS.md` — blocked decisions and safe interim behavior.
- `SPEC_GAP_MATRIX.md` — requirement-level status/evidence.
- `PROJECT_AUDIT.md` — code/runtime audit.
- `SAVE_COMPATIBILITY_REPORT.md` — persistent data and migration rules.
