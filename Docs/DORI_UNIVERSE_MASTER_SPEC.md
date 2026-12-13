# DORI UNIVERSE — Master Engineering Reference

**기준일:** 2026-12-13  
**기준 저장소:** https://github.com/Rockey-Jason/doldol-site

## 목적
모든 돌이 유니버스 저장소, 기존 서비스, 배포 경로, 품질 관문과 미완료 항목을 하나의 운영 기준으로 연결한다.

## 절대 원칙
1. 실제 코드, 실제 데이터, 실제 화면, 실제 배포 결과만 완료로 기록한다.
2. 각 프로젝트의 기존 기술과 제품 정체성을 보존한다. 프로젝트를 임의로 합치거나 프레임워크를 교체하지 않는다.
3. 계정, 경제 데이터, 권한, RLS, 저장 데이터의 스키마를 추측으로 변경하지 않는다.
4. 로그인·보상·거래·관리자 권한은 서버와 데이터베이스에서 검증한다.
5. 게임 규칙·캐릭터 원형·승인된 외형과 데이터 호환성을 보존한다.
6. CI 성공, 배포 성공, 실계정/실기기 검증은 서로 다른 상태다.
7. 새 유료 자원이나 유료 인프라를 임의로 만들지 않는다.
8. 코드 수정은 브랜치와 PR로 진행하고, 배포는 관련 테스트 통과 후 수행한다.
9. 비밀 키, 토큰, 사용자별 식별 정보는 저장소·문서·로그에 기록하지 않는다.
10. 실제로 확인하지 못한 항목은 PARTIAL 또는 BLOCKED로 남긴다.

## 문서 지도
- DORI_UNIVERSE_PROJECT_INVENTORY.md: 저장소와 서비스의 실제 위치 및 기술 구조.
- DORI_UNIVERSE_QA_REPORT.md: PASS / PARTIAL / FAIL / BLOCKED 상태와 미완료 게이트.
- DORI_UNIVERSE_DEPLOYMENT_LOG.md: 검증된 운영 배포와 버전 이력.

## 프로젝트 경계
- 메인 사이트, Dori Life, Doronium Factory, Calendar, Banking, Stocks, Newspaper, Pass, VIP Lounge 및 기존 미니게임은 doldol-site 안의 하위 서비스다.
- 프로그래밍 아카데미는 doldol-site 안의 관리자/학습 경로로 제공된다.
- 관리자 웹사이트는 doldol-site-admin 별도 저장소다.
- DORI ARENA는 dori-arena 저장소와 Cloudflare Worker/Pages 배포를 사용한다.
- 표준 체스는 rockey-chess 저장소다.
- 12×12 변형 Dori War는 rockey-chess-rockeywar 저장소다.
- Dori War Card는 rockeywar-card 저장소다.
- Dori AI는 dori-ai 저장소다.
- doldol-site 안의 기존 dori-arena/ 및 dori-world/ 경로는 저장소에 이미 존재하는 경로다. 별도의 새 Dori World 서비스를 만들거나 기존 경로를 임의로 제거하지 않는다.

## 공통 디자인 및 런타임 기준
- 메인 브랜드는 짙은 네이비 계열이며 서비스별 색상 정체성을 유지한다.
- 돌이은행은 네이비 + 골드, 도로늄은 반투명 파란 보석 느낌, ROCKEY는 기존 노란색 브랜드 체계를 유지한다.
- 글꼴은 기존 HancomMalangmalang Regular 400 기준을 유지한다.
- PC·모바일·키보드 접근성, reduced motion, 터치 영역, 오류/빈/로딩 상태를 고려한다.
- 공통 테마, 알림, 프로필 프레임, 사운드, 클라우드 동기화 계층은 기존 공유 모듈을 우선 사용한다.
- 공유 모듈 수정 시 사용 페이지와 서비스 워커 캐시를 함께 검사한다.

## 우선순위
1. P0: 전체 서비스 접속 장애, 인증 장애, 데이터 손실, 보안 취약점.
2. P1: 핵심 서비스 흐름 실패, 관리자 권한, 데이터 저장/동기화, 배포 불일치.
3. P2: 학습·게임 핵심 기능, 조작감, 성능, 접근성.
4. P3: 시각 세부 조정, 추가 모션/사운드, 편의 기능.

## 완료 판정
완료 판정에는 실제 코드 수정, 관련 검사, 사용자 흐름 실행, 오류 검사, 데이터 저장 확인, 영향 범위 회귀 검사가 필요하다. 실제 배포 요청 작업은 배포된 주소와 배포 버전까지 확인한다. 실계정과 실기기가 필요한 검사는 자동 테스트로 대체하지 않는다.
