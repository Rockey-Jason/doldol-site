export const ACADEMY_SCHEMA_VERSION = 1;
export const ACADEMY_STORAGE_KEY = "doronium_factory_academy_v1";

export const ACADEMY_PHASES = [
  { id: 1, title: "공장 기초", subtitle: "부지부터 첫 제품까지" },
  { id: 2, title: "공장 설계", subtitle: "배치와 생산능력" },
  { id: 3, title: "자동화", subtitle: "물류와 제어" },
  { id: 4, title: "운영 전문가", subtitle: "사람·품질·설비" },
  { id: 5, title: "스마트 팩토리", subtitle: "데이터와 경영" },
  { id: 6, title: "산업 혁신", subtitle: "디지털 트윈과 확장" }
];

export const ACADEMY_STEP_LABELS = [
  "개념 이해", "실제 사례", "게임 실습", "문제 해결", "실제 적용", "평가"
];

export const ACADEMY_LESSONS = [
  {
    id: "stage-01", phase: 1, title: "첫 번째 공장과 부지 조사", subtitle: "공장을 짓기 전에 땅부터 이해하기",
    objective: "생산에 필요한 공급·운송·기반시설·확장 조건을 비교해 후보 부지를 평가한다.",
    concept: "공장 입지는 땅값 하나로 결정하지 않는다. 원자재 공급처, 고객과 출고 경로, 도로·전력·용수 같은 기반시설, 인력 접근성, 환경 영향, 향후 확장 공간을 함께 검토한다. 후보지를 같은 평가표로 비교해야 편견을 줄일 수 있다.",
    example: "가상의 A 부지는 임대료가 낮지만 원자재 창고에서 멀고 전력 증설이 어렵다. B 부지는 임대료가 조금 높지만 도로와 전력 인입이 가깝다. 장기 운영비와 납기 위험까지 합쳐 판단해야 한다.",
    simulation: "게임의 후보 부지를 조사한다. 공급처·출고 방향·전력 접근성·평탄한 작업 공간을 지도에 표시하고, 생산 구역과 확장 여유 공간을 나눠 본다.",
    diagnosis: "운송 거리를 줄이려고 건물을 부지 경계까지 붙이면 확장 공간, 소방 접근, 유지보수 공간이 사라질 수 있다. 초기 배치에서 여유 공간을 남겼는지 확인한다.",
    application: "실제 후보지를 조사할 때는 현장 실측, 지자체 용도지역, 전력·용수 공급 가능 여부, 환경·교통 조건을 관계 기관과 확인한다. 지도만 보고 토목·건축 가능 여부를 단정하지 않는다.",
    assignment: "후보지 2곳을 고르고 원자재 접근, 출고, 전력·용수, 환경, 확장성 항목에 1~5점을 부여해 비교표를 만든다.",
    question: "공장 후보지를 비교할 때 가장 타당한 방법은?",
    options: ["임대료가 가장 싼 곳을 고른다", "원자재·출고·기반시설·환경·확장 조건을 함께 비교한다", "현재 비어 있는 땅이면 조건을 확인하지 않아도 된다", "건물 외관이 가장 좋은 곳을 고른다"],
    answer: 1,
    explanation: "입지는 초기 비용뿐 아니라 물류, 기반시설, 규제, 환경, 확장성까지 고려해야 한다."
  },
  {
    id: "stage-02", phase: 1, title: "제품 구조와 BOM", subtitle: "무엇을 얼마나 써서 만드는가",
    objective: "제품 구성품과 단위 소요량을 BOM으로 표현하고 생산 수량에 맞춰 자재를 계산한다.",
    concept: "BOM(Bill of Materials)은 제품 한 단위를 만들기 위해 필요한 부품·원재료와 수량을 정리한 목록이다. 다단계 BOM은 완제품, 조립품, 부품 순서로 구조를 나누며, 폐기·수율이 있으면 실제 투입량을 별도로 반영한다.",
    example: "문구 정리 키트 한 개에는 바닥판 1개, 측면 부품 2개, 칸막이 2개, 부속품 봉투 1개, 포장 상자 1개가 필요하다. 20개를 만들면 각 단위 소요량에 20을 곱한다.",
    simulation: "아래 BOM 계산 실습에서 생산 수량을 바꾸어 총 필요 부품 수량을 계산한다. 구성품 목록과 단위 수량을 저장해 다음 설계에서 재사용한다.",
    diagnosis: "완제품 주문량만큼 원자재를 준비하면 가공 손실, 불량, 안전재고가 누락될 수 있다. 기본 BOM과 추가 여유분을 구분해 계획한다.",
    application: "실제 BOM에는 품목 코드, 개정 번호, 단위, 대체품, 유효기간, 수율과 승인 상태를 기록한다. 설계 변경이 생산 현장에 전달되었는지 확인한다.",
    assignment: "문구 정리 키트 140개를 생산할 때 각 구성품의 필요 수량을 계산하고, 실제 구매 전 확인해야 할 항목을 3개 적는다.",
    question: "제품 한 개에 측면 부품 2개가 필요하다. 140개를 만들 때 필요한 측면 부품은?",
    options: ["70개", "140개", "280개", "420개"],
    answer: 2,
    explanation: "단위 소요량 2개 × 생산 수량 140개 = 280개다. 구매 계획에는 수율과 안전재고를 추가 검토한다."
  },
  {
    id: "stage-03", phase: 1, title: "공정 흐름과 생산 순서", subtitle: "입고에서 출고까지",
    objective: "제품이 공장을 통과하는 제조 순서를 정의하고 각 단계의 입출력을 구분한다.",
    concept: "공정 흐름은 원재료가 완제품이 되기까지 거치는 작업의 순서다. 일반적인 흐름은 입고, 입고 검사, 자재 준비, 가공·조립, 공정 검사, 포장, 완제품 보관, 출고로 구성할 수 있다. 제품 특성에 따라 공정과 검사 위치는 달라진다.",
    example: "문구 키트 공장은 부품이 입고되면 수량·손상 여부를 확인하고, 조립에 필요한 수량만 작업장으로 공급한다. 조립 후 치수와 구성품을 검사하고 포장해 완제품 창고로 옮긴다.",
    simulation: "게임에서 입고·창고·가공·검사·포장·출고 구역을 순서대로 연결한다. 각 공정에서 무엇이 들어오고 무엇이 나가는지 메모한다.",
    diagnosis: "검사 단계를 완전히 생략하면 불량이 다음 공정이나 고객에게 이동할 수 있다. 반대로 같은 검사를 불필요하게 반복하면 처리시간과 비용이 증가한다.",
    application: "실제 공정표에는 공정명, 작업 설명, 사용 설비, 투입·산출물, 검사 기준, 작업시간, 담당 역할을 기록한다.",
    assignment: "자신이 만들 제품 하나를 정하고 최소 6개 공정으로 흐름도를 작성한 뒤, 품질 확인이 필요한 위치를 표시한다.",
    question: "원재료가 공장에 도착한 직후 일반적으로 먼저 확인해야 할 것은?",
    options: ["완제품 포장", "입고 수량과 품질 상태", "판매 가격", "폐기물 처리"],
    answer: 1,
    explanation: "입고 검사는 규격·수량·손상·서류가 맞는지 확인해 부적합 자재가 공정에 들어가는 것을 막는다."
  },
  {
    id: "stage-04", phase: 2, title: "공장 배치와 동선", subtitle: "공간을 흐름에 맞게 설계하기",
    objective: "공정 순서, 자재 이동, 작업자 접근, 안전 통로와 확장 여유를 반영해 구역을 배치한다.",
    concept: "공장 레이아웃은 설비와 부서의 위치를 정하는 일이다. 공정 순서에 맞는 배치는 불필요한 이동과 역류를 줄일 수 있지만, 생산량·제품 종류·작업자·안전·유지보수·향후 변경 가능성도 함께 고려해야 한다.",
    example: "입고장과 원자재 창고를 가까이 두고, 자재 준비→조립→검사→포장→완제품 창고→출고 방향으로 흐름을 만든다. 지게차·작업자 통로와 설비 정비 공간은 별도로 확보한다.",
    simulation: "실습 배치도에서 8개 생산 구역과 보행 통로를 배치한다. 구역을 옮기면 공정 사이의 맨해튼 이동거리가 다시 계산된다.",
    diagnosis: "공정끼리 붙이는 것만 최적화하면 작업자와 운송 차량이 같은 좁은 통로를 공유할 수 있다. 교차 지점과 비상 접근을 별도로 검토한다.",
    application: "실제 배치 검토에는 축척이 있는 도면, 실측 치수, 장비 설치·정비 공간, 사람·차량 동선, 피난 및 소방 요구조건이 필요하다.",
    assignment: "배치도에서 자재 흐름의 역방향 이동을 줄이고, 생산 구역과 분리된 통로를 최소 4칸 이상 확보한다.",
    question: "생산 구역을 배치할 때 가장 바람직한 원칙은?",
    options: ["모든 기계를 한곳에 겹쳐 놓는다", "공정 흐름과 작업·운송·안전 동선을 함께 고려한다", "작업자 통로를 없애 공간을 최대화한다", "출고장을 원자재 입고장보다 반드시 먼저 통과하게 한다"],
    answer: 1,
    explanation: "레이아웃은 이동 효율과 함께 사람의 안전, 설비 접근, 피난, 향후 변경 가능성을 고려해야 한다."
  },
  {
    id: "stage-05", phase: 2, title: "Takt Time과 생산능력", subtitle: "주문 속도에 맞춰 생산하기",
    objective: "가용 생산시간과 수요로 Takt Time을 계산하고 사이클 타임 및 병목 공정을 비교한다.",
    concept: "Takt Time은 고객 수요를 맞추기 위해 완제품을 어느 간격으로 내보내야 하는지 보여준다. 계산은 순수 가용 생산시간 ÷ 고객 수요다. Cycle Time은 실제 공정이 한 단위를 처리하는 데 걸리는 시간이다. 두 값의 단위와 측정 범위를 일치시켜 비교한다.",
    example: "하루 가용시간 420분, 하루 주문 140개라면 Takt Time은 3분/개다. 조립 Cycle Time이 4분이면 한 개의 조립 설비로는 목표 속도를 따라가기 어렵다.",
    simulation: "생산능력 도구에서 가용시간, 주문량, 공정별 사이클 타임과 병렬 설비 수를 바꿔 생산 가능량과 병목을 확인한다.",
    diagnosis: "평균값만 보면 교대 전후, 휴식, 교체, 고장으로 발생하는 손실을 놓칠 수 있다. 계획 가동시간과 실제 가동시간을 구분한다.",
    application: "실제 라인 밸런싱에서는 공정별 작업 요소를 측정하고, 품질·안전 기준을 유지하면서 작업 분배나 병렬 설비를 검토한다.",
    assignment: "가용시간 420분과 수요 140개를 입력하고, 조립 4분 공정에 병렬 작업대를 추가했을 때 목표를 충족하는지 비교한다.",
    question: "하루 가용시간이 420분이고 주문량이 140개일 때 Takt Time은?",
    options: ["2분/개", "3분/개", "4분/개", "6분/개"],
    answer: 1,
    explanation: "420분 ÷ 140개 = 3분/개다. 조립이 4분이라면 단일 작업대의 사이클이 Takt보다 느려 병목이 된다."
  },
  {
    id: "stage-06", phase: 2, title: "전력과 기반시설", subtitle: "공장이 멈추지 않게 공급하기",
    objective: "설비별 전력 수요를 합산하고 공급 여유, 피크 수요, 정전 대응을 계획한다.",
    concept: "전력·용수·압축공기·환기·배수 같은 유틸리티는 생산설비가 작동하도록 공급하는 기반시설이다. 설비 명판의 정격, 동시 사용률, 피크 수요, 기동전류, 품질 조건과 공급 신뢰성을 고려한다.",
    example: "가동 설비가 각각 4kW, 3kW, 5kW를 요구하면 단순 동시 수요는 12kW다. 실제 설계 용량은 역률, 기동 특성, 동시율, 증설 여유와 관련 규정을 고려해 전문가가 산정한다.",
    simulation: "게임의 발전기와 소비 설비를 연결하고 전력 균형을 확인한다. 한 구역의 부하가 늘어날 때 필수 설비와 일반 설비의 우선순위를 조정한다.",
    diagnosis: "평균 소비량만 보고 공급 설비를 정하면 여러 기계가 동시에 켜질 때 차단이나 전압 저하가 발생할 수 있다.",
    application: "실제 전기 설비는 전기기술자·전문업체가 부하 목록, 보호협조, 접지, 배선, 비상전원, 법규 적합성을 검토해야 한다.",
    assignment: "세 설비의 정격 전력을 합산하고, 피크 부하를 줄이기 위해 가동 순서를 바꿀 수 있는 설비를 구분한다.",
    question: "전력 공급 용량을 계획할 때 무엇을 함께 봐야 하는가?",
    options: ["설비 한 대의 전력만", "평균 수요만", "동시·피크 수요와 기동 특성 및 여유", "건물 외벽 색상"],
    answer: 2,
    explanation: "설비가 동시에 가동하거나 기동할 때의 피크 수요와 안전한 설계 여유를 확인해야 한다."
  },
  {
    id: "stage-07", phase: 3, title: "컨베이어와 내부 물류", subtitle: "자재가 막히지 않게 이동시키기",
    objective: "자재 흐름, 버퍼, 분기·합류와 운송 병목을 이해한다.",
    concept: "내부 물류는 자재와 제품을 공정 사이에 이동시키는 활동이다. 컨베이어는 반복적이고 경로가 비교적 고정된 이동에 적합하다. 버퍼는 공정 간 속도 차이를 흡수하지만, 과도한 재공품과 공간 점유를 만들 수 있다.",
    example: "조립기가 검사기보다 빠르면 검사기 앞에 재공품이 쌓인다. 제한된 버퍼와 생산 제어를 사용해 과잉 생산을 막고 정체 원인을 확인한다.",
    simulation: "컨베이어를 생산 설비 사이에 설치하고 입출력 버퍼를 관찰한다. 목적지 저장공간이 찼을 때 생산이 멈추는지 확인한다.",
    diagnosis: "컨베이어 속도만 높이면 병목이 사라지는 것은 아니다. 최종 출구·저장 공간이 부족하면 정체 위치만 이동한다.",
    application: "실제 물류 설계에서는 최대·평균 처리량, 포장 단위, 경로 교차, 유지보수 접근, 안전 가드와 비상정지 등을 고려한다.",
    assignment: "생산 라인 중 버퍼가 필요한 위치 한 곳을 정하고, 버퍼가 가득 찼을 때의 제어 규칙을 작성한다.",
    question: "버퍼를 사용하는 주된 목적은?",
    options: ["모든 재고를 무한정 쌓기", "공정 간 속도 차이를 제한된 범위에서 흡수하기", "품질 검사를 없애기", "전력 소비를 0으로 만들기"],
    answer: 1,
    explanation: "버퍼는 공정 변동을 완화하지만 크기와 보충 규칙을 관리해야 한다."
  },
  {
    id: "stage-08", phase: 3, title: "로봇·센서·자동화", subtitle: "반복 작업을 안전하게 자동화하기",
    objective: "자동화 대상, 센서 피드백, 제어 조건과 사람의 개입 지점을 구분한다.",
    concept: "자동화는 반복성·변동성·품질·안전·투자비를 고려해 선택한다. 센서는 현재 상태를 측정하고 제어기는 조건에 따라 구동기를 명령한다. 인터록은 안전·공정 조건이 충족되지 않을 때 동작을 제한한다.",
    example: "부품이 올바른 위치에 있는지 센서가 확인한 뒤 조립기를 작동시킨다. 부품이 없거나 보호문이 열려 있으면 작업을 시작하지 않도록 설계한다.",
    simulation: "자동 분류기와 로봇 설비를 생산 흐름에 추가하고, 입력 조건이 만족되지 않을 때 대기하는 동작을 실습한다.",
    diagnosis: "자동화 장비를 추가했다고 모든 문제가 해결되지는 않는다. 공급 변동, 센서 오검출, 설비 정비, 작업자 교육과 비상 대응을 함께 준비한다.",
    application: "실제 산업용 로봇 셀은 위험성 평가와 안전 설계가 선행되어야 한다. 임의로 보호장치를 우회하거나 인터록을 해제해서는 안 된다.",
    assignment: "자동화할 반복 작업 하나를 고르고, 필요한 입력 센서·동작 조건·정지 조건·작업자 확인을 적는다.",
    question: "자동화 장비를 작동시키기 전에 보호문 상태를 확인하는 기능은 무엇과 가장 관련이 깊은가?",
    options: ["인터록", "제품 광고", "재고 가격", "색상 테마"],
    answer: 0,
    explanation: "인터록은 정해진 조건이 충족되지 않으면 위험한 동작이 시작되지 않도록 하는 제어 원리다."
  },
  {
    id: "stage-09", phase: 3, title: "창고와 재고관리", subtitle: "필요한 재료를 필요한 때에",
    objective: "원자재·재공품·완제품 재고와 보충 정책, FIFO, 재고 정확도를 이해한다.",
    concept: "재고는 원자재, 재공품(WIP), 완제품으로 나눠 관리한다. 재고가 너무 적으면 생산 중단 위험이 커지고 너무 많으면 자금과 공간이 묶인다. FIFO는 먼저 들어온 재고를 먼저 사용하는 관리 원칙이며, 품목 특성과 추적 요건에 맞게 적용한다.",
    example: "주요 부품의 공급 리드타임이 길고 하루 사용량이 일정하다면 재주문점과 안전재고를 검토한다. 실제 수량과 시스템 수량을 정기적으로 대조한다.",
    simulation: "입고·완제품 창고를 운영하고 재고가 부족하거나 출구가 막히는 상황을 해결한다. 보충 경고를 설정해 생산 중단을 예방한다.",
    diagnosis: "재고 총량만 보면 어떤 공정에서 어떤 품목이 부족한지 알 수 없다. 품목별 위치, 로트, 보류 상태, 예약 수량을 구분한다.",
    application: "실제 창고는 품목 마스터, 로트 추적, 보관 조건, 재고 실사, 선입선출 또는 유효기간 우선 출고 규칙을 정의한다.",
    assignment: "생산에 꼭 필요한 부품 3개를 정하고, 공급 리드타임과 사용량을 고려해 재고 부족 경고 기준을 만든다.",
    question: "FIFO의 기본 원칙은?",
    options: ["나중에 입고한 재고를 먼저 사용한다", "먼저 입고한 재고를 먼저 사용한다", "재고를 기록하지 않는다", "모든 자재를 한 장소에 섞어 둔다"],
    answer: 1,
    explanation: "FIFO는 First In, First Out으로 먼저 들어온 재고를 먼저 출고하는 방식이다."
  },
  {
    id: "stage-10", phase: 4, title: "인력과 작업환경", subtitle: "사람이 안전하고 편하게 일하도록",
    objective: "작업량, 역량, 표준작업, 인체공학과 교육을 생산계획에 포함한다.",
    concept: "사람은 생산 시스템의 핵심 요소다. 업무량과 숙련도를 고려해 배치하고, 표준작업·교대 인수인계·교육·휴식·작업환경을 설계해야 한다. 인체공학은 반복 동작, 자세, 중량물 취급, 작업 높이와 도달 범위를 검토한다.",
    example: "조립 공정의 물품을 작업자 뒤쪽 바닥에 놓으면 반복 회전과 허리 굽힘이 늘어난다. 작업대 높이와 자재 위치를 조정하면 피로와 오류를 줄일 수 있다.",
    simulation: "작업장을 작업자·설비·자재 위치로 구성하고, 이동이 길거나 반복되는 지점을 찾아 배치를 수정한다.",
    diagnosis: "생산 목표를 높이기 위해 휴식과 교육을 줄이면 피로, 오류, 사고 가능성이 커질 수 있다. 사람의 안전과 실제 작업 한계를 우선한다.",
    application: "실제 인력 계획은 노동시간, 자격·교육, 교대, 작업부하, 작업환경 측정과 관련 법규를 확인한다.",
    assignment: "작업 한 곳을 선택해 작업자가 자주 이동하는 이유를 기록하고, 작업대·도구·자재 위치를 개선하는 방안을 적는다.",
    question: "인체공학적 작업환경 개선의 목적은?",
    options: ["작업자를 더 오래 쉬지 못하게 하는 것", "불필요한 부담과 위험을 줄이고 작업 수행을 돕는 것", "작업 통로를 줄이는 것", "교육을 생략하는 것"],
    answer: 1,
    explanation: "인체공학은 작업을 사람에게 맞춰 부담과 오류를 줄이고 안전한 수행을 돕는다."
  },
  {
    id: "stage-11", phase: 4, title: "품질관리와 위험성평가", subtitle: "문제가 발생하기 전에 찾기",
    objective: "입고·공정·최종 검사와 위험요인 파악, 위험성 판단, 개선 및 기록을 익힌다.",
    concept: "품질관리는 요구사항을 충족하는 제품을 일관되게 만드는 활동이다. 입고 검사, 공정 중 검사, 최종 검사와 부적합 원인 분석을 연결한다. 위험성평가는 작업의 유해·위험요인을 찾고 위험 수준을 판단해 감소대책을 실행·기록·공유하는 과정이다.",
    example: "조립 치수가 반복적으로 벗어나면 최종 검사에서 걸러내는 데 그치지 않고 작업 조건, 부품 편차, 설비 상태와 측정 방법을 조사한다.",
    simulation: "입고 검사, 공정 검사, 최종 검사 위치를 정하고 불량이 발견되면 해당 로트를 보류한 뒤 원인을 조사한다. 안전 통로와 위험 구역도 표시한다.",
    diagnosis: "검사 장비의 교정 상태가 잘못되면 합격·불합격 판정 자체가 틀릴 수 있다. 측정 방법과 기준의 최신성을 확인한다.",
    application: "현장 위험성평가는 해당 사업장의 실제 작업과 설비를 바탕으로 담당자·작업자가 함께 수행하고, 관련 법령과 전문 지침을 확인한다. 게임은 법적 적합성 판단을 대신하지 않는다.",
    assignment: "한 공정의 품질 위험 1개와 안전 위험 1개를 찾고, 원인·영향·예방 또는 감소대책·기록 방법을 작성한다.",
    question: "위험성평가를 시작할 때 가장 먼저 해야 할 핵심 활동은?",
    options: ["위험요인을 파악한다", "문제가 생길 때까지 기다린다", "경고 표지를 모두 지운다", "평가 기록을 삭제한다"],
    answer: 0,
    explanation: "위험성평가는 유해·위험요인을 파악하고 위험성을 판단한 뒤 감소대책을 수립·실행하고 기록·공유하는 흐름으로 진행한다."
  },
  {
    id: "stage-12", phase: 4, title: "설비 유지보수", subtitle: "고장 전에 상태를 관리하기",
    objective: "고장 후 수리, 예방정비, 상태기반 정비의 차이를 이해하고 정비 계획을 수립한다.",
    concept: "유지보수는 설비의 기능과 안전 상태를 유지하는 활동이다. 고장 후 정비는 이미 문제가 생긴 뒤 수리한다. 예방정비는 시간·사용량 기준으로 점검하고, 상태기반 정비는 진동·온도·소음 등 상태 정보를 보고 정비 시점을 판단한다.",
    example: "모터 베어링 온도가 평소 추세에서 벗어나면 원인을 조사하고 계획 정비를 검토한다. 무조건 부품을 즉시 교체하기보다 측정의 신뢰도와 제조사 기준을 확인한다.",
    simulation: "설비 상태와 정비 일정을 확인한다. 예방정비로 멈춤 시간을 계획하고 예비 부품과 수리 시간을 확보한다.",
    diagnosis: "정비를 미루면 고장이 커질 수 있지만, 무조건 너무 자주 분해하면 추가 고장과 불필요한 비용이 발생할 수 있다.",
    application: "실제 정비계획은 제조사 매뉴얼, 설비 중요도, 고장 이력, 작업허가, 에너지 차단 절차와 정비 인력 자격을 바탕으로 수립한다.",
    assignment: "중요 설비 하나를 고르고 일일 점검, 주기 점검, 상태 이상 시 조치, 정비 후 확인 항목을 표로 작성한다.",
    question: "예방정비의 기본 목적은?",
    options: ["고장이 발생한 뒤에만 대응한다", "계획된 점검과 교체로 고장 가능성을 줄인다", "정비 기록을 남기지 않는다", "설비를 계속 과부하 상태로 운전한다"],
    answer: 1,
    explanation: "예방정비는 고장 전에 계획된 점검과 정비를 수행해 신뢰성을 높이는 방식이다."
  },
  {
    id: "stage-13", phase: 5, title: "통합 자동화와 공정 제어", subtitle: "기계 하나가 아니라 라인 전체를 제어하기",
    objective: "생산 설비 간 신호, 상태 전이, 인터록과 예외 처리를 이해한다.",
    concept: "통합 자동화는 설비·센서·제어기·상위 시스템이 일관된 신호와 상태를 주고받도록 만드는 일이다. 설비의 준비, 운전, 대기, 고장, 정지 상태를 명확히 하고 예외 상황에서 안전한 상태로 전환하도록 한다.",
    example: "상류 설비는 하류 설비가 받을 준비가 되었을 때만 제품을 보낸다. 하류 버퍼가 가득 차면 상류 설비가 정지하거나 제한된 버퍼로 전환한다.",
    simulation: "생산라인에 공급·수요 조건과 정지 규칙을 설정한다. 컨베이어 막힘, 전력 부족, 설비 정지 시 제품이 복제되거나 사라지지 않는지 관찰한다.",
    diagnosis: "설비마다 서로 다른 신호 이름과 타임아웃 규칙을 사용하면 연동 오류가 생긴다. 공통 상태와 오류 코드를 정의한다.",
    application: "실제 통합은 제어 시스템의 네트워크, 접근 권한, 변경관리, 안전 기능과 운영 절차를 검토한 후 수행한다.",
    assignment: "상류 기계·컨베이어·하류 기계의 정상 흐름과 막힘 상태 흐름을 각각 4단계 이내로 표현한다.",
    question: "하류 버퍼가 가득 찼을 때 상류 설비가 취해야 할 가장 합리적인 동작은?",
    options: ["제품을 무한히 밀어 넣는다", "상류 공급을 제한하거나 안전하게 대기한다", "완제품을 삭제한다", "경고 상태를 무시한다"],
    answer: 1,
    explanation: "하류가 받을 수 없는 상태라면 상류의 공급을 제한해 과잉 재공품과 막힘을 방지한다."
  },
  {
    id: "stage-14", phase: 5, title: "원가·계약·공장 경영", subtitle: "많이 만드는 것보다 잘 운영하기",
    objective: "재료비·인건비·에너지·유지보수·재고·납기를 하나의 운영 판단으로 연결한다.",
    concept: "공장 경영은 생산량뿐 아니라 원가, 현금흐름, 납기, 품질, 재고, 설비투자와 계약 위험을 함께 관리한다. 제품 단위 원가는 직접재료·직접노무·제조간접비 등을 기준과 범위에 맞게 배부해 계산한다.",
    example: "판매가격이 올라도 불량과 긴급 운송, 과잉재고가 늘면 실제 이익은 감소할 수 있다. 주문을 수락하기 전에 생산능력과 자재 조달 가능성을 검토한다.",
    simulation: "산업 계약을 받아 원자재·포장·운송비를 계산하고, 생산 및 배송 일정이 현실적인지 검토한다.",
    diagnosis: "매출액만 성과로 보면 할인, 운송비, 재작업, 폐기와 현금 회수 지연을 놓칠 수 있다.",
    application: "실제 기업의 원가 계산과 회계 처리는 산업·회계 기준, 재고 평가 정책, 계약조건을 따라야 한다. 이 게임의 통화는 교육용 가상 수치다.",
    assignment: "제품 한 단위의 재료비, 작업비, 에너지·간접비를 구분하고 가격 변경이 수익에 미치는 영향을 설명한다.",
    question: "계약을 수락하기 전에 반드시 함께 확인해야 할 것은?",
    options: ["요구 수량만", "생산능력·자재·품질 조건·납기·총비용", "판매 버튼의 색상", "공장 이름"],
    answer: 1,
    explanation: "주문을 이행할 능력과 재료, 품질, 납기, 비용을 함께 검토해야 손실과 지연을 예방할 수 있다."
  },
  {
    id: "stage-15", phase: 5, title: "MES와 제조 KPI", subtitle: "현장 데이터를 개선으로 연결하기",
    objective: "생산실적, 설비 상태, 품질, 추적정보를 기록하고 KPI를 해석한다.",
    concept: "MES(Manufacturing Execution System)는 생산 현장의 작업지시, 실적, 자재, 품질, 설비와 추적 정보를 관리하는 시스템 범주다. KPI는 목표에 맞게 정의하고 분자·분모, 시간 범위, 데이터 출처를 명확히 해야 한다.",
    example: "OEE는 가용성 × 성능 × 품질의 세 요소로 설비의 종합 효율을 보는 지표다. 지표가 낮으면 숫자만 보고 결론을 내리지 말고 정지·속도저하·불량 원인을 분리해 본다.",
    simulation: "생산 기록에서 생산량, 불량, 정지 원인을 확인하고 시간대별 변화를 분석한다.",
    diagnosis: "측정 기준이 부서마다 다르거나 정지시간을 누락하면 대시보드가 그럴듯해도 잘못된 의사결정을 유도한다.",
    application: "실제 KPI는 ISO 22400 계열 등 해당 산업에서 사용하는 정의와 조직의 데이터 수집 규칙을 확인해 사용한다.",
    assignment: "시간당 생산량·불량률·설비 가동률 중 하나를 선택해 분자, 분모, 측정 기간, 데이터 출처를 정의한다.",
    question: "OEE를 구성하는 세 요소는?",
    options: ["가격·수익·재고", "가용성·성능·품질", "온도·습도·조도", "작업자 수·건물 면적·제품 색"],
    answer: 1,
    explanation: "OEE는 Availability × Performance × Quality로 계산하는 제조 KPI다."
  },
  {
    id: "stage-16", phase: 6, title: "디지털 트윈과 가상 시운전", subtitle: "실제 변경 전에 가상으로 검증하기",
    objective: "실제 설비·공정 데이터를 모델에 연결하고 가정과 시나리오를 검증한다.",
    concept: "디지털 트윈은 실제 대상과 연결된 디지털 표현이다. 단순한 3D 모델만을 뜻하지 않는다. 센서·생산 데이터, 모델의 정확도, 시간 동기화, 검증 범위와 업데이트 방법을 정의해야 한다.",
    example: "새 설비를 추가하기 전에 생산라인 모델에서 예상 병목, 전력 수요, 버퍼 크기를 시험한다. 실제 결과와 차이를 비교해 모델을 보정한다.",
    simulation: "게임의 공장 배치 복사본에서 기계 한 대 추가 전후의 생산량과 전력 수요를 비교하고 원래 공장에 적용하기 전에 결과를 기록한다.",
    diagnosis: "입력 데이터가 오래되었거나 모델 가정이 틀리면 결과도 틀릴 수 있다. 시뮬레이션 화면의 정밀한 그래픽은 모델의 정확성을 보장하지 않는다.",
    application: "실제 디지털 트윈은 데이터 권한·보안, 모델 유효성, 센서 신뢰도와 변경관리까지 포함해 검증해야 한다.",
    assignment: "가상 공장과 실제 공장 사이에서 계속 동기화해야 할 데이터 3개와, 모델을 검증할 측정값 2개를 고른다.",
    question: "디지털 트윈의 신뢰성을 높이려면 가장 먼저 무엇이 필요한가?",
    options: ["화려한 3D 그래픽", "실제 대상과 모델의 데이터 연결 및 검증", "측정 데이터를 모두 숨기기", "모델을 한 번 만든 뒤 업데이트하지 않기"],
    answer: 1,
    explanation: "디지털 트윈은 실제 대상과 데이터 연결, 동기화, 모델 검증과 갱신이 중요하다."
  },
  {
    id: "stage-17", phase: 6, title: "공급망·환경·자원순환", subtitle: "공장 밖의 흐름까지 책임지기",
    objective: "공급업체 리스크, 운송, 폐기물, 재활용과 에너지 사용을 함께 고려한다.",
    concept: "공급망은 원재료 공급자부터 제조·운송·고객에 이르는 네트워크다. 단일 공급원 의존, 긴 조달 기간, 운송 위험은 생산 중단을 일으킬 수 있다. 환경 관리는 에너지, 물, 폐기물, 배출과 자원순환을 측정하고 개선하는 과정이다.",
    example: "핵심 부품을 한 공급처에만 의존하면 공급 중단 시 생산이 멈출 수 있다. 대체 공급처를 검증하고 재활용 가능한 포장재와 폐기물 분리 체계를 마련한다.",
    simulation: "복수 공급처와 운송 경로를 비교하고 재사용·재활용 가능한 자재의 흐름을 구성한다.",
    diagnosis: "재활용률 숫자만 높이면 실제 운송·세척·가공에 필요한 에너지와 품질 저하가 숨을 수 있다. 시스템 전체의 영향을 본다.",
    application: "실제 환경·폐기물 관리에는 해당 지역의 인허가·배출 기준·폐기물 분류와 처리업체 요건을 확인한다.",
    assignment: "핵심 원자재 1개에 대체 공급처를 정하고, 생산 폐기물 1개를 줄이거나 재사용하는 방안을 작성한다.",
    question: "핵심 부품을 단일 공급처에서만 조달할 때의 대표적인 위험은?",
    options: ["공급 중단 시 대체 조달이 어려워 생산이 멈출 수 있다", "제품 품질이 무조건 높아진다", "물류가 사라진다", "재고 관리가 필요 없어 진다"],
    answer: 0,
    explanation: "단일 공급처 의존은 공급 차질에 취약할 수 있어 대체 공급원과 위험 대응이 필요하다."
  },
  {
    id: "stage-18", phase: 6, title: "인피니티 메가 팩토리", subtitle: "확장 가능한 산업단지 완성하기",
    objective: "대규모 공장을 모듈화하고 공정·유틸리티·물류·안전·데이터를 통합한다.",
    concept: "대규모 공장은 단순히 작은 공장을 확대 복사하는 것이 아니다. 생산 모듈, 공용 유틸리티, 물류 허브, 정비·품질·안전 조직, 데이터 표준과 증설 단계를 계획해야 한다. 단계별 투자는 수요와 실제 운영 성과를 확인하며 진행한다.",
    example: "도로늄 가공 단지를 채굴·전처리·가공·검사·저장·출하 모듈로 나누고, 공용 전력·유체·물류망의 여유와 고장 격리 방법을 설계한다.",
    simulation: "15종 도로늄 생산과 연구를 위한 모듈형 공장 청사진을 만든다. 생산구역을 분리하고 공용 유틸리티와 안전 접근 경로를 확보한다.",
    diagnosis: "모든 설비를 하나의 거대한 네트워크로 연결하면 일부 고장이 전체 공장에 영향을 줄 수 있다. 구역별 차단, 대체 경로, 정비 공간을 검토한다.",
    application: "현실의 대규모 산업단지 건설은 타당성 조사, 부지·건축·환경·전기·소방·산업안전·공정·시운전의 전문 설계와 승인 절차가 필요하다.",
    assignment: "채굴·가공·품질·창고·출하의 5개 모듈을 정하고, 각 모듈의 입출력·전력·유지보수 접근·안전 경계를 계획한다.",
    question: "메가 팩토리를 확장할 때 가장 좋은 접근은?",
    options: ["모든 설비를 한 덩어리로 연결한다", "생산 모듈과 공용 기반시설을 나누고 단계별로 검증하며 확장한다", "안전 통로와 정비 공간을 없앤다", "현재 생산 데이터를 보지 않고 설비를 무조건 추가한다"],
    answer: 1,
    explanation: "모듈화와 단계별 검증은 증설·정비·고장 격리를 쉽게 하고 확장 위험을 줄인다."
  }
];

