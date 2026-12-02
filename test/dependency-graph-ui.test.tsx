import { render, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { DependencyGraphView } from "../src/client/components/DependencyGraphView"
import { buildDependencyGraph } from "../src/client/lib/dependencies"
import { t } from "../src/client/lib/i18n"
import type { Card, Column } from "../src/client/lib/types"

function makeCard(overrides: Partial<Card> & { id: string; title: string; columnId: string }): Card {
  return {
    note: "",
    label: null,
    priority: null,
    dueDate: null,
    completedAt: null,
    comments: [],
    images: [],
    ...overrides,
  }
}

describe("DependencyGraphView status differentiation", () => {
  it("separates done, ready, and blocked states visually and in the legend", () => {
    const columns: Column[] = [
      { id: "todo", title: "Todo" },
      { id: "done", title: "Done" },
    ]
    const cards: Card[] = [
      makeCard({ id: "k1", title: "Done prerequisite", columnId: "done", note: "" }),
      makeCard({ id: "k2", title: "Ready task", columnId: "todo", note: "> blockedBy `k1`" }),
      makeCard({ id: "k3", title: "Blocked task", columnId: "todo", note: "> blockedBy `k2`" }),
    ]
    const depGraph = buildDependencyGraph(cards, "done")

    const { container } = render(
      <DependencyGraphView
        cards={cards}
        columns={columns}
        completedColumnId="done"
        depGraph={depGraph}
        focusId={null}
        onFocusChange={vi.fn()}
        onOpenCard={vi.fn()}
      />,
    )

    // Legend splits ready, blocked, done, and downstream into four distinct items
    const legendEl = container.querySelector(".kanban-dep-legend") as HTMLElement
    expect(legendEl).toBeTruthy()
    const legend = within(legendEl)
    expect(legend.getByText(t("depLegendReady"))).toBeTruthy()
    expect(legend.getByText(t("depLegendBlocked"))).toBeTruthy()
    expect(legend.getByText(t("depLegendDone"))).toBeTruthy()
    expect(legend.getByText(t("depLegendDownstream"))).toBeTruthy()

    const legendDots = Array.from(legendEl.querySelectorAll<HTMLElement>(".kanban-dep-legend-dot"))
      .map((el) => el.style.background)
    expect(legendDots).toEqual([
      "rgb(34, 197, 94)",
      "rgb(245, 158, 11)",
      "rgb(168, 85, 247)",
      "rgb(56, 189, 248)",
    ])

    const doneNode = container.querySelector(".kanban-dep-node.is-done")
    const readyNode = container.querySelector(".kanban-dep-node.is-ready")
    const blockedNode = container.querySelector(".kanban-dep-node.is-blocked")

    expect(doneNode?.textContent).toContain(`✓ ${t("depStateDone")}`)
    expect(doneNode?.textContent).toContain("Done prerequisite")
    expect(readyNode?.textContent).toContain(t("depStateReady"))
    expect(readyNode?.textContent).toContain("Ready task")
    expect(blockedNode?.textContent).toContain(t("depStateBlocked").replace("{count}", "1"))
    expect(blockedNode?.textContent).toContain("Blocked task")
  })
})
