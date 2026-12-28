# Product Decision Register — Doronium Factory

- Review date: 2026-12-28
- Owner: product owner / project maintainer
- Rule: code changes that depend on a blocked decision must preserve current live behavior and use diagnostics or isolated fixtures only.

| ID | Decision needed | Evidence in current repository | Safe interim behavior | Blocking scope |
|---|---|---|---|---|
| DEC-001 | Confirm and commit the authoritative `도로늄 공장을 만드는 법.md` v4.5.0 (or newer) source | Project documents reference it, but the file is not present in the main repository tree | Use current audit and gap matrix as provisional evidence only; do not claim line-by-line spec coverage | All exact acceptance and completeness claims |
| DEC-002 | Confirm tile size, coordinate origin, height units, mine depth units and 2048m×2048m conversion | Current world is 192×160 tiles; no verified lossless transform exists | Preserve 192×160 and current world generation/save migration | World resize, coordinates, building/resource/quest migration |
| DEC-003 | Freeze the code-level Doronium Manifest v1 and preserve unresolved historic identities | `factory-systems.js` defines exactly 15 canonical IDs, 14 variant recipes plus the base recipe, a model/recipe catalogue audit, seven safe aliases and four archive-only IDs | Load-time, idempotent alias migration; keep the save envelope at schema v5; preserve ambiguous values byte-for-byte | Owner review against the original B9 document (not checked into this repository), natural deposit design and a real-save sample audit |
| DEC-004 | Confirm power units, cable topology, transmission loss and Infinity stage demand | Spatial power hubs now accept non-generating relay poles; network connectivity still uses range-based hub clustering and current kW allocation | Relay poles extend the existing network without adding generation; preserve Fusion demand numbers | Explicit connector ports, cable-edge capacity/loss, circuit isolation/breakers and final Fusion scale/balance |
| DEC-005 | Approve chapter/act structure, reward IDs and chapter soundtrack list | Existing game has 10 main quests and a smaller chapter label model; Academy has separate curriculum | Preserve current quest order and reward behavior | Story overhaul, Lore Archive, soundtrack/cutscene completion |
| DEC-006 | Confirm supported release targets | Current CI and Pages prove browser web only | Keep Windows/mobile browser as web targets; describe native platform builds as separate/unverified | Native/Steam/Deck/Android/iOS release and support claims |

## Decision acceptance package

Each decision is closed only with:
1. An authoritative source or written product-owner approval.
2. A machine-readable data/units/ID contract where applicable.
3. At least one representative legacy/current fixture.
4. A migration/rollback strategy where persistent state is affected.
5. Unit and browser regression coverage.
6. Updated `SPEC_GAP_MATRIX.md`, `PROJECT_AUDIT.md`, and release notes.

No existing user save should be used as a destructive test fixture. Unknown legacy values must be preserved until the migration is explicitly approved and tested.
