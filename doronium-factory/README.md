# 도로늄 공장 — INFINITE INDUSTRY

1인칭/3인칭 탐험, 생존, 자원 채집, 지형 개조, 공장 자동화를 하나로 연결한 3D 산업 생존 게임입니다.

플레이: https://rockey-jason.github.io/doldol-site/doronium-factory/

## 월드

- 192×160 타일의 확장된 두 대륙 월드(기존 대비 2.5배 면적)와 깊은 계곡·고산 능선·화산 분지·고원 지형
- 초원, 고대 숲, 습지, 붉은 사막, 고산 지대, 빙설 산맥, 수정 협곡, 화산 지대 등 8개 생태 지형을 두 대륙에 분포
- 동부·남부 신규 구역에 자연 자원 패치를 생성하며 광물은 지표에 생성하지 않음
- 서로 다른 지역에 광산 입구 5곳 배치. 각 광산은 월드 시드와 광산 ID에서 독립적으로 생성되는 고유한 지하 구조·광맥·채굴 기록을 가짐
- 광산마다 40×24 지하 구역과 5개 심도 층을 보유하며, 층별 통로와 광물 지점·매장량은 서로 다름
- 표면에는 광물 광맥이 노출되지 않으며 모든 광물은 지하에서 채굴

## 시작과 스토리

첫 시작 시 ‘도로늄 행성의 마지막 불빛’ 인트로와 ORBIT의 복구 지령이 재생됩니다. 복구 프로토콜을 시작하면 신규 임무 등록 배너가 나타났다가 사라지고, 현재 목표가 게임 화면에 표시됩니다. 임무를 완료하면 보상과 스토리 대사가 나오고 다음 임무가 등록됩니다. 기존 10개 메인 캠페인과 도로늄/인피니티/행성 안정화 엔드게임 흐름을 유지했습니다.

## 조작

| 키 | 동작 |
|---|---|
| WASD / 방향키 | 이동 |
| 마우스 | 1인칭 시점 회전 |
| 마우스 왼쪽 누르기 | 조준한 자원 채집 및 상호작용 |
| Shift / Space | 달리기 / 점프 |
| E | 조준한 시설 또는 광산 입구 사용 |
| V 또는 1 / 3 | 1인칭 / 3인칭 전환 |
| M | 지상 전략 지도 |
| 4 / 5 | 곡괭이 / 도끼 장착 |
| B / O / I / T / J | 건설 / 운영 / 창고 / 연구 / 임무 팝업 |
| F / X / Esc | 전체 화면 / 시설 회전 / 팝업 닫기 |

모바일에서는 왼쪽 방향 패드로 이동하고 화면 오른쪽을 드래그해 시점을 회전합니다. 상단 도구 슬롯과 메뉴 버튼으로 도구/팝업을 조작합니다.

## 광산과 Y 심도

표면의 광산 입구 5곳 중 하나를 선택해 입장합니다. 각 광산은 독립 시드로 5개 층의 동굴 통로와 광맥을 생성하며, 같은 좌표라도 다른 광산에서는 다른 자원·수량이 존재합니다. 광맥은 현재 입장한 광산·층에 속한 것만 채굴할 수 있고, 채굴량과 채굴 통계도 광산별로 보존됩니다. 곡괭이를 장착해 광맥을 조준하고 사용하며, 더 깊은 층으로 내려갈수록 희귀 광물 풀이 추가됩니다. 자연 도로늄 광맥은 생성하지 않습니다. 도로늄은 공정·연구·퀘스트를 통해 생산하거나 획득해야 합니다.

| 광산 층 | 바닥 Y | 광물 예시와 광맥 Y |
|---|---:|---|
| 1층 | -42 m | 석재 -18, 구리 -26, 철 -34 m |
| 2층 | -84 m | 철 -60, 석탄 -66, 석영 -74 m |
| 3층 | -126 m | 석영 -102, 금 -108, 석탄 -116 m |
| 4층 | -168 m | 다이아몬드 -144, 금 -150, 다이아몬드 -158 m |
| 5층 | -210 m | 금 -186, 다이아몬드 -192, 석영 -198, 석탄 -204 m |

