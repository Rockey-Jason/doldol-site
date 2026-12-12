# Game design

## Player loop
Explore → gather → prepare a site → construct → power → transport → process → store → research → expand.

Survival, mining, construction, factory production, and campaign goals coexist in the current browser build. The factory is finite-world and single-player. It does not currently provide an infinite streamed world, player combat, or multiplayer.

## Existing systems
The repository contains building and recipe registries, local power networks, conveyors, fluid networks, production and failure runtimes, research, 20 skill nodes, campaign quests, and a seven-stage Infinity Fusion flow. Their completion status differs by subsystem; the gap matrix is authoritative.

## Design guardrails
Production and inventory changes must conserve quantities and preserve quality, purity, and synthetic metadata. Reservations must remain unavailable to other consumption paths. New goals should connect to actual game state and rewards rather than decorative UI.
