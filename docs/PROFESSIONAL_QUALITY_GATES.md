# DORI PROFESSIONAL QUALITY GATES

This checklist is a shared baseline. Repository-specific tests and stricter release rules take precedence.

## Gate A — Product and UX
- [ ] User problem and primary journey are explicit.
- [ ] Navigation and information hierarchy are coherent.
- [ ] Primary actions are obvious; destructive actions are confirmed.
- [ ] Loading, empty, success, error, offline, and permission states exist where applicable.
- [ ] No dead buttons, misleading controls, or decorative controls that imply functionality.
- [ ] Content density and terminology are consistent.

## Gate B — Visual design
- [ ] Design tokens are used consistently for color, typography, spacing, radius, elevation, and focus.
- [ ] Typography hierarchy and line lengths are readable.
- [ ] Layout alignment and spacing rhythm are consistent.
- [ ] Assets are high quality, correctly cropped, and licensed/authorized for use.
- [ ] Icons use a consistent visual family and size system.
- [ ] Motion has a clear purpose and does not delay essential actions.
- [ ] Reduced-motion preferences are respected.
- [ ] Screenshots reviewed at mobile and desktop breakpoints for UI changes.

## Gate C — Functional correctness
- [ ] Primary and secondary user journeys work.
- [ ] Input validation and boundary cases are covered.
- [ ] Persistence survives refresh/re-entry where required.
- [ ] Loading, retry, timeout, and failure paths behave safely.
- [ ] Existing features affected by the change pass regression tests.
- [ ] No console errors or unhandled promise rejections in tested flows.

## Gate D — Accessibility
- [ ] Semantic controls and labels are present.
- [ ] Keyboard navigation and visible focus work.
- [ ] Color is not the only carrier of meaning.
- [ ] Text and controls have adequate contrast and target size.
- [ ] Dialogs, menus, and dynamic updates are accessible.
- [ ] Reduced motion and zoom/responsive reflow are considered.

## Gate E — Engineering and data
- [ ] Changes follow existing module and architecture boundaries.
- [ ] No duplicated shared logic without justification.
- [ ] Data schemas and IDs remain backward compatible or have a documented migration.
- [ ] Errors are handled and observable.
- [ ] No secrets, credentials, private user data, or unsafe debug output are committed.
- [ ] Authorization is enforced server-side where required.
- [ ] Dependencies and infrastructure additions are justified.

## Gate F — Performance and resilience
- [ ] Initial load and key interactions are measured where tooling permits.
- [ ] Images and media are sized and loaded appropriately.
- [ ] Expensive rendering and event handlers are bounded.
- [ ] Memory, timers, listeners, and animation loops have cleanup.
- [ ] Network failure and stale data are handled.
- [ ] Target low-end mobile behavior is considered for interactive products.

## Gate G — Release
- [ ] Required CI checks pass.
- [ ] Pull request describes scope, risk, tests, and limitations.
- [ ] Deployment authorization is present where required.
- [ ] Deployment job status is confirmed.
- [ ] Live URL is checked independently of CI.
- [ ] Rollback path is known for consequential changes.

## Severity
- **P0 blocker:** data loss, account compromise, critical security issue, production outage.
- **P1 critical:** primary journey broken, payment/economy/permissions incorrect, major crash.
- **P2 major:** important workflow degraded, serious responsive/accessibility/visual defect.
- **P3 minor:** cosmetic inconsistency or low-impact inconvenience.

## Release decision
- P0/P1 open: do not release.
- P2 open: release only with documented acceptance and no impact to critical journeys.
- P3 open: may be deferred with an issue.
- Any required gate marked FAIL or BLOCKED: do not describe the release as fully verified.
