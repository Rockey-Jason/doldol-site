# DORONUM FACTORY — v4.5.0 사양 차이 및 완료 게이트

- 점검일: 2026-12-28
- Latest reviewed integration branch head: `feat/doronium-integrated-systems-20261228` (PR validation pending).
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
| 3 월드·자원·채굴 | Conflict | `terrain-system.js`, `world3d.js`, `factory.js` | 192×160 지상 월드와 8 바이옴, 5층 지하 지질 생성 v6, 시드 기반 연결형 광맥, 광석 품질/순도 메타데이터, v5→v6 저장 데이터 병합 및 기존 채굴량 보존 | 명세의 2048m×2048m와 레거시 좌표 체계가 불일치. 무손실 월드 스케일 변환과 정식 Doronium ID 마이그레이션은 최종 단계에서 처리 필요 |
| 4 인벤토리·아이템·제작 트랜잭션 | Partial | simulation-core.js, ownership-runtime.js, custody-runtime.js, factory.js | ItemStack 예약/메타데이터 유지; 컨베이어 및 기계 출력의 한 틱 이동 묶음은 원장 실패 시 월드·창고·버퍼·재고·수익까지 스냅샷 롤백. 창고·팔레트의 기존 원자적 이동 유지 | 다른 모든 플레이어/생산/정비/포장/광산/출하 경로를 단일 owner-transaction API로 통합하고, 모든 도메인의 전역 이벤트/provenance를 교차 검증하는 작업은 남음 |
| 5 기계·생산 | Partial | production-runtime.js, failure-runtime.js, factory.js | 기계 유형을 THERMAL/PRESSURE/FLUID/LOGISTICS/REACTOR로 분류하고 고장 위험 가중치·등급별 손상 profile 적용. Process Control/Fault Diagnostics 스킬의 실제 센서·고장 패널 연결 | 모든 MachineData의 개별 고장 원인/수리 자재/잔류물/고장 시각화 및 하드웨어 실사용 밸런스 검증은 남음 |
| 6 전력·물류·유체·저장 | Partial | factory-systems.js, fluid-runtime.js, factory-overview-runtime.js, factory.js | 전력 중계 pole 허브, 펌프/탱크 압력, 파이프별 분기 처리량, 경로 압력 손실과 기계 최소 압력, 분배기의 하류 sink 탐색, 만재 벨트 루프의 동시 회전/원장 기록 구현 | 전기 포트/케이블 엣지·전송 손실·차단기, 유체 온도/오염/누수/역류·다중 유체 공존, sorter/splitter/merger 우선순위·backpressure·전체 루프 정책 및 글로벌 owner 이벤트가 모든 경로를 덮는지 증명 필요 |
| 7 연구·스킬 | Partial | factory.js, skill-runtime.js, skill-runtime.test.mjs | 5 분야·20 노드 bonus contract를 전부 노출. 마모 감소, 정비 속도, 공정 센서, 고장 분석, 원료 품질 분석, 버퍼 설치비, 연구 샘플 비용 효과 연결 | 지질 탐사·안전 경로·Lore Archive·Blueprint Technician·Flow Optimization 및 결정 격자 원본 데이터 등 일부 노드는 실질 게임 동작이 아직 부분/미연결 |
| 8 건설·공장 상호작용 | Partial | `factory.js`, `terrain-system.js`, `world3d.js` | 평탄화/기초, 배치 비용·연구/지형 조건, 적응형 컨베이어, 시설 철거 | 포트 연결 미리보기, Blueprint, 멀티타일 footprint·건설 트랜잭션/환불 중복 검증 미완 |
| 9 경제·포장·배송 | Partial | `factory.js`, `delivery-runtime.js` | 수동/자동 시장 판매, 안전/일반/급행 경로별 시간·사고 확률, 원자적 포장·출하, 저장되는 운송 ledger, 보험료 선결제와 사고 시 cargoValue 보상, 도착 정산 및 중복 claim 차단 | 다단계 배송 경로, 계약 로테이션, 시장 변동 가격과 운영 데이터 검증 미완 |
| 10 도로늄 생산 체계 | Partial | factory-systems.js, catalog.js, world3d.js, factory.js | Manifest v1로 정확히 15개 canonical ID 고정, 15종 모델/레시피/Resource parity audit, 7개 별칭 lazy migration. crystal/resonant/prismatic/void는 추측 매핑 없이 archive-only 보존 | 원본 B9 문서가 저장소에 없으므로 owner가 실제 문서와 최종 대조해야 함. 실사용 세이브 표본, 자연 광맥 획득 밸런스 및 완전한 live account migration 검증 미완 |
| 11 스토리·ORBIT·퀘스트 | Partial | `factory.js`, `index.html` | 10개 메인 퀘스트, 5개 chapter label, 보상/대사/인트로/다음 임무 표시 | 사양의 Chapter 1–8/Act I–VI와 현재 5개 chapter 모델 대응 불완전. Lore Archive, 이벤트 기반 StoryRuntime, 컷신 skip/보상 ClaimID 전면 적용 미완 |
| 12 Infinity Fusion / 엔딩 | Conflict | factory.js, fusion-runtime.js, simulation-core.js, e2e/factory-smoke.mjs | 기존 15개 변형에서 각 100개씩 per-stack 예약(총 1,500개), 각 Stack의 품질/순도 90 이상·비합성 확인, 공정 중 다른 사용 경로 잠금, 7단계 260초 진행, 성공 시 1,500개 일괄 확정 소비 후 출력 1개. 플레이어 취소·설비 유실·예약 오류 시 원료 반환, 재시작 가능, 창고 총량/사용 가능/예약량 구분 | B9의 정확한 15개 canonical ID와 기존 변형 ID가 불일치. Stage power는 canonical 0.5–5.0MW와 불일치. FailureProfile input outcome, CompletionBuffer, 저장 후 재접속 이어하기 E2E와 canonical manifest checksum은 미완 |
| 13 UI·아트·애니메이션·오디오·접근성 | Partial | `index.html`, `factory.css`, `world3d.js`, `factory.js` | Three.js 환경/기계/결정, 모바일 HUD, 모션 감소 설정, 이벤트 Tone | 40개 챕터별 음악 자산/믹싱, 전체 UI 키보드 포커스·스크린리더, 실제 고장/성공 애니메이션과 효과음 트리거 미완 |
| 14 성능·안정성·출시 | Partial | .github/workflows/doronium-factory-validation.yml, e2e/factory-smoke.mjs, scripts/blender | 데스크톱 WebGL 및 390×844 모바일 터치 에뮬레이션, 저장/물류/물리/가상 soak 테스트 유지. Blender source/5 factory machine assets/LOD0–2 생성 및 triangle-budget validator 추가 | Windows 실물 PC와 Samsung Galaxy 실기기, 실시간 장시간/열/메모리 프로파일링은 사용 가능한 기기가 없어 미검증. 브라우저 자동 테스트는 실기기 검증을 대체하지 않음 |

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
3. **월드 광물** — `makeMineDeposits(seed)`는 월드 시드 기반 5층 지질·연결형 광맥을 생성하고, 자연 Doronium ID는 생성하지 않는다. 정식 아이템 ID 충돌을 해결하기 전에는 일반 금속/희귀 광물만 배치한다.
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

