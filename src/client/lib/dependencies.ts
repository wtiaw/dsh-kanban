import type { Card } from "./types"

export interface DependencyChain {
  ancestors: Set<string>
  descendants: Set<string>
  all: Set<string>
}

export interface DependencyEdge {
  from: string
  to: string
  done: boolean
}

export interface DependencyGraph {
  byId: Map<string, Card>
  byTitle: Map<string, Card>
  blockedByMap: Map<string, string[]>
  blocksMap: Map<string, string[]>
  unresolvedMap: Map<string, string[]>
  chainMap: Map<string, DependencyChain>
  edgeList: DependencyEdge[]
  linkedIds: Set<string>
}

const STOP_RE = /(?:\u3000|\uFF5C|\||下游|解锁|协同|关联|里程碑|原状态|优先级|标签|计划|截止|blocks\b)/i
const KEY_RE = /(?:blockedBy|blocked\s*by|阻塞于|前置依赖|依赖|前置)\s*[:：]?\s*/gi
const UPDATE_KEY_RE = /(blockedBy|blocked\s*by|阻塞于)\s*[:：]?\s*([^\u3000\uFF5C|\r\n]*)/i

export function parseBlockedByFromNote(
  note: string | undefined | null,
  selfId: string,
  byId: Map<string, Card>,
  byTitle: Map<string, Card>,
): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const addId = (raw: string) => {
    if (!raw) return
    const hit = byId.get(raw) || byId.get(raw.toLowerCase())
    if (hit && hit.id !== selfId && !seen.has(hit.id)) {
      seen.add(hit.id)
      out.push(hit.id)
    }
  }
  if (typeof note !== "string" || !note) return out
  const lines = note.split(/\r?\n/)
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    KEY_RE.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = KEY_RE.exec(line)) !== null) {
      const rest = line.slice(match.index + match[0].length)
      const stopMatch = STOP_RE.exec(rest)
      const seg = (stopMatch ? rest.slice(0, stopMatch.index) : rest).trim()
      if (!seg || /^(?:无|none|null|-|—)$/i.test(seg.replace(/`/g, "").trim())) continue
      const idMatches = seg.match(/\bk\d+\b/gi)
      if (idMatches) {
        for (const id of idMatches) addId(id)
      }
      const tickRe = /`([^`]+)`/g
      let tickMatch: RegExpExecArray | null
      while ((tickMatch = tickRe.exec(seg)) !== null) {
        const inner = tickMatch[1].trim()
        if (!inner || /^(?:无|none)$/i.test(inner)) continue
        if (/^k\d+$/i.test(inner)) {
          addId(inner)
        } else if (byTitle.has(inner)) {
          const matchedCard = byTitle.get(inner)
          if (matchedCard) addId(matchedCard.id)
        }
      }
    }
  }
  return out
}

export function updateNoteBlockedBy(note: string | undefined | null, nextIds: string[]): string {
  const clean = Array.from(new Set(nextIds.filter(Boolean)))
  const formatted = clean.length ? clean.map((id) => "`" + id + "`").join(", ") : "`无`"
  const src = typeof note === "string" ? note : ""
  const lines = src ? src.split(/\r?\n/) : []
  for (let i = 0; i < lines.length; i++) {
    if (UPDATE_KEY_RE.test(lines[i])) {
      lines[i] = lines[i].replace(UPDATE_KEY_RE, () => "blockedBy " + formatted)
      return lines.join("\n")
    }
  }
  if (!clean.length) return src
  const depLine = "> blockedBy " + formatted
  let insertAt = 0
  while (insertAt < lines.length && lines[insertAt].trim().startsWith(">")) insertAt++
  if (insertAt > 0) {
    lines.splice(insertAt, 0, depLine)
    return lines.join("\n")
  }
  return src ? depLine + "\n\n" + src : depLine
}

export function buildDependencyGraph(cards: Card[], completedColumnId: string | null): DependencyGraph {
  const byId = new Map<string, Card>()
  const byTitle = new Map<string, Card>()
  for (const c of cards || []) {
    if (!c || !c.id) continue
    byId.set(c.id, c)
    byId.set(c.id.toLowerCase(), c)
    if (c.title) byTitle.set(c.title.trim(), c)
  }

  const blockedByMap = new Map<string, string[]>()
  const blocksMap = new Map<string, string[]>()
  for (const c of cards || []) {
    blockedByMap.set(c.id, [])
    blocksMap.set(c.id, [])
  }

  for (const c of cards || []) {
    const deps: string[] = []
    const seen = new Set<string>()
    for (const id of parseBlockedByFromNote(c.note, c.id, byId, byTitle)) {
      if (!seen.has(id)) {
        seen.add(id)
        deps.push(id)
      }
    }
    blockedByMap.set(c.id, deps)
    for (const upId of deps) {
      const list = blocksMap.get(upId)
      if (list && !list.includes(c.id)) list.push(c.id)
    }
  }

  const unresolvedMap = new Map<string, string[]>()
  const edgeList: DependencyEdge[] = []
  const linkedIds = new Set<string>()
  for (const c of cards || []) {
    const ups = blockedByMap.get(c.id) || []
    const downs = blocksMap.get(c.id) || []
    if (ups.length || downs.length) linkedIds.add(c.id)
    const unresolved = ups.filter((uid) => {
      const uc = byId.get(uid)
      return !uc || !completedColumnId || uc.columnId !== completedColumnId
    })
    unresolvedMap.set(c.id, unresolved)
    for (const uid of ups) {
      const uc = byId.get(uid)
      const done = Boolean(uc && completedColumnId && uc.columnId === completedColumnId)
      edgeList.push({ from: uid, to: c.id, done })
    }
  }

  const walk = (start: string, map: Map<string, string[]>): Set<string> => {
    const visited = new Set<string>()
    const queue = [...(map.get(start) || [])]
    while (queue.length) {
      const cur = queue.shift()!
      if (cur === start || visited.has(cur)) continue
      visited.add(cur)
      for (const nxt of map.get(cur) || []) {
        if (!visited.has(nxt) && nxt !== start) queue.push(nxt)
      }
    }
    return visited
  }

  const chainMap = new Map<string, DependencyChain>()
  for (const c of cards || []) {
    const ancestors = walk(c.id, blockedByMap)
    const descendants = walk(c.id, blocksMap)
    const all = new Set<string>([c.id, ...ancestors, ...descendants])
    chainMap.set(c.id, { ancestors, descendants, all })
  }

  return { byId, byTitle, blockedByMap, blocksMap, unresolvedMap, chainMap, edgeList, linkedIds }
}
