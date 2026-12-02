import { useMemo, useState } from "react"
import { PRIORITY_META } from "@/lib/constants"
import { useT } from "@/lib/i18n"
import type { DependencyGraph } from "@/lib/dependencies"
import type { Card, Column } from "@/lib/types"

interface DependencyGraphViewProps {
  cards: Card[]
  columns: Column[]
  completedColumnId: string | null
  depGraph: DependencyGraph
  focusId: string | null
  onFocusChange: (id: string | null) => void
  onOpenCard: (card: Card) => void
}

export function DependencyGraphView({
  cards,
  columns,
  completedColumnId,
  depGraph,
  focusId,
  onFocusChange,
  onOpenCard,
}: DependencyGraphViewProps) {
  const t = useT()
  const [onlyLinked, setOnlyLinked] = useState(true)

  const colById = useMemo(() => {
    const map = new Map<string, string>()
    for (const col of columns || []) map.set(col.id, col.title)
    return map
  }, [columns])

  const visibleCards = useMemo(() => {
    const list = cards || []
    return onlyLinked ? list.filter((c) => depGraph.linkedIds.has(c.id)) : list
  }, [cards, depGraph, onlyLinked])

  const layout = useMemo(() => {
    const visibleSet = new Set(visibleCards.map((c) => c.id))
    const depth = new Map<string, number>()
    const visiting = new Set<string>()
    const calcDepth = (id: string): number => {
      if (depth.has(id)) return depth.get(id)!
      if (visiting.has(id)) return 0
      visiting.add(id)
      const ups = (depGraph.blockedByMap.get(id) || []).filter((u) => visibleSet.has(u))
      let d = 0
      for (const u of ups) d = Math.max(d, calcDepth(u) + 1)
      visiting.delete(id)
      depth.set(id, d)
      return d
    }
    for (const c of visibleCards) calcDepth(c.id)

    const layers = new Map<number, Card[]>()
    for (const c of visibleCards) {
      const d = depth.get(c.id) || 0
      if (!layers.has(d)) layers.set(d, [])
      layers.get(d)!.push(c)
    }

    const sortedDepths = Array.from(layers.keys()).sort((a, b) => a - b)
    const NODE_W = 236
    const NODE_H = 104
    const COL_GAP = 72
    const ROW_GAP = 16
    const TOP_PAD = 28
    const pos = new Map<string, { x: number; y: number; layer: number }>()
    let maxRows = 1

    for (const d of sortedDepths) {
      const arr = layers.get(d)!
      arr.sort((a, b) => {
        const diff = (depGraph.blocksMap.get(b.id)?.length || 0) - (depGraph.blocksMap.get(a.id)?.length || 0)
        return diff !== 0 ? diff : a.id.localeCompare(b.id, undefined, { numeric: true })
      })
      maxRows = Math.max(maxRows, arr.length)
      arr.forEach((c, idx) => {
        pos.set(c.id, {
          x: d * (NODE_W + COL_GAP),
          y: TOP_PAD + idx * (NODE_H + ROW_GAP),
          layer: d,
        })
      })
    }

    const edges = depGraph.edgeList.filter((e) => visibleSet.has(e.from) && visibleSet.has(e.to))
    const width = Math.max(1, sortedDepths.length) * (NODE_W + COL_GAP) - COL_GAP + 24
    const height = TOP_PAD + maxRows * (NODE_H + ROW_GAP) + 16
    return { pos, edges, sortedDepths, width, height, NODE_W, NODE_H, COL_GAP }
  }, [visibleCards, depGraph])

  const stats = useMemo(() => {
    let ready = 0
    let blocked = 0
    let done = 0
    for (const c of visibleCards) {
      if (completedColumnId && c.columnId === completedColumnId) {
        done++
      } else if ((depGraph.unresolvedMap.get(c.id) || []).length > 0) {
        blocked++
      } else {
        ready++
      }
    }
    return { ready, blocked, done, total: visibleCards.length, edges: layout.edges.length }
  }, [visibleCards, completedColumnId, depGraph, layout.edges.length])

  const activeChain = focusId ? depGraph.chainMap.get(focusId) : null

  return (
    <div className="kanban-dep-graph-wrap">
      <div className="kanban-dep-graph-header">
        <div className="kanban-dep-graph-stats">
          <strong>{t("depGraphTitle")}</strong>
          <span>
            {t("depGraphStats")
              .replace("{total}", String(stats.total))
              .replace("{ready}", String(stats.ready))
              .replace("{blocked}", String(stats.blocked))
              .replace("{done}", String(stats.done))
              .replace("{edges}", String(stats.edges))}
          </span>
        </div>
        <div className="kanban-dep-graph-controls">
          <div className="kanban-dep-legend">
            <span className="kanban-dep-legend-item">
              <span className="kanban-dep-legend-dot" style={{ background: "#22c55e" }} />
              {t("depLegendReady")}
            </span>
            <span className="kanban-dep-legend-item">
              <span className="kanban-dep-legend-dot" style={{ background: "#f59e0b" }} />
              {t("depLegendBlocked")}
            </span>
            <span className="kanban-dep-legend-item">
              <span className="kanban-dep-legend-dot" style={{ background: "#a855f7" }} />
              {t("depLegendDone")}
            </span>
            <span className="kanban-dep-legend-item">
              <span className="kanban-dep-legend-dot" style={{ background: "#38bdf8" }} />
              {t("depLegendDownstream")}
            </span>
          </div>
          <button
            type="button"
            className={`kanban-dep-toggle${onlyLinked ? " is-active" : ""}`}
            onClick={() => setOnlyLinked((v) => !v)}
          >
            {onlyLinked ? t("depLinkedOnly") : t("depAllCards")}
          </button>
        </div>
      </div>

      {visibleCards.length === 0 ? (
        <div className="kanban-dep-graph-scroll">
          <p className="kanban-muted-text">{t("depGraphEmpty")}</p>
        </div>
      ) : (
        <div
          className="kanban-dep-graph-scroll"
          onClick={(ev) => {
            if (ev.target === ev.currentTarget) onFocusChange(null)
          }}
        >
          <div className="kanban-dep-graph-stage" style={{ width: layout.width, height: layout.height }}>
            {layout.sortedDepths.map((d) => (
              <div
                key={`layer-${d}`}
                className="kanban-dep-layer-label"
                style={{ left: d * (layout.NODE_W + layout.COL_GAP) + 2 }}
              >
                {d === 0 ? t("depLayerRoots") : t("depLayerN").replace("{n}", String(d))}
              </div>
            ))}

            <svg className="kanban-dep-graph-svg" width={layout.width} height={layout.height}>
              <defs>
                <marker id="kb-arrow-blocked" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
                </marker>
                <marker id="kb-arrow-done" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#22c55e" />
                </marker>
                <marker id="kb-arrow-focus" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
                </marker>
              </defs>
              {layout.edges.map((ed) => {
                const p1 = layout.pos.get(ed.from)
                const p2 = layout.pos.get(ed.to)
                if (!p1 || !p2) return null
                const x1 = p1.x + layout.NODE_W
                const y1 = p1.y + layout.NODE_H / 2
                const x2 = p2.x
                const y2 = p2.y + layout.NODE_H / 2
                const dx = Math.max(32, Math.abs(x2 - x1) * 0.45)
                const dPath = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
                const inChain = !activeChain || (activeChain.all.has(ed.from) && activeChain.all.has(ed.to))
                const isDownEdge = Boolean(
                  activeChain
                  && (ed.from === focusId || activeChain.descendants.has(ed.from))
                  && activeChain.descendants.has(ed.to),
                )
                const stroke = isDownEdge ? "#38bdf8" : ed.done ? "#22c55e" : "#f59e0b"
                const marker = isDownEdge
                  ? "url(#kb-arrow-focus)"
                  : ed.done
                    ? "url(#kb-arrow-done)"
                    : "url(#kb-arrow-blocked)"
                return (
                  <path
                    key={`${ed.from}->${ed.to}`}
                    d={dPath}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={activeChain && inChain ? 2.2 : 1.5}
                    strokeOpacity={inChain ? 0.9 : 0.14}
                    markerEnd={marker}
                  />
                )
              })}
            </svg>

            {visibleCards.map((c) => {
              const p = layout.pos.get(c.id)
              if (!p) return null
              const done = Boolean(completedColumnId && c.columnId === completedColumnId)
              const ups = depGraph.blockedByMap.get(c.id) || []
              const downs = depGraph.blocksMap.get(c.id) || []
              const unres = depGraph.unresolvedMap.get(c.id) || []
              const prio = c.priority ? PRIORITY_META[c.priority] : null
              let cls = "kanban-dep-node" + (done ? " is-done" : unres.length > 0 ? " is-blocked" : " is-ready")
              if (activeChain) {
                if (c.id === focusId) cls += " is-focus"
                else if (activeChain.ancestors.has(c.id)) cls += " is-upstream"
                else if (activeChain.descendants.has(c.id)) cls += " is-downstream"
                else cls += " is-dimmed"
              }
              const stateLabel = done
                ? `✓ ${t("depStateDone")}`
                : unres.length > 0
                  ? t("depStateBlocked").replace("{count}", String(unres.length))
                  : t("depStateReady")
              const stateCls = done ? "is-done" : unres.length > 0 ? "is-blocked" : "is-ready"
              return (
                <button
                  key={c.id}
                  type="button"
                  className={cls}
                  style={{ left: p.x, top: p.y, width: layout.NODE_W, height: layout.NODE_H }}
                  onMouseEnter={() => onFocusChange(c.id)}
                  onMouseLeave={() => onFocusChange(null)}
                  onClick={() => onOpenCard(c)}
                >
                  <div className="kanban-dep-node-top">
                    <span className="kanban-card-id">{c.id}</span>
                    {prio && <span className="kanban-label-dot" style={{ background: prio.color }} title={prio.label} />}
                    <span className="kanban-dep-node-col">{colById.get(c.columnId) || c.columnId}</span>
                  </div>
                  <div className="kanban-dep-node-title" title={c.title}>
                    {c.title}
                  </div>
                  <div className="kanban-dep-node-foot">
                    <span className={`kanban-dep-node-state ${stateCls}`}>{stateLabel}</span>
                    {ups.length > 0 && <span>← {ups.length}</span>}
                    {downs.length > 0 && <span>→ {downs.length}</span>}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
