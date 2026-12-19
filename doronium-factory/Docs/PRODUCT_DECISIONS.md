# Product Decision Register — Doronium Factory

- Review date: 2026-12-19
- Owner: product owner / project maintainer
- Rule: code changes that depend on a blocked decision must preserve current live behavior and use diagnostics or isolated fixtures only.

| ID | Decision needed | Evidence in current repository | Safe interim behavior | Blocking scope |
|---|---|---|---|---|
| DEC-001 | Confirm and commit the authoritative `도로늄 공장을 만드는 법.md` v4.5.0 (or newer) source | Project documents reference it, but the file is not present in the main repository tree | Use current audit and gap matrix as provisional evidence only; do not claim line-by-line spec coverage | All exact acceptance and completeness claims |
| DEC-002 | Confirm tile size, coordinate origin, height units, mine depth units and 2048m×2048m conversion | Current world is 192×160 tiles; no verified lossless transform exists | Preserve 192×160 and current world generation/save migration | World resize, coordinates, building/resource/quest migration |
| DEC-003 | Approve full 15-item Doronium canonical manifest and migration table | Canonical IDs live in the systems/catalog code; several legacy aliases are mapped and four known unknown IDs remain deliberately preserved | Keep known aliases, report unknown IDs, never guess mappings | Natural Doronium deposits, complete catalog/recipe parity, fusion and old-save normalization |
| DEC-004 | Confirm power units, conversion, transmission loss and Infinity stage demand | Existing power helper uses documented kW-oriented values; referenced Fusion target scale differs | Preserve current game power allocation and stage values; do not bulk-convert | Power graph, fusion stages, generators, batteries and balance |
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