export const BOM_COMPONENTS = [
  { id: "base", name: "바닥판", perUnit: 1 },
  { id: "side", name: "측면 부품", perUnit: 2 },
  { id: "divider", name: "칸막이", perUnit: 2 },
  { id: "accessory", name: "부속품 봉투", perUnit: 1 },
  { id: "box", name: "포장 상자", perUnit: 1 }
];

export const DEFAULT_STATIONS = [
  { id: "prep", name: "부품 준비", cycleMinutes: 2, parallel: 1 },
  { id: "assembly", name: "조립", cycleMinutes: 4, parallel: 1 },
  { id: "quality", name: "검사", cycleMinutes: 2, parallel: 1 },
  { id: "packing", name: "포장", cycleMinutes: 1, parallel: 1 }
];

export const LAYOUT_ZONES = [
  { id: "receiving", name: "입고장", short: "입", icon: "↓" },
  { id: "raw", name: "원자재 창고", short: "원", icon: "▤" },
  { id: "prep", name: "부품 준비", short: "준", icon: "⌁" },
  { id: "assembly", name: "조립", short: "조", icon: "⚙" },
  { id: "qc", name: "품질 검사", short: "검", icon: "✓" },
  { id: "packing", name: "포장", short: "포", icon: "▣" },
  { id: "finished", name: "완제품 창고", short: "완", icon: "▥" },
  { id: "shipping", name: "출고장", short: "출", icon: "↑" },
  { id: "walkway", name: "안전 통로", short: "통", icon: "↔" }
];

