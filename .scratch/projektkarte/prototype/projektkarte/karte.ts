/**
 * Die Entscheidungen der Projektkarte als reine Funktionen (Clickdummy): Zeilen und Spalten des Layouts, Herkunft und
 * Folgen eines Knotens, Status als Wort und der Satz, den ein Screenreader hört. Beim Bau nach
 * `src/renderer/src/project-map/` (Layout, Wörter) und `src/shared/project-map/` (Herkunft).
 */
import type {
  FeatureNode,
  IdeaNode,
  MapData,
  MapNode,
  PrNode,
  SessionNode,
  SessionStatus,
  Stage,
  TicketNode,
  WorktreeNode
} from './daten'
import type { MapTexts } from './texte'

export interface Index {
  byId: Map<string, MapNode>
  ideas: IdeaNode[]
  features: FeatureNode[]
  ticketsOf: Map<string, TicketNode[]>
  sessionsOf: Map<string, SessionNode[]>
  childrenOf: Map<string, SessionNode[]>
  worktreeOf: Map<string, WorktreeNode>
  prOf: Map<string, PrNode>
}

const push = <T>(map: Map<string, T[]>, key: string, value: T): void => {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}

export function indexMap(data: MapData): Index {
  const index: Index = {
    byId: new Map(),
    ideas: [],
    features: [],
    ticketsOf: new Map(),
    sessionsOf: new Map(),
    childrenOf: new Map(),
    worktreeOf: new Map(),
    prOf: new Map()
  }
  for (const node of data.nodes) {
    index.byId.set(node.id, node)
    if (node.stage === 'idea') index.ideas.push(node)
    else if (node.stage === 'feature') index.features.push(node)
    else if (node.stage === 'ticket') push(index.ticketsOf, node.feature, node)
    else if (node.stage === 'session') {
      if (node.from) push(index.childrenOf, node.from.session, node)
      else push(index.sessionsOf, node.ticket, node)
    } else if (node.stage === 'worktree') index.worktreeOf.set(node.session, node)
    else index.prOf.set(node.worktree, node)
  }
  return index
}

/** Eine Zelle des Rasters: Knoten oder Sammelknoten „n erledigt“, über `span` Zeilen. */
export type Cell =
  | { kind: 'node'; node: MapNode; row: number; span: number; depth: number }
  | { kind: 'folded'; feature: string; count: number; row: number; span: number }
  | { kind: 'summary'; feature: FeatureNode; row: number; span: number }
  | { kind: 'lane'; title: string; row: number; span: number }
  | { kind: 'more'; ticket: string; hidden: number; ended: number; row: number; span: number }

export interface Layout {
  cells: Partial<Record<Stage, Cell[]>>
  rows: number
  /** Je Bahn (Idee oder „Ohne Idee“): erste Zeile, Zeilenzahl, ob etwas darin dich braucht oder läuft. */
  lanes: { id: string; row: number; span: number; needsYou: number; running: number }[]
  /** Nah: die Idee als Kopfzeile ihrer Bahn über alle Spalten, statt einer eigenen Spalte. */
  headers: Cell[]
  /** Verworfene Ideen, zusammengefaltet am Ende (Entscheidung 22). */
  dropped: number
}

/** Höchstens so viele Sessions je Ticket in der Stufe Nah, der Rest als „+n“ (Entscheidung 23). */
export const SESSIONS_PER_TICKET = 3

/** Sichtbare Sessions eines Tickets: ohne beendete Bäume, höchstens drei; dazu, was verborgen bleibt. */
export function visibleSessions(
  index: Index,
  ticket: string
): { shown: { session: SessionNode; depth: number }[]; hidden: number; ended: number } {
  const tree = sessionTree(index, ticket)
  const alive = tree.filter(({ session }) => session.status !== 'ended')
  return {
    shown: alive.slice(0, SESSIONS_PER_TICKET),
    hidden: Math.max(alive.length - SESSIONS_PER_TICKET, 0),
    ended: tree.length - alive.length
  }
}

/** Sessions eines Tickets in der Folge des Session-Baums: jede gefolgt von ihren Abzweigungen, eingerückt. */
export function sessionTree(index: Index, ticket: string): { session: SessionNode; depth: number }[] {
  const out: { session: SessionNode; depth: number }[] = []
  const walk = (session: SessionNode, depth: number): void => {
    out.push({ session, depth })
    for (const child of index.childrenOf.get(session.id) ?? []) walk(child, depth + 1)
  }
  for (const root of index.sessionsOf.get(ticket) ?? []) walk(root, 0)
  return out
}

/** Bahnen in fester Folge: Ideen nach Nummer, dann „Ohne Idee“. Ein Feature steht bei seiner ersten Idee. */
export function lanesOf(index: Index): { id: string; idea?: IdeaNode | undefined; features: FeatureNode[] }[] {
  const lanes = index.ideas.filter((idea) => idea.status !== 'dropped').map((idea) => ({
    id: idea.id,
    idea,
    features: index.features.filter((feature) => feature.ideas[0] === idea.id)
  }))
  const orphans = index.features.filter((feature) => !index.byId.has(feature.ideas[0] ?? ''))
  const all: { id: string; idea?: IdeaNode | undefined; features: FeatureNode[] }[] = lanes
  if (orphans.length) all.push({ id: 'without-idea', features: orphans })
  return all
}

