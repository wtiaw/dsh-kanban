import { useId, useState } from "react"
import { CalendarDays, Image as ImageIcon, Link2, MessageSquare } from "lucide-react"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { PRIORITY_META, labelColor } from "@/lib/constants"
import type { DependencyGraph } from "@/lib/dependencies"
import { dateLabel, localDate, overdueDays } from "@/lib/due-date"
import { useT } from "@/lib/i18n"
import type { Card as CardType, Label } from "@/lib/types"

interface KanbanCardProps {
  card: CardType
  labels: Label[]
  completed?: boolean
  today?: string
  query?: string
  depGraph?: DependencyGraph | null
  completedColumnId?: string | null
  depPinned?: boolean
  depFocusId?: string | null
  onDepPin?: (cardId: string) => void
  onOpenCardById?: (cardId: string) => void
}

interface SortableCardProps extends KanbanCardProps {
  onOpen: (card: CardType) => void
  onDepHover?: (cardId: string | null) => void
}

export function KanbanCard({
  card,
  labels,
  completed = false,
  today = localDate(),
  query = "",
  depGraph = null,
  completedColumnId = null,
  depPinned = false,
  depFocusId = null,
  onDepPin,
  onOpenCardById,
}: KanbanCardProps) {
  const t = useT()
  const [copiedId, setCopiedId] = useState(false)
  const needle = query.trim().toLowerCase()
  const commentMatch = needle && !card.title.toLowerCase().includes(needle) && !card.note.toLowerCase().includes(needle)
    ? card.comments.find((comment) => comment.content.toLowerCase().includes(needle))?.content : undefined
  const snippet = commentMatch ? commentMatch.slice(Math.max(0, commentMatch.toLowerCase().indexOf(needle) - 24), commentMatch.toLowerCase().indexOf(needle) + needle.length + 70) : ""
  const imageCount = card.images?.length ?? 0
  const priority = card.priority ? PRIORITY_META[card.priority] : null
  const color = labelColor(labels, card.label)
  const dueState = completed ? "completed" : card.dueDate === today ? "today" : card.dueDate && card.dueDate < today ? "overdue" : "future"
  const dueText = card.dueDate ? dueState === "today" ? t("dueToday")
    : dueState === "overdue" ? t("overdueDays").replace("{days}", String(overdueDays(card.dueDate, today)))
    : dateLabel(card.dueDate, today, t) : ""

  const ups = depGraph?.blockedByMap.get(card.id) ?? []
  const downs = depGraph?.blocksMap.get(card.id) ?? []
  const hasDeps = ups.length > 0 || downs.length > 0
  const isPinnedMe = depPinned && depFocusId === card.id

  const handleCopyId = (ev: React.MouseEvent) => {
    ev.stopPropagation()
    ev.preventDefault()
    try {
      void navigator.clipboard?.writeText(card.id)
    } catch {
      // Ignore clipboard write errors in restricted contexts.
    }
    setCopiedId(true)
    setTimeout(() => setCopiedId(false), 900)
  }

  return (
    <Card className="kanban-card">
      <CardContent className="kanban-sortable-card-content">
        <div className="kanban-card-meta">
          <button
            type="button"
            className={`kanban-card-id${copiedId ? " is-copied" : ""}`}
            title={t("copyCardId").replace("{id}", card.id)}
            aria-label={t("copyCardId").replace("{id}", card.id)}
            onClick={handleCopyId}
          >
            {copiedId ? `✓ ${card.id}` : card.id}
          </button>
          {card.label && (
            <Badge
              variant="secondary"
              className="kanban-card-badge"
            >
              <span className="kanban-label-dot" style={{ background: color }} aria-hidden="true" />
              {card.label}
            </Badge>
          )}
          {priority && (
            <Badge
              variant="secondary"
              className="kanban-card-badge"
            >
              <span className="kanban-label-dot" style={{ background: priority.color }} aria-hidden="true" />
              {priority.label}
            </Badge>
          )}
        </div>
        <p className="kanban-card-title">{card.title}</p>
        {card.note && <p className="kanban-card-note">{card.note}</p>}
        {commentMatch && <p className="kanban-search-match">{t("matchComment")}: {snippet}</p>}
        {hasDeps && (
          <div className="kanban-card-deps">
            {ups.slice(0, 3).map((uid) => {
              const uc = depGraph?.byId.get(uid)
              const done = Boolean(uc && completedColumnId && uc.columnId === completedColumnId)
              const stateText = done ? t("depStateDone") : t("incomplete")
              return (
                <button
                  key={`up-${uid}`}
                  type="button"
                  className={`kanban-dep-chip is-upstream ${done ? "is-done" : "is-blocked"}`}
                  title={t("depUpstreamChipTitle")
                    .replace("{id}", uid)
                    .replace("{title}", uc ? uc.title : "")
                    .replace("{state}", stateText)}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onOpenCardById?.(uid)
                  }}
                >
                  {done ? `✓ ${uid}` : `← ${uid}`}
                </button>
              )
            })}
            {ups.length > 3 && (
              <button
                type="button"
                className="kanban-dep-chip is-upstream is-blocked"
                title={t("depOverflowTitle")}
                onClick={(ev) => {
                  ev.stopPropagation()
                  onDepPin?.(card.id)
                }}
              >
                +{ups.length - 3}
              </button>
            )}
            {downs.slice(0, 2).map((did) => {
              const dc = depGraph?.byId.get(did)
              return (
                <button
                  key={`dn-${did}`}
                  type="button"
                  className="kanban-dep-chip is-downstream"
                  title={t("depDownstreamChipTitle")
                    .replace("{id}", did)
                    .replace("{title}", dc ? dc.title : "")}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onOpenCardById?.(did)
                  }}
                >
                  {`→ ${did}`}
                </button>
              )
            })}
            {downs.length > 2 && (
              <button
                type="button"
                className="kanban-dep-chip is-downstream"
                title={t("depOverflowTitle")}
                onClick={(ev) => {
                  ev.stopPropagation()
                  onDepPin?.(card.id)
                }}
              >
                +{downs.length - 2}
              </button>
            )}
            {onDepPin && (
              <button
                type="button"
                className={`kanban-dep-pin${isPinnedMe ? " is-active" : ""}`}
                title={t(isPinnedMe ? "depUnpinChain" : "depPinChain")}
                aria-pressed={isPinnedMe}
                onClick={(ev) => {
                  ev.stopPropagation()
                  onDepPin(card.id)
                }}
              >
                <Link2 size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {(card.dueDate || card.comments.length > 0 || imageCount > 0) && <div className="kanban-card-status-row">
          {card.dueDate && <span className={`kanban-card-due-date is-${dueState}`}
            title={`${t("fieldDueDate")}: ${card.dueDate}${completed ? ` · ${t("completed")}` : ""}`}>
            <CalendarDays aria-hidden="true" /><span>{dueText}</span>
          </span>}
          {imageCount > 0 && <span className="kanban-card-comment-count" aria-label={`${t("images")}: ${imageCount}`} title={`${t("images")}: ${imageCount}`}>
            <ImageIcon aria-hidden="true" /><span className="kanban-tabular">{imageCount}</span>
          </span>}
          {card.comments.length > 0 && <span
            className="kanban-card-comment-count"
            title={`${t("commentsTitle")}: ${card.comments.length}`}
            aria-label={`${t("commentsTitle")}: ${card.comments.length}`}
          >
            <MessageSquare aria-hidden="true" />
            <span className="kanban-tabular">{card.comments.length}</span>
          </span>}
        </div>}
      </CardContent>
    </Card>
  )
}