도끼는 지상의 나무와 돌이 고기 나무를 벌목하는 데 필요합니다. 곡괭이는 지하 광물을 채굴하는 데 필요하며, 도구가 맞지 않으면 채집되지 않습니다.

## 지형 준비와 공장 설치

일반 기계와 표준 컨베이어를 설치하려면 먼저 부지를 준비합니다.

1. B 키로 건설 팝업을 엽니다.
2. 땅 평탄화를 선택하고 지형을 클릭합니다. 선택한 지점 중심으로 설치 가능한 3×3 영역을 같은 높이로 정리합니다.
3. 기초 타일 설치를 선택합니다. 평탄화한 각 타일에 목재 2개와 석재 2개가 필요합니다.
4. 표준 컨베이어나 기계를 선택하고 기초 타일 위에 설치합니다.
5. 미리보기가 초록색이면 설치 가능, 주황색이면 부지 조건이 맞지 않습니다.

표준 컨베이어는 평탄화와 기초 타일이 필요합니다. 자연 적응형 컨베이어는 지형의 앞·뒤·좌·우 높이를 계산해 상판 경사와 지지대 높이를 자동 조절하므로 두 과정 없이 바로 설치할 수 있습니다. 수원지 펌프와 지정 릴레이/코어 부지는 각각의 특수 설치 규칙을 따릅니다. 광산 채굴기가 아닌 직접 채굴 방식으로 변경했기 때문에 기존 지표 광물 채굴기는 건설 목록에서 제외했습니다.

## 생존과 공장

체력·허기·갈증이 시간에 따라 감소합니다. 허기나 갈증이 바닥나면 체력이 감소하고, 둘 다 충분하면 천천히 회복합니다. 돌이 고기는 허기를, 물은 갈증을 회복합니다. 사망하면 지상으로 복귀하며 일부 원자재를 잃습니다.

기존 전력, 생산 레시피, 컨베이어 물류, 연구, 기존 게임의 15개 도로늄 변형, 7단계 인피니티 퓨전, 행성 안정화 스토리는 계속 연결됩니다. 퓨전 입력은 시작 시 실제 차감하지 않고 각 변형 100개를 예약해 판매·제작·다른 소비에서 잠급니다. 공정 상세 화면에서 단계별 진행 상황을 확인하고 **퓨전 중단 · 원료 반환**을 선택할 수 있습니다. 7단계가 성공하면 1,500개를 한 번에 확정 소비하며, 플레이어가 취소하거나 설비를 잃으면 예약 원료를 창고로 반환해 다시 시작할 수 있습니다. 인벤토리에는 총 보유량과 사용 가능량, 공정 예약량을 구분해 표시합니다. 판매·수동 기계 투입·생존 회복·돌이 나무 수확/재배·건설 자재·석탄 발전도 예약 수량을 사용할 수 없도록 보호합니다. 수동 기계 투입은 실제 소비한 ItemStack의 품질·순도·합성 여부를 보존합니다. 다만 현재 변형 ID 집합은 명세 B9의 정식 Infinity 입력 15개 ID와 일치하지 않으므로, 이 변경은 기존 15종 시스템의 거래 안전성과 복구 기능을 보완한 것이며 정식 ID 호환 완료를 뜻하지는 않습니다.

연구 센터에는 별도의 엔지니어 전문화 스킬 트리가 있습니다. 탐험·채굴·제조·물류·연구 분석의 5개 분야에 20개 노드가 있고, 시작 포인트와 고유 연구/스토리/탐험 마일스톤을 통해 최대 15포인트를 획득합니다. 같은 분야의 앞 단계 노드가 있어야 다음 단계 스킬을 습득할 수 있습니다. 반복 생산이나 반복 채굴로 포인트를 얻지는 않습니다. 현재는 스캐너 거리, 채굴 반복 속도, 허용 레시피 품질 modifier, 창고/저장고 건설 자금 할인 등 일부 보너스만 게임 로직에 연결되어 있으며, 나머지 노드는 해당 하위 시스템 구현 전까지 효과 설명/해금 상태만 제공합니다.

## 저장 데이터 이전

