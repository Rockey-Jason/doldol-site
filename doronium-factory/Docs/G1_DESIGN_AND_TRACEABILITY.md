# G1 — Audit, Product Contract, Architecture & Save Safety

- Gate: new G1 of the consolidated 3G delivery sequence (absorbs former G0–G1)
- Prepared against branch: `codex/doronium-3g-g1-clean-20270102`
- Baseline at the clean 3G G1 start: `faeedaa41d8095f04890125a9109cd0d723ccad9`
- Main baseline remains: `faeedaa41d8095f04890125a9109cd0d723ccad9`
- Contract: `g1-contract.json`
- Executable contract tests: `g1-contract.test.mjs`
- Scope: design and compatibility contract only. No live player save, account row, production database, or deployed site is modified.

## 1. Authority and conflict-resolution order

G1 establishes the following source hierarchy:

1. The user's latest explicit product decisions and the active industrial-estate direction in `MASTER_PLAN.md`.
2. Repository-local agent constraints in `AGENTS.md`, architecture boundaries in `ARCHITECTURE.md`, and approved product decisions in `PRODUCT_DECISIONS.md`.
3. Current implementation facts from `PROJECT_AUDIT.md`, `SPEC_GAP_MATRIX.md`, `SAVE_COMPATIBILITY_REPORT.md`, and executable source/tests.
4. User-facing feature descriptions in `README.md`.
5. Historical phase/release reports and older specifications, only as historical evidence where they do not conflict with the active direction.

The original `도로늄 공장을 만드는 법.md` v4.5.0 source is not present in the repository tree. Therefore exact line-by-line compliance with that absent document is not claimed. The active `MASTER_PLAN.md` (2026-12-23) supersedes the former survival-first direction. The older five-phase report is historical release history. The former G0–G11 sequence is preserved verbatim in `g1-contract.json` as `legacyGateSequence` and consolidated into three comprehensive delivery gates; see `Docs/THREE_GATE_MASTER_PLAN.md`.

When sources disagree, preserve live behavior and data, record a blocked decision, and do not guess.

## 2. Approved architecture decisions

The machine-readable decisions are in `g1-contract.json` (ADR-DF-001 through ADR-DF-008). The binding choices are:

- Keep the existing Three.js browser runtime and DOM shell. Do not replace it with Unity/Godot or a new engine.
- Keep simulation/domain state authoritative. Three.js rendering, UI, sound, and notifications are projections of committed state.
- Keep `factory.js` and `world3d.js` stable while extracting narrow modules incrementally behind characterization tests.
- Keep the fixed simulation step at 0.1 seconds. Saved deterministic RNG state remains authoritative for repeatable outcomes.
- No schema/key/table change in G1. Persistent changes require a versioned migration and proof.
- Unknown Doronium IDs, world dimensions, coordinate units, and power/Fusion unit conversions remain unresolved; preserve current values and block dependent conversions.
- A visible control is not a feature until it commits a real domain result and has success, blocked, empty, and error behavior.
- Work on the dedicated feature branch. Exact-commit test evidence is required; no feature-branch deployment or direct main change.

## 3. Requirements traceability

`g1-contract.json` is the machine-readable requirements ledger. It maps 12 product/engineering areas to:
- source-of-truth documents,
- implementation modules,
- focused tests/browser evidence,
- an honest current status (`accepted`, `partial`, or `blocked`),
- a testable acceptance statement.

A `partial` status means that code exists but the entire end-to-end acceptance contract is not yet proven. It must not be promoted merely because a file, UI panel, static grep, or isolated unit test exists.

The 12 requirement areas cover product/runtime identity; industrial estate/world; player/cargo physics; production; item identity/ownership; conveyor/logistics; power/fluids; packaging/sales/shipping; campaign/research/skills; visuals/UI/accessibility/audio; performance/reliability; and security/cloud/CI/release.

The three new gates each have measurable exit criteria in the same JSON contract. Their mapping covers every former G0–G11 gate exactly once; a gate cannot be skipped or closed on the basis of an untested implementation.

## 4. Persistent data safety contract

### Frozen current contract

