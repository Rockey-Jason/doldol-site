# Testing

The canonical workflow is `.github/workflows/doronium-factory-validation.yml`. It checks JavaScript syntax, required runtime contracts, Node unit/regression suites for catalog, simulation, fusion, data validation, production, failure, custody, systems, skills, saves, terrain and fluids, plus the browser smoke suite. The systems suite checks unmapped Doronium IDs are surfaced without mutation, and the save-store suite checks slot-key compatibility, future-schema reporting, and read-only slot inspection. The Playwright smoke test saves progress in two slots, switches between them, verifies independent restoration, and confirms the selected slot remains active after reload. It also dispatches a delivery contract, reloads while the shipment is in transit, and verifies one reward at arrival. The delivery runtime suite checks all route risk values, deterministic cargo loss, insurance fees and compensation, insufficient funds, and duplicate settlement.

For local focused checks, use Node 22 and the corresponding `node --test doronium-factory/<module>.test.mjs` command. The full browser smoke runner is `doronium-factory/e2e/factory-smoke.mjs` and uses Playwright.

CI success establishes automated checks only. It does not establish real-user account cloud sync, physical-device controls, native builds, a wall-clock soak, or large-world performance.

## 수동 실행 및 1시간 회귀 범위

두 GitHub Actions workflow는 자동 PR/브랜치 검사 외에도 수동 실행이 가능하다.

- `.github/workflows/doronium-factory-tests.yml`: Phase 3–5 시스템·저장·복구 테스트.
- `.github/workflows/doronium-factory-validation.yml`: 정적 계약 검사와 Playwright Chromium/WebGL 브라우저 검사.

브라우저 회귀의 가상 1시간 검사는 0.1초 고정 틱 36,000회를 실행해 게임 내 시뮬레이션 시간이 1시간 진행되는지 검증한다. 이는 실제 벽시계로 60분 동안 PC나 휴대폰에서 실행하는 발열·메모리·장시간 안정성 시험과 다르다. 실제 기기 장시간 테스트는 별도 증거가 확보되기 전까지 미완료로 남긴다.
