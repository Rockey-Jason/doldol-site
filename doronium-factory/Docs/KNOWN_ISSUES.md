# Known issues and release gates

- The deployed world is 192×160 tiles; the target's 2048 m coordinate world has no verified lossless conversion.
- Existing resource IDs do not match the canonical B9 Doronium ID set. Load diagnostics now report unknown Doronium-prefixed IDs and preserve them without guessed renames; do not migrate them without a complete mapping and save fixture tests.
- The 18 tick labels include trace-only/no-op stages; they are not 18 independent authoritative systems.
- Global ownership/provenance across every storage, conveyor, elevator, and shipment path is incomplete.
- Fluid pressure, temperature, contamination, leaks, branch routing, and complex multi-fluid logistics are incomplete.
- Some skill nodes have no connected gameplay effect; failure profiles and shipping/economy are incomplete.
- Physical mobile tests, account-backed cloud sync, 60-minute wall-clock soak, and large-factory hardware performance are not verified.
- The browser game is not a Windows/Steam/Deck/Android/iOS release build.

Severity and evidence are expanded in `PROJECT_AUDIT.md`, `SPEC_GAP_MATRIX.md`, and `SAVE_COMPATIBILITY_REPORT.md`.