export const DEFAULT_LAYOUT = [
  { zone: "receiving", x: 0, y: 2 },
  { zone: "raw", x: 1, y: 2 },
  { zone: "prep", x: 2, y: 2 },
  { zone: "assembly", x: 3, y: 2 },
  { zone: "qc", x: 4, y: 2 },
  { zone: "packing", x: 5, y: 2 },
  { zone: "finished", x: 6, y: 2 },
  { zone: "shipping", x: 7, y: 2 },
  { zone: "walkway", x: 0, y: 5 },
  { zone: "walkway", x: 1, y: 5 },
  { zone: "walkway", x: 2, y: 5 },
  { zone: "walkway", x: 3, y: 5 },
  { zone: "walkway", x: 4, y: 5 },
  { zone: "walkway", x: 5, y: 5 },
  { zone: "walkway", x: 6, y: 5 },
  { zone: "walkway", x: 7, y: 5 }
];

function positiveNumber(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new RangeError(label + " must be a finite positive number");
  return number;
}

export function calculateTaktTime(availableMinutes, dailyDemand) {
  const available = positiveNumber(availableMinutes, "availableMinutes");
  const demand = positiveNumber(dailyDemand, "dailyDemand");
  const minutes = available / demand;
  return { minutesPerUnit: minutes, secondsPerUnit: minutes * 60 };
}

