# DORI UNIVERSE — Project Inventory

**기준일:** 2026-12-13  
**확인 범위:** 연결된 GitHub의 Rockey-Jason 소유 저장소와 읽기 전용 Cloudflare 배포 리소스.

## 1. 확인된 GitHub 저장소

| 저장소 | 실제 기술/구조 | main 커밋 | 검증/배포 상태 |
|---|---|---|---|
| doldol-site | 정적 HTML/CSS/JS, Supabase, Node 검사, ROCKEY client/server 하위 앱 | 30bab587 | GitHub Pages 배포 및 품질 게이트 성공 |
| doldol-site-admin | 정적 HTML/CSS/JS, Supabase, 편집 화면 | c5aae4b5 | 관리자 품질 게이트와 Pages 배포 성공 |
| dori-arena | Canvas 게임, worker.js, Cloudflare Worker, D1, Durable Objects | dc3f1432 | 품질 게이트 성공; 실계정 2인 PvP/실기기 검증 미완료 |
| rockey-chess | React 19, Vite, Supabase JS, chess.js, Stockfish | 20ef81ed | CI 및 Pages 배포 성공(2026-11-29) |
| rockey-chess-rockeywar | 정적 웹, 12×12 규칙 엔진 ES module, AI Worker | 829be9c8 | 규칙 테스트 게이트 추가; 2026-12-13 main 품질 게이트 및 Pages 배포 성공 |
| dori-ai | Python 3.11, NumPy 자체 Transformer, 검색/근거 계층, 학습·평가 스크립트 | c8992d61 | CI/회귀 테스트 성공; 장기 학습 실행은 별도 확인 필요 |
| rockeywar-card | 정적 HTML/CSS/JS 카드 게임 | 36472cfc | 마지막 확인 배포 2026-10-18; 별도 자동 테스트 워크플로 미확인 |

## 2. 메인 저장소 안의 서비스

아래 항목은 별도 저장소가 아니라 doldol-site의 페이지/폴더/모듈로 확인된다.

| 서비스 | 실제 경로 | 구성 |
|---|---|---|
| 일반 돌이사이트 | index.html | 사이트 진입, 메뉴, 사용자 개인화 |
| 계정 | login.html, signin.html, reset-password.html | 인증 화면 |
| 프로그래밍 아카데미 | admin-programming-academy.html 및 js/admin-programming-academy* | 연속형 학습 경로와 라이브러리 |
| 돌이은행 | dori-bank.html, dori-bank-admin.html | 가상 금융 화면 |
| 돌돌증권/코인 | doldolstock.html, doldolcoin.html, doldolcoinmart.html | 가상 자산 화면 |
| 돌이신문 | rockeynews.html, readingrockeynews.html, send-news.js | 기사 목록·읽기·발행 자동화 |
| 돌이패스/보상 | dori-pass.html, daily-missions.html, Randombox.html | 미션·스텝·보상 |
| 돌이라이프 | dori-life.html, assets/dori-life/ | 생활형 UI 및 캐릭터 자산 |
| 도로늄 공장 | doronium-factory/ | 3D 공장 게임, 시뮬레이션·저장·검사 파일 |
| 캘린더 | rockey-calendar.html | 개인/공유 일정 |
| VIP 라운지 | dori-world/vip-lounge.html | 라운지 진입 |
| 기존 게임 | dori-throw.html, dori-full-throttle.html, rockey-clicker.html, rockey-time-attack.html, dog-sailer/ 등 | 기존 게임 |
| ROCKEY | rockey-client/, rockey-server/, rockey/ | 클라이언트/서버 빌드 |
| 공통 기반 | css/, js/, supabase/, sw.js | 스타일·알림·동기화·서비스 워커·DB 변경 이력 |

### 공통 모듈
- css/dori-foundation.css: 글꼴, 디자인 토큰, 포커스, reduced motion, 반응형 토대.
- css/doldol-theme.css 및 js/doldol-theme.js: 공통 테마와 화면 전환.
- js/dori-cloud-sync.js: 사용자별 브라우저 데이터와 Supabase 동기화.
- js/dori-notification-center.js: 공유 알림 UI.
- js/dori-profile-frame.js 및 css/dori-profile-frame.css: 프로필 프레임.
- js/dori-sound.js: 기존 사이트 사운드 계층.
- sw.js: 앱 셸 캐시 및 페이지 이동 처리.