| Property | G1 baseline |
|---|---|
| Save envelope schema | 5 |
| Runtime schema | 5 |
| Game version marker | `v5.0-final-integration` |
| Save slots | 3 |
| Recovery copies | 3 per slot |
| Slot 1 | Existing legacy key unchanged |
| Local base key | `doronium_factory_infinite_industry_local_v1` |
| Account-local key | Existing base key plus Supabase user-id suffix |
| Cloud table | `dori_cloud_storage` |
| Cloud base key | `doronium_factory_infinite_industry_v1` |
| Additional slot suffix | `_slot_2` / `_slot_3` |

These values are verified against `save-store.js`, the save compatibility report, and the application source where applicable. G1 does not bump either schema and does not rename keys or change the Supabase table.

### Required write transaction

1. Take an immutable state snapshot.
2. Serialize and calculate the existing FNV-1a checksum.
3. Write the temporary key and read it back.
4. Rotate the three existing backup copies only after the temporary candidate validates.
5. Write the main key and read it back.
6. Remove the temporary key only after the main copy validates.

### Fail-closed and migration rules

- Preserve legacy envelopes and current schema-v5 state.
- Never overwrite an unsupported future schema with an older build.
- Reject checksum mismatch; restore only a verified candidate.
- A failed temporary write must not replace the main save.
- A failed cloud write must not be reported as cloud success.
- Preserve worldVersion, current 192×160 coordinates, current ItemStack quantity and metadata, reservations, progression IDs, and unknown Doronium-prefixed identifiers.
- Do not use real account saves as fixtures. Synthetic fixtures must cover legacy, current, corrupt, future-schema, quota/write-failure, slot-isolation, and unknown-ID non-mutation cases.
- Any future schema change requires an explicit migration version, representative fixtures, idempotency and rollback tests, unknown-value preservation, and exact-commit evidence.

## 5. Known decisions that remain blocked

G1 does not resolve the following because the repository lacks authoritative approval or lossless migration evidence:

- DEC-001: authoritative original v4.5.0/newer requirements document is absent.
- DEC-002: current 192×160 tile world versus historical 2048m×2048m coordinate mapping.
- DEC-003: exact canonical 15-item Doronium manifest and unresolved legacy IDs.
- DEC-004: power units, transmission loss and Infinity Fusion stage demand conversion.
- DEC-005: older campaign count/reward definitions versus the active newer campaign direction; reconcile source and runtime without resetting player progress.
- DEC-006: native/platform release targets beyond the verified browser build.

The current campaign/quest wording in older product-decision and historical documents is not silently used to change live quest IDs or progress. A future G8 decision must reconcile it with the active campaign manifest.

## 6. Validation added by G1

`g1-contract.test.mjs` verifies:

- exactly three ordered gates (G1–G3), each with measurable exit criteria, plus a verbatim archive of all twelve former gates (G0–G11) and a one-to-one mapping;
- 12 unique requirement IDs, valid statuses, non-empty source/implementation/test links, and existence of every referenced file;
- eight accepted architecture decisions with rationale and consequences;
- save schema, runtime schema, slots, backup count, legacy slot-1 behavior, storage keys/table, and write-order safety against the actual implementation/docs;
- unresolved world/catalog/economy decisions remain partial/blocked rather than guessed.

The test is added to the canonical Doronium Factory validation workflow. Existing save-store tests remain unchanged and are still run separately.

## 7. G1 exit criteria and exclusions

New G1 (former G0–G1) is ready to close only when:
- the contract JSON parses and all 12 traceability areas resolve to existing source/test files;
- the architecture and product boundaries are explicit;
- the save contract matches source and compatibility documentation;
- G1 tests pass on the exact branch commit;
- the complete canonical validation and browser regression workflow passes on that same commit;
- the reviewed change is merged through the approved process, the production Pages deployment succeeds, and the live route is smoke-checked. This planning/compatibility gate must not change game runtime behavior or player data.

G1 does **not** claim that all 12 feature areas are complete, that actual player saves were inspected, that physical devices were tested, or that production was deployed. Those belong to later gates and manual acceptance.

## 8. Rollback

