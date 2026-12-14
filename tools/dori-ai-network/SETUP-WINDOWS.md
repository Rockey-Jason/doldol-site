# Windows Setup Guide

This guide connects the three tools to the same GitHub working copy. It does not share account passwords or API keys.

## A. Prepare the repository

Open PowerShell:

~~~powershell
git clone https://github.com/Rockey-Jason/doldol-site.git
cd doldol-site
git fetch origin
git switch feat/dori-ai-network-bootstrap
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
2. Open a second terminal in the same repository.
3. For implementation, use a separate Git worktree or a separate clone; do not let Claude and Antigravity edit the same checkout simultaneously.
4. Ask Claude to read the shared rules and prepare a plan before implementation.

## D. ChatGPT as director

Use ChatGPT to create the task packet and acceptance criteria. For a future automated service, OpenAI API access is required; ChatGPT web access alone does not provide an unattended API endpoint.

OpenAI API docs: https://developers.openai.com/api/docs/

## E. Separate worktrees (recommended)

From the repository root:

~~~powershell
git worktree add ..\doldol-claude-work -b feat/claude-task origin/main
git worktree add ..\doldol-antigravity-review feat/dori-ai-network-bootstrap
~~~

Use the Claude worktree for implementation and the Antigravity worktree for read-only review. If the branch already exists locally, omit `-b` when adding its worktree.

## F. Credentials and cost

- Never put API keys in source files, chat messages, screenshots, or commits.
- Use each provider's official sign-in flow or a local environment secret manager.
- OpenAI API and Anthropic API usage may incur separate charges from ChatGPT/Claude subscriptions.
- Antigravity Remote Agents have separate eligibility and availability conditions; use the local app if Remote Agents is unavailable.
- Ask a parent/guardian to help review any paid API or billing setup.

## G. First verification task

Do a documentation-only change. Require all three agents to produce evidence and a final human-reviewed PR before attempting source-code changes.
