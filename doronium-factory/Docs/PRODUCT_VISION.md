# Doronium Factory — Product Vision

- Direction revision: 2026-12-23
- Canonical runtime: existing Three.js browser game in `doronium-factory/`
- This industrial-estate direction supersedes the previous wilderness/survival-first product description.

## Product definition

Doronium Factory is a single-player 3D industrial-estate and factory-automation game. The player operates a bounded factory compound, purchases individual building plots, establishes resource production, links machines with power and conveyor networks, transforms Dori-derived materials into Doronium, packages finished products, ships them through a harbor, and grows toward Infinity Fusion.

The factory is a designed industrial campus rather than a procedurally generated wilderness survival sandbox.

## Core production loop

**Collect Dori fur + harvest Dori Meat → enchant/combine raw materials → compress and refine Doronium → expand power and machine capacity → move goods on conveyors → store → package in three stages → ship through the harbor → research → expand the estate → complete Infinity Fusion.**

## Industrial estate

- The playable factory floor is an 8×8 plot grid.
- Four central plots are owned at the start.
- The remaining plots are bought individually with in-game currency.
- Only owned plots accept buildings.
- Flattening land and laying foundations are not part of the active construction loop.
- Dori and the meat-growing tree are dedicated supplier points in the service yard, outside the purchasable grid.
- The service yard also contains the industrial shop, factory gate, harbor and mine access.

## Systems

- **Dori materials:** interacting with Dori yields non-synthetic Dori Fur. The meat-growing tree yields non-synthetic Dori Meat after its production cooldown. Neither producer consumes water.
- **Manufacturing:** recipes, machine temperature/pressure controls, quality, purity, synthetic-state checks and Infinity Fusion remain meaningful industrial systems.
- **Power and logistics:** generators, batteries, transformers, conveyors, sorters, storage and industrial fluid networks support production.
- **Packaging and shipping:** products pass through first-, second- and third-stage packaging before the harbor can accept them.
- **Progression:** research, skills and missions focus on production, automation, industrial expansion, high-tier Doronium and Infinity Fusion.
- **Industrial resources:** water may remain a production fluid or recipe input; it is not a character thirst meter or drinking action.

## Explicitly retired

The active game has no character health, hunger, thirst, eating, drinking, food-restoration or survival-damage loop. Wilderness gathering, biome exploration, terrain flattening and foundation placement are not the active surface-game direction. Legacy save fields are discarded only through the explicit industrial-world migration; inventory, account storage and mining materials are preserved where compatible.

## Platform boundaries

The deployed product remains the existing web-based Three.js game. Desktop and mobile browsers are targets. Native Windows/Steam/Deck/Android/iOS builds, multiplayer and unlimited streamed worlds are not represented as delivered features.
