# Three-Agent Orchestration Protocol

## Objective

Coordinate ChatGPT, Claude Code, and Google Antigravity around one task packet and one reviewed pull request without concurrent writes to the same working tree.

## Task lifecycle

1. **Intake — human owner:** describe the desired outcome, target repository, constraints, and priority.
2. **Plan — ChatGPT:** inspect available context, define scope, list likely files, define acceptance criteria, and identify risks.
3. **Implementation — Claude Code:** create/use an isolated branch, implement the approved plan, and run relevant tests.
4. **Independent verification — Antigravity:** inspect the diff in a separate checkout/worktree, run the app and browser checks where relevant, and report findings.
5. **Adjudication — ChatGPT:** compare implementation and verification evidence with acceptance criteria; classify findings as blocker, high, medium, or low.
6. **Correction — Claude Code:** address approved findings on the implementation branch.
7. **Final QA — Antigravity:** re-run affected checks and confirm whether findings are resolved.
8. **Human approval:** review the PR, approve merge, and separately approve production deployment.

## Standard task packet

~~~yaml
task_id: DORI-YYYYMMDD-001
title: Short imperative title
repository: Rockey-Jason/doldol-site
base_branch: main
work_branch: feat/short-task-name
mode: plan-first
scope:
  include: []
  exclude: []
constraints:
  preserve_existing_behavior: true
  preserve_data_contracts: true
  no_production_writes: true
acceptance_criteria: []
required_tests: []
risk_level: low
human_approval_required:
  merge: true
  production_deploy: true
  database_migration: true
  secret_or_permission_change: true
max_review_cycles: 3
~~~

## Agent message envelope

Every agent handoff must include:

- `task_id`
- `from_agent`
- `to_agent`
- `message_type` (plan, implementation, review, correction, verification, blocked)
- `summary`
- `evidence` (file paths, commit SHA, test logs, or reproducible steps)
- `findings`
- `next_action`
- `requires_human_approval`

## Conflict policy

- One writer per branch/worktree at a time.
- Reviewers work from a read-only checkout or separate worktree.
- Integrate parallel work through PRs; never force-push over another agent's work.
- If agents disagree, ask for evidence and a minimal reproduction. ChatGPT may recommend a resolution, but the human owner decides high-impact product or data-contract changes.

## Stop conditions

Stop and request human input if:
- Existing behavior or architecture is unclear and the change could break it.
- Required credentials or permissions are missing.
- A test requires production data or a real user account.
- A migration, deletion, billing change, permission change, or production deployment is proposed.
- The same blocker remains after three review/correction cycles.

## Initial autonomy level

Level 1: agents can plan, implement on isolated branches, and run non-destructive tests. Merges and production deployments remain human-approved. Increase autonomy only after the workflow has a reliable audit log, test coverage, secret handling, and rollback path.