export function calculateBatchBom(batchSize, components = BOM_COMPONENTS) {
  const quantity = positiveNumber(batchSize, "batchSize");
  if (!Number.isInteger(quantity) || quantity > 1000000) throw new RangeError("batchSize must be an integer from 1 to 1000000");
  if (!Array.isArray(components) || components.length === 0) throw new TypeError("components must be a non-empty array");
  const lines = components.map(component => {
    if (!component || typeof component.name !== "string" || !component.name.trim()) throw new TypeError("Each component requires a name");
    const perUnit = positiveNumber(component.perUnit, "perUnit");
    return { id: String(component.id || component.name), name: component.name, perUnit, total: perUnit * quantity };
  });
  return { batchSize: quantity, lines, totalParts: lines.reduce((sum, line) => sum + line.total, 0) };
}

export function calculateProductionCapacity(availableMinutes, dailyDemand, stations = DEFAULT_STATIONS) {
  const available = positiveNumber(availableMinutes, "availableMinutes");
  const demand = positiveNumber(dailyDemand, "dailyDemand");
  if (!Array.isArray(stations) || stations.length === 0) throw new TypeError("At least one station is required");
  const normalized = stations.map(station => {
    const cycle = positiveNumber(station.cycleMinutes, "cycleMinutes");
    const parallel = Number(station.parallel);
    if (!Number.isInteger(parallel) || parallel < 1 || parallel > 100) throw new RangeError("parallel must be an integer from 1 to 100");
    return {
      id: String(station.id || station.name),
      name: String(station.name || station.id || "공정"),
      cycleMinutes: cycle,
      parallel,
      effectiveCycleMinutes: cycle / parallel,
      capacityPerShift: Math.floor(available / (cycle / parallel))
    };
  });
  const bottleneck = normalized.reduce((slowest, station) =>
    !slowest || station.effectiveCycleMinutes > slowest.effectiveCycleMinutes ? station : slowest, null);
  const takt = calculateTaktTime(available, demand);
  const capacity = Math.min(...normalized.map(station => station.capacityPerShift));
  return {
    availableMinutes: available,
    dailyDemand: demand,
    taktMinutes: takt.minutesPerUnit,
    taktSeconds: takt.secondsPerUnit,
    lineCapacity: capacity,
    bottleneck: { id: bottleneck.id, name: bottleneck.name, effectiveCycleMinutes: bottleneck.effectiveCycleMinutes },
    meetsDemand: capacity >= demand,
    stations: normalized
  };
}

