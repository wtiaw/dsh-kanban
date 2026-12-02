// @vitest-environment node
import { describe, expect, it, vi } from "vitest"
import {
  KANBAN_DISPATCH_COMMAND,
  KANBAN_DISPATCH_PROTOCOL,
  KANBAN_USAGE_SECTION,
  KANBAN_USAGE_SECTION_NAME,
  KANBAN_USAGE_SECTION_ORDER,
  buildDispatchActivationText,
  extractKanbanDispatchGoal,
  registerKanbanGuidance,
} from "../agent-guidance.ts"

describe("agent-guidance", () => {
  it("extracts goal only from user messages starting with /kanban-dispatch", () => {
    const userMsg = (text) => ({
      role: "user",
      source: { kind: "user" },
      content: [{ type: "text", text }],
    })

    expect(extractKanbanDispatchGoal([userMsg("/kanban-dispatch split M0 auth tasks")])).toBe(
      "split M0 auth tasks",
    )
    expect(extractKanbanDispatchGoal([userMsg("   /kanban-dispatch\n")])).toBe("")
    expect(extractKanbanDispatchGoal([userMsg("please mention /kanban-dispatch later")])).toBeUndefined()
    expect(extractKanbanDispatchGoal([userMsg("/kanban-dispatcher foo")])).toBeUndefined()
    expect(
      extractKanbanDispatchGoal([
        { role: "assistant", source: { kind: "assistant" }, content: [{ type: "text", text: "/kanban-dispatch foo" }] },
      ]),
    ).toBeUndefined()
  })

  it("registers systemPrompt section, /kanban-dispatch slash command, and pre-step protocol injection", async () => {
    const registeredSections = []
    const registeredCommands = []
    const preStepListeners = []
    const followups = []
    const sectionDispose = vi.fn()
    const commandDispose = vi.fn()
    const offPreStep = vi.fn()

    const ctx = {
      inject(deps, callback) {
        if (deps.includes("systemPrompt")) {
          callback({
            systemPrompt: {
              section(entry) {
                registeredSections.push(entry)
                return sectionDispose
              },
            },
          })
        }
        if (deps.includes("commands")) {
          callback({
            commands: {
              register(cmd) {
                registeredCommands.push(cmd)
                return commandDispose
              },
            },
          })
        }
      },
      on(event, handler) {
        if (event === "agent/pre-step") preStepListeners.push(handler)
        return offPreStep
      },
    }

    const dispose = registerKanbanGuidance(ctx)

    // 1. Always-on concise usage section
    expect(registeredSections).toHaveLength(1)
    expect(registeredSections[0]).toEqual({
      name: KANBAN_USAGE_SECTION_NAME,
      order: KANBAN_USAGE_SECTION_ORDER,
      text: KANBAN_USAGE_SECTION,
    })
    expect(KANBAN_USAGE_SECTION).toContain("kanban_*")
    expect(KANBAN_USAGE_SECTION).toContain(".dsh-kanban.json")
    expect(KANBAN_USAGE_SECTION).toContain("blockedBy")

    // 2. On-demand slash command registration & followup handoff
    expect(registeredCommands).toHaveLength(1)
    const cmd = registeredCommands[0]
    expect(cmd.name).toBe(KANBAN_DISPATCH_COMMAND)
    const cmdRes = cmd.handler({
      rawInput: " build M1 camp loop",
      agent: { followup: (msg) => followups.push(msg) },
    })
    expect(cmdRes.kind).toBe("success")
    expect(cmdRes.text).toContain("build M1 camp loop")
    expect(followups).toHaveLength(1)
    expect(followups[0].content[0].text).toBe("/kanban-dispatch build M1 camp loop")
    expect(Object.isFrozen(followups[0])).toBe(true)

    // 3. agent/pre-step injects full protocol ONLY when /kanban-dispatch is invoked
    expect(preStepListeners).toHaveLength(1)
    const hook = preStepListeners[0]

    const normalDecision = await hook(
      {
        messages: [{ role: "user", source: { kind: "user" }, content: [{ type: "text", text: "just list cards" }] }],
      },
      async () => ({ kind: "enter", messages: [] }),
    )
    expect(normalDecision.messages).toHaveLength(0)

    const activatedDecision = await hook(
      {
        messages: [followups[0]],
      },
      async () => ({ kind: "enter", messages: [] }),
    )
    expect(activatedDecision.kind).toBe("enter")
    expect(activatedDecision.messages).toHaveLength(1)
    expect(activatedDecision.messages[0].source).toEqual({
      kind: "kanban-dispatch-command",
      goal: "build M1 camp loop",
    })
    expect(activatedDecision.messages[0].content[0].text).toBe(
      buildDispatchActivationText("build M1 camp loop"),
    )
    expect(activatedDecision.messages[0].content[0].text).toContain(KANBAN_DISPATCH_PROTOCOL)

    // Cleanup disposes pre-step listener
    dispose()
    expect(offPreStep).toHaveBeenCalledTimes(1)
  })

  it("gracefully no-ops on minimal hosts without systemPrompt or commands", () => {
    const dispose = registerKanbanGuidance({})
    expect(() => dispose()).not.toThrow()
  })
})
