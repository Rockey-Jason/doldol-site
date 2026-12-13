# DORI UNIVERSE — Deployment Log

**기준일:** 2026-12-13  
**규칙:** 성공한 배포만 PASS로 기록한다. 큐 또는 진행 중인 작업은 완료로 표시하지 않는다.

## 1. 확인된 최신 배포

| 서비스 | 배포 대상 | 소스/커밋 | 실행/배포 시각 (UTC) | 결과 | 근거 |
|---|---|---|---|---|---|
| 메인 돌이사이트 | GitHub Pages: rockey-jason.github.io/doldol-site/ | 30bab587edabb64e971915b4a2a5c055ac8e5d99 | 2026-12-13 11:55 | PASS | https://github.com/Rockey-Jason/doldol-site/actions/runs/49106405291 |
| 메인 품질 게이트 | GitHub Actions | 동일 | 2026-12-13 11:55 | PASS | https://github.com/Rockey-Jason/doldol-site/actions/runs/49106405342 |
| ROCKEY 30분 검사 | GitHub Actions | 동일 | 2026-12-13 11:55 | PASS | https://github.com/Rockey-Jason/doldol-site/actions/runs/49106405403 |
| Android Debug | GitHub Actions artifact | 동일 | 2026-12-13 11:56 | PASS (생성/업로드) | https://github.com/Rockey-Jason/doldol-site/actions/runs/49106405336 |
| 관리자 사이트 | GitHub Pages: rockey-jason.github.io/doldol-site-admin/ | c5aae4b5de9ab0fbc1f7b1daa8ca24ef1a5d5689 | 2026-12-12 16:03 | PASS | https://github.com/Rockey-Jason/doldol-site-admin/actions/runs/48995106052 |
| 관리자 품질 게이트 | GitHub Actions | 동일 | 2026-12-12 16:03 | PASS | https://github.com/Rockey-Jason/doldol-site-admin/actions/runs/48995106016 |
| DORI ARENA Pages | Cloudflare Pages: dori-arena.pages.dev | dc3f1432aae7c0491ce8a1b72d5cad7b53273834 | 2026-12-13 12:56 | PASS | Cloudflare deployment f976e9ba-ec72-4306-b269-f0d99b3aeb5c |
| DORI ARENA Worker | Cloudflare Worker: dori-arena | version 155 (ca77f467-97a1-41c5-ba13-dbd0824b9dbe), 100% traffic | 2026-12-13 12:54:26 | PASS (Worker version 배포) | Cloudflare deployment b62cc7f6-dedc-48f9-b903-0c88925c3bc5 |
| 표준 체스 | GitHub Pages | 20ef81ed559670bc3d97d21658fa59cad0b52144 | 2026-11-29 04:18 | PASS | https://github.com/Rockey-Jason/rockey-chess/actions/runs/46224190610 |
| Dori War | GitHub Pages | 829be9c84aebe4a358494435da5a02e13e9a84e3 | 2026-12-13 | PASS | https://github.com/Rockey-Jason/rockey-chess-rockeywar/actions/runs/49111321195 |
| Dori War Card | GitHub Pages | 36472cfcd3375c9d3d9203db1a1548946822ebf7 | 2026-10-18 23:19 | PASS (이전 배포) | https://github.com/Rockey-Jason/rockeywar-card/actions/runs/39175919821 |

## 2. 2026-12-13 변경

### Dori AI
- PR #1 병합: https://github.com/Rockey-Jason/dori-ai/pull/1
- main commit: c8992d61765fe10b18569f6060722c1df9235ea8.
- Dori AI CI: PASS — https://github.com/Rockey-Jason/dori-ai/actions/runs/49111006852
- Dori AI Regression Tests: PASS — https://github.com/Rockey-Jason/dori-ai/actions/runs/49111006814
- 수정은 테스트 픽스처다. 장기 학습 workflow 및 Render 운영 배포는 실행/검증하지 않았다.