G1 adds a machine-readable design contract, a test, and documentation/workflow references only. It does not change the game runtime or persistent data. Rollback consists of reverting the G1 contract/test/docs/workflow commit(s); no user save migration or production database rollback is needed.


## 9. G1 closure evidence

- Status: **VALIDATED** (contract and traceability gate only).
- Exact closure commit tested: `1dbf72687e243f28e187b6e64a90534447cfb414`.
- GitHub Actions run: [53155958187](https://github.com/Rockey-Jason/doldol-site/actions/runs/53155958187).
- `validate-web-game`: completed — success.
- `browser-regression`: completed — success (WebGL, interaction, and virtual-time regression workflow).
- Machine-readable contract and this document now record the exact closure evidence.
- The exact evidence-recording commit passed both workflow jobs; G1 is closed.

This closes G1's requirements/architecture/save-safety foundation. It does not close G2–G11, certify physical-device/low-end hardware performance, or claim production deployment. All feature-area statuses remain partial where end-to-end acceptance is still outstanding.


## 10. Three-gate consolidation

The delivery model is now **G1 / G2 / G3**, not twelve sequential gates:

- **New G1** absorbs former G0–G1: repository audit, complete requirements ledger, architecture decisions, save compatibility and release-safe planning.
- **New G2** absorbs former G2–G7: simulation/determinism/item custody, player and Rapier cargo, production, logistics/storage, power/fluids, physical sales and shipping.
- **New G3** absorbs former G8–G11: campaign/research/skills, visuals/UI/accessibility/audio, full QA/security/performance and production release/deployment.

All former gate names and exit criteria remain archived in the machine-readable contract. The new G1 consolidation is separately subject to exact-commit CI/browser evidence and a production Pages deployment; the prior G1 validation record is historical evidence, not a substitute for validating this new contract revision.

The three-gate master plan is `Docs/THREE_GATE_MASTER_PLAN.md`. No live save, account data, schema, storage key, Supabase row or game runtime is modified by the consolidation itself.


## 11. Clean gate isolation

The new G1 release branch is based directly on the reviewed main baseline `faeedaa41d8095f04890125a9109cd0d723ccad9`. It contains the three-gate plan, requirement contract, audit/bug-register documentation and G1 contract tests only; it does not contain the unmerged G2 prototype implementation. The earlier G2 work remains on `codex/doronium-g2-simulation-invariants-20270102` for review and selective integration in new G2.


## 12. Final 3G G1 closure — 2027-01-02

- **New G1 status: COMPLETED.** Former G0–G1 are consolidated and preserved; no G2 runtime patch was included in the G1 release.
- Reviewed PR: [#170](https://github.com/Rockey-Jason/doldol-site/pull/170).
- Exact PR candidate tested: `5e8a01a435536eca5b85ad0a97bed22a591fda29`.
- Validation run [#53240409672](https://github.com/Rockey-Jason/doldol-site/actions/runs/53240409672): `validate-web-game` and `browser-regression` both succeeded.
- Systems tests run [#53240409692](https://github.com/Rockey-Jason/doldol-site/actions/runs/53240409692): success.
- Site quality run [#53240409623](https://github.com/Rockey-Jason/doldol-site/actions/runs/53240409623): success.
- Main merge commit: `72e62f36d9ab83aefcb24be16224d147e14ccc59`.
- GitHub Pages deployment run [#53241966456](https://github.com/Rockey-Jason/doldol-site/actions/runs/53241966456): build and deploy succeeded.
- The deployment job's **live HTTPS smoke test passed** against the deployment action's actual `page_url`: homepage, Doronium Factory HTML shell/menu/canvas, PWA manifest and published `factory.js` runtime module were all reachable and valid.
- Public routes: [Dori Site](https://rockey-jason.github.io/doldol-site/) · [Doronium Factory](https://rockey-jason.github.io/doldol-site/doronium-factory/).
- No game runtime, save schema, account data, or Supabase row was modified by this G1 closure record.

G1 is closed. New G2 is now active on `codex/doronium-3g-g2-complete-runtime-20270102`; the earlier G2 prototype remains an audit source only and is not merged wholesale.
