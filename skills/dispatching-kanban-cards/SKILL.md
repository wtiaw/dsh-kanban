---
name: dispatching-kanban-cards
description: Use when breaking down multi-step work onto the DSH Kanban board, dispatching cards to execution agents, annotating [auto]/[human] acceptance criteria, packaging RC human-verification cards, or updating cards through kanban_* tools.
user-invocable: true
---

# Dispatching Kanban Cards

## Overview

**Core rule: split verification authority strictly by whether a criterion has an objective anchor — objective -> AI verifies (`[auto]`), subjective -> human verifies (`[human]`).**

Scarce strong-reasoning models only do batch card decomposition and directional replans; they do not sit inside the execution or review loop.

Violating the letter of these rules is violating the spirit of these rules.

## Verification Criteria

- **`[auto]` (has objective anchor)**: exit codes, automated tests, numeric thresholds, pixel/screenshot comparisons, diff bounds, build success. AI runs commands and records concrete evidence.
- **`[human]` (no objective anchor)**: feel/juice, layout balance, visual hierarchy, aesthetics, fun/polish. An AI self-assessment ("looks good to me") does not count as verification.

## Card Contract (Required on Every Card)

```
title:       one concise, verifiable objective (<= 120 chars)
note:        raw Markdown (<= 2000 chars) containing:
  - blockedBy `k12`, `k14`   (flat dependency DAG; rendered in the UI Dependency Graph)
  - inScope / outOfScope     (explicit file/module boundaries)
  - acceptance:              every single item tagged [auto] or [human] individually
  - verify:                  runnable pass/fail command(s) for all [auto] items
  - done:                    all [auto] items have recorded evidence + all [human] items approved by human
```

- **Batch dispatch + RC card**: break down the task graph in one planning pass, then let the planner exit. Create a sibling **RC / Acceptance Package** card (label `需人工` / `needs-human`, `blockedBy` the relevant feature cards) aggregating scattered `[human]` checks into one runnable build with screenshots and reproduction steps. Deliver runnable/viewable artifacts to humans, not raw diffs or logs.
- **Columns**: recommended `Todo -> In Progress -> 待人工 (or Review) -> Done`, plus a `需人工` / `needs-human` label. Avoid permanent "Blocked / Pending Ruling" queues.

## Attribution: Sign as the Concrete Model

The plugin records `actor: { kind, provider, model, reasoningEffort? }` on every activity and comment, and `createdByActor` on every card, taken from the calling agent's runtime (`exec.agent.model.current()` for `kanban_*` tools, or the `actor` field on `POST /api/kanban`). The board UI shows that model name instead of a generic `Agent` or `你` label, so the human can tell which model moved or edited what.

- Never write `我` / `I` / `Agent` as the author of board text. Sign with the exact model id you run as, for example `[gpt-6.1-sol]` or `[deepseek-v4]`.
- Do not invent a model id. If your runtime does not expose one, use the agent name you were dispatched with and say it is the agent name.
- When updating the board via an external helper CLI or `POST /api/kanban`, **always pass your concrete model identity** (`--model <exact-model-id>` on `dsh-kanban.cjs`, or `actor: { kind: "agent", model: "<exact-model-id>", provider?, reasoningEffort? }` in the `POST /api/kanban` JSON payload). Never let an AI write-back omit `actor` and fall back to `human` (`你`).
- Old activities and comments written before this field existed keep the generic `你` / `Agent` label; leave them alone rather than rewriting history.

## Writing to the Board: Use Tool Interfaces, Never Edit `.dsh-kanban.json`

`@wtiaw/dsh-kanban` (and `@alpacachen/dsh-kanban`) registers 19 `kanban_*` tools on the DSH Host (`ctx.tools.register`) backed by an in-memory board cache and atomic `.dsh-kanban.json` persistence (schema v6).

**Never directly read or edit `.dsh-kanban.json`** — direct file edits bypass validation, schema migration, and the Host in-memory cache, and will be overwritten on the next board action.

Field mapping for `kanban_add_card`:

| Contract field | Tool parameter |
| --- | --- |
| `objective` | `title` (<= 120 chars) |
| `blockedBy` / `inScope` / `outOfScope` / `acceptance` / `verify` / `done` | `note` (raw Markdown, <= 2000 chars, full replacement on update) |
| Human review marker | `label` (e.g. `需人工` / `needs-human`) |
| Priority / deadline | `priority` (`high`/`medium`/`low`), `dueDate` (`YYYY-MM-DD`) |
| Column | `columnId` (from `kanban_get`) |

Minimal dispatch & update sequence:

```
kanban_get                                              # inspect columns, labels, existing cards
kanban_add_card(title=..., columnId=<Todo>, label=...,
  note="> blockedBy `k82`\n\n## Objective\n...\n## Acceptance\n- [ ] [auto] ...\n- [ ] [human] ...\n## Verify\n...")
-> cardId
kanban_add_comment(id=<cardId>, content="[auto] PASS: <command & exit code>")
kanban_add_image(id=<cardId>, source={"kind": "workspace_file", "path": "shots/a.png"})
kanban_update_card(id=<cardId>, note=<updated full markdown after kanban_get_card>)
kanban_move_card(id=<cardId>, columnId=<Done or 待人工>)
```

### External ACP Agents Without `kanban_*` Tools

If your current session does not have DSH's built-in `kanban_*` tools injected:
- Never directly edit `.dsh-kanban.json`.
- If a helper CLI (such as `dsh-kanban.cjs`) calling the Host HTTP API (`POST /api/kanban`) is explicitly authorized by the user, pass `--model <exact-model-id>` (and optional `--provider` / `--reasoning`) or include `actor: { kind: "agent", model: "<exact-model-id>" }` in the request body so activity and comment records display your concrete model name in blue rather than `你` (`human`).
- If no authorized HTTP helper is available, hand board write-back to an agent that has `kanban_*` tools.

## Execution Loops & Hard Boundaries

```
Outer loop (low frequency, planner quota): batch decomposition / directional replan (hard cap, e.g. 1x)
Inner loop (high frequency, no planner):   tweak params -> build viewable artifact -> human re-check -> iterate
```

1. **All `[auto]` with full evidence** -> move directly to `Done`.
2. **Any `[human]` item, or AI outputs "cannot verify"** -> move to `待人工` / `Review`.
3. **Human rejects, direction still valid** -> translate subjective feedback into concrete parameters (e.g. "feels sticky" -> landing frames 6->3, hit-stop 80->40ms; "too cramped" -> gap 8->16px + annotated screenshot) -> fix -> re-verify in the inner loop **without waking the planner**.
4. **Human unavailable**: never let AI approve or auto-expire `[human]` items. Deliver verified `[auto]` work honestly and leave `[human]` checks pending.
5. **"Cannot verify" is a valid output**: move horizontally to human review; never fabricate a pass and never escalate to the planner.

## Red Flags — STOP

- Waiting on the planner step-by-step or creating permanent "Pending Ruling / Blocked" queues
- Escalating "cannot verify" to the planner, or marking uncertain items as pass
- Tagging an entire card with a single `[auto]` or `[human]` label instead of per-item tags
- Handing raw diffs or logs to humans instead of a runnable/viewable RC artifact
- Letting AI approve `[human]` items when the human is away
- Directly editing `.dsh-kanban.json` instead of calling `kanban_*` tools
- Calling `dsh-kanban.cjs` / `POST /api/kanban` from an AI session without `actor` / `--model`, causing agent updates to appear as `你` (`human`)
