# Architecture

## Runtime
- `index.html` owns the page shell and menus.
- `factory.js` coordinates player input, game state, UI, and the simulation.
- `world3d.js` provides the Three.js renderer, world presentation, camera, and object interaction.
- Renderer-independent systems live in modules including `simulation-core.js`, `production-runtime.js`, `factory-systems.js`, `fluid-runtime.js`, `failure-runtime.js`, `fusion-runtime.js`, `skill-runtime.js`, `terrain-system.js`, and `save-store.js`.
- `catalog.js` contains item/building/recipe data. Static registry checks are in `game-data-validation.js`.

## State and boundaries
A 0.1-second fixed simulation step is separate from rendering. The current world is a generated 192×160 tile map with five mine levels. Runtime state is browser-owned; this is currently a single-player game, not a server-authoritative multiplayer simulation.

Local saves use a versioned envelope with checksum, read-back, recovery copies, and future-schema protection. The existing account cloud path uses the `dori_cloud_storage` table and a dedicated factory key. The save compatibility report documents migrations and limits.

## Constraints
The module split is incremental: `factory.js` and `world3d.js` remain large coordinators. Do not claim every simulation stage is independently authoritative; the audit records trace-only stages and other gaps.
