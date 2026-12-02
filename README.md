<h1 align="center">@wtiaw/dsh-kanban</h1>
<p align="center"><strong>A board for people. Workflows for AI. Dependency graphs & agent dispatch built in.</strong><br>Standalone enhanced fork of <a href="https://github.com/alpacachen/dsh-kanban">alpacachen/dsh-kanban</a> for DeepSeek Harness.</p>

<p align="center">
  <a href="https://github.com/wtiaw/dsh-kanban/actions/workflows/ci.yml"><img src="https://github.com/wtiaw/dsh-kanban/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-7651c9?style=flat-square" alt="MIT license"></a>
</p>

<p align="center">
  <a href="README.zh.md">简体中文</a> · <strong>English</strong><br>
  <a href="#enhancements-in-this-fork">Enhancements</a> · <a href="#which-guidance-applies-to-which-agent">Agent guidance & Skill</a> · <a href="#get-started">Get started</a> · <a href="#kanban--work-you-lead">Kanban</a> · <a href="#workflow--work-ai-runs">Workflow</a> · <a href="#documentation">Documentation</a>
</p>

One plugin, two ways to work. Use **Kanban** to organize tasks, track card dependencies, and decide what happens next. Use **Workflow** to give AI a repeatable sequence, follow its execution, and step in at review points.

Both live under **Kanban · Workflow** in the sidebar. Switch modes beside the workspace name; the plugin remembers your last mode and workspace.

| | Kanban · Work you lead | Workflow · Work AI runs |
| --- | --- | --- |
| Start with | A task or a plan from a conversation | A reusable process designed with your Agent |
| Move forward | You or your Agent update cards | Create tasks manually or on a schedule. AI runs the stages in order. |
| Keep control | Priorities, deadlines, dependencies and review columns | Human approval, feedback, retry and stop |
| Keep the context | Descriptions, screenshots, comments and activity | Stage conversations, reports and task-specific files |

## Enhancements in this fork