## 3. 프로그래밍 아카데미 라이브러리 구조
현재 학습 라이브러리 구조는 128개 주제 × 10개 차원 = 1,280개 학습 그룹이다. 그룹마다 개념 10개와 연결 퀴즈 10개가 등록되어 있어 구조상 개념 12,800개와 문제 12,800개가 있다.

구조 검증은 그룹 고유 ID, 개념/문제 수, 주제·상황 연결, 문제 유형·난이도 매핑을 검사한다. 이는 모든 항목의 교육적 독창성, 실제 학습 효과, 정답의 전문가 검토를 증명하지 않으므로 별도 품질 평가를 남긴다.

기존 진도 저장 키 dori_programming_academy_v1을 유지한다. 계정 동기화 코드와 사용자 데이터 계약을 임의로 바꾸지 않는다.

## 4. Cloudflare에서 확인된 Pages 프로젝트

| 프로젝트 | 등록 호스트명 | 읽기 전용 조회 결과 |
|---|---|---|
| doldol | doldol-81x.pages.dev | 프로젝트 존재, 조회 시 latest/canonical deployment 비어 있음, 커스텀 도메인 없음 |
| dori-arena | dori-arena.pages.dev | 2026-12-13 production deployment f976e9ba… 성공, source main commit dc3f143… |

doldol.pages.dev를 메인 사이트의 현재 운영 주소로 간주하지 않는다. 메인 사이트 README가 명시한 운영 기준은 https://rockey-jason.github.io/doldol-site/ 이다.

DORI ARENA Worker dori-arena는 2026-12-13 version 155(ca77f467-97a1-41c5-ba13-dbd0824b9dbe)가 100% 트래픽에 배정된 것을 확인했다. 기존 D1 ARENA_DB와 ArenaMatchmaker/ArenaPvpRoom Durable Object namespace bindings는 유지된다. report 테이블과 인덱스도 기존 D1에 additive 방식으로 생성·검증했다. 다만 운영 Worker settings에 ARENA_ADMIN_USER_IDS allowlist는 확인되지 않아 moderator review는 아직 잠겨 있다.

## 5. 실행/검사 기준
- 메인 사이트: Node.js 22; scripts/site-quality-check.mjs, validate-home-experience.mjs, validate-dori-life.mjs, validate-academy-library.mjs 등.
- ROCKEY: rockey-client/package.json 및 rockey-server/package.json 기준.
- 도로늄 공장: doronium-factory/Docs/TESTING.md, 루트 테스트, scripts/validate-doronium-factory.mjs.
- 관리자 사이트: .github/workflows/quality.yml, scripts/validate-admin.mjs.
- DORI ARENA: Node.js 22; validate-arena.mjs, validate-auth.mjs, validate-report-flow.mjs, validate-matchmaker.mjs, validate-pvp-reconnect.mjs, Playwright.
- 표준 체스: npm run lint, npm test, npm run build.
- Dori War: node --check src/engine.js, node --check src/ai-worker.js, node test-engine.mjs.
- Dori AI: Python 3.11, python -m unittest discover -s tests -v, preflight/evaluation scripts.
- Dori War Card: 별도 자동화 검사/테스트 워크플로 추가 필요.

## 6. 외부 운영 설정과 실환경에서 확인할 사항
- Supabase 운영 스키마, RLS, Edge Function 상태는 저장소 마이그레이션만으로 최종 확인하지 않는다.
- Cloudflare D1 migration 적용 여부는 실제 데이터베이스 스키마에서 확인한다.
- Cloudflare Worker 비밀/allowlist 값은 문서나 코드에 기록하지 않는다.
- Render hook 설정 여부와 실제 서비스 URL은 별도 운영 설정에서 확인한다.
- 실계정/실기기 테스트를 CI로 대체하지 않는다.
