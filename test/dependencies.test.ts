import { describe, expect, it } from "vitest"
import {
  buildDependencyGraph,
  parseBlockedByFromNote,
  updateNoteBlockedBy,
} from "../src/client/lib/dependencies"
import type { Card } from "../src/client/lib/types"

function makeCard(overrides: Partial<Card> & { id: string; title: string; columnId: string }): Card {
  return {
    priority: "medium",
    labelIds: [],
    order: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  }
}

describe("dependencies", () => {
  it("parses English and Chinese blockedBy declarations and ignores self-references and stop-word tails", () => {
    const k1 = makeCard({ id: "k1", title: "Core API", columnId: "c1" })
    const k2 = makeCard({ id: "k2", title: "Auth Layer", columnId: "c1" })
    const k3 = makeCard({ id: "k3", title: "UI Shell", columnId: "c1" })
    const k4 = makeCard({ id: "k4", title: "Downstream Target", columnId: "c1" })
    const byId = new Map<string, Card>([
      ["k1", k1],
      ["k2", k2],
      ["k3", k3],
      ["k4", k4],
    ])
    const byTitle = new Map<string, Card>([
      ["Core API", k1],
      ["Auth Layer", k2],
      ["UI Shell", k3],
      ["Downstream Target", k4],
    ])

    const note = [
      "> blockedBy `k1`, `k3` | 下游 `k4` | blocks k4",
      "依赖：`Auth Layer`",
      "阻塞于 k3 (duplicate & self ignored)",
    ].join("\n")

    expect(parseBlockedByFromNote(note, "k3", byId, byTitle)).toEqual(["k1", "k2"])
  })

  it("ignores none / 无 placeholders", () => {
    const k1 = makeCard({ id: "k1", title: "Alpha", columnId: "c1" })
    const byId = new Map([["k1", k1]])
    const byTitle = new Map([["Alpha", k1]])
    expect(parseBlockedByFromNote("> blockedBy `无`", "k2", byId, byTitle)).toEqual([])
    expect(parseBlockedByFromNote("blockedBy: none", "k2", byId, byTitle)).toEqual([])
  })

  it("updates, inserts, and clears blockedBy lines cleanly in card notes", () => {
    expect(updateNoteBlockedBy("> blockedBy `k1` | priority P0\nBody", ["k2", "k3"])).toBe(
      "> blockedBy `k2`, `k3`| priority P0\nBody",
    )

    expect(updateNoteBlockedBy("> meta line\nBody", ["k1"])).toBe(
      "> meta line\n> blockedBy `k1`\nBody",
    )

    expect(updateNoteBlockedBy("Plain body", ["k1", "k1", "k2"])).toBe(
      "> blockedBy `k1`, `k2`\n\nPlain body",
    )

    expect(updateNoteBlockedBy("> blockedBy `k1`\nBody", [])).toBe("> blockedBy `无`\nBody")
    expect(updateNoteBlockedBy("Plain body", [])).toBe("Plain body")
  })

  it("builds dependency graph, unresolved blockers, done edges, and cycle-safe chains", () => {
    const cards: Card[] = [
      makeCard({ id: "k1", title: "Done Base", columnId: "done", note: "" }),
      makeCard({ id: "k2", title: "Open Mid", columnId: "todo", note: "> blockedBy `k1`" }),
      makeCard({ id: "k3", title: "Leaf", columnId: "todo", note: "> blockedBy `k1`, `k2`" }),
      makeCard({ id: "k4", title: "Cycle A", columnId: "todo", note: "> blockedBy `k5`" }),
      makeCard({ id: "k5", title: "Cycle B", columnId: "todo", note: "> blockedBy `k4`" }),
      makeCard({ id: "k6", title: "Isolated", columnId: "todo", note: "No deps" }),
    ]

    const graph = buildDependencyGraph(cards, "done")

    expect(graph.blockedByMap.get("k3")).toEqual(["k1", "k2"])
    expect(graph.blocksMap.get("k1")).toEqual(["k2", "k3"])
    expect(graph.unresolvedMap.get("k2")).toEqual([])
    expect(graph.unresolvedMap.get("k3")).toEqual(["k2"])
    expect(graph.edgeList.find((e) => e.from === "k1" && e.to === "k2")?.done).toBe(true)
    expect(graph.edgeList.find((e) => e.from === "k2" && e.to === "k3")?.done).toBe(false)
    expect(graph.linkedIds.has("k6")).toBe(false)
    expect(graph.linkedIds.has("k1")).toBe(true)

    const k2Chain = graph.chainMap.get("k2")!
    expect([...k2Chain.ancestors]).toEqual(["k1"])
    expect([...k2Chain.descendants]).toEqual(["k3"])

    // Cycle safety: walk terminates without infinite recursion and excludes self from ancestors/descendants.
    const k4Chain = graph.chainMap.get("k4")!
    expect([...k4Chain.ancestors]).toEqual(["k5"])
    expect([...k4Chain.descendants]).toEqual(["k5"])
  })
})