const add = (layout: Layout, stage: Stage, cell: Cell): void => {
  ;(layout.cells[stage] ??= []).push(cell)
}

/** Das Raster: Spalten nach Stufe, eine Zeile je Session (oder Ticket ohne Session). Nah oder als Übersicht. */
export function layoutMap(index: Index, data: MapData, zoom: 'out' | 'in', withoutIdea: string): Layout {
  const layout: Layout = { cells: {}, rows: 0, lanes: [], headers: [], dropped: index.ideas.filter((idea) => idea.status === 'dropped').length }
  let row = 1
  for (const lane of lanesOf(index)) {
    const laneStart = row
    if (zoom === 'in') row++
    let needsYou = 0
    let running = 0
    for (const feature of lane.features) {
      const featureStart = row
      const tickets = index.ticketsOf.get(feature.id) ?? []
      for (const ticket of tickets) {
        const tree = sessionTree(index, ticket.id)
        for (const { session } of tree) {
          if (session.status === 'needs-you') needsYou++
          if (session.status === 'running') running++
        }
        if (zoom === 'out') continue
        const ticketStart = row
        const { shown, hidden, ended } = visibleSessions(index, ticket.id)
        if (!shown.length && !hidden && !ended) row++
        for (const { session, depth } of shown) {
          add(layout, 'session', { kind: 'node', node: session, row, span: 1, depth })
          const worktree = index.worktreeOf.get(session.id)
          if (worktree) {
            add(layout, 'worktree', { kind: 'node', node: worktree, row, span: 1, depth: 0 })
            const pr = index.prOf.get(worktree.id)
            if (pr) add(layout, 'pr', { kind: 'node', node: pr, row, span: 1, depth: 0 })
          }
          row++
        }
        if (hidden || ended) {
          add(layout, 'session', { kind: 'more', ticket: ticket.id, hidden, ended, row, span: 1 })
          row++
        }
        add(layout, 'ticket', { kind: 'node', node: ticket, row: ticketStart, span: row - ticketStart, depth: 0 })
      }
      const folded = data.folded[feature.id] ?? 0
      if (zoom === 'in' && folded) {
        add(layout, 'ticket', { kind: 'folded', feature: feature.id, count: folded, row, span: 1 })
        row++
      }
      if (zoom === 'out') {
        add(layout, 'ticket', { kind: 'summary', feature, row, span: 1 })
        row++
      } else if (row === featureStart) row++
      add(layout, 'feature', { kind: 'node', node: feature, row: featureStart, span: row - featureStart, depth: 0 })
    }
    if (row === laneStart) row++
    const span = row - laneStart
    const head: Cell = lane.idea
      ? { kind: 'node', node: lane.idea, row: laneStart, span: zoom === 'in' ? 1 : span, depth: 0 }
      : { kind: 'lane', title: withoutIdea, row: laneStart, span: zoom === 'in' ? 1 : span }
    if (zoom === 'in') layout.headers.push(head)
    else add(layout, 'idea', head)
    layout.lanes.push({ id: lane.id, row: laneStart, span, needsYou, running })
  }
  layout.rows = row - 1
  return layout
}

/** Herkunft (links davon) und Folgen (rechts davon) eines Knotens, ohne ihn selbst. */
export function lineage(index: Index, id: string): { origin: MapNode[]; result: MapNode[] } {
  const origin: MapNode[] = []
  const result: MapNode[] = []
  const node = index.byId.get(id)
  if (!node) return { origin, result }
  const up = (current: MapNode): void => {
    const parents = parentsOf(index, current)
    for (const parent of parents) {
      if (!origin.includes(parent)) origin.unshift(parent)
      up(parent)
    }
  }
  const down = (current: MapNode): void => {
    for (const child of childrenOf(index, current)) {
      if (!result.includes(child)) result.push(child)
      down(child)
    }
  }
  up(node)
  down(node)
  return { origin, result }
}

function parentsOf(index: Index, node: MapNode): MapNode[] {
  const get = (id: string): MapNode[] => {
    const found = index.byId.get(id)
    return found ? [found] : []
  }
  switch (node.stage) {
    case 'idea':
      return []
    case 'feature':
      return node.ideas.flatMap(get)
    case 'ticket':
      return get(node.feature)
    case 'session':
      return node.from ? get(node.from.session) : get(node.ticket)
    case 'worktree':
      return get(node.session)
    case 'pr':
      return get(node.worktree)
  }
}