`worldVersion` 3~5 저장 데이터는 기존 좌표와 건물·인벤토리를 유지하면서 새 구조로 이전합니다. 기존 광산 저장은 플레이어의 기존 광산 위치에 가장 가까운 광산 레지스트리로 이전하고, 다른 광산 네 곳은 독립 시드로 생성된 새 광맥을 유지합니다. 광산 ID가 없는 기존 광산 엘리베이터와 자동 채굴기는 위치에서 가장 가까운 광산에 배정하고, 숫자 층 키로 저장된 엘리베이터 버퍼는 기존 플레이어 광산의 `광산 ID:층` 키로 이전합니다. 자금, 인벤토리, 연구, 생산 기록, 임무 진행도, 기존 공장 시설을 유지합니다. 저장 키와 Supabase `dori_cloud_storage` 계약은 변경하지 않습니다.

비로그인 상태에서는 브라우저 로컬 저장을 사용하고, 로그인 상태에서는 기존 dori_cloud_storage 테이블의 전용 저장 키 doronium_factory_infinite_industry_v1을 사용합니다. 새 로컬 저장은 체크섬을 검증하고 최대 3개의 이전 저장 스냅샷을 유지합니다. 주 저장 데이터가 손상되면 유효한 최신 임시 저장/백업에서 복구를 시도합니다. 이전 worldVersion과 계정별 저장 키는 유지하며, 알 수 없는 미래 schema는 덮어쓰지 않습니다. 클라우드 동기화가 실패해도 현재 기기의 로컬 저장은 유지됩니다.

## 기술 및 검증 범위

- Three.js WebGL 기반 절차적 3D 지형, 시설, 엔지니어, 갱도, 광물 렌더링
- 24×24 지형 청크 프러스텀 컬링, 장면 변경 시에만 메시 재구축, 신규 자원 공개·벨트 화물·기계 출력 개별 갱신, 반복 기하 데이터 공유
- 기기 사양에 따른 픽셀 비율·그림자·안티앨리어싱 설정과 저프레임 시 동적 렌더링 해상도 조절
- 지형/광산 레이어 분리와 GPU 인스턴싱 지형 렌더링
- 기존 도로늄 결정 도감 및 시설별 절차적 모델
- 나무·돌이 나무·수원 시각 모델은 InstancedMesh로 묶어 개별 오브젝트 렌더링 호출을 크게 줄임
- 지형 청크 32×32, 제한된 카메라 시야 거리, 모바일 그림자/광원 축소
- 프레임 지연이 지속되면 해상도 비율을 자동 낮추고 필요 시 그림자를 자동 비활성화
- 90Hz/120Hz/144Hz 화면에서도 남은 프레임 시간을 보존해 60fps 렌더링 간격 유지
- 건물 좌표를 Map 인덱스로 관리해 경로 탐색·컨베이어 인접 시설 검색을 상수 시간 조회로 처리
- 돌이 나무 재배기는 주변 반경 2타일의 13개 후보만 확인하며, 전역 자원 맵 스캔·정렬을 반복하지 않음
- 실제 쿨다운이 진행 중인 자원만 별도 목록으로 갱신해 매 시뮬레이션 틱의 전체 자원 순회를 제거
- 컨베이어 화물은 벨트당 최대 8개 시각 모델로 표시하되 실제 보유 수량·이동·생산 데이터는 그대로 보존
- GitHub Actions 정적 검사 및 Playwright WebGL/모바일 에뮬레이션 회귀 테스트 구성
- Engineer Skill Tree: 5개 분야, 20개 스킬 노드, 최대 15개의 중복 방지 마일스톤 포인트
- Save schema 검증, checksum, temp read-back, 3-slot backup rotation 및 유효 스냅샷 복구 테스트
- 완전한 화학 반응망·유체 상변환/응축·연속 유체 물리, 트럭·철도 차량이 월드를 주행하는 실물형 화물 운송, 실기기 60분 soak, 전체 스킬 효과 연결은 구현 완료로 간주하지 않음
- 가상 1시간 테스트는 36,000회의 0.1초 고정 틱을 실행하며 실제 벽시계 60분 내구 테스트와 다릅니다.
- 모바일 에뮬레이션은 실제 Android/iPhone 기기 테스트가 아닙니다.
- 월드는 192×160 타일의 유한한 두 대륙 맵이며 무한 청크 스트리밍, 몬스터 전투, 멀티플레이는 포함하지 않습니다.