## 2026-11-29 — Phase 4 산업 네트워크 구현

- **전력망:** 기존 `factory-systems.js`의 지역 네트워크, 변압기 연결, 배터리 충·방전과 우선순위 전력 배분을 유지하고 시스템 회귀 테스트로 연결·격리 동작을 재검증했다.
- **유체망:** 신규 `fluid-runtime.js`가 인접 파이프/탱크/펌프/밸브를 연결 요소로 묶고, 닫힌 밸브는 네트워크를 분리한다. 원유·물 등 한 네트워크의 유체 종류가 섞이면 fail-closed한다.
- **유체 설비:** 산업용 파이프, 500 L 탱크, 개폐 밸브, 전력 소비형 펌프를 추가했다. 펌프는 실제 지상 물/원유 노드의 자원을 차감하고, 레시피 입력이 필요한 생산 설비로 유체를 전달한다.
- **유량·버퍼:** 연결 유체망의 병목 유량은 12 L/s로 제한하고, 설비 우선순위에 따라 공급한다. 소수 L 단위 도착량은 기계별 `fluidRemainders`에 저장하며 정수 아이템 단위가 모일 때만 레시피 버퍼에 커밋한다.
- **저장·시각화:** 탱크의 종류/잔량과 기계의 유체 잔여량은 기존 건물 저장 데이터에 포함된다. 3D 월드에 파이프·탱크·밸브·펌프 전용 모델과 색상, 설비 상세 패널의 네트워크 상태/밸브 토글을 추가했다.
- **물류:** 기존 컨베이어의 한 틱 한 구간 이동, 대상 점유 확인, 도착 칸 예약과 출력 버퍼 전달을 유지하고 중복 이동/복제 회귀 테스트를 계속 실행한다.
- **남은 네트워크 범위:** 유체 압력 구배, 온도·오염·누수/파손, 방향성 밸브, 실제 분기별 엣지 유량 계산, 복수 유체 동시 수송은 아직 구현되지 않았다. 전력 케이블 포트/소유권의 완전한 도메인 그래프와 전 물류 경로의 글로벌 ownership ledger도 남아 있다. 따라서 v4.5.0 전체 게이트와 Phase 4 네트워크 사양은 **Partial**이다.

