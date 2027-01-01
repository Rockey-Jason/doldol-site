# Doronium Factory performance and visual-quality contract

## Visual quality stays fixed after device initialization

The renderer chooses the same startup profile that it already uses for the detected device. That profile is then locked for the current session:
- Runtime FPS pressure no longer lowers pixel ratio, shadow state, render interval, animation stride/range, fog density or camera far plane.
- The current UI, scene assets, geometry detail and camera framing remain unchanged.
- The governor continues measuring frame time and can update diagnostics, but it cannot apply a lower visual tier after startup.
- WebGL antialiasing retains the existing initial device decision. This change does not force additional MSAA cost onto weaker GPUs.
- The 2D compatibility renderer likewise does not dynamically lower its pixel ratio after startup.

## CPU, GPU and allocation work reductions

- Repeated machine standard materials are interned in a shared cache; the factory lamp material that has a unique animated emissive intensity uses a distinct clone.
- Machine pipe segments use one unit cylinder geometry scaled and rotated per segment instead of allocating one cylinder vertex buffer per pipe.
- Repeated torus/ring models reuse shared geometries.
- Machine animation calculations use the active camera's view frustum. Off-screen machine groups remain in the scene and keep the same far plane; only their CPU animation updates are skipped. Bounds are built once at machine creation with a conservative expansion.
- Wild Dori animation updates use a dedicated set rather than scanning every node group.
- Sleeping, non-carried physical crates avoid redundant transforms while their physics bodies remain asleep.
- Ground-drop model reconciliation runs at a bounded simulation cadence rather than on each rendered frame.
- Material and geometry disposal paths protect shared resources from accidental disposal during scene rebuilds.

## Deterministic simulation and gameplay

The fixed simulation step, machine operations, item custody, belt logistics, save/load and production logic are not deliberately shortened to hide a slow frame. The performance governor remains available for telemetry, not runtime visual downgrades.

## Required real-hardware benchmark matrix

These are targets, not verified guarantees. Measure exact CPU/GPU/RAM, operating system, browser, screen resolution and power/thermal state:
1. Starter factory.
2. Mid-size power/conveyor/fluid networks.
3. Dense factory near its building limit with active production, storage and dispatch.
4. Full camera distance through factory grounds and mine.
5. Dense physical-cargo scene, repeated cargo interactions, and repeated build/remove cycles.
6. Large save load followed by at least 60 minutes of play to measure thermal throttling and memory growth.

Record frame-time p50/p95/p99, sustained FPS, main-thread long tasks, simulation-step cost, browser heap, GPU-process memory where available, renderer geometry/material/texture counts, save/load latency and input latency.

## Verification boundary

GitHub Actions and Playwright/SwiftShader can verify code paths and regression tests but cannot prove performance on a user's physical low-spec PC. Smooth 60 FPS on every CPU/GPU/RAM combination must not be promised until the workload matrix has been tested on those real machines.