## 2026-11-29 · PROJECT INFINITY Phase 1–2 업데이트

### Phase 1 — 유체 네트워크 기본 시스템

- 7종 유체 타입: 물, 냉각수, 증기, 연료, 화학 용액, 액체 도로늄, 특수 냉각 유체
- 10종 유체 기반 설비: 파이프, 펌프, 밸브, 탱크, 필터, 냉각기, 가열기, 분배기, 증기 보일러, 증기 응축기. 유체 소비 설비로 화학 반응기 1종도 연결
- 별도 유체 연결 그래프와 종류별 네트워크 분리
- 펌프의 유량·전력 조건, 파이프 길이 기반 압력 손실, 최소 압력 조건, 우선순위 공급 배분
- 탱크 용량 제한, 실제 수원/유정 재고 차감, 파이프 손상·누출, 유체 온도 조절
- 유체 입력 레시피는 공급량에 비례해 생산 속도가 감소하고 유체가 없으면 대기
- 운영 메뉴의 유체 네트워크 대시보드와 설비별 상태·밸브·유체 종류·탱크 충전/회수 설정
- 저장 직전 유체 상태 검증. 0.1초 틱에서는 유체 유량·압력 계산만 수행해 월드 전체의 중복 검증 비용을 피함

**구현 범위의 한계:** 압력·유량·오염도와 증기 전환은 파이프 경로와 설비 등급을 이용하는 결정론적 게임 모델이며 실제 연속 유체 해석(CFD)이나 증기의 열역학적 체적 팽창 모델은 아닙니다. Phase 5에서 물→증기 보일러와 증기→물 응축기, 유한 버퍼, 목표 온도, 오염 질량 보존 및 95% 응축 회수율을 추가했습니다. 전체 산업 화학 반응망, 가스 압축성, 다단 증류·분리, 모든 유체의 직접 채굴·생산 경로는 아직 완성되지 않았습니다. 새 월드는 시드 기반 수원 오염도를 사용하고, 기존 세이브에서 오염도가 없는 수원은 0ppm으로 유지합니다. 물·원유 펌프 외 유체는 창고의 유체 아이템을 탱크로 옮겨 사용할 수 있습니다.

### Phase 2 — 독립 광산 탐험

- 중앙 본광산, 서부 습지광산, 동부 사막광산, 수정 고원광산, 남부 심층광산의 5개 광산
- 광산 ID별 시드, 5개 깊이 층별 독립 터널·분기·광물 위치·매장량
- 각 광산의 광산별 광물 채굴량·총 채굴량·최근 채굴 시각
- 광산 입구를 선택해 진입, 상층/하층 이동, 현재 광산 데이터만 채굴
- 광산별 아이템 엘리베이터 버퍼를 `mineID:level` 단위로 분리
- 구버전 저장의 광맥·엘리베이터 재고·자동 채굴기를 가장 가까운 기존 광산으로 이전하는 worldVersion 6 마이그레이션
- 기존 로컬·클라우드 저장 키와 체크섬/백업 저장 래퍼 유지

### 최신 검증

