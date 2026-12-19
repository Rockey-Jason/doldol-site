# Game design

## Product pillars

1. **Exploration and survival:** explore the finite generated world, collect resources, manage survival and access deeper mine layers.
2. **Industrial construction:** prepare terrain, place facilities and build reliable production networks.
3. **Factory automation:** turn raw materials into manufactured products through machines, energy, logistics and storage.
4. **Progression:** unlock research, skill specializations, campaign objectives, contracts and the seven-stage Infinity path.
5. **Industrial learning:** use the Academy to understand the engineering concepts behind the factory. Education data is separate from gameplay resources and rewards.

## Core player loop

Explore → gather → prepare site → construct → generate power → transport materials → manufacture → store → research → expand → fulfill objectives.

## Current product scope

The deployed browser game is a finite-world, single-player Three.js experience. It includes first/third-person exploration, a strategy view, survival/mining, building, production, local power, conveyors, fluid-network foundations, research, skills, quests, Fusion and shipping foundations. It does not currently provide infinite streamed-world generation, player combat or multiplayer. Native Windows/Steam/Deck/Android/iOS release builds are not part of the verified web artifact.

## Design guardrails

- Every build menu option must map to an installable definition, valid cost, footprint, terrain/port rule and tested behavior.
- Every recipe must have valid inputs/outputs and meaningful duration/energy/environment requirements.
- Production and inventory changes must preserve quantity, stack identity, quality, purity, synthetic state and ownership lineage.
- Reservations must be unavailable to every other consumption path until committed or released.
- Every unlock and skill description must match a gameplay effect that is actually active.
- Every quest reward must be uniquely claimable and save-resumable.
- Network systems must explain blocked, overloaded, disconnected, mixed-fluid, brownout and failed states to the player.
- New goals must connect to actual game state, not decorative UI or fake buttons.
- Academy exercises must use the same canonical formulas/registries as gameplay where applicable and label simplifications clearly.
