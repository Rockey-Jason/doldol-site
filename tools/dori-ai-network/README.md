# DORI AI DEVELOPMENT NETWORK

Three-agent development workspace for the Dori projects.

## Status

This is the safe bootstrap layer, not yet a live autonomous agent service. It establishes shared instructions, a task protocol, and setup steps. Live API orchestration requires the owner's separate provider credentials and local machine setup.

## Agents

- **ChatGPT / OpenAI API — Director:** requirements analysis, architecture, acceptance criteria, independent review.
- **Claude Code — Implementation Engineer:** repository analysis, code changes, focused tests, implementation report.
- **Google Antigravity — Execution & UX Verification Engineer:** IDE-based repository work, browser previews, interaction checks, and independent verification.

Agents must not edit the same working tree concurrently. Use separate branches or Git worktrees and integrate through pull requests.

## Repository safety

- The production branch is `main`. Do not push experimental changes directly to it.
- Work in `feat/dori-ai-network-bootstrap` for this bootstrap.
- Do not merge or deploy automatically.
- Never commit API keys, OAuth tokens, service-role keys, personal data, or local environment files.
- Do not modify production databases or user accounts as part of an AI coding task.
- Preserve existing product behavior and follow the repository-root `AGENTS.md`.

## Quick start (Windows)

1. Install Git for Windows and ensure `git --version` works in PowerShell.
2. Clone the repository:
   ```powershell
   git clone https://github.com/Rockey-Jason/doldol-site.git
   cd doldol-site
   git fetch origin
   git switch feat/dori-ai-network-bootstrap
   ```
3. Open this repository folder in Google Antigravity.
4. Open the same folder in a terminal where Claude Code is installed and authenticated.
5. Read `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, and `ORCHESTRATION_PROTOCOL.md` before asking any agent to work.
6. Give each agent the same task packet, but assign separate responsibilities and branches.

## Antigravity setup

### Local desktop workflow

1. Launch Antigravity.
2. Choose **Open Folder** and select the cloned `doldol-site` directory.
3. Confirm the active Git branch is `feat/dori-ai-network-bootstrap`.
4. In the Agent panel, ask Antigravity to read the repository-root `AGENTS.md` and this directory's `GEMINI.md`.
5. Ask it to perform a read-only repository audit first. Do not authorize broad edits until the audit is reviewed.

### Remote Agents workflow (if available on the signed-in Google account)

1. Open https://antigravity.google.com/.
2. Create a Remote project and attach the GitHub repository.
3. Start with a read-only audit prompt.
4. In the remote terminal, check out `feat/dori-ai-network-bootstrap` before editing.
5. Keep changes on a dedicated branch and submit a PR for review.

Remote Agents availability depends on Google's current account/plan eligibility and rollout. If the option is not visible, use the local desktop workflow instead.

## Claude Code setup

1. Install and sign in to Claude Code using Anthropic's official instructions: https://docs.anthropic.com/en/docs/claude-code/overview
2. Open a terminal in the repository root.
3. Confirm the active branch is `feat/dori-ai-network-bootstrap`.
4. Ask Claude to read repository-root `AGENTS.md`, this directory's `CLAUDE.md`, and `ORCHESTRATION_PROTOCOL.md`.
5. Start with analysis-only mode; request implementation only after the task plan is approved.

## ChatGPT / OpenAI setup

The ChatGPT website subscription and OpenAI API billing are separate. API automation requires an OpenAI API account, an API key stored only in a local secret manager or CI secret, and an approved spending limit. Never paste API keys into chat or commit them.

Official docs: https://developers.openai.com/api/docs/

## First end-to-end exercise

Use a small, non-production documentation-only task:

- ChatGPT: write a task plan and acceptance checklist.
- Claude: implement the documentation change on its own branch.
- Antigravity: independently inspect the diff and verify the instructions are understandable in the IDE.
- Human owner: review the PR and decide whether to merge.

Do not begin with automatic production deployment. Enable more autonomy only after repeatable tests and rollback procedures exist.
