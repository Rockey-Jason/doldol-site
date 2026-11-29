# DORONUM FACTORY — v4.5.0 사양 차이 및 완료 게이트

- 점검일: 2026-11-29
- 기준: 저장소의 `도로늄 공장을 만드는 법.md` v4.5.0
- 대상: 기존 GitHub Pages / Three.js 브라우저 게임
- 적용 결정: 기존 웹 게임 유지(A안). Unity 전용 구현물은 웹 런타임 모듈, Canvas/DOM UI, Playwright 검증으로 대응한다.
- 상태 의미: **Implemented** = 해당 Gate 증거까지 통과, **Partial** = 일부 구현/연결 또는 테스트 미완료, **Missing** = 주요 기능 없음, **Conflict** = 정식 수치·데이터와 현재 구현이 상충, **Not Verifiable** = 실행 환경/실물 기기 등으로 확인할 수 없음.
- 중요: 함수·화면이 존재하는 것만으로 Gate 통과로 간주하지 않는다. 이 표의 상태는 전체 구현 완결 여부 기준이다.

## Phase별 현황

| Phase | 상태 | 저장소 근거 | 현재 동작 | 남은 Gate / 주의 |
|---|---|---|---|---|
| 0 프로젝트 감사 | Partial | `Docs/PROJECT_AUDIT.md`, 본 문서, `SAVE_COMPATIBILITY_REPORT.md` | 기존 파일·저장 키·월드·CI를 조사했고 Unity/웹 차이를 기록 | 실제 Android/iOS 기기, 장시간 실제 실행, 전체 사용자 세이브 표본은 확인하지 못함 |
| 1 Core Runtime / 데이터 | Partial | `simulation-core.js`, `game-data-validation.js`, `failure-runtime.js` | 0.1초 고정 간격, 18개 Stage trace, stack ID/예약/검증, 전체 활성 예약 원장의 stack별 합계 검증 및 초과 차감 fail-closed, 연구 그래프 검증, 저장 가능한 RNG/실패 이벤트 구조 | 모든 Stage의 별도 권위 처리기, 도메인 이벤트/RewardClaimID 전역 적용, Stack 소유권·provenance 완전 구현 미완 |
| 2 플레이어·카메라·입력 | Partial | `factory.js`, `world3d.js`, `e2e/factory-smoke.mjs` | 1·3인칭/전략 시점, 실제 W/Space 이동·점프, blur/hidden/전환 입력 초기화, ≤0.2타일 충돌 substep, 저장 위치/광산 귀환/리스폰 안전 칸 복구, 장애물 감지 후 3인칭 카메라 자동 후퇴·부드러운 복귀, 경계 제한. CI #2082 Playwright 데스크톱/모바일 에뮬레이션 통과 | 실제 Android/iOS·게임패드, 저사양 실기기, 장시간 실제 실행과 더 넓은 카메라/충돌 edge-case 검증 미완 |
| 3 월드·자원·채굴 | Conflict | `terrain-system.js`, `world3d.js`, `factory.js` | 192×160 표면 월드와 8 바이옴 유지, 기존 5층 터널 통로 안에 시드 기반 연결 광맥 생성, 층별 지질·광물 분포·암석/조명 색상, 광석 품질/순도 메타데이터, v5→v6 저장 데이터 병합 및 기존 채굴량 보존, 생성 광맥 Node/Playwright 검증 | 명세의 2048m×2048m와 기존 타일 좌표 체계가 여전히 불일치해 월드 스케일 변환 정책 필요. 정식 ID 마이그레이션 전까지 자연 도로늄 광맥은 생성하지 않음. 실제 단말/장시간 성능 검증 미완 |
| 4 인벤토리·아이템·제작 트랜잭션 | Partial | simulation-core.js, factory.js, fusion-runtime.js | ItemStack 단위 수량/품질/순도/synthetic, split/merge, 5000 상한, per-stack reservation, 전체 활성 예약 원장의 stack별 aggregate 검증, 잘못된 예약 상태에서 fail-closed 원자적 차감. 퓨전 예약 재료는 판매·제작·생존·수확·건설·연료 사용에서 잠기며, 수동 기계 투입은 실제 소비된 스택의 품질/순도/synthetic 메타데이터를 보존 | owner-domain, NeverSplit/NeverMerge 정책, 컨베이어/창고/배송의 모든 소유권 이전 원자성, 메타데이터 추적의 모든 자동 물류 경로 적용 미완 |
| 5 기계·생산 | Partial | `production-runtime.js`, `factory.js`, `failure-runtime.js` | 전력 gate, ramp 온도/압력, 안전범위, wear, completion buffer 1개, 결정론적 hazard 계산기 | 실제 MachineData 기반 FailureProfile·등급별 결과가 미등록이므로 게임 내 고장 롤/자원 손실/잔류물 적용은 비활성. 정비 레시피/재개 경계 미완 |
| 6 전력·물류·유체·저장 | Partial | `factory.js`, `simulation-core.js` | 단순 전력 총량, 벨트 인접 이동, 창고·시장·기계 출력 전달, 로컬 저장 백업 | NetworkID·배터리/변압기 그래프, Sorter/Splitter/Merger/루프 교착, 별도 Fluid graph·탱크·밸브·예약·오염 미구현 |
| 7 연구·스킬 | Partial | `factory.js`, `skill-runtime.js`, `skill-runtime.test.mjs` | 18 연구 노드와 선행 DAG, 5 분야·20 스킬 노드, 고유 마일스톤 ClaimID, 총 15포인트 상한, 선행 조건·중복 구매 검증 | 스킬의 모든 효과가 실제 서브시스템에 연결된 것은 아님. 현재 스캐너 거리·채굴 속도·창고/버퍼 자금비 일부만 적용. 나머지 효과는 해당 시스템 구현 후 연결 필요 |
| 8 건설·공장 상호작용 | Partial | `factory.js`, `terrain-system.js`, `world3d.js` | 평탄화/기초, 배치 비용·연구/지형 조건, 적응형 컨베이어, 시설 철거 | 포트 연결 미리보기, Blueprint, 멀티타일 footprint·건설 트랜잭션/환불 중복 검증 미완 |
| 9 경제·포장·배송 | Partial | `factory.js` | 수동/자동 시장 판매, 생산 통계, 미션 자금 보상 | 계약/포장 단계, 배송 상태, Stack 제출 중복 차단, route risk, 운송 보험·배송 ledger 미구현 |
| 10 도로늄 생산 체계 | Conflict | `factory.js`, `world3d.js`, `game-data-validation.js` | 기존 게임의 15개 변형 ID·모델·레시피, 품질/순도/synthetic 메타데이터 및 일부 synthetic 입력 차단 | 현재 ID 집합(`doronium_normal/blue/red/iron/orange/thermal/cold/black/clear/special/limited/crystal/resonant/prismatic/void`)이 B9의 정식 ID 집합(`ITEM_DORONUM_NORMAL/YELLOW/ULTRA/BLUE/RED/IRON/ORANGE/SLIGHTLY_RUSTED/RUSTED/TRANSLUCENT/THERMAL_CRYSTAL/COLD_CRYSTAL/BLACK/SPECIAL_EDITION/LIMITED_EDITION`)과 일치하지 않음. 외형/alias로 대체하지 말고 버전 migration + canonical model/recipe/metadata + 획득 경로를 먼저 완료해야 함. 자연 도로늄 광맥은 생성하지 않음 |
| 11 스토리·ORBIT·퀘스트 | Partial | `factory.js`, `index.html` | 10개 메인 퀘스트, 5개 chapter label, 보상/대사/인트로/다음 임무 표시 | 사양의 Chapter 1–8/Act I–VI와 현재 5개 chapter 모델 대응 불완전. Lore Archive, 이벤트 기반 StoryRuntime, 컷신 skip/보상 ClaimID 전면 적용 미완 |
| 12 Infinity Fusion / 엔딩 | Conflict | factory.js, fusion-runtime.js, simulation-core.js, e2e/factory-smoke.mjs | 기존 15개 변형에서 각 100개씩 per-stack 예약(총 1,500개), 각 Stack의 품질/순도 90 이상·비합성 확인, 공정 중 다른 사용 경로 잠금, 7단계 260초 진행, 성공 시 1,500개 일괄 확정 소비 후 출력 1개. 플레이어 취소·설비 유실·예약 오류 시 원료 반환, 재시작 가능, 창고 총량/사용 가능/예약량 구분 | B9의 정확한 15개 canonical ID와 기존 변형 ID가 불일치. Stage power는 canonical 0.5–5.0MW와 불일치. FailureProfile input outcome, CompletionBuffer, 저장 후 재접속 이어하기 E2E와 canonical manifest checksum은 미완 |
| 13 UI·아트·애니메이션·오디오·접근성 | Partial | `index.html`, `factory.css`, `world3d.js`, `factory.js` | Three.js 환경/기계/결정, 모바일 HUD, 모션 감소 설정, 이벤트 Tone | 40개 챕터별 음악 자산/믹싱, 전체 UI 키보드 포커스·스크린리더, 실제 고장/성공 애니메이션과 효과음 트리거 미완 |
| 14 성능·안정성·출시 | Partial | .github/workflows/doronium-factory-validation.yml, e2e/factory-smoke.mjs | CI run #2082: 정적/런타임 검사 및 Playwright 데스크톱·모바일 에뮬레이션 WebGL 통과. 실제 키보드 이동/점프, blur 입력 초기화, save/reload, 3인칭 카메라 자원 장애물 후퇴, 막힌 spawn 복구, 대각선 충돌 회피, 월드 경계 제한, 가상 36,000-tick soak와 생산 ledger 보존 성공 | 가상 soak는 벽시계 60분 soak가 아님. 실제 Android/iOS·게임패드·저사양 PC·장시간 메모리 누수 테스트 미완 |

