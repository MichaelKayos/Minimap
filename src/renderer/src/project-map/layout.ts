import type {
  FeatureNode,
  IdeaNode,
  MapData,
  MapNode,
  PrNode,
  SessionNode,
  MapSessionStatus,
  Stage,
  TicketNode,
  WorktreeNode
} from '../../../shared/project-map'
import { inherited, providerName, prLabel } from './labels'
import type { MapTexts } from '../../../shared/i18n/de/project-map'

export interface Index {
  parents: Map<string, MapNode[]>
  children: Map<string, MapNode[]>
  byId: Map<string, MapNode>
  activeIdeas: Set<string>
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

function addNode(index: Index, node: MapNode) {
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
export function indexMap(data: MapData): Index {
  const index: Index = {
    parents: new Map(),
    children: new Map(),
    byId: new Map(),
    activeIdeas: new Set(),
    ideas: [],
    features: [],
    ticketsOf: new Map(),
    sessionsOf: new Map(),
    childrenOf: new Map(),
    worktreeOf: new Map(),
    prOf: new Map()
  }
  for (const node of data.nodes) addNode(index, node)
  for (const idea of index.ideas) if (idea.status !== 'dropped') index.activeIdeas.add(idea.id)
  for (const edge of data.edges ?? []) {
    const from = index.byId.get(edge.from)
    const to = index.byId.get(edge.to)
    if (from && to) {
      push(index.parents, to.id, from)
      push(index.children, from.id, to)
    }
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
const SESSIONS_PER_TICKET = 3

/** Sichtbare Sessions eines Tickets: ohne beendete Bäume, höchstens drei; dazu, was verborgen bleibt. */
function visibleSessions(
  index: Index,
  ticket: string,
  selected?: string
): { shown: { session: SessionNode; depth: number }[]; hidden: number; ended: number } {
  const tree = sessionTree(index, ticket)
  const alive = tree.filter(({ session }) => session.status !== 'ended')
  const shown = alive.slice(0, SESSIONS_PER_TICKET)
  const chosen = alive.find((item) => item.session.id === selected)
  if (chosen && !shown.includes(chosen)) shown[shown.length - 1] = chosen
  return { shown, hidden: Math.max(alive.length - SESSIONS_PER_TICKET, 0), ended: tree.length - alive.length }
}

/** Sessions eines Tickets in der Folge des Session-Baums: jede gefolgt von ihren Abzweigungen, eingerückt. */
export function sessionTree(index: Index, ticket: string): { session: SessionNode; depth: number }[] {
  const out: { session: SessionNode; depth: number }[] = []
  const seen = new Set<string>()
  const walk = (session: SessionNode, depth: number): void => {
    if (seen.has(session.id)) return
    seen.add(session.id)
    out.push({ session, depth })
    for (const child of index.childrenOf.get(session.id) ?? []) walk(child, depth + 1)
  }
  for (const root of index.sessionsOf.get(ticket) ?? []) walk(root, 0)
  return out
}

/** Bahnen in fester Folge: Ideen nach Nummer, dann „Ohne Idee“. Ein Feature steht bei seiner ersten Idee. */
function firstIdea(index: Index, node: FeatureNode) {
  return node.ideas.find((id) => index.activeIdeas.has(id))
}
export function lanesOf(index: Index): { id: string; idea?: IdeaNode | undefined; features: FeatureNode[] }[] {
  const lanes = index.ideas
    .filter((idea) => idea.status !== 'dropped')
    .map((idea) => ({
      id: idea.id,
      idea,
      features: index.features.filter((feature) => firstIdea(index, feature) === idea.id)
    }))
  const orphans = index.features.filter((feature) => !firstIdea(index, feature))
  const all: { id: string; idea?: IdeaNode | undefined; features: FeatureNode[] }[] = lanes
  if (orphans.length) all.push({ id: 'without-idea', features: orphans })
  return all
}

const add = (layout: Layout, stage: Stage, cell: Cell): void => {
  ;(layout.cells[stage] ??= []).push(cell)
}

/** Das Raster: Spalten nach Stufe, eine Zeile je Session (oder Ticket ohne Session). Nah oder als Übersicht. */
function appendTicket(index: Index, layout: Layout, ticket: TicketNode, row: number, selected?: string) {
  const ticketStart = row
  const { shown, hidden, ended } = visibleSessions(index, ticket.id, selected)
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
  return row
}
function appendFeature(
  layout: Layout,
  feature: FeatureNode,
  featureStart: number,
  row: number,
  zoom: 'in' | 'out',
  folded: number
) {
  if (zoom === 'in' && folded) {
    add(layout, 'ticket', { kind: 'folded', feature: feature.id, count: folded, row, span: 1 })
    row++
  }
  if (zoom === 'out') {
    add(layout, 'ticket', { kind: 'summary', feature, row, span: 1 })
    row++
  } else if (row === featureStart) row++
  add(layout, 'feature', { kind: 'node', node: feature, row: featureStart, span: row - featureStart, depth: 0 })
  return row
}
/** Auch abgelöste Arbeitsstände sind erreichbar, ohne eine erfundene Elternkante. */
function appendUnlinked(data: MapData, layout: Layout, row: number) {
  const seen = new Set<string>()
  for (const column of Object.values(layout.cells)) {
    for (const cell of column) if (cell.kind === 'node') seen.add(cell.node.id)
  }
  for (const node of data.nodes) {
    if (node.stage !== 'worktree' && node.stage !== 'pr') continue
    if (seen.has(node.id)) continue
    add(layout, node.stage, { kind: 'node', node, row: row++, span: 1, depth: 0 })
  }
  return row
}
export function layoutMap(
  index: Index,
  data: MapData,
  zoom: 'out' | 'in',
  withoutIdea: string,
  selected?: string
): Layout {
  const layout: Layout = {
    cells: {},
    rows: 0,
    lanes: [],
    headers: [],
    dropped: data.dropped ?? index.ideas.filter((idea) => idea.status === 'dropped').length
  }
  function header(idea: IdeaNode | undefined, row: number, span: number): Cell {
    return idea ? { kind: 'node', node: idea, row, span, depth: 0 } : { kind: 'lane', title: withoutIdea, row, span }
  }
  function drawFeatures(features: FeatureNode[], row: number) {
    let needsYou = 0
    let running = 0
    for (const feature of features) {
      const featureStart = row
      const tickets = index.ticketsOf.get(feature.id) ?? []
      for (const ticket of tickets) {
        const tree = sessionTree(index, ticket.id)
        needsYou += tree.filter((item) => item.session.status === 'needs-you').length
        running += tree.filter((item) => item.session.status === 'running').length
        if (zoom === 'out') continue
        row = appendTicket(index, layout, ticket, row, selected)
      }
      row = appendFeature(layout, feature, featureStart, row, zoom, data.folded[feature.id] ?? 0)
    }

    return { needsYou, running, end: row }
  }
  let row = 1
  for (const lane of lanesOf(index)) {
    const laneStart = row
    if (zoom === 'in') row++
    const { needsYou, running, end } = drawFeatures(lane.features, row)
    row = end
    if (row === laneStart) row++
    const span = row - laneStart
    const head = header(lane.idea, laneStart, zoom === 'in' ? 1 : span)
    if (zoom === 'in') layout.headers.push(head)
    else add(layout, 'idea', head)
    layout.lanes.push({ id: lane.id, row: laneStart, span, needsYou, running })
  }
  if (zoom === 'in') row = appendUnlinked(data, layout, row)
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
    const parents = [...parentsOf(index, current), ...(index.parents.get(current.id) ?? [])]
    for (const parent of parents) {
      if (parent.id === id || origin.includes(parent)) continue
      origin.unshift(parent)
      up(parent)
    }
  }
  const down = (current: MapNode): void => {
    for (const child of [...childrenOf(index, current), ...(index.children.get(current.id) ?? [])]) {
      if (child.id === id || result.includes(child)) continue
      result.push(child)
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

function sessionChildren(index: Index, id: string) {
  const worktree = index.worktreeOf.get(id)
  return [...(index.childrenOf.get(id) ?? []), ...(worktree ? [worktree] : [])]
}
export function parentId(index: Index, node: MapNode): string | undefined {
  if (node.stage === 'feature') return firstIdea(index, node)
  if (node.stage === 'ticket') return node.feature
  if (node.stage === 'session') return node.from?.session ?? node.ticket
  if (node.stage === 'worktree') return node.session
  if (node.stage === 'pr') return node.worktree
  return undefined
}

function linkedPr(index: Index, id: string) {
  const pr = index.prOf.get(id)
  return pr ? [pr] : []
}
function childrenOf(index: Index, node: MapNode): MapNode[] {
  switch (node.stage) {
    case 'idea':
      return index.features.filter((feature) => feature.ideas.includes(node.id))
    case 'feature':
      return index.ticketsOf.get(node.id) ?? []
    case 'ticket':
      return index.sessionsOf.get(node.id) ?? []
    case 'session':
      return sessionChildren(index, node.id)
    case 'worktree':
      return linkedPr(index, node.id)
    case 'pr':
      return []
  }
}

/** Ein Feature: „n braucht dich“, sonst die offenen Tickets, sonst erledigt. */
function featureState(index: Index, feature: string): { needsYou: number; open: number } {
  const { sessions } = featureSummary(index, feature)
  const open = (index.ticketsOf.get(feature) ?? []).filter((ticket) => ticket.column !== 'closed').length
  return { needsYou: sessions.filter((session) => session.status === 'needs-you').length, open }
}

/** Der Status als Wort, für jede Art; eine Session mit den Wörtern des Glossars. */
export function statusWord(
  node: MapNode,
  texts: MapTexts,
  sessionWord: (status: MapSessionStatus) => string,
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
      return (
        node.label ?? (Object.hasOwn(texts.column, node.column) ? texts.column[node.column] : undefined) ?? node.column
      )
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
  sessionWord: (status: MapSessionStatus) => string
): string {
  const parts = [texts.stages[node.stage], node.title, statusWord(node, texts, sessionWord, index)]
  if (node.stage === 'session') {
    parts.push(providerName(texts, node.provider))
    const from = node.from && index.byId.get(node.from.session)
    if (node.from && from) parts.push(inherited(texts, node) + ' · ' + from.title)
    if (node.automatic) parts.push(texts.automatic)
    if (node.agent) parts.push(node.agent)
  }
  if (node.stage === 'pr') parts.push(prLabel(node, texts))
  return parts.filter(Boolean).join(', ')
}

export function featureSummary(
  index: Index,
  feature: string
): { tickets: number; sessions: SessionNode[]; prs: number } {
  const tickets = index.ticketsOf.get(feature) ?? []
  const sessions = tickets.flatMap((ticket) => sessionTree(index, ticket.id).map((entry) => entry.session))
  const prs = sessions.filter((session) => {
    const worktree = index.worktreeOf.get(session.id)
    return worktree && index.prOf.has(worktree.id)
  }).length
  return { tickets: tickets.length, sessions, prs }
}

function nextOf(layout: Layout, primary: MapNode[], others?: MapNode[]) {
  const visible = new Set(
    [...layout.headers, ...Object.values(layout.cells).flat()].flatMap((cell) =>
      cell.kind === 'node' ? [cell.node.id] : []
    )
  )
  return [...primary, ...(others ?? [])].find((n) => visible.has(n.id))?.id
}

/** Nachbar beim Bewegen mit Pfeilen: links Herkunft, rechts erste Folge, hoch und runter in derselben Spalte. */
export function neighbour(index: Index, layout: Layout, id: string, key: string): string | undefined {
  const node = index.byId.get(id)
  if (!node) return undefined
  if (key === 'ArrowLeft') return nextOf(layout, parentsOf(index, node), index.parents.get(id))
  if (key === 'ArrowRight') return nextOf(layout, childrenOf(index, node), index.children.get(id))
  const column = (
    node.stage === 'idea' && layout.headers.length ? layout.headers : (layout.cells[node.stage] ?? [])
  ).flatMap((cell) => (cell.kind === 'node' ? [cell.node.id] : []))
  const at = column.indexOf(id)
  if (key === 'ArrowUp') return column[at - 1]
  if (key === 'ArrowDown') return column[at + 1]
  if (key === 'Home') return column[0]
  if (key === 'End') return column[column.length - 1]
  return undefined
}