export function evaluateFactoryLayout(placements, width = 8, height = 6) {
  if (!Array.isArray(placements)) throw new TypeError("placements must be an array");
  if (!Number.isInteger(width) || width < 3 || !Number.isInteger(height) || height < 3) throw new RangeError("Layout dimensions must be integers of at least 3");
  const required = ["receiving", "raw", "prep", "assembly", "qc", "packing", "finished", "shipping"];
  const counts = Object.fromEntries(required.map(zone => [zone, 0]));
  const cells = new Set();
  const first = {};
  let walkwayCount = 0;
  const warnings = [];
  for (const placement of placements) {
    if (!placement || !Number.isInteger(placement.x) || !Number.isInteger(placement.y) ||
        placement.x < 0 || placement.x >= width || placement.y < 0 || placement.y >= height) {
      warnings.push("배치 범위를 벗어난 구역이 있습니다.");
      continue;
    }
    if (!LAYOUT_ZONES.some(zone => zone.id === placement.zone)) {
      warnings.push("알 수 없는 구역이 있습니다.");
      continue;
    }
    const key = placement.x + ":" + placement.y;
    if (cells.has(key)) {
      warnings.push("같은 칸에 구역이 겹쳐 있습니다.");
      continue;
    }
    cells.add(key);
    if (placement.zone === "walkway") walkwayCount += 1;
    if (required.includes(placement.zone)) {
      counts[placement.zone] += 1;
      if (!first[placement.zone]) first[placement.zone] = placement;
    }
  }
  const missing = required.filter(zone => counts[zone] === 0);
  const duplicated = required.filter(zone => counts[zone] > 1);
  if (missing.length) warnings.push("필수 구역이 없습니다: " + missing.join(", "));
  if (duplicated.length) warnings.push("필수 구역이 중복 배치되었습니다: " + duplicated.join(", "));
  if (walkwayCount < 4) warnings.push("안전 통로를 최소 4칸 이상 확보하세요.");
  let flowDistance = 0;
  for (let i = 0; i < required.length - 1; i++) {
    const a = first[required[i]], b = first[required[i + 1]];
    if (a && b) flowDistance += Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }
  if (flowDistance > 28) warnings.push("공정 사이 이동거리가 깁니다. 자재 흐름과 교차 동선을 다시 확인하세요.");
  const completeScore = ((required.length - missing.length - duplicated.length) / required.length) * 60;
  const flowScore = Math.max(0, 25 - Math.max(0, flowDistance - 7) * 0.8);
  const safetyScore = Math.min(15, walkwayCount * 3);
  const score = Math.round(completeScore + flowScore + safetyScore);
  const valid = missing.length === 0 && duplicated.length === 0 && walkwayCount >= 4 &&
    !warnings.some(message => message.includes("범위를 벗어난") || message.includes("겹쳐") || message.includes("알 수 없는"));
  return { valid, score, flowDistance, walkwayCount, missing, duplicated, warnings, zoneCounts: counts };
}
