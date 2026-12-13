# DORI UNIVERSE — Quality Assurance Report

**검토 기준일:** 2026-12-13  
**상태 의미:** PASS = 해당 자동 검사/상태 확인 성공, PARTIAL = 일부 구현 또는 일부 검증, FAIL = 확인된 실패, BLOCKED = 외부 권한/계정/기기/설정 필요, NOT IMPLEMENTED = 확인된 구현 없음.

> PASS는 표에 적힌 범위에 한정된다. CI 성공이 전체 기능, 실계정, 두 기기, 실제 부하, 실제 앱 스토어 준비를 자동으로 증명하지 않는다.

## 1. 현재 검증 요약

| 영역 | 상태 | 확인 근거 | 남은 검증 |
|---|---|---|---|
| 메인 사이트 코드/품질 | PASS | 2026-12-13 main 커밋 30bab587의 Dori Site Quality Gate 성공 | 실계정 주요 흐름 |
| 메인 사이트 Pages 배포 | PASS | GitHub Pages deploy workflow 성공 | 실제 사용자 세션/다른 네트워크 스모크 테스트 |
| 프로그래밍 아카데미 구조 | PASS (구조 검사) | validate-academy-library.mjs가 최신 메인 품질 게이트에서 통과 | 실제 계정 진도·두 기기 동기화·교육 품질 표본 검토 |
| ROCKEY 빌드 | PASS (CI) | 메인 배포 빌드 과정 및 품질 게이트 통과 | 실제 PC/모바일 사용 흐름 |
| Android Debug 패키지 | PASS (생성/업로드) | Android workflow 성공, Debug APK/AAB 생성 | 실제 설치·기기 검사; Release signing |
| 관리자 사이트 | PASS (CI/배포) | 2026-12-12 quality gate 및 Pages deploy 성공 | 실제 Lv10 권한, 편집 저장 후 사용자 화면 반영 |
| DORI ARENA 자동 검사 | PASS (자동화) | 2026-12-12 Arena Quality Gate 성공 | 실계정 2명 ranked 1v1, 재접속, 부하, 실제 모바일 |
| DORI ARENA 운영 릴리스 | PARTIAL | Cloudflare Pages와 Worker의 production 이력/리소스 연결 확인 | main과 운영 리비전 대조, moderator allowlist, DB migration, 2계정 검증 |
| 도로늄 공장 | PARTIAL | 다수 단위 테스트/검증 스크립트 존재 | 60분 실제 실행, 저장/복구, 광산별 데이터, 저사양 모바일 |
| 돌이라이프 | PASS (자동 검사) / PARTIAL (실기기) | 메인 품질 게이트의 라이프 검증 성공 | 승인 원본 디자인과 실제 기기 동작/가구 상호작용 |
| 표준 체스 | PASS (기존 CI) / PARTIAL | 2026-11-29 CI와 React/Vite Pages 배포 성공 | 최신 CI, 실제 온라인 상대 대전 |
| 12×12 Dori War | PASS (자동 규칙 검사/배포) | main에서 엔진/AI worker 구문 검사, 전체 test-engine.mjs, Pages 배포 성공 | 브라우저 대국과 온라인 연결 수동 검사 |
| Dori War Card | PARTIAL | 정적 게임 코드/규칙 문서 존재, 2026-10-18 배포 기록 | 단위/통합/라운드 테스트와 새 배포 |
| Dori AI | PASS (CI/회귀) / PARTIAL (학습 운영) | 2026-12-13 수정 후 main CI 및 회귀 테스트 성공 | 실제 장기 학습 workflow 완료 확인 |
| 캘린더/금융/신문/패스/VIP | PARTIAL | 메인 저장소의 기존 기능·공유 모듈·DB migration 존재 | 운영 DB/RLS/권한/저장·복원 사용자 시나리오 |

## 2. 이번 검토에서 수정한 항목

### 2.1 Dori AI — 코퍼스 shard 테스트 오류
- 자동 학습 워크플로는 세계 지식 수집과 preflight 이후 77개 회귀 테스트 중 test_corpus_output_rotates_into_numbered_shards 하나에서 실패했었다.
- 실제 구현은 다음 shard 경로를 계산했지만, 테스트는 세 번째 파일을 생성하기 전에 목록에 포함되길 기대했다.
- 테스트 픽스처에 세 번째 파일 생성 단계를 추가했다. 실제 코퍼스 수집 로직은 바꾸지 않았다.
- PR #1 병합 후 Dori AI CI와 Dori AI Regression Tests가 main에서 모두 성공했다.
- 실제 장기 training round와 Render 운영 배포까지 검증한 것은 아니다.

