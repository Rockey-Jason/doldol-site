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

## 6. Physical parcel-style selling

The industrial sales loop must be physical, not an instant inventory button:

1. Inventory stock can be converted into a real Rapier cargo crate. The exact quantity is removed from inventory in the same custody transaction that creates the crate; quality, purity, synthetic state and source-stack lineage travel with it.
2. Machine output can also become a physical crate. Crates can be picked up, carried, rotated, set down and thrown using the existing desktop and mobile cargo controls.
3. The outdoor sales shop accepts non-packaged raw materials and unwrapped Doronium. The player can carry a crate to the intake counter and interact to insert it, or throw/drop it into the marked receiving zone for automatic intake once it lands.
4. The harbor accepts only finished packaged products. Its three independently targetable receiving lanes accept only the matching first-, second- or third-stage package product.
5. A successful insert settles the registered item price once, records a persistent receipt and custody event, removes the physical crate, updates sale/delivery statistics and refreshes the HUD.
6. Wrong destination, wrong package tier, unavailable price, invalid quantity or invalid ownership must reject the load without consuming the crate or paying currency. The settlement and crate removal must roll back together if either operation fails.
7. Instant inventory and harbor sell buttons are retired. Inventory remains the source of stock; physical cargo is the required transport object.

The physical-sales runtime is renderer-independent and has unit tests for destination rules, tier matching, provenance, duplicate receipts and settlement arithmetic. Browser regression must exercise inventory-to-crate conversion, pickup, throwing into the intake, wrong-destination rejection, wrong-tier rejection, valid sales-shop settlement and valid harbor settlement on the real Rapier backend.