- GitHub Actions: [run 46230882057](https://github.com/Rockey-Jason/doldol-site/actions/runs/46230882057) — 두 작업 성공
- Node 테스트: 73/73 통과
- Playwright: 데스크톱 WebGL 및 모바일 에뮬레이션 WebGL, 5개 광산·세이브 이전·채굴·광산별 엘리베이터 분리·유체 대시보드·유체 재고 회귀 확인
- 가상 스트레스: 36,000 고정 틱, 철판 296개 생산, 자원 원장 보존 확인
- 모바일 뷰포트 검증은 390×844 에뮬레이션이며 실제 Android/iOS 기기 검증은 아닙니다. 36,000틱도 벽시계 기준 실제 60분 실행은 아닙니다.


## 2026-11-29 · PROJECT INFINITY Phase 3 — Advanced logistics

### 자동화 설비의 실제 물류 동작

- **분류기:** 아이템 ID, 자원 분류(`RESOURCE.kind`), 최소 품질, 최소 순도 규칙. 규칙 통과 화물은 정면, 불합격 화물은 오른쪽 출구로 전달
- **합류기:** FIFO 화물 대기열. 최대 24개 패킷 / 총 5,000 아이템 유닛. 화물별 품질·순도·합성 여부·스택 ID 보존
- **분배기:** 인접한 출구의 실제 수용 가능 여부를 검사하고 비어 있는 경로를 라운드로빈 순환 선택. 막힌 출구는 건너뜀
- **출하 센터:** 제품과 배치 수량을 지정하는 계약 기반 출하. 다음 화물은 운송 중에도 FIFO 대기열에 보관하고, 운송 도착 후에만 정산
- **대량 운송:** 컨베이어 한 묶음이 계약 잔량보다 크면 계약에 필요한 수량만 배치에 싣고 나머지는 다음 배치용 FIFO 대기열에 유지
- **생산 설비 입력:** 창고 자동 보충 또는 컨베이어 전용 모드. 컨베이어 전용에서는 창고 직접 인출과 수동 창고 투입을 차단하며 입력 버퍼의 원료만 소비
- **전력/자동화:** 물류 장비도 80% 전력 조건을 적용하고, 전력 부족 또는 공장 자동화 정지 중에는 신규 화물을 받지 않음
- **저장 안전:** 대기열 수량·패킷 한도, 분류 규칙, 계약 제품, 진행 중 화물 manifest를 저장 직전에 검증. 설비 해체 시 출력·입력·대기 화물을 창고로 반환하고 운송 중인 화물의 해체는 차단

**운송 모델의 한계:** 출하 센터는 정해진 운송 시간 뒤 도착·정산하는 게임 내 화물 계약 모델입니다. 트럭·기차 모델, 실제 월드 도로/철도 경로 탐색, 다중 물류 허브 간 네트워크 계약, 외부 시장의 동적 수요·가격은 이번 단계의 범위가 아닙니다.

### Phase 3 검증 결과

- GitHub Actions [run #46233071157](https://github.com/Rockey-Jason/doldol-site/actions/runs/46233071157): `validate-web-game` 성공, `browser-regression` 성공
- Node 단위 테스트 **85/85 통과**
- Browser E2E에서 데스크톱 및 모바일 에뮬레이션 WebGL, 분류기 규칙·분배기 출구 우회·합류기 FIFO·전력 차단/복구·출하 대기열/운송 완료·벨트 전용 투입을 검증
- 가상 시뮬레이션 **36,000 고정 틱**, 철판 **296개** 생산 및 원장 정합성 검사 통과
- 모바일은 390×844 브라우저 에뮬레이션이며 실기기 검증이 아닙니다. 36,000틱은 실제 벽시계 60분 내구 테스트가 아닙니다.


## 2026-11-29 · PROJECT INFINITY Phase 3–4 업데이트

### Phase 3 — 고급 물류
- 품목/분류/최소 품질·순도 기준 분류기, bounded FIFO 합류기, 가용 출구를 순환 선택하는 분배기
- 제품·배치 수량 기반 배송 계약, 운송 시간 후 정산, 잔여 화물 보존
- 창고 자동 공급과 컨베이어 전용 투입 모드 분리

### Phase 4 — 유체 품질·유량 제어
- 새 월드의 수원(8–50ppm)과 유정(25–100ppm)에 시드 기반 오염도를 부여하며, 기존 세이브의 누락 값은 0ppm으로 처리
- 펌프 원료, 탱크 인출, 누출, 탱크 저장 유량을 기준으로 오염 질량(mg)을 추적하고 네트워크 출력 농도를 산출
- 정밀 유체 필터는 전력 비율 80% 이상에서만 작동하고, 정화 효율·처리 유량·매체 포화도·최대 포집량을 적용
- 기본 필터 매체 용량은 50,000mg이며 소모된 매체는 석탄 2개와 구리 전선 1개로 교체
- 파이프마다 최대 유량(L/s)을 설정할 수 있고, 연결망의 가장 낮은 파이프 한도가 소비 공급과 탱크 충전을 제한
- 탱크는 기존 재고와 신규 유체의 오염도를 질량 기준으로 혼합하며, 저장 전 검증에서 오염도·필터 수명·유량 한계를 확인
- 운영 패널에 네트워크 ppm, 정화량, 필터 포화 상태를 표시하고 설비 상세에서 필터 교체와 파이프 유량 조정 지원

**범위:** 이는 고정 간격 기반의 결정론적 품질·유량 모델입니다. 실제 CFD, 증기 체적 팽창·압축성, 전체 화학 반응 네트워크는 다음 개발 범위이며 완료로 간주하지 않습니다.


## 2026-11-29 · PROJECT INFINITY Fluid Phase 5 — 증기 생성과 응축

- **산업 증기 보일러:** 연결된 물 네트워크에서 전력·압력 조건에 맞는 물을 입력 버퍼로 받고 100°C까지 가열한 뒤 증기 출력 버퍼에 저장
- **증기 응축기:** 증기 네트워크에서 유체를 받아 80°C까지 냉각한 뒤 물로 회수. 게임 등가 유량 기준 95% 회수율이며 나머지 5%는 전환 손실 원장에 누적
- **독립 버퍼:** 두 설비 모두 입력·출력 버퍼의 용량과 현재량을 저장하고, 출력은 기존 파이프망이 수용하는 유량만큼만 배출
- **품질 보존:** 원천 ppm을 오염물 질량(mg)으로 환산해 보일러·응축기 사이에서 유지하고, 후속 필터 및 탱크의 혼합 계산에 연결
- **공정 안전:** 전력 비율 80% 미만이면 변환을 멈추며, 출력 버퍼가 가득 차면 입력 소비와 변환을 대기. 유체 버퍼가 남은 설비는 해체를 막아 분수 리터 단위 손실 방지
- **저장 검증:** 입력·출력 버퍼 상한, 오염물 질량, 공정 온도, 누계 변환량과 손실량 검증
- **운영 UI:** 유체 대시보드와 설비 상세에서 입력/출력 네트워크, 온도, 버퍼 잔량, 누계 변환량 및 손실량 확인

**물리 모델 경계:** 증기와 물은 게임 내 등가 리터 단위로 전환됩니다. 실제 열역학적 증기 팽창, 압력-온도 상평형, 응축 잠열, CFD를 계산하는 시뮬레이터는 아닙니다.


## PROJECT INFINITY — Global PHASE 1: Complete Fluid System

The fluid simulation supports seven typed fluids: water, coolant, steam, fuel, chemical solution, liquid doronium and special coolant.

Ten installable facilities are available: pipe, pump, valve, tank, filter, cooler, heater, distributor, boiler and condenser. Compatible orthogonally adjacent ports form a network; different fluid types do not merge, and a closed valve isolates its downstream connection.

### Supply and production rules

- Volumes use litres (L), flow rates use L/s, and pressure uses kPa on the game's deterministic fixed simulation tick.
- Water and fuel pumps draw only from finite mapped world sources. The other fluid types can be supplied by transferring their matching inventory fluid items into tanks, or through finite process output buffers such as the boiler/condenser chain.
- Tank transfers consume or return matching fluid inventory in 10L increments and respect each tank's capacity.
- Multiple consumers share one finite network. Priority tiers are honored; consumers at the same priority receive a proportional share based on their requested quantity.
- Machines receive only the fluid delivered in that tick. A shortage reduces production progress; missing fluid is not synthesized.
- Pipe pressure and flow ratings constrain network movement. Pressure and actual use wear pipe condition; damaged or broken pipes reduce service flow and can leak finite fluid.
- Pumps wear while actually extracting fluid. A pump at zero condition enters BROKEN state and stops extracting until repaired.
- Pipe and pump repairs are available in the facility inspector. Pipe repair costs one iron plate and one wire; pump repair costs three iron plates and two wire.
- Heaters and coolers change temperature only while fluid is moving and are limited by their configured thermal throughput. Tanks blend incoming and stored temperature by volume.
- Filter media has finite capacity. Captured contaminant mass and contaminant mass lost through leaks are recorded separately.
- The boiler converts buffered water to steam; the condenser converts buffered steam to water with a 95% equivalent-volume recovery. Both use finite input/output buffers and the output connects to a typed downstream network.
- A tank containing fluid or a converter with buffered fluid cannot be demolished until its contents are recovered.

### Simulation boundary

This is a deterministic, litre-based gameplay network, not a continuous fluid-dynamics solver. It models finite source extraction, graph connectivity, pressure/flow ratings, storage, shared allocation, equipment wear, leakage, contaminant mass accounting, throughput-limited temperature handling and buffer-limited phase conversion. It does not claim continuous CFD, gas compressibility, exact steam expansion or latent-heat thermodynamics, phase-equilibrium calculations, or a complete chemical kinetics solver.


## PROJECT INFINITY — Global PHASE 2: Mine Exploration

The mine system expands the existing five independent mines, each with five saved depth levels, into a layered exploration and extraction loop.

### Underground generation
- Five mine entrances remain independent. Each mine is generated from its own deterministic seed and retains separate terrain, deposits, statistics, equipment and elevator buffers.
- Every level stores a geology record for each cell in the 40 × 24 underground grid. Rock strata include granite, limestone, basalt, shale and sandstone, with depth and hardness values.
- Cave branches and irregular chambers are generated deterministically. Natural chambers receive a connecting gallery to the main tunnel so they can be reached from the entrance.
- Each level includes underground water cells and pools; water cells can be calm or stream-like.
- New ore deposits are clustered inside solid rock instead of being placed on open tunnel floor. Vein cells share a stable vein ID and a narrow (one-cell) or wide (two-cell) classification.

### Exploration and excavation
- The scanner is selectable from the tool hotbar (keyboard shortcut 6) and the Mine panel. Scanning marks hidden veins as discovered but does not expose, mine or transfer their ore.
- A discovered vein remains embedded in rock until a connected cell is excavated. The pickaxe can open ordinary rock up to its strength rating; the dedicated excavator has a higher excavation rating for harder rock.
- Opening a rock cell changes the actual tunnel map and exposes only the deposit at that cell. Manual mining is blocked until the deposit has been discovered and exposed.

### Mine-only equipment and logistics
Five mine-local machine types can be installed on open tunnel cells:

| Equipment | Operation |
|---|---|
| Underground excavator | Opens adjacent discovered vein cells |
| Ore drill | Extracts exposed ore into a finite raw-output buffer |
| Crusher | Converts raw drill output to crushed ore packets |
| Ore sorter | Sorts crushed packets and improves quality/purity metadata |
| Mine hauler | Moves sorted ore to that mine level's transport buffer |

- Equipment runs only when the shared factory power budget has enough spare generation for the installed mine load. Below the 80% operating threshold, equipment pauses instead of consuming nonexistent power.
- Machine buffers have finite capacities. Input/output items do not duplicate when a downstream machine is full or lacks input.
- The Mine panel reports per-level hidden/exposed deposits, geology, water, installed equipment, current status, power demand and transport stock.
- Sorted cargo can be transferred to the existing elevator buffer for the selected mine and level. The same ore ID and quality/purity values are retained in the warehouse path.

### Save compatibility
- The world save version advances to 7. Each mine and level stores its tunnel map, geology, water, hidden deposits, excavated cells, machine state and local transport buffer.
- Existing legacy deposits remain revealed if they were already on a saved tunnel. Previously mined amounts and per-mine progress are retained. New generated hidden veins are backfilled without placing them in existing walkable tunnels.
- Mine selection and level state remain isolated; cargo from one mine cannot appear in another mine's buffer.

### Simulation boundary
This is a deterministic grid-based exploration and production simulation. It does not model continuous geological stress, realistic 3D voxel fracture physics, underground hydrology CFD, real-world geophysical surveying, or full rock-mechanics material failure. Vein size, hardness, cave layout and water are game-world properties generated from a persisted deterministic seed.