### 2.2 Dori War — 배포 전 엔진 회귀 검사
- 기존 test-engine.mjs는 12×12 규칙 테스트였지만, 이전 Pages 배포 워크플로는 이를 실행하지 않았다.
- PR #1에서 PR 품질 게이트를 추가하고 배포 직전에도 engine.js/ai-worker.js 구문 검사와 전체 규칙 테스트를 수행하도록 했다.
- 신규 PR 품질 게이트가 성공했고 변경은 main 커밋 829be9c8에 병합되었다.
- main의 후속 품질 게이트와 Pages 배포 결론은 배포 기록에서 확인한다.

## 3. DORI ARENA 릴리스 게이트
자동화 테스트는 모의 서비스와 격리된 Durable Object/D1 테스트를 사용한다. 아래 실운영 검증은 별도다.

1. 별개의 두 인증 계정으로 ranked 1v1 매칭부터 경기 종료 및 결과 저장까지 완료.
2. 연결 끊김/재접속/티켓 만료/중복 결과 처리 확인.
3. 실제 Worker에서 신고 제출 및 moderator 검토 수행.
4. ARENA_ADMIN_USER_IDS 운영 allowlist 설정 확인.
5. migrations/0001_arena_pvp_reports.sql 운영 D1 적용 상태 확인.
6. 실제 PC/Android 기기에서 가로 화면, 복귀, 네트워크 전환, 성능과 발열 확인.

읽기 전용 Cloudflare 설정 조회에서 D1 및 두 Durable Object resource bindings는 확인되었으나 ARENA_ADMIN_USER_IDS는 binding에 나타나지 않았다. 비밀 값은 조회하거나 노출하지 않았다. 신고/검토 흐름은 운영 완료로 간주하지 않는다.

## 4. 미완료 항목과 우선순위

### P1 — 릴리스/운영 신뢰성
- DORI ARENA: Cloudflare 운영 버전과 main 리비전을 대조하고 재현 가능한 배포 프로세스를 확보한다.
- DORI ARENA: moderator allowlist와 D1 migration 적용을 확인한다.
- DORI ARENA: 실계정 2인 ranked 매치와 재접속을 검증한다.
- Dori War Card: 라운드/구매/승리 조건의 자동 테스트를 추가한다.
- 표준 체스: 최신 main CI/build 및 PeerJS/WebRTC 실제 대전을 확인한다.

### P2 — 핵심 사용자 흐름
- 아카데미: 개념 10개 → 연관 퀴즈 10개 → 오답 복습 → 다음 그룹 해금 → 로그아웃/재로그인 → 진도 복구를 실제 계정으로 검사한다.
- 캘린더: 사람별 권한 요청/승인/취소와 타 사용자 일정 수정 권한을 테스트한다.
- 은행/증권/패스: 잔액·보상 중복 지급·새로고침·재시도·RLS·서버 검증을 운영 DB에서 확인한다.
- 신문/책 편집: 자동 저장, 버전 복원, 미리보기, 사용자 화면 반영을 확인한다.

### P2 — 장시간/기기
- 도로늄 공장: 60분 연속 시뮬레이션, 저장/재실행, 광산 전환, 저사양 기기.
- 돌이라이프: 승인된 단일 캐릭터 디자인, 모바일 애니메이션 수명주기, 가구 상호작용.
- Android: Debug 설치와 화면/네트워크/오디오 동작. Release signing은 키가 준비되기 전까지 차단 상태.

### P3 — 콘텐츠/시각/오디오
- 서비스별 오리지널 음악·효과음 목록과 실제 파일 연결 상태 점검.
- 아카데미는 개수 외에 중복·정답·설명 품질을 표본 검수하고 검증 완료 개수와 총 개수를 분리해 기록한다.
- 카드 게임 및 기타 미니게임에 키보드/모바일 접근성, 오류/빈 상태 검사 추가.

## 5. 검증 경계
이번 검토에서는 사용자 비밀번호나 세션으로 로그인하지 않았고, 개인정보가 포함된 운영 레코드를 조회하지 않았으며, 실제 모바일 기기를 직접 조작하지 않았다. 이 검사가 필요한 항목은 완료로 선언하지 않는다.
