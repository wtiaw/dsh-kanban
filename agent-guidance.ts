import { randomUUID } from 'node:crypto'

export const KANBAN_USAGE_SECTION_NAME = 'dsh-kanban:usage'
export const KANBAN_USAGE_SECTION_ORDER = 118
export const KANBAN_DISPATCH_COMMAND = 'kanban-dispatch'

/**
 * Concise, universal Kanban tool guidance injected into the host system prompt
 * whenever the DSH host provides `systemPrompt`. Kept short (~12 lines) so it
 * helps every user operate the board safely without forcing a specific workflow.
 */
export const KANBAN_USAGE_SECTION = [
  '## Kanban Board (`dsh-kanban`)',
  '- Always read and modify the workspace board through the registered `kanban_*` tools (`kanban_get`, `kanban_get_card`, `kanban_add_card`, `kanban_update_card`, `kanban_move_card`, `kanban_add_comment`, `kanban_add_image`, etc.). Never read or edit `.dsh-kanban.json` directly: the Host keeps an in-memory board cache, so direct file edits bypass validation and will be overwritten.',
  '- Call `kanban_get` before creating cards to inspect existing lists, labels, and cards. `kanban_get` omits `note`; always call `kanban_get_card` before editing an existing card because `kanban_update_card.note` replaces the whole description.',
  '- `note` is raw Markdown (max 2000 chars including syntax and newlines). Express task prerequisites in `note` with ``blockedBy `k12`, `k14` `` — the UI parses this automatically to render card badges, chain highlighting, and the interactive Dependency Graph.',
  '- Attach verification screenshots via `kanban_add_image` with `source: { kind: "workspace_file", path: "..." }` (never base64 or URLs).',
  '- The board attributes every activity, comment, and card creator to the calling agent model (`provider` / `model`). Never sign board text as "我" / "Agent"; when you name yourself in a note or handoff, use the exact model id from your host (for example `gpt-6.1-sol`).',
  '- For multi-agent batch card planning with objective `[auto]` vs. subjective `[human]` verification splits and RC acceptance packaging, follow the `/kanban-dispatch` protocol when the user invokes `/kanban-dispatch` or explicitly requests that workflow.',
].join('\n')

/**
 * Full on-demand Kanban Dispatching Protocol injected only when the user invokes
 * `/kanban-dispatch` (zero token overhead in ordinary conversations).
 */
export const KANBAN_DISPATCH_PROTOCOL = [
  '## Kanban Dispatching Protocol (`/kanban-dispatch`)',
  '',
  'Core rule: split verification authority strictly by whether a criterion has an objective anchor.',
  '- `[auto]` — objective, verifiable by command/exit code/tests/numeric assertions/pixel diff/build success. AI verifies and records command + exit code evidence.',
  '- `[human]` — subjective experience, feel, visual hierarchy, layout balance, aesthetics. Never let AI self-approve or auto-expire `[human]` criteria.',
  '',
  'Per-card contract (put inside `note` as Markdown, <= 2000 chars; keep `title` concise <= 120 chars):',
  '1. `objective`: one verifiable sentence.',
  '2. `inScope` / `outOfScope`: explicit file/module boundaries so parallel executors do not collide.',
  '3. `blockedBy`: list prerequisite card IDs with ``blockedBy `kNN` `` (flat DAG; avoid parent/child card trees).',
  '4. `acceptance`: tag **every single item** individually with `[auto]` or `[human]` (never one tag for the whole card).',
  '5. `verify`: concrete runnable command(s) for all `[auto]` items.',
  '6. `done`: all `[auto]` items have recorded evidence + all `[human]` items confirmed by a human.',
  '',
  'Dispatch & flow rules:',
  '- Batch-dispatch the task graph in one planning pass, then exit the execution loop (do not gate every step on the planner).',
  '- Create a sibling **RC / Acceptance Package** card (label `需人工` / `needs-human`, `blockedBy` the relevant feature cards) aggregating scattered `[human]` items into one playable/viewable build with screenshots and reproduction steps — deliver runnable artifacts, not raw diffs.',
  '- Recommended columns: `Todo -> In Progress -> 待人工 (or Review) -> Done`. Do not create permanent "Blocked / Pending Ruling" queues.',
  '- Inner loop (high frequency, no planner): human feedback -> translate subjective feel into concrete parameters -> fix -> re-verify.',
  '- Outer loop (low frequency, hard cap): only return to the planner for directional replan when the human asks to redo the direction.',
  '- If an AI executor cannot verify or lacks confidence, explicitly report "cannot verify" and move the card horizontally to the human-review column — never guess pass and never escalate to the planner.',
  '- Write all board updates strictly via `kanban_*` tools (comments with `[auto]` evidence, `kanban_add_image` via `workspace_file`, then `kanban_update_card` and `kanban_move_card`).',
].join('\n')

