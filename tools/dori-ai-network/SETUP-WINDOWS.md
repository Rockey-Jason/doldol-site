# Windows Setup Guide

This guide connects the three tools to the same GitHub working copy. It does not share account passwords or API keys.

## A. Prepare the repository

Open PowerShell:

~~~powershell
git clone https://github.com/Rockey-Jason/doldol-site.git
cd doldol-site
git fetch origin
git switch --track -c feat/dori-ai-network-bootstrap origin/feat/dori-ai-network-bootstrap
git status
~~~

The final command should show a clean working tree before agents start.

## B. Open in Antigravity

1. Start Google Antigravity.
2. Open the cloned `doldol-site` folder.
3. Confirm the Git branch is `feat/dori-ai-network-bootstrap`.
4. Ask the agent to read `AGENTS.md`, `tools/dori-ai-network/AGENTS.md`, and `tools/dori-ai-network/GEMINI.md`.
5. First prompt: "Perform a read-only audit of this repository and explain how to run the relevant local checks. Do not edit files."

Official product: https://antigravity.google/

Optional Remote Agents: https://antigravity.google/docs/remote-agents/

## C. Open in Claude Code

1. Install Claude Code using the official guide: https://docs.anthropic.com/en/docs/claude-code/overview
2. Use a separate worktree for implementation so Antigravity can inspect a different checkout.
3. From the repository root, create Claude's worktree from the bootstrap branch so it receives the shared instructions:

~~~powershell
git worktree add ..\doldol-claude-work -b feat/claude-task origin/feat/dori-ai-network-bootstrap
~~~

4. Open a terminal in `..\doldol-claude-work` and start Claude Code there.
5. Ask Claude to read the root `AGENTS.md`, `tools/dori-ai-network/AGENTS.md`, `tools/dori-ai-network/CLAUDE.md`, and `tools/dori-ai-network/ORCHESTRATION_PROTOCOL.md`.
6. Ask for a plan before implementation.

## D. ChatGPT as director

Use ChatGPT to create the task packet and acceptance criteria. For a future automated service, OpenAI API access is required; ChatGPT web access alone does not provide an unattended API endpoint.

OpenAI API docs: https://developers.openai.com/api/docs/

## E. Independent Antigravity review worktree (optional)

After Claude has pushed its implementation branch, fetch it:

~~~powershell
git fetch origin
git worktree add ..\doldol-antigravity-review -b review/antigravity-task origin/feat/claude-task
~~~

Open `..\doldol-antigravity-review` in Antigravity and ask for a read-only diff review and local verification. Do not let Antigravity edit this review checkout while it is being used as independent evidence.

## F. Credentials and cost

- Never put API keys in source files, chat messages, screenshots, or commits.
- Use each provider's official sign-in flow or a local environment secret manager.
- OpenAI API and Anthropic API usage may incur separate charges from ChatGPT/Claude subscriptions.
- Antigravity Remote Agents have separate eligibility and availability conditions; use the local app if Remote Agents is unavailable.
- Ask a parent/guardian to help review any paid API or billing setup.

## G. First verification task

Do a documentation-only change. Require all three agents to produce evidence and a final human-reviewed PR before attempting source-code changes.