function childrenOf(index: Index, node: MapNode): MapNode[] {
  switch (node.stage) {
    case 'idea':
      return index.features.filter((feature) => feature.ideas.includes(node.id))
    case 'feature':
      return index.ticketsOf.get(node.id) ?? []
    case 'ticket':
      return index.sessionsOf.get(node.id) ?? []
    case 'session': {
      const worktree = index.worktreeOf.get(node.id)
      return [...(index.childrenOf.get(node.id) ?? []), ...(worktree ? [worktree] : [])]
    }
    case 'worktree': {
      const pr = index.prOf.get(node.id)
      return pr ? [pr] : []
    }
    case 'pr':
      return []
  }
}

/** Ein Feature: „n braucht dich“, sonst die offenen Tickets, sonst erledigt. */
export function featureState(index: Index, feature: string): { needsYou: number; open: number } {
  const { sessions } = featureSummary(index, feature)
  const open = (index.ticketsOf.get(feature) ?? []).filter((ticket) => ticket.column !== 'closed').length
  return { needsYou: sessions.filter((session) => session.status === 'needs-you').length, open }
}

/** Der Status als Wort, für jede Art; eine Session mit den Wörtern des Glossars. */
export function statusWord(
  node: MapNode,
  texts: MapTexts,
  sessionWord: (status: SessionStatus) => string,
  index?: Index | undefined
): string {
  switch (node.stage) {
    case 'idea':
      return texts.idea[node.status]
    case 'feature': {
      if (!index) return ''
      const { needsYou, open } = featureState(index, node.id)
      return needsYou ? texts.needsYou(needsYou) : open ? texts.openTickets(open) : texts.done
    }
    case 'ticket':
      return texts.column[node.column]
    case 'session':
      return sessionWord(node.status)
    case 'worktree':
      return node.state === 'ahead' ? texts.worktree.ahead(node.ahead ?? 0) : texts.worktree[node.state]
    case 'pr':
      return texts.pr[node.state]
  }
}

/** Die Statusklasse für Punkt und Ton: Sessions, Features mit wartender Session und rote CI tragen eine Farbe. */
export function statusTone(node: MapNode, index?: Index | undefined): string | undefined {
  if (node.stage === 'session') return `status-${node.status}`
  if (node.stage === 'feature' && index && featureState(index, node.id).needsYou) return 'status-needs-you'
  if (node.stage === 'pr' && node.state === 'ci-red') return 'status-failed'
  return undefined
}

/** Was ein Screenreader beim Fokus hört: Art, Name, Status, Anbieter, Herkunft im Baum, Stand. */
export function spokenLabel(
  index: Index,
  node: MapNode,
  texts: MapTexts,
  sessionWord: (status: SessionStatus) => string
): string {
  const parts = [texts.stages[node.stage], node.title, statusWord(node, texts, sessionWord, index)]
  if (node.stage === 'session') {
    parts.push(texts.provider[node.provider])
    const from = node.from && index.byId.get(node.from.session)
    if (node.from && from) parts.push(node.from.how === 'fork' ? texts.forkOf(from.title) : texts.startedFrom(from.title))
    if (node.automatic) parts.push(texts.automatic)
    if (node.agent) parts.push(node.agent)
  }
  if (node.stage === 'pr') parts.push(`#${node.number}`, texts.asOf(node.asOf))
  return parts.filter(Boolean).join(', ')
}

/** Sessions, die dich brauchen, in der Folge der Karte (oben nach unten). */
export function needingYou(layout: Layout): SessionNode[] {
  return (layout.cells.session ?? [])
    .flatMap((cell) => (cell.kind === 'node' && cell.node.stage === 'session' ? [cell.node] : []))
    .filter((session) => session.status === 'needs-you')
}

/** Zusammenfassung eines Features in der Übersicht. */
export function featureSummary(index: Index, feature: string): { tickets: number; sessions: SessionNode[]; prs: number } {
  const tickets = index.ticketsOf.get(feature) ?? []
  const sessions = tickets.flatMap((ticket) => sessionTree(index, ticket.id).map((entry) => entry.session))
  const prs = sessions.filter((session) => {
    const worktree = index.worktreeOf.get(session.id)
    return worktree && index.prOf.has(worktree.id)
  }).length
  return { tickets: tickets.length, sessions, prs }
}

/** Nachbar beim Bewegen mit Pfeilen: links Herkunft, rechts erste Folge, hoch und runter in derselben Spalte. */
export function neighbour(index: Index, layout: Layout, id: string, key: string): string | undefined {
  const node = index.byId.get(id)
  if (!node) return undefined
  if (key === 'ArrowLeft') return parentsOf(index, node)[0]?.id
  if (key === 'ArrowRight') return childrenOf(index, node)[0]?.id
  const column = (layout.cells[node.stage] ?? []).flatMap((cell) => (cell.kind === 'node' ? [cell.node.id] : []))
  const at = column.indexOf(id)
  if (key === 'ArrowUp') return column[at - 1]
  if (key === 'ArrowDown') return column[at + 1]
  if (key === 'Home') return column[0]
  if (key === 'End') return column[column.length - 1]
  return undefined
}