Built on top of [`alpacachen/dsh-kanban`](https://github.com/alpacachen/dsh-kanban) v1.13.1 as a standalone DSH plugin (`@wtiaw/dsh-kanban`) with no runtime monkey-patching:

- **Native Dependency Graph & Chain Highlighting**
  - Declare prerequisites in any card's `note` using ``blockedBy `k12`, `k15` `` (also recognizes `依赖`, `前置`, `depends on`, etc.).
  - Every card displays a clickable ID badge (click to copy `kNN`), upstream/downstream dependency chips, and a chain-pin toggle to highlight and filter the full ancestor/descendant chain.
  - Edit `Blocked By` / `Blocks` directly inside the card details dialog (auto-syncs the `blockedBy` line in `note` with one-click card navigation).
  - Switch to the **Deps** view in the Kanban toolbar for an interactive layered DAG SVG showing unresolved blockers, done edges, and linked-only filtering.
- **Layered Built-in Agent Guidance (Low Token Overhead)**
  - **Always-on guardrails (`dsh-kanban:usage`)**: injects a concise 6-bullet operational contract into DSH's system prompt so agents always use `kanban_*` tools (never edit `.dsh-kanban.json` directly), respect the 2000-char `note` overwrite limit, attach workspace images cleanly, and use ``blockedBy `kNN` `` syntax.
  - **On-demand `/kanban-dispatch` slash command**: zero prompt token overhead during normal chats; when you run `/kanban-dispatch <goal>`, DSH injects the full strong-planner / fast-executor card dispatching & `[auto]`/`[human]` acceptance protocol for that turn.
- **Bundled Skill for External ACP Agents**
  - Includes [`skills/dispatching-kanban-cards/SKILL.md`](skills/dispatching-kanban-cards/SKILL.md) and an installer script for external ACP agents (Claude Code, Codex, Antigravity, etc.) that do not receive DSH's internal `systemPrompt` or `kanban_*` tools:

```sh
node scripts/install-skill.mjs
# or via pnpm:
pnpm install:skill
```

- **Model-level Attribution**
  - Every activity, comment and card creator records the calling model — `provider`, `model` and `reasoningEffort` read from the agent runtime via `agent.model.current()` (or supplied via `actor` on `POST /api/kanban` when using an authorized external helper CLI) — so an entry written by an Agent shows the concrete model (for example `deepseek-flash`) instead of a generic `Agent`, with provider and reasoning effort in the hover title.
  - Entries made by a person still show the localized "you", and records written before this change keep their original label, so no board migration is needed.

### Which guidance applies to which agent?

| Where the agent runs | What it gets | How to use it |
| --- | --- | --- |
| DSH chat | The always-on `dsh-kanban:usage` rules | Loaded automatically when the plugin is enabled |
| DSH chat for a planned dispatch | The full `/kanban-dispatch` protocol, including `[auto]`/`[human]` acceptance rules and an RC card | Enter `/kanban-dispatch <goal>` |
| External ACP session | The same dispatch contract as a local Skill | Install [`SKILL.md`](skills/dispatching-kanban-cards/SKILL.md) into `~/.agents/skills/dispatching-kanban-cards/` |

The bundled Skill is the playbook for breaking work into cards and handing it to execution agents. Every card records its `blockedBy` dependencies, file scope, per-item `[auto]` or `[human]` acceptance checks, runnable verification commands, and the evidence required before it moves to `Done`. Objective checks belong to the agent; visual quality, feel, and other subjective checks stay with a human review card. The Skill keeps board writes on the `kanban_*` tool interface so validation, migrations, and activity history remain intact.

An external ACP session can use the Skill even when its context does not include DSH's internal prompt. Installing the file supplies the operating rules; the DSH host or an explicitly authorized helper still performs board updates. Use `--check` to verify the installed copy later, or `--target <dir>` to install it into another agent skill directory:

```sh
node scripts/install-skill.mjs --check
node scripts/install-skill.mjs --target <agent-skills-dir>
```

## Get started

Version **1.15.0** requires **DSH 0.2.2-rc.5** and supports desktop and Web. For Workflow, configure an execution model in DSH first.

> Note: Since this fork uses the same Kanban & Workflow slot/tool names as `@alpacachen/dsh-kanban`, disable or remove `@alpacachen/dsh-kanban` before enabling `@wtiaw/dsh-kanban`.

**From GitHub (recommended before npm publish):**

```sh
git clone https://github.com/wtiaw/dsh-kanban.git
cd dsh-kanban
dsh plugin --profile desktop add ./
# or for Web:
dsh plugin --profile web add ./
```

**From npm (if published as `@wtiaw/dsh-kanban`):**

- **Desktop** — Open **Plugins**, add `@wtiaw/dsh-kanban`, and enable it.
- **Web** — Install the plugin, then restart your Web instance to load it:

```sh
dsh plugin --profile web add @wtiaw/dsh-kanban
```

Open **Kanban · Workflow** in the sidebar and choose a workspace. Stay in **Kanban** to create your first card, or switch to **Workflow**, choose **Create in chat**, and describe a process.

## Kanban — Work you lead

Turn plans into visible tasks. Move cards yourself, ask your Agent to keep them up to date, and take the next step when you are ready.

![Kanban board with task search, priority and label filters, and four task columns](docs/readme/board-en.png)

<sub>Actual plugin UI with isolated example data. Each workspace has its own board.</sub>

- **Plan together.** Ask your Agent to break down a goal, write acceptance criteria and create cards with 19 built-in board tools (or invoke `/kanban-dispatch <goal>` for structured multi-agent card dispatching).
- **Track dependencies.** Write ``blockedBy `k12` `` in a card note or pick prerequisites in the card dialog; inspect the full DAG in the **Deps** view.
- **Find the next task.** Search titles, descriptions, comments and IDs; combine priorities, labels, due-date filters, and pinned dependency chains.
- **Keep evidence close.** Add Markdown, screenshots, comments and activity history to a card.
- **Continue in chat.** Bring a card and its saved images into a new conversation as an editable draft, ready for you to send.

Try asking your Agent:

> `/kanban-dispatch` Break phone sign-in into testable tasks. Check existing cards first to avoid duplicates. Add `[auto]`/`[human]` acceptance criteria, wire `blockedBy` dependencies, and mark launch blockers as P0.

[Kanban guide →](docs/guide.md) · [All 19 board tools →](docs/guide.md#agent-tool-reference)

## Workflow — Work AI runs

Describe a process once, then give it new inputs. AI runs its stages using DSH's normal tools and authorization; you can follow the work and decide at human review points.

<picture>
  <source media="(max-width: 600px)" srcset="docs/readme/workflow-en-mobile.svg">
  <img src="docs/readme/workflow-en.svg" alt="Example workflow: read materials, draft a report, wait for human review, then finalize; feedback returns to drafting" width="100%">
</picture>

<sub>An example process. Human review pauses execution until you approve, return it with feedback, or stop.</sub>

### Design it in conversation

Ask your Agent to create or revise a workflow. It saves the stages, instructions, deliverables and review points. New AI stages inherit the model used in that conversation; you can later edit stage instructions and choose a model and reasoning effort in the stage dialog.

> Create a reusable research workflow: read the materials, draft a report with sources and open questions, wait for my review, then finalize the report. If I return it, go back to drafting. Save the workflow without running a task.

### Run it with a new input

Expand a workflow in the home list and choose **Create task**. Enter what you need and send it. No separate task name or model setup is required.

- **See the work.** The diagram highlights the current stage. Click a stage to inspect its native DSH conversation, available reasoning text, tool calls and replies.
- **Review and revise.** Approve to continue or return with feedback. Earlier reports and review decisions remain available.
- **Keep files separate.** Every task has its own output directory, shared by its stages. Preview files in place, open the directory, or delete deliverables with confirmation.
- **Resume deliberately.** Retry a failed stage after checking the cause. After a crash, reconcile the old execution before retrying; completed upstream stages are retained.

### Schedule task creation

Open a workflow and click the **Schedule** clock icon in the top right. Each workflow can have one schedule that runs **once, daily, or on selected days of the week**. Saving activates it in the time zone shown in the dialog.

At each scheduled time, the DSH Host creates and queues a regular task using the latest saved workflow definition. The task list shows its scheduled time. The same execution and human review steps apply.

The schedule works with the page closed while the DSH Host is running. Occurrences missed while the host is offline are skipped. Choose **Remove schedule** to stop future triggers. Existing tasks continue as usual.

### Improve the process from its history

Choose **Optimize from history** to start a conversation with an analysis prompt. The Agent can inspect previous task results, review feedback, stage conversations and recorded timings. Changes apply to future tasks; existing tasks keep their original workflow version.

[Workflow guide →](docs/workflow-guide.en.md) · [Agent interface (中文) →](docs/workflow-agent-interface-review.md) · [Validation and recovery boundaries (中文) →](docs/workflow-validation.md)

## What to expect

- **Native DSH execution.** Workflow adds orchestration and human review, with no separate tool-permission system or extra model-turn, tool-call or stage-time budgets.
- **Sequential stages.** Stages in a task run in order. Tool concurrency and model-request retries follow DSH; a failed workflow stage is retried by you.
- **Small handoffs.** Stages receive upstream conclusions, evidence references and a file index. Full reports are read when needed instead of carrying the entire conversation forward.
- **Review scope is explicit.** Approval applies to the saved stage reports. It does not snapshot project files or undo changes made by tools.
- **Two interface languages.** Controls, owned error messages and dates follow DSH's Chinese or English setting. Your inputs, prompts and saved outputs retain their original language.

If DSH is forcibly killed, previously launched commands can survive on macOS. Check that old commands and external operations have stopped before confirming recovery. The plugin will not silently rerun an interrupted stage.

## Documentation

| You want to… | Read |
| --- | --- |
| Use cards, search, images and chat handoff | [Kanban guide](docs/guide.md) |
| Create, schedule, review and improve workflows | [Workflow guide](docs/workflow-guide.en.md) |
| Understand board tools | [Board tool reference](docs/guide.md#agent-tool-reference) |
| Install external ACP Agent dispatching skill | [`skills/dispatching-kanban-cards/SKILL.md`](skills/dispatching-kanban-cards/SKILL.md) |
| Back up your data | [Kanban data](docs/guide.md#data-and-backups) · [Workflow data](docs/workflow-guide.en.md#data-and-backups) |
| Build and validate the plugin | [Development checks](docs/testing-images.md) · [Workflow acceptance record](docs/workflow-validation.md) |
| Report a problem or suggest a change | [GitHub Issues](https://github.com/wtiaw/dsh-kanban/issues) |

---

[MIT](LICENSE) · Forked from [`alpacachen/dsh-kanban`](https://github.com/alpacachen/dsh-kanban) · Built for DeepSeek Harness
