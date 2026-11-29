# DORONUM FACTORY — v4.5.0 사양 차이 및 완료 게이트

- 점검일: 2026-11-16
- 기준: 저장소의 `도로늄 공장을 만드는 법.md` v4.5.0
- 대상: 기존 GitHub Pages / Three.js 브라우저 게임
- 적용 결정: 기존 웹 게임 유지(A안). Unity 전용 구현물은 웹 런타임 모듈, Canvas/DOM UI, Playwright 검증으로 대응한다.
- 상태 의미: **Implemented** = 해당 Gate 증거까지 통과, **Partial** = 일부 구현/연결 또는 테스트 미완료, **Missing** = 주요 기능 없음, **Conflict** = 정식 수치·데이터와 현재 구현이 상충, **Not Verifiable** = 실행 환경/실물 기기 등으로 확인할 수 없음.
- 중요: 함수·화면이 존재하는 것만으로 Gate 통과로 간주하지 않는다. 이 표의 상태는 전체 구현 완결 여부 기준이다.

## Phase별 현황

| Phase | 상태 | 저장소 근거 | 현재 동작 | 남은 Gate / 주의 |
|---|---|---|---|---|
| 0 프로젝트 감사 | Partial | `Docs/PROJECT_AUDIT.md`, 본 문서, `SAVE_COMPATIBILITY_REPORT.md` | 기존 파일·저장 키·월드·CI를 조사했고 Unity/웹 차이를 기록 | 실제 Android/iOS 기기, 장시간 실제 실행, 전체 사용자 세이브 표본은 확인하지 못함 |
| 1 Core Runtime / 데이터 | Partial | `simulation-core.js`, `game-data-validation.js`, `failure-runtime.js` | 0.1초 상수, 18개 Stage trace, stack ID/예약/검증, 연구 그래프 검증, 저장 가능한 RNG/실패 이벤트 구조 | 모든 Stage의 별도 권위 처리기, 도메인 이벤트/RewardClaimID 전역 적용, Stack 소유권·provenance 완전 구현 미완 |
| 2 플레이어·카메라·입력 | Partial | `factory.js`, `world3d.js`, `e2e/factory-smoke.mjs` | 1·3인칭/전략 시점, 프레임 기반 이동, 키보드/터치 HUD, 생존·채집 상호작용 | 실제 장치 입력/카메라 충돌·안전 복구 지점·게임패드 전체 검증 미완 |
| 3 월드·자원·채굴 | Partial / Conflict | `terrain-system.js`, `mine-system.js`, `world3d.js`, `factory.js` | 표면 192×160 타일 월드, 8 바이옴. 지하 5개 광산 인스턴스 × 5층, 광산별 Seed·터널·분기·광맥·매장량, 활성 광산 충돌/채굴, 광산별 채굴 통계 및 엘리베이터 재고 분리, 기존 mineDeposits 세이브 이전을 구현하고 CI 브라우저 회귀 검증 | 사양의 2048m×2048m 표면 월드와 현재 범위/좌표 체계는 여전히 다름. 광산은 기존 40×24·5층 유한 레이아웃이며 동적 무한 확장은 아님. 실제 기기에서 장시간 광산 탐험·저장 복원 검증 필요 |
| 4 인벤토리·아이템·제작 트랜잭션 | Partial | simulation-core.js, factory.js, fusion-runtime.js | ItemStack 단위 수량/품질/순도/synthetic, split/merge, 5000 상한, per-stack reservation, 수량/할당 정합성 검증, 원자적 배치 소비. 퓨전 예약 재료는 판매·제작·생존·수확·건설·연료 사용에서 잠기며, 수동 기계 투입은 실제 소비된 스택의 품질/순도/synthetic 메타데이터를 보존 | owner-domain, NeverSplit/NeverMerge 정책, 컨베이어/창고/배송의 모든 소유권 이전 원자성, 메타데이터 추적의 모든 자동 물류 경로 적용 미완 |
| 5 기계·생산 | Partial | `production-runtime.js`, `factory.js`, `failure-runtime.js` | 전력 gate, ramp 온도/압력, 안전범위, wear, completion buffer 1개, 결정론적 hazard 계산기 | 실제 MachineData 기반 FailureProfile·등급별 결과가 미등록이므로 게임 내 고장 롤/자원 손실/잔류물 적용은 비활성. 정비 레시피/재개 경계 미완 |
| 6 전력·물류·유체·저장 | Partial | `factory.js`, `fluid-runtime.js`, `logistics-runtime.js`, `simulation-core.js` | Phase 1 유체 그래프와 7종 유체/10종 유체 설비를 보존하며 보일러·응축기 출력 버퍼도 같은 네트워크에 연결. Phase 3: 품목·분류·품질·순도 분류 규칙, 24패킷/5,000유닛 FIFO 합류기, 빈 출구를 피하는 라운드로빈 분배기, 계약 제품·수량·운송 시간·도착 후 정산을 갖는 출하 센터 FIFO, 초과 패킷 분할·잔량 보존, 컨베이어 전용 생산 입력과 저장 전 검증. CI #46233071157 통과, Node 85/85 | 유체는 grid/path-distance 기반 결정론적 게임 모델. Phase 4는 수원 오염도·오염 질량·유한 필터 매체·파이프 유량 한도를 구현. Fluid Phase 5는 물→증기 보일러, 증기→물 응축기(95% 등가 회수), 유한 버퍼, 목표 온도, 질량 보존, 입력/출력 저장 검증과 브라우저 시나리오를 추가. 실제 CFD, 열역학적 증기 팽창·압축성, 다단 화학 반응망은 미완. 실제 트럭·철도 차량·도로/철도 경로탐색·복수 허브 계약과 외부 시장 동적 수요는 미완. 기존 전력망 전체 NetworkID 배터리/변압기 topology도 미완 |
| 7 연구·스킬 | Partial | `factory.js`, `skill-runtime.js`, `skill-runtime.test.mjs` | 18 연구 노드와 선행 DAG, 5 분야·20 스킬 노드, 고유 마일스톤 ClaimID, 총 15포인트 상한, 선행 조건·중복 구매 검증 | 스킬의 모든 효과가 실제 서브시스템에 연결된 것은 아님. 현재 스캐너 거리·채굴 속도·창고/버퍼 자금비 일부만 적용. 나머지 효과는 해당 시스템 구현 후 연결 필요 |
| 8 건설·공장 상호작용 | Partial | `factory.js`, `terrain-system.js`, `world3d.js` | 평탄화/기초, 배치 비용·연구/지형 조건, 적응형 컨베이어, 시설 철거 | 포트 연결 미리보기, Blueprint, 멀티타일 footprint·건설 트랜잭션/환불 중복 검증 미완 |
| 9 경제·포장·배송 | Partial | `factory.js`, `logistics-runtime.js` | 기존 시장 판매·생산 통계에 더해 제품별 출하 계약, 배치 단위 FIFO 적재, 운송 중 대기 물량, 품질·순도·합성 출처 기반 도착 정산을 구현하고 CI 검증 | 외부 시장 동적 수요·가격, 실물 트럭/철도 경로, 보험·route risk, 다중 허브·장거리 운송 ledger는 미완 |
| 10 도로늄 생산 체계 | Conflict | `factory.js`, `world3d.js`, `game-data-validation.js` | 기존 게임의 15개 변형 ID·모델·레시피, 품질/순도/synthetic 메타데이터 및 일부 synthetic 입력 차단 | 현재 ID 집합(`doronium_normal/blue/red/iron/orange/thermal/cold/black/clear/special/limited/crystal/resonant/prismatic/void`)이 B9의 정식 ID 집합(`ITEM_DORONUM_NORMAL/YELLOW/ULTRA/BLUE/RED/IRON/ORANGE/SLIGHTLY_RUSTED/RUSTED/TRANSLUCENT/THERMAL_CRYSTAL/COLD_CRYSTAL/BLACK/SPECIAL_EDITION/LIMITED_EDITION`)과 일치하지 않음. 외형/alias로 대체하지 말고 버전 migration + canonical model/recipe/metadata + 획득 경로를 먼저 완료해야 함. 자연 도로늄 광맥은 생성하지 않음 |
| 11 스토리·ORBIT·퀘스트 | Partial | `factory.js`, `index.html` | 10개 메인 퀘스트, 5개 chapter label, 보상/대사/인트로/다음 임무 표시 | 사양의 Chapter 1–8/Act I–VI와 현재 5개 chapter 모델 대응 불완전. Lore Archive, 이벤트 기반 StoryRuntime, 컷신 skip/보상 ClaimID 전면 적용 미완 |
| 12 Infinity Fusion / 엔딩 | Conflict | factory.js, fusion-runtime.js, simulation-core.js, e2e/factory-smoke.mjs | 기존 15개 변형에서 각 100개씩 per-stack 예약(총 1,500개), 각 Stack의 품질/순도 90 이상·비합성 확인, 공정 중 다른 사용 경로 잠금, 7단계 260초 진행, 성공 시 1,500개 일괄 확정 소비 후 출력 1개. 플레이어 취소·설비 유실·예약 오류 시 원료 반환, 재시작 가능, 창고 총량/사용 가능/예약량 구분 | B9의 정확한 15개 canonical ID와 기존 변형 ID가 불일치. Stage power는 canonical 0.5–5.0MW와 불일치. FailureProfile input outcome, CompletionBuffer, 저장 후 재접속 이어하기 E2E와 canonical manifest checksum은 미완 |
| 13 UI·아트·애니메이션·오디오·접근성 | Partial | `index.html`, `factory.css`, `world3d.js`, `factory.js` | Three.js 환경/기계/결정, 모바일 HUD, 모션 감소 설정, 이벤트 Tone | 40개 챕터별 음악 자산/믹싱, 전체 UI 키보드 포커스·스크린리더, 실제 고장/성공 애니메이션과 효과음 트리거 미완 |
| 14 성능·안정성·출시 | Partial | .github/workflows/doronium-factory-validation.yml, e2e/factory-smoke.mjs | 2026-11-29 run [#46233071157](https://github.com/Rockey-Jason/doldol-site/actions/runs/46233071157) 성공. Node 테스트 85/85, JS syntax checks, Playwright 데스크톱·모바일 에뮬레이션 WebGL, 5개 독립 광산·legacy migration·광산별 엘리베이터, 7종 유체망, 고급 물류 FIFO/분류/분배/출하 계약/컨베이어 전용 모드, 가상 36,000 fixed-tick 생산 원장 스트레스 검증 | 가상 고정 틱은 벽시계 기준 60분 soak가 아님. 모바일은 브라우저 390×844 에뮬레이션이며 실제 Android/iOS·저사양 실기기·발열/메모리 장시간 검증은 미완 |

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


## 2026-11-29 — PROJECT INFINITY Phase 1–2 gate update

| Gate | 상태 | 통과 근거 | 남은 범위 |
|---|---|---|---|
| Phase 1 — Fluid network baseline | **Implemented (baseline)** | `fluid-runtime.js` + `fluid-runtime.test.mjs`; 7 fluid types; separate graph; finite source stock/tank; pump power gate; pressure/flow; valve; pipe wear/leak; thermal/filter primitives; consumer priority and machine-production coupling; fluid management UI; save-time validation. Run #46230882057 succeeded. | True CFD, thermodynamic steam expansion/compressibility, multi-stage chemical conversion and broad process recipe integration remain Partial. Filter media/source contamination are Phase 4 baselines; boiler/condenser fixed-step conversion is Fluid Phase 5. |
| Phase 2 — Independent mine registry | **Implemented (baseline)** | `mine-system.js` + `mine-system.test.mjs`; 5 deterministic mine instances, 5 levels each, independent tunnel/deposit seeds, mine-specific stats and elevator buffers, player entry/exit/level and renderer state, legacy save migration to worldVersion 6. Run #46230882057 browser regression succeeded. | Physical-device long-session validation, expanded underground layout beyond existing 40×24 and 5 layers, mine rail/industrial logistics integration remain Partial. |

**Latest verified branch commit:** `495c2e9ea94bdfae471e287e8793f22947e8fe3d`.
**Latest Actions evidence:** [Doronium Factory validation #46230882057](https://github.com/Rockey-Jason/doldol-site/actions/runs/46230882057) — `validate-web-game` and `browser-regression` both succeeded; Node 73/73.
**Release boundary:** this work is on `project-infinity/phase1-fluid-networks-20261129`; it has not been merged to `main` or deployed to Pages. The existing deployed version remains the main-branch build until merge/deployment.


## 2026-11-29 — PROJECT INFINITY Phase 3 gate update

| Gate | 상태 | 통과 근거 | 남은 범위 |
|---|---|---|---|
| Phase 3 — Advanced factory logistics | **Implemented (baseline)** | `logistics-runtime.js` + tests; configurable item/category/quality/purity sorter; bounded FIFO merger (24 packets / 5,000 units); dynamically available round-robin distributor; product/batch freight contracts with FIFO backlog during transit, precise batch splitting and remainder preservation; arrival-only payout with stack provenance; warehouse or belt-only machine inputs; 80% power/automation pause gate; teardown cargo return and save-time logistics validation. Browser E2E and Node 85/85 passed in run [#46233071157](https://github.com/Rockey-Jason/doldol-site/actions/runs/46233071157). | Physical freight vehicles/trucks/trains, road/rail pathfinding, multiple freight hubs, external dynamic market, full network-wide material ownership ledger and real-hardware logistics throughput soak remain Partial. |

**Latest verified commit:** `634f08bbd0ffb6b356ef7799184dc207225ab77e`.
**Latest Actions evidence:** [Doronium Factory validation #46233071157](https://github.com/Rockey-Jason/doldol-site/actions/runs/46233071157) — both jobs successful; Node 85/85; WebGL desktop/mobile-emulation browser regression successful.
**Release boundary:** Phase 1–3 changes remain on `project-infinity/phase1-fluid-networks-20261129` under PR #54. They are not yet merged to `main` or deployed to Pages.


## 2026-11-29 — PROJECT INFINITY Phase 4 gate update

| Gate | 상태 | 통과 근거 | 남은 범위 |
|---|---|---|---|
| Phase 4 — Fluid quality and rated throughput | **Implemented (baseline; verified)** | `fluid-runtime.js` schema 2; deterministic source contamination, mass-based filtering, finite filter media and replacement API, per-pipe max flow, tank concentration blending, UI and save validation. CI #46237369035/#46237374476 and Systems Tests #46237374467 succeeded. | Continuous CFD, thermodynamic phase change and full chemical conversion remain Partial. |

**Release boundary:** Phase 4 is added to `project-infinity/phase1-fluid-networks-20261129` under PR #54; it is not deployed until the PR is merged into `main` and the Pages release is verified.


## 2026-11-29 — PROJECT INFINITY Fluid Phase 5 gate update

| Gate | 상태 | 통과 근거 | 남은 범위 |
|---|---|---|---|
| Fluid Phase 5 — Steam generation and condensation | **Implemented (baseline; CI pending)** | `fluid-runtime.js` schema 3; installable boiler/condenser; finite input/output buffers; temperature ramps and 95% condenser recovery with explicit loss ledger; impurity carry-through; output port connected to the existing typed network; save validation; dedicated unit tests and 500-tick browser E2E. | New commit's CI must pass before marking verified. Accurate steam expansion/latent heat/CFD, gas compressibility and complete multi-stage chemical plants remain Partial. |

**Release boundary:** Fluid Phase 5 is added to PR #54 on `project-infinity/phase1-fluid-networks-20261129`; it remains a review branch and is not deployed to Pages until merged to `main` and deployment is verified.


## 2026-11-29 — PROJECT INFINITY Global PHASE 1: Complete Fluid System gate

This is the overall Project Infinity PHASE 1 roadmap gate, not the internal Fluid Phase 4/5 milestone numbering.

| Roadmap requirement | Implementation gate | Evidence added |
|---|---|---|
| Seven fluid types and independent typed networks | Seven fluid IDs; compatible physical adjacency; type separation; closed-valve isolation | fluid-runtime.js and fluid-runtime.test.mjs |
| Pipes, pumps, valves, tanks, filters, coolers, heaters and distributors | Ten installable fluid facility types, including boiler and condenser | factory.js and fluid runtime |
| Pressure and flow | Per-pipe pressure rating, flow rating and condition-aware throughput | pipe pressure/flow controls and runtime tests |
| Facility consumption and shared supply | Priority tiers and proportional same-priority allocation from finite network stock | shared-distributor unit and browser scenarios |
| Bounded tank storage | Capacity-limited tank storage and 10L inventory transfer | existing tank runtime, transfer UI and save validation |
| Production slowdown under shortage | Actual fluid delivery remains connected to machine production progress | existing production coupling and regression coverage |
| Pipe damage and leakage | Pressure/flow wear, damage-based finite leakage and a separate contaminant-loss ledger | pipe leak conservation tests and network diagnostics |
| Pump failure and stopped flow | Operating wear; condition zero becomes BROKEN and blocks source extraction until repaired | pump failure/recovery unit and browser tests |
| No infinite generation or teleportation | Physical adjacency, finite source/tank/converter buffers, finite flow limits and exact source draw | existing finite-source tests plus shared network accounting |
| Multi-consumer accounting | Multiple facilities share the same graph without duplicating stock | explicit 20L shared-network scenario |

**Verification state:** code and regression scenarios have been authored. The new commit's CI and browser jobs must pass before this gate is marked verified.

**Simulation boundary:** this is a deterministic litre-based gameplay model. Continuous CFD, gas compressibility, exact steam expansion and latent heat, phase equilibrium, and complete multi-stage chemical kinetics remain outside this implementation. Passing this gate does not make the unrelated overall v4.5.0 specification matrix fully complete.


## 2026-11-29 — PROJECT INFINITY Global PHASE 2: Mine Exploration gate

| Roadmap requirement | Implementation gate | Evidence |
|---|---|---|
| Underground layers and natural caves | Five independent mines × five depth layers; deterministic irregular cave branches and accessible natural chambers | mine-system.js and mine generation tests |
| Narrow/wide mineral veins hidden in rock | One-cell/two-cell clustered veins, stable vein IDs, discovered/exposed flags, no initial tunnel overlap | hidden vein generation and width assertions |
| Underground lakes and streams | Per-level water cells and pool records, with still/stream metadata and 3D surface rendering | mine generation tests and WebGL audit |
| Different rock geology | Full 40×24 cell geology map per level with five strata, hardness and depth | geology-cell audit and excavation tests |
| Scanner reveals deposits | Scanner marks discovered state without opening tunnels or changing ore quantity | scan-versus-expose test and browser scenario |
| Excavation reveals deposits | Adjacent-cell and rock-hardness constraints; successful opening updates tunnel map and exposes only the target deposit | excavation tests and E2E scenario |
| Mining equipment | Mine-local excavator, drill, crusher, sorter and hauler with finite buffers and timed processing | machine chain test and browser scenario |
| Mine-specific logistics | Sorted output enters a mine-level transport buffer and existing mine/level elevator inventory | transport/elevator tests and browser assertions |
| Independent mines and save data | Mine IDs, level maps, geology, deposits, equipment, elevator buffers and statistics remain separate | mine isolation tests, migration tests, full registry validation |

Verification status must be determined from the latest CI and browser regression results before marking this gate verified.

Simulation boundary: the implementation is a deterministic grid-based game simulation, not continuous geological stress analysis, realistic voxel fracture mechanics, geophysical survey physics or hydrology CFD. This global PHASE 2 gate is separate from the later overall world/graphics and device-validation phases.