### Dori War
- PR #1 병합: https://github.com/Rockey-Jason/rockey-chess-rockeywar/pull/1
- main commit: 829be9c84aebe4a358494435da5a02e13e9a84e3.
- main 품질 게이트 PASS: https://github.com/Rockey-Jason/rockey-chess-rockeywar/actions/runs/49111321259
- Pages 배포 PASS: https://github.com/Rockey-Jason/rockey-chess-rockeywar/actions/runs/49111321195
- 배포 파이프라인에서 엔진/AI worker 구문 검사와 전체 test-engine.mjs 실행 후 정적 사이트를 다시 게시했다.

## 3. Cloudflare 확인 결과

### 메인 Pages 프로젝트
- 프로젝트 이름: doldol.
- 등록 호스트명: doldol-81x.pages.dev.
- production branch: main.
- 읽기 전용 조회 당시 latest deployment와 canonical deployment는 비어 있었고, 커스텀 도메인도 등록되지 않았다.
- 따라서 메인 사이트의 확인된 운영 기준은 README와 일치하는 GitHub Pages 주소다. doldol.pages.dev를 현재 라이브 주소로 안내하지 않는다.

### DORI ARENA
- Pages project: dori-arena.
- 확인된 production Pages 배포: f976e9ba-ec72-4306-b269-f0d99b3aeb5c, source main commit dc3f1432aae7c0491ce8a1b72d5cad7b53273834, 2026-12-13 12:56:29 UTC 성공.
- Worker dori-arena: version 155 (ca77f467-97a1-41c5-ba13-dbd0824b9dbe)가 100% 트래픽에 배정.
- Worker deployment id: b62cc7f6-dedc-48f9-b903-0c88925c3bc5.
- 기존 D1 ARENA_DB 및 ArenaMatchmaker/ArenaPvpRoom Durable Object bindings를 유지했다.
- D1 arena_pvp_reports 테이블과 arena_pvp_reports_queue_idx 인덱스는 2026-12-13 additive 생성 후 read-only schema query로 존재를 검증했다. 기존 player/match row는 수정하지 않았다.
- Worker settings에서 ARENA_ADMIN_USER_IDS는 여전히 없으며 secrets 목록에도 등록된 secret은 나타나지 않았다. verified moderator ID가 없어 report review는 fail-closed 상태로 남긴다.
- dori-arena 저장소에는 체크인된 자동 배포 workflow/config가 아직 없다. 현재 release는 연결된 Cloudflare API를 사용한 직접 production rollout이다. 실제 브라우저 화면 smoke test는 수행하지 못했다.

## 4. 완료로 기록하지 않는 항목
- 메인 doldol Cloudflare Pages: 프로젝트는 있으나 조회 시 배포가 비어 있었다.
- Dori AI: CI는 통과했지만 장기 학습과 Render hook 기반 운영 배포는 검증하지 않았다.
- DORI ARENA: 최신 main의 Pages/Worker 배포는 완료했으나 실계정 2인 대전, 실기기, moderator allowlist 설정은 미완료다.
- Dori War: main 커밋 829be9c8에 대한 새 배포 workflow 결론을 별도 확인한다.
- Dori War Card: 자동 테스트가 없고 마지막 확인 배포는 2026-10-18이다.
- Android: Debug 패키지 생성 성공은 Play Store release 또는 서명된 정식 앱 출시를 의미하지 않는다.

## 5. 롤백/안전 원칙
- GitHub Pages는 마지막 성공 배포 커밋을 기준으로 되돌릴 수 있는 커밋을 보존한다.
- Cloudflare Worker 변경 전 현재 배포 version ID, 기존 바인딩, Durable Object migration 상태를 확인한다.
- D1 migration/데이터 변경은 별도 검토와 백업/복구 계획 없이 실행하지 않는다.
- Worker/Pages와 저장소 main 리비전이 다르면 운영 릴리스 상태는 PARTIAL로 표시한다.
