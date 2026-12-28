# Known issues and release gates

This is the prioritized current issue register. Detailed evidence lives in `PROJECT_AUDIT.md` and `SPEC_GAP_MATRIX.md`; ordered execution and exit criteria live in `MASTER_PLAN.md`.

## P0 — Decisions that block risky implementation

1. **Authoritative specification not in repository.** The documents reference `도로늄 공장을 만드는 법.md` v4.5.0, but the named file is absent from the current main tree. Exact requirements and line-by-line compliance cannot be verified until the source is committed.
2. **World-size/coordinate conflict.** Current world is 192×160 tiles; the referenced target is 2048m×2048m. No verified lossless conversion exists. Preserve current world and saves.
3. **Doronium identity conflict.** Several legacy IDs are mapped; unknown IDs (including `doronium_crystal`, `doronium_resonant`, `doronium_prismatic`, `doronium_void`) are intentionally reported and preserved. Do not guess mappings or bulk-rewrite saves.
4. **Power/Fusion unit mismatch.** Confirm canonical unit conversion, energy accounting, and stage demand before changing generators or fusion balance.
5. **Campaign/reward migration.** The new main-campaign version retains the twelve legacy quest indexes and adds the first-sale gate to mission 4. Existing-save migration and reward idempotency must pass the release workflow before merge.

## P1 — Correctness and system-completion gates

1. The 18 tick labels are not 18 independent authoritative passes; several sub-operations remain combined in the machine/production handler.
2. Global ownership/provenance across player inventory, machine buffers, belts, warehouses, mine elevators, packaging and shipments is incomplete.
3. Full power NetworkID/port topology, transmission loss and deterministic graph behavior remain incomplete.
4. Conveyor sorter/splitter/merger, loop/deadlock, backpressure and large-network routing policies remain incomplete.
5. Fluid pressure, temperature, contamination, leaks/rupture, directional branch flow and multi-fluid behavior remain incomplete.
6. Per-machine failure profiles, grade-specific residue/scrap and repair-material recipes remain incomplete.
7. Some skill nodes do not yet produce their described gameplay effects.
8. Blueprint/multi-tile footprint/port compatibility and atomic cancellation/refund are incomplete.
9. Economy, contract rotation, multi-stage delivery and global balance reconciliation remain incomplete.

## P2 — Product quality and experience

1. Complete authored 3D asset coverage and visual hierarchy review.
2. Complete story/campaign presentation, lore archive, audio/music asset coverage and sound mixing.
3. Keyboard/screen-reader/focus/high-contrast/reduced-motion and localized long-text review for all screens.
4. Main-campaign progression uses the existing game save path; migration, cross-device cloud conflict behavior and reward idempotency still require exact-commit regression evidence.
5. Physical Android/iOS and low-end PC UX/performance evidence is missing.

## Release-only verification

- Physical supported-device test matrix and gamepad tests only if gamepad support is part of the release target.
- Wall-clock 60-minute soak; CI's 36,000 fixed simulation ticks are not equivalent.
- Large-factory save performance, frame-time percentiles, memory growth and thermal behavior.
- Live authenticated Supabase account isolation, cross-device conflict, offline/reconnect and RLS verification.
- Dependency/security review, malformed-save fault injection, deployment rollback rehearsal and support process.

**Do not promote an issue to resolved because a function or screen exists.** It needs requirement-linked acceptance criteria, automated regression where possible, and real-world evidence for physical/account/release-only gates.
