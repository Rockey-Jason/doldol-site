# DORONIUM FACTORY — Whole-Game Master Plan

- Direction revision: 2026-12-23
- Repository: https://github.com/Rockey-Jason/doldol-site
- Canonical runtime: existing Three.js browser game in `doronium-factory/`
- Status: **INDUSTRIAL-ESTATE REDESIGN IN IMPLEMENTATION**
- This direction supersedes the previous survival-first product vision. The previous audit and v4.5.0 specification remain historical technical evidence, not the active gameplay direction.

## 1. Approved current product

Doronium Factory is a single-player industrial-estate and production-automation game. The active loop is:

**Dori Fur + Dori Meat → enchant/combine → Doronium compression/refinement → power → conveyor logistics → storage → three-stage packaging → harbor shipping → research → plot expansion → Infinity Fusion.**

The surface world is a designed industrial campus with an 8×8 plot grid. Six contiguous plots along the south perimeter are initially owned, directly aligned with the factory gate (grid x=1–6, z=7). The player purchases additional plots individually. Dori and the meat-growing tree are dedicated supplier points in the service yard. Water remains an industrial process material only.

## 2. Explicitly retired from active play

- Player health, hunger, thirst, eating, drinking and survival-stat damage.
- Wilderness survival as the primary surface loop.
- Surface terrain flattening and foundation placement.
- Planetary stabilization relay and central-core objectives.
- UI controls, tutorial text, build previews, research descriptions or missions that imply the retired systems.

The explicit user-directed direction change authorizes removal of these active systems. Legacy save migration must still preserve compatible inventory and account data.

## 3. Industrial estate rules

- Fixed 8×8 buildable plot grid.
- Six contiguous south-perimeter starter plots (x=1–6, z=7), with a walkable service-road connection through the sliding factory gate.
- Individual currency-based plot purchases.
- Construction restricted to owned plots.
- Service-yard destinations include Dori, the meat-growing tree, an industrial shop, factory gate, mine access and harbor.
- No terrain preparation is required before placing a building on an owned plot.

## 4. Engineering invariants

1. Preserve the deployed route, account storage and save slots.
2. Keep the existing browser/Three.js architecture; do not silently switch engines.
3. Inventory and production remain authoritative in the simulation, not in rendering.
4. Preserve ItemStack identity, quality, purity, synthetic-state and reservations in every supported production path.
5. No decorative button or fake data may be presented as a working system.
6. Every UI action needs a meaningful success, blocked, empty and error state.
7. Do not describe native platforms, multiplayer or infinite streamed worlds as delivered.
8. Unknown or incompatible canonical Doronium IDs must be reported and preserved; do not silently remap them.

## 5. Verified implementation baseline

The active redesign work is tracked in the industrial-estate feature branch and its pull request. It covers survival-system removal, fixed factory yard, purchasable plots, Dori material sources, industrial shop and harbor, refreshed prologue and missions, 3D yard/machine art, custom 2D SVG item art, and regression tests. A feature is complete only after relevant CI and browser tests pass.
