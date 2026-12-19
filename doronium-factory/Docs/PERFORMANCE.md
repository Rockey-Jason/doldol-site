# Performance and stability targets

## Current safeguards

The game uses a 0.1-second fixed simulation step with a separate rendering loop. The adaptive device governor profiles viewport class, CPU core count, reported memory, device pixel ratio, save-data preference and available WebGL capability hints. It then monitors raw requestAnimationFrame frame intervals and render FPS, and adjusts pixel ratio, render cadence, shadow maps, camera distance and decorative animation frequency. Simulation ticks remain deterministic and are never dropped. Existing safeguards also include indexed building lookups, bounded visual cargo models, terrain chunk culling/instancing and Playwright browser scenarios.

## Targets are not measurements

- 60 FPS PC and 60/30 FPS mobile are goals, not measured release guarantees.
- The 36,000-tick virtual scenario is not a wall-clock 60-minute soak.
- Chromium mobile emulation is not a physical phone/tablet test.
- A small starter world is not representative of a large automated factory.

## Required device and workload matrix

Before release, identify actual devices by model, CPU/GPU, RAM, OS/browser and screen resolution. Test:
1. Small early-game save.
2. Medium factory with several power, conveyor and fluid networks.
3. Large factory near the building limit with full production, storage and delivery.
4. Dense mine/terrain view with resource instances and camera movement.
5. Reload of a large multi-slot save, then extended play with repeated open/close of panels and network overlays.

Capture:
- Frame-time p50/p95/p99 and sustained frame rate. The in-game governor currently uses rolling RAF p50/p95 and actual rendered FPS to make reversible tier changes.
- Main-thread long tasks, simulation tick duration and catch-up backlog.
- Heap/RSS trend, GPU memory where available, object/geometry/material counts and cleanup after scene transitions.
- Page load/first interactive time and save/load latency.
- Power/thermal throttling during a wall-clock 60-minute session.
- Mobile touch latency, orientation/safe-area layout and background/resume behavior.

## Budgets and gating

Set final numerical budgets only after the target device tiers are approved. Every optimization must be backed by a repeatable before/after profile and must not change deterministic simulation results or item/resource conservation. Do not hide slow simulation by dropping ticks. If the device cannot keep up, use an explicit, tested load-shedding or pause/recovery policy.

## Current verification boundary

The 2026-12-19 GitHub Actions baseline passed desktop and mobile-emulation Playwright tests. Physical devices, large-factory hardware profiling, memory growth and wall-clock soak remain unverified.
