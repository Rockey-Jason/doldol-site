const SIGNALS = Object.freeze({
  RUNNING: ["running", "가동 중", "생산 공정이 정상적으로 작동하고 있습니다.", true],
  BROWNOUT_RUNNING: ["warning", "저전력 가동", "전력 공급이 부족하지만 생산은 계속되고 있습니다.", true],
  PAUSED_POWER: ["warning", "전력 부족", "필요한 전력을 공급받지 못해 공정이 대기 중입니다.", false],
  PAUSED_OUTPUT: ["warning", "출력 대기", "출력 버퍼가 가득 차서 다음 공정으로 전달할 수 없습니다.", false],
  PAUSED_INPUT: ["warning", "입력 대기", "입력 버퍼가 가득 차서 다음 물품을 받을 수 없습니다.", false],
  WAITING_INPUT: ["warning", "원료 대기", "필요한 원료가 도착하기를 기다리고 있습니다.", false],
  NO_INPUT: ["warning", "원료 부족", "생산에 필요한 원료가 부족합니다.", false],
  PAUSED_CONTROL: ["warning", "제어 일시정지", "공장 제어 컴퓨터가 설비를 일시 정지했습니다.", false],
  MAINTENANCE: ["warning", "정비 진행 중", "예비 부품을 교체하고 설비 상태를 복구하고 있습니다.", false],
  MAINTENANCE_READY: ["warning", "정비 마무리", "부품 이력 확정을 기다리고 있습니다. 잠시 후 완료됩니다.", false],
  MAINTENANCE_ERROR: ["fault", "정비 오류", "정비 부품 소유권 검증에 실패했습니다. 재고와 이력을 확인하세요.", false],
  PAUSED_FAILURE: ["fault", "고장 · 정비 필요", "설비 고장이 감지되어 작동이 중단되었습니다.", false],
  BROKEN: ["fault", "고장", "설비가 손상되어 작동할 수 없습니다.", false],
  ERROR: ["fault", "공정 오류", "공정 오류가 감지되었습니다. 입력과 설정을 확인하세요.", false],
  QUALITY_REJECTED: ["fault", "품질 검사 반려", "생산품이 품질 기준을 통과하지 못했습니다.", false],
  COOLING: ["warning", "온도·압력 조정", "안전한 공정 조건에 도달하도록 조정하고 있습니다.", false],
  DEPLETED: ["warning", "자원 고갈", "연결된 자원이 고갈되었습니다.", false],
  CONFIG_REQUIRED: ["warning", "설정 필요", "작동 전에 처리 대상을 설정해야 합니다.", false],
  INVALID_COPY_TARGET: ["warning", "복제 대상 오류", "현재 설정한 복제 대상을 사용할 수 없습니다.", false],
  PIPE_REQUIRED: ["warning", "배관 연결 필요", "유체를 이동하려면 올바른 배관과 포트 연결이 필요합니다.", false],
  UNKNOWN_TANK_FLUID: ["warning", "유체 정보 불명", "저장 탱크의 유체 종류를 확인할 수 없습니다. 연결과 저장 데이터를 점검하세요.", false],
  MIXED_FLUID: ["fault", "유체 혼합 오류", "서로 호환되지 않는 유체가 같은 네트워크에서 감지되었습니다.", false],
  QUALITY_PASS: ["complete", "검사 통과", "품질 검사가 완료되었습니다.", false],
  SHIPPED: ["complete", "출하 완료", "출하 처리가 완료되었습니다.", false],
  STORED: ["complete", "보관 완료", "화물 입고가 완료되어 창고 재고에 저장되었습니다.", false],
  STORAGE_FULL: ["warning", "창고 용량 초과", "창고의 남은 보관 용량이 부족합니다. 기존 재고를 출고하거나 다른 창고를 연결하세요.", false],
  STORAGE_ERROR: ["fault", "창고 저장 오류", "화물 재고를 안전하게 저장하지 못했습니다. 저장 데이터를 확인하고 다시 시도하세요.", false],
  SORTING: ["running", "분류 중", "물품을 설정한 규칙에 따라 분류하고 있습니다.", true],
  DISTRIBUTING: ["running", "분배 중", "물품을 연결된 경로로 분배하고 있습니다.", true],
  MERGING: ["running", "합류 중", "여러 입력 경로의 물품을 순서대로 합류시키고 있습니다.", true],
  ELEVATING: ["running", "이송 중", "연결된 층 또는 구역으로 물품을 이송하고 있습니다.", true],
  INSERTING: ["running", "자동 삽입 중", "물품을 다음 설비에 자동으로 투입하고 있습니다.", true],
  GROWING: ["running", "성장 중", "생산 자원이 성장하고 있습니다.", true]
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function finiteOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * Produces presentation-only state for the physical machine beacon and inspector.
 * It never mutates or replaces the authoritative simulation status.
 */
export function resolveMachinePresentation({
  status = "IDLE",
  condition = 100,
  requiresPower = false,
  powerRatio = null
} = {}) {
  const normalizedStatus = String(status || "IDLE").trim().toUpperCase();
  const rule = SIGNALS[normalizedStatus] || ["idle", "대기", "작업 명령을 기다리고 있습니다.", false];
  let [signal, label, detail, operating] = rule;
  const normalizedCondition = clamp(finiteOrNull(condition) ?? 100, 0, 100);
  const ratioValue = finiteOrNull(powerRatio);
  const normalizedPowerRatio = ratioValue === null ? null : clamp(ratioValue, 0, 1);

  if (normalizedCondition <= 0 && signal !== "complete") {
    signal = "fault";
    label = "설비 파손";
    detail = "설비 내구도가 0%입니다. 정비가 필요합니다.";
    operating = false;
  } else if (normalizedCondition <= 25 && signal === "running") {
    signal = "warning";
    label = "정비 필요";
    detail = "설비 내구도가 낮습니다. 생산을 계속하기 전에 정비를 권장합니다.";
  }

  if (requiresPower && normalizedPowerRatio !== null && normalizedPowerRatio < 0.999 && operating) {
    signal = "warning";
    label = "저전력 가동";
    detail = "전력 공급이 " + Math.round(normalizedPowerRatio * 100) + "%입니다. 전력망 용량을 확인하세요.";
  }

  return Object.freeze({
    status: normalizedStatus,
    signal,
    label,
    detail,
    operating,
    condition: normalizedCondition,
    requiresPower: requiresPower === true,
    powerRatio: normalizedPowerRatio
  });
}

/** A bounded, deterministic beacon pulse; reduced motion returns a steady level. */
export function getMachineSignalIntensity(signal, seconds = 0, reducedMotion = false) {
  const t = Number.isFinite(Number(seconds)) ? Number(seconds) : 0;
  if (reducedMotion) {
    return ({ running: 0.78, warning: 0.72, fault: 0.82, complete: 0.76, idle: 0.06 })[signal] ?? 0.06;
  }
  const wave = (speed) => (Math.sin(t * speed) + 1) / 2;
  const levels = {
    running: 0.68 + 0.16 * wave(2.2),
    warning: 0.18 + 0.72 * wave(3.4),
    fault: 0.12 + 0.82 * wave(6.2),
    complete: 0.68 + 0.22 * wave(1.7),
    idle: 0.06
  };
  return clamp(levels[signal] ?? levels.idle, 0, 1);
}