## 2026-11-29 Phase 1 verification update

- Doronium Factory validation run [#2078](https://github.com/Rockey-Jason/doldol-site/actions/runs/46255778958) passed both jobs: static/runtime contract checks and **54/54 Node tests**, plus the complete Playwright browser regression.
- `commitItemReservations()` validates the complete active reservation ledger and aggregates allocations per physical ItemStack before inventory mutation. Overlapping/corrupt reservation allocations fail closed without partial deduction.
- Browser input cleanup releases held movement/jump/mining state on window blur and hidden-tab transitions. Real W and Space key events verify movement, jump takeoff/landing and blur cleanup.
- A Playwright local-save → reload → restore test verifies money, player coordinates, health, inventory and runtime invariants.
- Desktop WebGL and mobile-emulation WebGL passed. The virtual soak ran 36,000 fixed ticks, produced 296 iron plates and preserved equivalent ore/coal balances at 50,000/30,000.
- The browser test uploaded desktop and mobile-emulation screenshots as artifact [15308355819](https://github.com/Rockey-Jason/doldol-site/actions/runs/46255778958#artifacts).
- Site quality gate, ROCKEY Pages pipeline and GitHub Pages build/deployment also passed after updating the cache-version assertion to the current `factory.js?v=68`.
- These are CI/browser-emulation results, not physical-device results or a wall-clock 60-minute soak. Authenticated external Supabase sync was not exercised. Phase 1 and the overall v4.5.0 gate remain **Partial** until remaining authoritative tick, ownership/provenance and related requirements are implemented.

## 2026-11-29 Phase 2 verification update

- Doronium Factory validation run [#2082](https://github.com/Rockey-Jason/doldol-site/actions/runs/46258567652) passed both static/runtime checks and the full Playwright browser regression.
- Third-person camera checks terrain/machine/mine geometry and nearby resource occupancy along its follow path. It pulls inward immediately when a resource obstructs the path and smoothly returns to its configured distance after clearance.
- Player save restoration, mine exit and respawn repair blocked surface positions to the nearest free walkable cell. View/mine transitions clear held movement and mining inputs.
- Frame movement is split into ≤0.2-tile collision substeps to avoid skipping occupied cells during long frame deltas. Diagonal collision and west-world boundary regressions passed.
- Desktop WebGL and mobile-emulation WebGL passed. The 390×844 touch test is still emulation, not a physical device.
- The existing virtual soak ran 36,000 fixed ticks, produced 296 iron plates and preserved equivalent ore/coal ledgers at 50,000/30,000. This is accelerated simulation time, not a wall-clock one-hour test.
- Screenshot artifact: [15308474583](https://github.com/Rockey-Jason/doldol-site/actions/runs/46258567652#artifacts).
- Systems tests run #99, Site Quality Gate #800, ROCKEY Deploy #1105 and Pages build/deploy #3832 also succeeded.
- Physical device/gamepad tests and broad edge-case testing remain open; Phase 2 and the overall v4.5.0 gate remain **Partial**.

## 중요 사양 충돌과 안전 결정

1. **엔진** — 사용자가 웹게임 유지(A안)를 선택했다. Unity 프로젝트/씬/프리팹/빌드는 이번 구현 대상이 아니다. 해당 Gate는 브라우저 동등물로만 평가한다.
2. **월드 크기** — 기존 월드 192×160 타일을 유지한다. 2048m×2048m로 무작정 바꾸면 기존 좌표, 건물, 지형, 세이브 호환성을 깨므로 버전이 있는 좌표 migration과 검증 없이 변경하지 않는다.
3. **월드 광물** — 현재 `makeMineDeposits()` 정적 목록은 stone/copper/iron/coal/quartz/gold/diamond 계열이며 도로늄 Deposit ID는 없다. README에 남아 있던 “4·5층 자연 도로늄” 표현은 코드와 맞지 않아 정정한다.
4. **Canonical Doronum IDs** — 현재 기존 게임의 15개 변형 ID는 명세 B9의 15개 정식 ITEM_DORONUM ID와 다르다. 외형·표시 이름·alias로 Infinity 입력을 승인하지 않는다. ID migration과 정식 Recipe/Presentation/Physical profile 정합 전까지 Phase 10/12는 Conflict다.
5. **Failure** — 위험 수식·RNG·event journal은 기반 코드다. 사양에서 요구한 실제 기계별 등급 분포 및 결과 데이터가 정의/검증되기 전까지 게임에서 무작위로 자원 손실을 일으키지 않는다.
6. **Infinity 전력** — 사양 수치와 현재 전력 경제가 다르다. 단위와 발전기 용량을 일괄 수정하면 게임 전력 경제가 망가질 수 있으므로 Conflict로 표시하고 임의 변환하지 않는다.
7. **보상** — 스킬 포인트는 시작 1 + 연구 Tier 1–7 각 1 + 기존 chapter 1–4 각 1 + 고유 탐험 마일스톤 3으로 합계 15를 상한으로 한다. 반복 생산/채굴은 포인트를 지급하지 않는다.

## CI에서 요구할 최소 Gate

- 18 canonical tick trace와 0.1초 고정 간격
- Stack split/merge/reservation/atomic rollback 및 runtime validation
- 게임 데이터 참조/연구 DAG 검증
- 기계 전력/환경/wear/completion buffer 테스트
- failure hazard/RNG/이벤트 journal 테스트(실제 프로필 연결 여부 별도)
- 20 skill node DAG, milestone idempotency, point cap, prerequisites
- 저장 envelope checksum, future schema reject, 3개 백업 회전, 손상 복구, legacy save decode
- Playwright: WebGL, 15개 결정, 모바일 입력, 스킬 UI 확인, 생존 버튼, 채굴/건설, 가상 1시간 회귀
- 배포는 Pages workflow의 성공 결과를 별도로 확인한다.

**완료 선언 기준:** 위 Phase 중 Partial/Conflict/Missing이 하나라도 남아 있으면 전체 v4.5.0 완성이라고 보고하지 않는다. 각 Gate를 통과한 구체 기능만 Implemented로 승격한다.

## 2026-11-29 Phase 3 — Seeded geology and mine-resource generation

- terrain-system.js: Added world generation version 6 and five distinct geological strata. Each depth produces deterministic, connected 2–4-cell mineral veins from the world seed, only on existing walkable tunnel cells.
- Existing hand-placed deposits, including the starter stone vein, retain their original coordinates, quantities and depths. Generated nodes carry vein identity, size, seed, quality and purity.
- world3d.js: Mine wall, floor and lighting palettes now vary by stratum; each newly generated ore type has its own mineral tint. The mining HUD names the active stratum.
- factory.js: The world seed drives mine generation. The v5→v6 migration merges missing generated nodes while preserving saved amounts (including zero/depleted amounts) on existing deposits. Extracted quality/purity are copied into ItemStack metadata.
- Added terrain-system.test.mjs for seed determinism, seed variation, reachable tunnel placement, ore profiles, connected clusters, five-layer coverage and unchanged starter deposit. Playwright now checks generated mineral extraction and legacy-save migration.
- World size remains 192×160; no destructive coordinate conversion was attempted. Natural Doronium veins remain disabled until the canonical Doronum ID migration is resolved.
- The fifth phase is the final release/integration phase. Phase 4 is reserved for industrial networks (power topology, fluids and complete logistics); Phase 5 combines the full game systems, data migrations, balance, performance/security review and release verification.
- Doronium Factory validation [#2099](https://github.com/Rockey-Jason/doldol-site/actions/runs/46260325196) — **success**; static/runtime checks and desktop/mobile-emulation Playwright regression passed.
- New geology unit tests: **6/6 passed**; existing core runtime suite: **54/54 passed**. Doronium Factory Systems Tests [#112](https://github.com/Rockey-Jason/doldol-site/actions/runs/46260325209) and Dori Site Quality Gate [#816](https://github.com/Rockey-Jason/doldol-site/actions/runs/46260325186) — **success**.
- Browser audit generated **72 veins** across levels **16 / 11 / 16 / 15 / 14**. The existing accelerated 36,000-tick test produced 296 iron plates with its resource-ledger balances preserved; this is simulated time, not a real-time 60-minute device test.
- Desktop WebGL and 390×844 mobile-emulation WebGL/touch controls passed. This is browser emulation, not physical Android/iOS testing. Screenshot artifact: [15309643346](https://github.com/Rockey-Jason/doldol-site/actions/runs/46260325196#artifacts).
## Five-stage delivery roadmap (Phase 5 is the final stage)

1. **Phase 1 — Simulation and save foundations:** fixed-step runtime, inventory reservation integrity, durable save/reload and safe input lifecycle.
2. **Phase 2 — Player and camera:** movement, collision, camera modes, safe restore/respawn and input cleanup.
3. **Phase 3 — World and mining:** seeded geology, connected mineral veins, five underground strata, quality/purity-aware extraction and backwards-compatible deposit migration.
4. **Phase 4 — Industrial networks:** complete power topology, fluid transport/storage/valves, and end-to-end conveyor/logistics ownership and flow.
5. **Phase 5 — FINAL integration and release:** canonical Doronium ID migration, production/failure/repair/packaging/contract integration, economy and progression balance, save/security/performance audits, device/browser regression and release sign-off.

No Phase 6 is planned: Phase 5 is the terminal completion and release stage.