export function SortableCard({
  card,
  labels,
  completed,
  today = localDate(),
  query,
  onOpen,
  depGraph = null,
  completedColumnId = null,
  depFocusId = null,
  depPinned = false,
  onDepHover,
  onDepPin,
  onOpenCardById,
}: SortableCardProps) {
  const t = useT()
  const helpId = useId()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { type: "card", cardId: card.id, columnId: card.columnId },
  })

  const unres = depGraph?.unresolvedMap.get(card.id) ?? []
  const hasDeps = Boolean(depGraph?.linkedIds.has(card.id))
  const chain = depFocusId ? depGraph?.chainMap.get(depFocusId) : null
  let depCls = ""
  if (!completed && unres.length > 0) depCls += " is-dep-blocked"
  if (chain) {
    if (card.id === depFocusId) depCls += " is-dep-focus"
    else if (chain.ancestors.has(card.id)) depCls += " is-dep-upstream"
    else if (chain.descendants.has(card.id)) depCls += " is-dep-downstream"
    else depCls += " is-dep-dimmed"
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={card.title}
      aria-describedby={helpId}
      onMouseEnter={() => {
        if (!depPinned && hasDeps && onDepHover) onDepHover(card.id)
      }}
      onMouseLeave={() => {
        if (!depPinned && hasDeps && onDepHover) onDepHover(null)
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !isDragging) {
          event.preventDefault()
          onOpen(card)
        } else {
          listeners?.onKeyDown?.(event)
        }
      }}
      onClick={(event) => {
        event.currentTarget.focus()
        onOpen(card)
      }}
      className={`kanban-sortable-card${isDragging ? " is-dragging" : ""}${depCls}`}
    >
      <span id={helpId} className="kanban-sr-only">
        {t("cardKeyboardHelp")}
        {card.dueDate && ` ${t("fieldDueDate")}: ${card.dueDate}. ${completed ? t("completed") : card.dueDate === today ? t("dueToday") : card.dueDate < today ? t("overdueDays").replace("{days}", String(overdueDays(card.dueDate, today))) : ""}`}
      </span>
      <KanbanCard
        card={card}
        labels={labels}
        completed={completed}
        today={today}
        query={query}
        depGraph={depGraph}
        completedColumnId={completedColumnId}
        depPinned={depPinned}
        depFocusId={depFocusId}
        onDepPin={onDepPin}
        onOpenCardById={onOpenCardById}
      />
    </div>
  )
}