### Phase 4 검증

- Doronium Factory validation run [#2125](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264210898) — **success**: JavaScript/static checks, core Node **54/54**, geology Node **6/6**, fluid Node **9/9**, Playwright desktop WebGL + mobile-emulation WebGL regression passed.
- Playwright covered powered pump → pipes → valve → tank → refinery delivery, source depletion, fractional-litre persistence after save hydration, whole-unit recipe buffer commitment, tank save/reload and closed-valve isolation without draining the disconnected source.
- The same run verified all **75** building definitions and the current resource/catalog/research registries with no validation warnings. Browser screenshot artifact: [15310614493](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264210898#artifacts).
- Doronium Factory Systems Tests [#135](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264210852), Dori Site Quality Gate [#843](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264215113), ROCKEY deployment [#1145](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264215165), and Pages build/deployment [#3872](https://github.com/Rockey-Jason/doldol-site/actions/runs/46264214503) — **success**.
- The regression retained the existing **36,000 fixed ticks** virtual soak: **296** iron plates, ore-equivalent balance **50,000**, coal-equivalent balance **30,000**. This is accelerated simulation time, not a wall-clock hour. The 390×844 mobile profile is emulation, not a physical handset test.

## Five-stage delivery plan — Phase 5 is the final stage

1. Phase 1 — Simulation, inventory transaction and save/input foundations.
2. Phase 2 — Player controls, collision, camera and safe recovery.
3. Phase 3 — Deterministic surface/underground world and mining geology.
4. Phase 4 — Power, fluids and logistics network foundations, with the above documented remaining scope.
5. **Phase 5 — FINAL:** cross-system integration, canonical Doronium identifier/save migration, production/failure/repair and packaging/contracts, complete material ownership, progression/economy balance, performance/security audits, and final release/device verification.

No Phase 6 is planned; Phase 5 is the terminal completion and release phase.

## 2026-12-19 — Current whole-game audit update

- Current baseline commit: `36bf82c80629ee5ca7464e3c26750022c37b7ec4`.
- Full ordered work plan: `MASTER_PLAN.md`; unresolved product decisions and safe interim behavior: `PRODUCT_DECISIONS.md`.
- The current Academy is implemented and browser-tested as a separate educational layer. It does not close the overall v4.5.0 industrial game gate.
- Latest baseline CI: Doronium validation #2238, systems tests #190, quality gate #1112, ROCKEY Pages deployment #1294 and Pages build/deployment #4021 — all successful on the baseline commit.
- Reconfirm the existing states: World-scale conflict, canonical Doronium/save mapping conflict, incomplete authoritative stage handlers, incomplete global item ownership ledger, incomplete advanced power/fluid/conveyor topology, partial per-machine failure/repair profiles, partial skill effects, partial chapter/story/audio scope, and unverified physical/account/long-session release gates.
- The authoritative `도로늄 공장을 만드는 법.md` v4.5.0 source is not present in the current main tree. Exact requirement-to-code traceability remains blocked until it is committed or otherwise supplied as an authoritative source.
- No conflict is silently marked complete by a successful browser test or Pages deployment.


## Active direction override — 2026-12-23

The former survival-first pillars in the 2026-12-19 audit are superseded by the new industrial-estate direction. The active game must not reintroduce player health, hunger, thirst, eating, drinking, surface wilderness survival, terrain flattening/foundation placement, planetary relay objectives or central-core stabilization. The new implementation target is the 8×8 purchasable estate, Dori-derived industrial materials, machine/power/conveyor automation, storage, 1st/2nd/3rd-stage packaging, harbor shipping and Infinity Fusion. The existing canonical Doronium ID mismatch remains a separate data-conformance issue; the redesign does not silently claim to have solved it.
