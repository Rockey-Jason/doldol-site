# Doronium Factory — Save Compatibility & Recovery Report

- 점검일: 2026-12-28
- 현재 게임 키: `doronium_factory_infinite_industry_local_v1`
- 계정별 로컬 키: `doronium_factory_infinite_industry_local_v1_<Supabase user id>`
- 클라우드 키: `doronium_factory_infinite_industry_v1`
- 저장 테이블: 기존 Supabase `dori_cloud_storage`
- 주의: 이 문서는 저장소 소스 계약을 기록한다. 사용자의 실계정 세이브를 직접 열어 검사한 결과를 뜻하지 않는다.

## 이전 데이터 형식

| 필드 | 기존 값 / 동작 | 호환 결정 |
|---|---|---|
| Envelope | local `game/version/savedAt/checksum/state`; 이전 버전은 envelope 내부 schemaVersion이 없을 수 있음 | 기존 envelope를 계속 읽고 새 envelope만 schemaVersion을 추가 |
| Checksum | `factory.js`의 FNV-1a 32-bit hex | `save-store.js`에서 동일 문자열/UTF-16 code unit 계산 방식 유지 |
| World | `worldVersion: 4` | 기존 `hydrateState()` 좌표/노드 migration을 변경하지 않음 |
| Runtime | `runtime.schemaVersion: 5` (없는 경우 legacy inventory로 ItemStack migration) | 기존 runtime은 보존하고 새 custody journal 기본값을 추가. runtime이 없는 기존 세이브는 기존 inventory/meta를 기반으로 migration |
| Player / Buildings | 좌표, layer, camera, buildings, flatten/foundation | 기존 값을 merge하고 새 기능 필드만 기본값으로 추가 |
| Inventory | aggregate quantity map + meta에서 ItemStack으로 migration | 기존 수량보다 새 ItemStack 총량을 줄이지 않음 |
| Research / Quest | 연구 ID, progress, questIndex, chapter, flags | ID와 순서를 바꾸지 않음 |
| Cloud | 기존 사용자 소유 `dori_cloud_storage` row | 같은 user_id/storage_key를 사용. 새 저장 envelope도 같은 행에 기록 |

## 새 저장 계약

- Save schema: 5
- gameVersion: `v5.0-final-integration`
- 저장 envelope: `game/version/schemaVersion/gameVersion/savedAt/checksum/state`
- 저장 전 Runtime, Skill ledger, bounded custody journal를 검증한다.
- 저장 순서: immutable snapshot → JSON serialize → checksum → temporary key → read-back verify → backup rotation → main key → read-back verify → temp cleanup.
- 최근 정상 스냅샷 최대 3개를 `_backup_1..3`에 보관한다.
- 메인 데이터가 손상/누락되면 timestamp가 가장 최신인 checksum-valid main/temp/backup 후보에서 복구한다.
- 새 버전이 모르는 미래 schema는 reject하고 기존 저장을 덮어쓰지 않는다.
- 계정별 키와 클라우드 저장 키는 변경하지 않는다.

## 복구 / migration 규칙

1. 기존 main save가 정상이고 최신이면 계속 사용한다.
2. main 손상 시 checksum-valid 임시 저장 또는 3개 백업 중 최신 후보를 복구한다.
3. 이전 envelope에 schemaVersion이 없어도 state.runtime schemaVersion을 사용해 유효성 판정한다.
4. 예전 runtime이 없다면 inventory와 meta에서 ItemStack을 migration한다.
5. `worldVersion < 3`의 legacy 좌표 이동 및 `worldVersion < 4`의 확장 surface 병합 로직은 유지한다.
6. skill 필드가 없는 저장은 시작 스킬 상태로 migration하되, 기존 연구 tier/chapter/mine depth/crystal biome 발견이 명백할 때만 그 milestone ClaimID를 복구한다.
7. 같은 milestone ClaimID는 중복 지급하지 않는다.
8. 클라우드 저장 실패 시 로컬 저장을 성공한 것으로 오인하지 않는다. UI에는 로컬/클라우드 상태를 별도로 표시한다.
9. Doronium alias remapping은 ItemStack/reservation, inventory/meta/stats, machine variant/filter/input/output queue 및 mine elevator buffer에 적용한다. alias와 canonical ID가 함께 있으면 quantity merge를 수행하고 elevator quality/purity는 quantity-weighted로 보존한다.
10. 이전 runtime 세이브에는 빈 custody journal을 추가한다. 이후 계측된 이동은 event ID를 이어서 저장한다. 기존 실제 사용자 데이터의 일괄 migration 실행을 의미하지 않는다.
11. 알려진 alias가 아닌 `doronium_*` ID는 canonical ID를 추측하지 않는다. 로더가 해당 ID를 진단 목록과 콘솔 경고에 기록하되, inventory/runtime/machine/elevator 저장 값은 보존한다.