const GESTURE_RE = /^\/kanban-dispatch(?=$|[\t\n\r ])/u

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const child of Object.values(value as Record<string, unknown>)) {
      deepFreeze(child)
    }
  }
  return value
}

function makeUserMessage(text: string, source: Record<string, unknown>) {
  return deepFreeze({
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text }],
    source,
  })
}

export function extractKanbanDispatchGoal(messages: readonly any[]): string | undefined {
  if (!Array.isArray(messages)) return undefined
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]
    if (!message || message.source?.kind !== 'user' || !Array.isArray(message.content)) continue
    for (const block of message.content) {
      if (!block || block.type !== 'text' || typeof block.text !== 'string') continue
      const text = block.text.trimStart()
      if (!GESTURE_RE.test(text)) continue
      return text.slice(KANBAN_DISPATCH_COMMAND.length + 1).trim()
    }
  }
  return undefined
}

export function buildDispatchActivationText(goal: string): string {
  const goalLine = goal
    ? `Goal: ${goal}`
    : 'No goal was supplied yet — inspect the current board with `kanban_get` and ask the user what to plan or dispatch.'
  return [
    'The user invoked `/kanban-dispatch`. Activate the Kanban Dispatching Protocol below for this task.',
    goalLine,
    '',
    KANBAN_DISPATCH_PROTOCOL,
  ].join('\n')
}

/**
 * Lazily register DSH host agent guidance:
 * 1. Short universal usage section via `ctx.systemPrompt.section` (if available).
 * 2. On-demand `/kanban-dispatch` slash command via `ctx.commands.register` +
 *    `agent/pre-step` gesture boundary (if available).
 *
 * All hooks are optional so minimal/headless/test hosts without `systemPrompt`
 * or `commands` continue working with zero required dependencies.
 */
export function registerKanbanGuidance(ctx: any): () => void {
  const disposers: Array<() => void> = []

  if (typeof ctx?.inject === 'function') {
    ctx.inject(['systemPrompt'], (promptCtx: any) => {
      if (typeof promptCtx?.systemPrompt?.section !== 'function') return
      return promptCtx.systemPrompt.section({
        name: KANBAN_USAGE_SECTION_NAME,
        order: KANBAN_USAGE_SECTION_ORDER,
        text: KANBAN_USAGE_SECTION,
      })
    })

    ctx.inject(['commands'], (commandCtx: any) => {
      if (typeof commandCtx?.commands?.register !== 'function') return
      const register = () =>
        commandCtx.commands.register({
          name: KANBAN_DISPATCH_COMMAND,
          description: 'plan or dispatch kanban cards with [auto]/[human] verification split & RC packaging',
          input: { hint: '<goal or task scope to break down onto the board>' },
          handler(invocation: any) {
            const rawInput = typeof invocation?.rawInput === 'string' ? invocation.rawInput : ''
            const goal = rawInput.trim()
            if (typeof invocation?.agent?.followup === 'function') {
              invocation.agent.followup(
                makeUserMessage(`/${KANBAN_DISPATCH_COMMAND}${rawInput}`, { kind: 'user' }),
              )
            }
            return {
              kind: 'success',
              text: goal
                ? `Kanban Dispatch activated for: ${goal}`
                : 'Kanban Dispatch activated — inspecting board and awaiting scope.',
            }
          },
        })
      if (typeof commandCtx.effect === 'function') {
        commandCtx.effect(register, 'dsh-kanban: slash command')
        return
      }
      const dispose = register()
      if (typeof dispose === 'function') return dispose
    })
  }

  if (typeof ctx?.on === 'function') {
    const off = ctx.on('agent/pre-step', async ({ messages, signal }: any, next: () => Promise<any>) => {
      const decision = await next()
      if (!decision || decision.kind === 'reject') return decision
      const goal = extractKanbanDispatchGoal(messages)
      if (goal === undefined) return decision
      signal?.throwIfAborted?.()
      const activation = makeUserMessage(buildDispatchActivationText(goal), {
        kind: 'kanban-dispatch-command',
        ...(goal ? { goal } : {}),
      })
      return { kind: 'enter', messages: [...(decision.messages || []), activation] }
    })
    if (typeof off === 'function') disposers.push(off)
  }

  return () => {
    for (const dispose of disposers.splice(0)) {
      try {
        dispose()
      } catch {
        // Ignore cleanup errors on already-disposed contexts.
      }
    }
  }
}
