import {
  ACADEMY_SCHEMA_VERSION, ACADEMY_STORAGE_KEY, ACADEMY_PHASES, ACADEMY_STEP_LABELS,
  ACADEMY_LESSONS, BOM_COMPONENTS, DEFAULT_STATIONS, LAYOUT_ZONES, DEFAULT_LAYOUT,
  calculateTaktTime, calculateBatchBom, calculateProductionCapacity, evaluateFactoryLayout
} from "./academy-core.js?v=1";

const root = document.getElementById("academy-root");
if (root) bootAcademy();

function bootAcademy() {
  const knownLessonIds = new Set(ACADEMY_LESSONS.map(lesson => lesson.id));
  const freshState = () => ({
    schemaVersion: ACADEMY_SCHEMA_VERSION,
    completed: {},
    selectedPhase: 1,
    selectedLesson: ACADEMY_LESSONS[0].id,
    activeStep: 0,
    feedback: null,
    tool: "bom",
    bomBatch: 140,
    availableMinutes: 420,
    dailyDemand: 140,
    stations: DEFAULT_STATIONS.map(station => ({ ...station })),
    layout: DEFAULT_LAYOUT.map(cell => ({ ...cell })),
    selectedZone: "walkway",
    projectName: "문구 정리 키트 공장"
  });

  function loadState() {
    const initial = freshState();
    try {
      const raw = localStorage.getItem(ACADEMY_STORAGE_KEY);
      if (!raw) return initial;
      const saved = JSON.parse(raw);
      if (!saved || saved.schemaVersion !== ACADEMY_SCHEMA_VERSION) return initial;
      const completed = {};
      if (saved.completed && typeof saved.completed === "object") {
        for (const [id, done] of Object.entries(saved.completed)) {
          if (knownLessonIds.has(id) && done === true) completed[id] = true;
        }
      }
      const layout = Array.isArray(saved.layout) ? saved.layout.filter(cell =>
        cell && Number.isInteger(cell.x) && Number.isInteger(cell.y) &&
        cell.x >= 0 && cell.x < 8 && cell.y >= 0 && cell.y < 6 &&
        LAYOUT_ZONES.some(zone => zone.id === cell.zone)
      ).map(cell => ({ zone: cell.zone, x: cell.x, y: cell.y })) : initial.layout;
      const stations = Array.isArray(saved.stations) && saved.stations.length
        ? initial.stations.map(base => {
            const old = saved.stations.find(row => row && row.id === base.id);
            return old ? {
              ...base,
              cycleMinutes: clampNumber(old.cycleMinutes, 0.1, 999, base.cycleMinutes),
              parallel: Math.round(clampNumber(old.parallel, 1, 100, base.parallel))
            } : base;
          })
        : initial.stations;
      return {
        ...initial,
        completed,
        selectedPhase: Math.round(clampNumber(saved.selectedPhase, 1, 6, 1)),
        selectedLesson: knownLessonIds.has(saved.selectedLesson) ? saved.selectedLesson : initial.selectedLesson,
        activeStep: Math.round(clampNumber(saved.activeStep, 0, 5, 0)),
        tool: ["bom", "capacity", "layout"].includes(saved.tool) ? saved.tool : "bom",
        bomBatch: Math.round(clampNumber(saved.bomBatch, 1, 1000000, 140)),
        availableMinutes: clampNumber(saved.availableMinutes, 1, 1440, 420),
        dailyDemand: Math.round(clampNumber(saved.dailyDemand, 1, 1000000, 140)),
        stations,
        layout,
        selectedZone: LAYOUT_ZONES.some(zone => zone.id === saved.selectedZone) ? saved.selectedZone : "walkway",
        projectName: typeof saved.projectName === "string" ? saved.projectName.slice(0, 80) : initial.projectName
      };
    } catch (error) {
      console.warn("Academy progress could not be read; using a fresh learning record.", error);
      return initial;
    }
  }

  let state = loadState();
  let saveMessage = "학습 기록은 이 브라우저에 저장됩니다.";

  function clampNumber(value, min, max, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function saveState() {
    try {
      state.schemaVersion = ACADEMY_SCHEMA_VERSION;
      localStorage.setItem(ACADEMY_STORAGE_KEY, JSON.stringify(state));
      saveMessage = "학습·설계 기록 저장됨";
      return true;
    } catch (error) {
      saveMessage = "브라우저 저장 공간을 사용할 수 없습니다. 내보내기로 백업하세요.";
      console.error("Academy save failed", error);
      return false;
    }
  }

  function currentLesson() {
    return ACADEMY_LESSONS.find(lesson => lesson.id === state.selectedLesson) || ACADEMY_LESSONS[0];
  }

  function completedCount() {
    return Object.keys(state.completed).filter(id => knownLessonIds.has(id)).length;
  }

  function renderOverview() {
    const completed = completedCount();
    const percent = Math.round(completed / ACADEMY_LESSONS.length * 100);
    const phaseDone = ACADEMY_PHASES.map(phase => ({
      ...phase,
      done: ACADEMY_LESSONS.filter(lesson => lesson.phase === phase.id && state.completed[lesson.id]).length,
      total: ACADEMY_LESSONS.filter(lesson => lesson.phase === phase.id).length
    }));
    document.getElementById("academy-progress").innerHTML =
      '<div class="academy-progress-copy"><div><span class="academy-kicker">LEARNING PROGRESS</span><strong>' +
      completed + ' / ' + ACADEMY_LESSONS.length + ' 과정 완료</strong></div><b>' + percent + '%</b></div>' +
      '<div class="academy-progress-track"><i style="width:' + percent + '%"></i></div>' +
      '<div class="academy-phase-progress">' + phaseDone.map(phase =>
        '<span class="' + (phase.done === phase.total ? "is-done" : "") + '"><i>' +
        String(phase.id).padStart(2, "0") + '</i>' + escapeHtml(phase.title) +
        '<b>' + phase.done + '/' + phase.total + '</b></span>'
      ).join("") + '</div>' +
      '<p class="academy-save-note" role="status">' + escapeHtml(saveMessage) + '</p>';
  }

  function renderPhaseNav() {
    document.getElementById("academy-phase-nav").innerHTML = ACADEMY_PHASES.map(phase => {
      const lessons = ACADEMY_LESSONS.filter(lesson => lesson.phase === phase.id);
      const done = lessons.filter(lesson => state.completed[lesson.id]).length;
      return '<button type="button" class="academy-phase-tab ' +
        (state.selectedPhase === phase.id ? "active" : "") +
        '" data-academy-phase="' + phase.id + '"><small>PHASE ' +
        String(phase.id).padStart(2, "0") + '</small><strong>' + escapeHtml(phase.title) +
        '</strong><span>' + done + ' / ' + lessons.length + ' 완료</span></button>';
    }).join("");
  }

  function renderLessonList() {
    const lessons = ACADEMY_LESSONS.filter(lesson => lesson.phase === state.selectedPhase);
    document.getElementById("academy-lesson-list").innerHTML =
      '<div class="academy-list-heading"><div><small>CURRICULUM</small><strong>' +
      escapeHtml(ACADEMY_PHASES[state.selectedPhase - 1].title) +
      '</strong></div><span>' + lessons.length + ' COURSES</span></div>' +
      lessons.map((lesson, index) => {
        const done = !!state.completed[lesson.id];
        return '<button type="button" class="academy-lesson-card ' +
          (state.selectedLesson === lesson.id ? "active" : "") +
          '" data-academy-lesson="' + lesson.id + '">' +
          '<span class="academy-lesson-number">' + String((state.selectedPhase - 1) * 3 + index + 1).padStart(2, "0") + '</span>' +
          '<span class="academy-lesson-copy"><strong>' + escapeHtml(lesson.title) +
          '</strong><small>' + escapeHtml(lesson.subtitle) + '</small></span>' +
          '<span class="academy-lesson-state ' + (done ? "done" : "") + '">' + (done ? "완료" : "학습") + '</span></button>';
      }).join("");
  }

  function lessonStepBody(lesson, step) {
    const content = [
      ["오늘의 핵심 개념", lesson.objective, lesson.concept],
      ["실제 제조 현장에서는", "현장 상황에 맞춰 조건을 확인하고, 숫자와 기준을 기록한다.", lesson.example],
      ["게임 실습", "게임 속 공장 상태를 관찰하고 직접 설정을 바꿔 본다.", lesson.simulation],
      ["문제 원인 찾기", "증상만 처리하지 말고 원인과 영향을 구분한다.", lesson.diagnosis],
      ["실제 공장에 적용할 때", "도면·법규·설비 자료와 현장 확인을 통해 검증한다.", lesson.application]
    ];
    if (step < 5) {
      const row = content[step];
      const toolButton = step === 2 ? lessonToolButton(lesson) : "";
      return '<div class="academy-step-body"><div class="academy-step-callout"><small>LEARNING OBJECTIVE</small><strong>' +
        escapeHtml(row[1]) + '</strong></div><h4>' + escapeHtml(row[0]) + '</h4><p>' +
        escapeHtml(row[2]) + '</p>' +
        (step === 4 ? '<div class="academy-realworld-note"><b>현실 적용 주의</b><span>이 학습은 설계 사고를 연습하는 교육 자료다. 실제 공장 건설·전기·소방·환경·산업안전의 법적 검토나 전문 설계를 대체하지 않는다.</span></div>' : "") +
        toolButton + '</div>';
    }
    const feedback = state.feedback && state.feedback.lessonId === lesson.id ? state.feedback : null;
    return '<div class="academy-step-body"><div class="academy-quiz-label">KNOWLEDGE CHECK</div>' +
      '<h4>배운 내용을 확인해 보자</h4><p class="academy-question">' + escapeHtml(lesson.question) + '</p>' +
      '<div class="academy-options">' + lesson.options.map((option, index) =>
        '<label class="academy-option"><input type="radio" name="academy-answer" value="' + index + '" ' +
        (state.feedback && state.feedback.lessonId === lesson.id && state.feedback.selection === index ? "checked" : "") +
        '><span>' + String.fromCharCode(65 + index) + '</span><b>' + escapeHtml(option) + '</b></label>'
      ).join("") + '</div>' +
      '<button type="button" class="academy-primary-button" data-academy-check>정답 확인</button>' +
      (feedback ? '<div class="academy-feedback ' + (feedback.correct ? "correct" : "incorrect") + '" role="status"><strong>' +
        (feedback.correct ? "정답이야! 과정이 완료되었어." : "아직 정답이 아니야. 개념을 다시 확인해 보자.") +
        '</strong><p>' + escapeHtml(lesson.explanation) + '</p></div>' : "") +
      '<div class="academy-assignment"><small>YOUR FIELD NOTE</small><strong>실제 적용 과제</strong><p>' +
      escapeHtml(lesson.assignment) + '</p></div></div>';
  }

  function lessonToolButton(lesson) {
    const map = { "stage-02": ["bom", "BOM 계산 실습 열기"], "stage-04": ["layout", "공장 배치 실습 열기"], "stage-05": ["capacity", "생산능력 계산 실습 열기"] };
    const item = map[lesson.id];
    return item ? '<button type="button" class="academy-tool-link" data-academy-open-tool="' +
      item[0] + '">' + item[1] + ' ↗</button>' : "";
  }

  function renderLessonDetail() {
    const lesson = currentLesson();
    const step = Math.max(0, Math.min(5, state.activeStep));
    const done = !!state.completed[lesson.id];
    document.getElementById("academy-lesson-detail").innerHTML =
      '<div class="academy-lesson-detail-head"><div><small>PHASE ' + String(lesson.phase).padStart(2, "0") +
      ' · LESSON ' + String(ACADEMY_LESSONS.findIndex(row => row.id === lesson.id) + 1).padStart(2, "0") +
      '</small><h3>' + escapeHtml(lesson.title) + '</h3><p>' + escapeHtml(lesson.subtitle) +
      '</p></div><span class="academy-detail-status ' + (done ? "done" : "") + '">' + (done ? "완료" : "진행 중") + '</span></div>' +
      '<div class="academy-step-track">' + ACADEMY_STEP_LABELS.map((label, index) =>
        '<button type="button" data-academy-step="' + index + '" class="' +
        (step === index ? "active" : index < step ? "passed" : "") + '"><i>' +
        String(index + 1).padStart(2, "0") + '</i><span>' + escapeHtml(label) + '</span></button>'
      ).join("") + '</div>' +
      '<div class="academy-step-progress"><span>STEP ' + (step + 1) + ' / 6</span><b>' +
      escapeHtml(ACADEMY_STEP_LABELS[step]) + '</b></div>' + lessonStepBody(lesson, step) +
      '<div class="academy-step-actions">' +
      '<button type="button" class="academy-quiet-button" data-academy-prev ' + (step === 0 ? "disabled" : "") + '>← 이전</button>' +
      '<button type="button" class="academy-primary-button" data-academy-next ' + (step === 5 ? "disabled" : "") + '>다음 단계 →</button></div>';
  }

  function renderBomTool() {
    const batch = state.bomBatch;
    const result = calculateBatchBom(batch, BOM_COMPONENTS);
    return '<div class="academy-tool-heading"><small>ACADEMY PROJECT 01</small><h4>문구 정리 키트 · BOM 계산기</h4><p>제품 한 개의 구성품 수량을 생산 목표에 맞춰 계산한다.</p></div>' +
      '<label class="academy-field">생산 목표 수량 <input type="number" min="1" max="1000000" step="1" value="' + batch + '" data-bom-batch></label>' +
      '<div class="academy-bom-table"><div class="academy-bom-row header"><span>구성품</span><span>단위 소요</span><span>총 필요량</span></div>' +
      result.lines.map(line => '<div class="academy-bom-row"><strong>' + escapeHtml(line.name) +
        '</strong><span>' + line.perUnit + '</span><b>' + line.total.toLocaleString("ko-KR") + '</b></div>').join("") +
      '</div><div class="academy-result-card"><span>총 구성품 수량</span><strong>' +
      result.totalParts.toLocaleString("ko-KR") + '개</strong></div>' +
      '<p class="academy-footnote">계산 결과는 기본 BOM 수량이다. 실제 발주 전에는 수율·불량률·안전재고·대체품·포장 사양을 별도로 검토한다.</p>';
  }

  function renderCapacityTool() {
    const result = calculateProductionCapacity(state.availableMinutes, state.dailyDemand, state.stations);
    return '<div class="academy-tool-heading"><small>PROCESS ENGINEERING</small><h4>Takt Time · 생산능력 분석</h4><p>고객 수요에 맞는 생산 속도를 계산하고 병목 공정을 찾는다.</p></div>' +
      '<div class="academy-field-grid"><label class="academy-field">하루 가용 생산시간 (분)<input type="number" min="1" max="1440" value="' +
      state.availableMinutes + '" data-capacity-available></label><label class="academy-field">하루 주문량 (개)<input type="number" min="1" max="1000000" value="' +
      state.dailyDemand + '" data-capacity-demand></label></div>' +
      '<div class="academy-station-table"><div class="academy-station-row header"><span>공정</span><span>Cycle (분)</span><span>병렬 설비</span><span>1일 가능량</span></div>' +
      result.stations.map((station, index) => '<div class="academy-station-row"><strong>' + escapeHtml(station.name) +
        '</strong><input type="number" min="0.1" max="999" step="0.1" value="' + station.cycleMinutes +
        '" data-station-cycle="' + index + '" aria-label="' + escapeHtml(station.name) + ' 사이클 시간">' +
        '<input type="number" min="1" max="100" step="1" value="' + station.parallel +
        '" data-station-parallel="' + index + '" aria-label="' + escapeHtml(station.name) + ' 병렬 설비 수">' +
        '<b data-station-capacity="' + index + '">' + station.capacityPerShift.toLocaleString("ko-KR") + '</b></div>').join("") +
      '</div><div class="academy-metric-grid"><div><small>요구 Takt</small><strong data-capacity-takt>' +
      result.taktMinutes.toFixed(2) + '분/개</strong></div><div><small>라인 생산능력</small><strong data-capacity-line-capacity>' +
      result.lineCapacity.toLocaleString("ko-KR") + '개/일</strong></div><div><small>병목 공정</small><strong data-capacity-bottleneck>' +
      escapeHtml(result.bottleneck.name) + '</strong></div></div>' +
      '<div class="academy-capacity-result ' + (result.meetsDemand ? "meets" : "short") + '" data-capacity-result><strong>' +
      (result.meetsDemand ? "목표 수요를 충족할 수 있어요." : "현재 설정으로는 목표 수요에 미달해요.") +
      '</strong><span>하루 주문량 ' + state.dailyDemand.toLocaleString("ko-KR") + '개 · 계산 생산능력 ' +
      result.lineCapacity.toLocaleString("ko-KR") + '개</span></div>' +
      '<p class="academy-footnote">단순 용량 모델이다. 셋업·휴식·고장·품질 손실·교대와 실제 작업자 수를 반영한 확정 생산계획은 아니다.</p>';
  }

  function updateCapacitySummary() {
    const panel = document.getElementById("academy-workshop-content");
    if (!panel) return;
    const result = calculateProductionCapacity(state.availableMinutes, state.dailyDemand, state.stations);
    const takt = panel.querySelector("[data-capacity-takt]");
    const lineCapacity = panel.querySelector("[data-capacity-line-capacity]");
    const bottleneck = panel.querySelector("[data-capacity-bottleneck]");
    const status = panel.querySelector("[data-capacity-result]");
    if (!takt || !lineCapacity || !bottleneck || !status) return;
    takt.textContent = result.taktMinutes.toFixed(2) + "분/개";
    lineCapacity.textContent = result.lineCapacity.toLocaleString("ko-KR") + "개/일";
    bottleneck.textContent = result.bottleneck.name;
    const statusTitle = status.querySelector("strong");
    const statusDetail = status.querySelector("span");
    if (statusTitle) statusTitle.textContent = result.meetsDemand
      ? "목표 수요를 충족할 수 있어요."
      : "현재 설정으로는 목표 수요에 미달해요.";
    if (statusDetail) statusDetail.textContent =
      "하루 주문량 " + state.dailyDemand.toLocaleString("ko-KR") +
      "개 · 계산 생산능력 " + result.lineCapacity.toLocaleString("ko-KR") + "개";
    status.classList.toggle("meets", result.meetsDemand);
    status.classList.toggle("short", !result.meetsDemand);
    result.stations.forEach((station, index) => {
      const capacityCell = panel.querySelector('[data-station-capacity="' + index + '"]');
      if (capacityCell) capacityCell.textContent = station.capacityPerShift.toLocaleString("ko-KR");
    });
  }

  function renderLayoutTool() {
    const evaluation = evaluateFactoryLayout(state.layout, 8, 6);
    const palette = LAYOUT_ZONES.map(zone =>
      '<button type="button" data-layout-zone="' + zone.id + '" class="' +
      (state.selectedZone === zone.id ? "active" : "") + '"><i>' + escapeHtml(zone.icon) +
      '</i><span>' + escapeHtml(zone.name) + '</span></button>'
    ).join("") + '<button type="button" data-layout-zone="erase" class="erase ' +
      (state.selectedZone === "erase" ? "active" : "") + '"><i>×</i><span>지우개</span></button>';
    const cells = [];
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 8; x++) {
        const placement = state.layout.find(cell => cell.x === x && cell.y === y);
        const zone = placement ? LAYOUT_ZONES.find(row => row.id === placement.zone) : null;
        cells.push('<button type="button" class="academy-layout-cell ' +
          (zone ? "occupied zone-" + zone.id : "empty") + '" data-layout-index="' + (y * 8 + x) +
          '" title="' + (zone ? escapeHtml(zone.name) : "빈 칸") + '"><i>' +
          (zone ? escapeHtml(zone.icon) : "+") + '</i><span>' +
          (zone ? escapeHtml(zone.short) : "배치") + '</span></button>');
      }
    }
    return '<div class="academy-tool-heading"><small>ACADEMY PROJECT 01 · FLOOR PLAN</small><h4>공장 배치도 워크숍</h4><p>구역 도구를 선택한 다음 8×6 격자의 칸을 눌러 배치한다.</p></div>' +
      '<div class="academy-zone-palette">' + palette + '</div><div class="academy-layout-grid" aria-label="8열 6행 공장 배치도">' + cells.join("") + '</div>' +
      '<div class="academy-layout-toolbar"><button type="button" data-layout-reset>기본 배치 복원</button><button type="button" data-academy-export>설계안 내보내기</button></div>' +
      '<div class="academy-layout-score"><div><small>LAYOUT REVIEW SCORE</small><strong>' + evaluation.score +
      '<span>/100</span></strong></div><div class="' + (evaluation.valid ? "valid" : "invalid") + '">' +
      (evaluation.valid ? "필수 구역·통로 확인" : "수정할 항목이 있어요") + '</div></div>' +
      '<div class="academy-layout-metrics"><span>공정 간 이동거리 <b>' + evaluation.flowDistance + '칸</b></span><span>통로 <b>' +
      evaluation.walkwayCount + '칸</b></span></div>' +
      '<ul class="academy-warning-list">' + (evaluation.warnings.length ? evaluation.warnings.map(warning =>
        '<li>' + escapeHtml(warning) + '</li>').join("") : '<li class="good">기본 검토 항목을 통과했어요. 실제 치수와 법규 검토는 별도로 필요해요.</li>') + '</ul>' +
      '<p class="academy-footnote">이 격자는 학습용 개념도이며 실제 축척 도면이 아니다. 통로 폭, 피난거리, 장비 간격, 소방·건축·전기 규정은 현장 조건과 전문가 검토로 별도 확정해야 한다.</p>';
  }

  function renderWorkshop() {
    const tools = [
      { id: "bom", title: "BOM", sub: "자재 수량" },
      { id: "capacity", title: "생산능력", sub: "Takt · 병목" },
      { id: "layout", title: "배치도", sub: "공장 구역" }
    ];
    document.getElementById("academy-workshop-tabs").innerHTML = tools.map(tool =>
      '<button type="button" data-academy-tool="' + tool.id + '" class="' +
      (state.tool === tool.id ? "active" : "") + '"><strong>' + tool.title +
      '</strong><small>' + tool.sub + '</small></button>'
    ).join("");
    const content = state.tool === "bom" ? renderBomTool() :
      state.tool === "capacity" ? renderCapacityTool() : renderLayoutTool();
    document.getElementById("academy-workshop-content").innerHTML = content;
  }

  function render() {
    renderOverview();
    renderPhaseNav();
    renderLessonList();
    renderLessonDetail();
    renderWorkshop();
  }

  function openLesson(id) {
    const lesson = ACADEMY_LESSONS.find(row => row.id === id);
    if (!lesson) return;
    state.selectedLesson = id;
    state.selectedPhase = lesson.phase;
    state.activeStep = 0;
    state.feedback = null;
    saveState();
    render();
  }

  function selectTool(tool) {
    if (!["bom", "capacity", "layout"].includes(tool)) return;
    state.tool = tool;
    saveState();
    renderWorkshop();
  }

  function handleQuiz() {
    const lesson = currentLesson();
    const input = root.querySelector('input[name="academy-answer"]:checked');
    if (!input) {
      state.feedback = { lessonId: lesson.id, correct: false, selection: -1 };
      renderLessonDetail();
      return;
    }
    const selected = Number(input.value);
    const correct = selected === lesson.answer;
    state.feedback = { lessonId: lesson.id, correct, selection: selected };
    if (correct) state.completed[lesson.id] = true;
    saveState();
    renderOverview();
    renderLessonList();
    renderLessonDetail();
  }

  function placeZone(index) {
    const x = index % 8;
    const y = Math.floor(index / 8);
    state.layout = state.layout.filter(cell => cell.x !== x || cell.y !== y);
    if (state.selectedZone !== "erase") state.layout.push({ zone: state.selectedZone, x, y });
    saveState();
    renderWorkshop();
  }

  function exportProject() {
    const layoutReview = evaluateFactoryLayout(state.layout, 8, 6);
    const bom = calculateBatchBom(state.bomBatch, BOM_COMPONENTS);
    const capacity = calculateProductionCapacity(state.availableMinutes, state.dailyDemand, state.stations);
    const payload = {
      application: "DORONIUM FACTORY ACADEMY",
      schemaVersion: ACADEMY_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      projectName: state.projectName,
      note: "학습용 공장 설계안이며 실제 설계 승인·법규 검토를 대체하지 않습니다.",
      bom,
      capacity,
      layout: { width: 8, height: 6, placements: state.layout, review: layoutReview },
      completedLessons: completedCount(),
      totalLessons: ACADEMY_LESSONS.length
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "doronium-factory-academy-project.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    saveMessage = "설계안 JSON을 내보냈습니다.";
    renderOverview();
  }

  root.addEventListener("click", event => {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.academyPhase) {
      state.selectedPhase = Number(target.dataset.academyPhase);
      const first = ACADEMY_LESSONS.find(lesson => lesson.phase === state.selectedPhase);
      if (first) {
        state.selectedLesson = first.id;
        state.activeStep = 0;
        state.feedback = null;
      }
      saveState(); render(); return;
    }
    if (target.dataset.academyLesson) { openLesson(target.dataset.academyLesson); return; }
    if (target.dataset.academyStep !== undefined) {
      state.activeStep = Number(target.dataset.academyStep);
      state.feedback = null;
      saveState(); renderLessonDetail(); return;
    }
    if (target.hasAttribute("data-academy-prev")) {
      state.activeStep = Math.max(0, state.activeStep - 1);
      state.feedback = null; saveState(); renderLessonDetail(); return;
    }
    if (target.hasAttribute("data-academy-next")) {
      state.activeStep = Math.min(5, state.activeStep + 1);
      state.feedback = null; saveState(); renderLessonDetail(); return;
    }
    if (target.hasAttribute("data-academy-check")) { handleQuiz(); return; }
    if (target.dataset.academyTool) { selectTool(target.dataset.academyTool); return; }
    if (target.dataset.academyOpenTool) {
      selectTool(target.dataset.academyOpenTool);
      document.getElementById("academy-workshop").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (target.dataset.layoutZone) {
      state.selectedZone = target.dataset.layoutZone;
      saveState(); renderWorkshop(); return;
    }
    if (target.dataset.layoutIndex !== undefined) { placeZone(Number(target.dataset.layoutIndex)); return; }
    if (target.hasAttribute("data-layout-reset")) {
      state.layout = DEFAULT_LAYOUT.map(cell => ({ ...cell }));
      saveState(); renderWorkshop(); return;
    }
    if (target.hasAttribute("data-academy-export")) { exportProject(); return; }
  });

  root.addEventListener("input", event => {
    const input = event.target;
    if (input.matches("[data-bom-batch]")) {
      state.bomBatch = Math.round(clampNumber(input.value, 1, 1000000, 140));
      saveState();
      const content = document.getElementById("academy-workshop-content");
      if (content) {
        const result = calculateBatchBom(state.bomBatch, BOM_COMPONENTS);
        const rows = content.querySelector(".academy-bom-table");
        const output = content.querySelector(".academy-result-card");
        if (rows) rows.innerHTML = '<div class="academy-bom-row header"><span>구성품</span><span>단위 소요</span><span>총 필요량</span></div>' +
          result.lines.map(line => '<div class="academy-bom-row"><strong>' + escapeHtml(line.name) +
            '</strong><span>' + line.perUnit + '</span><b>' + line.total.toLocaleString("ko-KR") + '</b></div>').join("");
        if (output) output.innerHTML = '<span>총 구성품 수량</span><strong>' + result.totalParts.toLocaleString("ko-KR") + '개</strong>';
      }
      return;
    }
    if (input.matches("[data-capacity-available]")) state.availableMinutes = clampNumber(input.value, 1, 1440, 420);
    else if (input.matches("[data-capacity-demand]")) state.dailyDemand = Math.round(clampNumber(input.value, 1, 1000000, 140));
    else if (input.matches("[data-station-cycle]")) {
      const index = Number(input.dataset.stationCycle);
      if (state.stations[index]) state.stations[index].cycleMinutes = clampNumber(input.value, 0.1, 999, 1);
    } else if (input.matches("[data-station-parallel]")) {
      const index = Number(input.dataset.stationParallel);
      if (state.stations[index]) state.stations[index].parallel = Math.round(clampNumber(input.value, 1, 100, 1));
    } else return;
    saveState();
    updateCapacitySummary();
  });

  render();

  window.__doroniumAcademyTest = {
    snapshot: () => ({
      completed: completedCount(),
      total: ACADEMY_LESSONS.length,
      selectedLesson: state.selectedLesson,
      activeStep: state.activeStep,
      tool: state.tool,
      bom: calculateBatchBom(state.bomBatch, BOM_COMPONENTS),
      capacity: calculateProductionCapacity(state.availableMinutes, state.dailyDemand, state.stations),
      layout: evaluateFactoryLayout(state.layout, 8, 6),
      storageKey: ACADEMY_STORAGE_KEY
    }),
    lessons: () => ACADEMY_LESSONS.map(lesson => ({ id: lesson.id, phase: lesson.phase, title: lesson.title })),
    selectTool,
    openLesson,
    setLayout: placements => { state.layout = placements.map(cell => ({ ...cell })); saveState(); renderWorkshop(); }
  };
}