## 테스트 기대값

- 유효 envelope read/write 성공
- checksum 변조 거절
- 과거 schema / runtime 없는 legacy state migration
- 미래 schema는 거절하고 main save 유지
- 3회 backup rotation 순서 보존
- main corrupt → valid backup 복구
- temporary write 실패 → 기존 main 보존
- 미해결 Doronium ID 표시 및 저장 객체 비변경
- 스킬 point / stack / failure RNG / event ID 저장 후 이어짐

실제 계정 데이터에 대해 자동 migration을 수행했다는 의미는 아니다. 테스트 데이터와 실제 사용자 세이브는 구분한다.


## Phase 5 save/runtime schema v5 verification

- New envelope schema is **5** and the game version marker is `v5.0-final-integration`.
- Runtime schema is **5**. It retains the existing deterministic failure PRNG/event state and adds a bounded custody journal with monotonic event IDs and a 512-event retained-history limit.
- The save key, per-account suffix, Supabase `dori_cloud_storage` table and storage key, and `worldVersion` are unchanged.
- Legacy Doronium identifier migration is performed within the loaded save state as described above. The alias remap now targets the code-level Doronium Manifest v1; full owner approval against the original B9 source file and real account data is still pending.
- CI proof on final code commit: [Doronium validation #46267464389](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464389) and [Phase 5 systems/persistence tests #46267464360](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464360), both successful.
- Browser screenshots are in [artifact 15312905648](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464389/artifacts/15312905648).

This report documents code compatibility logic and synthetic/test fixtures. It does not claim that an actual user's cloud/local save has been fetched, migrated or rewritten by these tests.


## 2026-12-12 — Unmapped ID diagnostic

The load-time migration reports unknown `doronium_*` identifiers remaining after the known alias migration. The four previously unresolved identifiers `doronium_crystal`, `doronium_resonant`, `doronium_prismatic`, and `doronium_void` are preserved and listed for follow-up. A fixture test proves reporting and non-mutation; the canonical mapping still requires the authoritative B9 manifest and fixtures.


## 2026-12-12 — Three independent manual save slots

- Added three selectable save slots to the web main menu. Slot 1 keeps the legacy local/account-local key and existing cloud key unchanged; slot 2 and slot 3 append `_slot_2` / `_slot_3` to their respective local and cloud key bases.
- Each slot uses the existing schema-v5 envelope, checksum, temporary write/read-back validation, and its own three recovery copies. Selecting another slot first saves the current state, then restores the selected local save and checks its matching cloud row when signed in.
- Slot inspection is read-only. A future-schema slot remains protected and cannot be silently rewritten. Empty slots are not initialized until gameplay is saved.
- Node tests cover key compatibility and safe slot listing. The browser regression test creates distinct progress in slots 1 and 2, switches between them, and checks that each restores independently.
- The feature changes the application storage-key set but does not alter the Supabase table schema or existing slot-1 key. Production cross-device use still requires live-account verification.


## 2026-12-28 — Doronium canonical manifest v1

The runtime now freezes exactly these 15 current Fusion/catalog identities:

1. doronium_normal
2. doronium_yellow
3. doronium_ultra
4. doronium_blue
5. doronium_red
6. doronium_iron
7. doronium_orange
8. doronium_slightly_rusted
9. doronium_rusted
10. doronium_translucent
11. doronium_thermal_crystal
12. doronium_cold_crystal
13. doronium_black
14. doronium_special_edition
15. doronium_limited_edition

Known safe aliases migrate to the corresponding canonical item ID: doronium_thermal → doronium_thermal_crystal; doronium_cold → doronium_cold_crystal; doronium_clear → doronium_translucent; doronium_special / specialDoronium → doronium_special_edition; doronium_limited / limitedDoronium → doronium_limited_edition.

The historical IDs doronium_crystal, doronium_resonant, doronium_prismatic and doronium_void have no approved one-to-one target. They remain intact as archive-only items, are excluded from current Fusion inputs and continue to appear in unmapped/archive diagnostics. No attempt is made to infer what they meant.

Manifest version 1 is separate from the save envelope version: the save schema remains v5. Migration runs in memory at load, is idempotent, and covers inventory/meta/stat maps, ItemStacks, reservations, physics cargo, custody events, machine buffers/queues, warehouse, pallet and shipment records. Tests exercise representative structures and verify that unknown IDs are unchanged. The automated suite does not open or rewrite the user's real cloud/local save.
