import type { MapData, MapNode, SessionNode, WorktreeNode } from './project-map'
import type { Session } from './session'
import type { WorkflowConfig, WorkflowSnapshot } from './workflow/model'
import type { AutopilotRunView } from './autopilot/runs'
import type { PrSnapshot } from './pull-requests'
import type { WorktreeView } from './git/worktrees'
import { worktreeName } from './git/worktrees'
import { columnOf, isDone } from './workflow/board'
import { ideaStatus, type ProjectIdea } from './workflow/project-ideas'

interface Sources {
  board: Pick<WorkflowSnapshot, 'features' | 'tickets'>
  config: WorkflowConfig
  ideas: ProjectIdea[]
  sessions: readonly Session[]
  worktrees: readonly WorktreeView[]
  runs: readonly AutopilotRunView[]
  prs?: Pick<PrSnapshot, 'items' | 'syncedAt'> | undefined
  forkOf: (id: string) => string | undefined
  unassigned: string
  days: number
  now: number
}

type Edges = NonNullable<MapData['edges']>
function addEdge(edges: Edges, from: string, to: string, source: string) {
  if (from !== to) edges.push({ from, to, source })
}
const featureId = (key: string) => 'feature:' + key
const sessionId = (id: string) => 'session:' + id
function binding(item: object) {
  return 'studio' in item && typeof item.studio === 'string' ? { studio: item.studio } : {}
}

function boardNodes(input: Sources, nodes: MapNode[], edges: Edges) {
  const { board, config } = input
  const folded = new Map<string, number>()
  const open = new Set<string>()
  const known = new Set<string>()
  const assignments = new Map<string, string[]>()
  const paths = new Map<string, string>()
  const columns = new Map(config.columns.map((c) => [c.id, c.title]))
  for (const row of board.tickets) {
    const feature = featureId(row.feature)
    const id = row.feature + '/' + row.number
    known.add(feature)
    if (isDone(row)) {
      folded.set(feature, (folded.get(feature) ?? 0) + 1)
      if (input.days > 0) continue
    } else open.add(feature)
    const column = columnOf(row, config)
    nodes.push({
      stage: 'ticket',
      id,
      path: row.path,
      number: row.number,
      title: row.title,
      feature,
      column,
      label: columns.get(column),
      ...binding(row)
    })
    addEdge(edges, feature, id, 'folder')
    paths.set(row.path, id)
    for (const key of row.sessions) {
      const links = assignments.get(key) ?? []
      links.push(id)
      assignments.set(key, links)
    }
  }
  const dropped = ideaNodes(input, nodes, edges, known, open)
  return { folded: Object.fromEntries(folded), dropped, assignments, paths }
}
function ideaNodes(
  { board, ideas, days }: Sources,
  nodes: MapNode[],
  edges: Edges,
  known: Set<string>,
  open: Set<string>
) {
  const linked = new Map<string, boolean[]>()
  for (const f of board.features) {
    const id = featureId(f.id)
    for (const session of f.sessions) addEdge(edges, id, sessionId(session), 'sessions')
    const refs = f.ideas ?? []
    nodes.push({
      stage: 'feature',
      id,
      path: f.id,
      title: f.title,
      ideas: refs.map((k) => 'idea:' + k),
      epic: f.epic || undefined,
      ...binding(f)
    })
    for (const key of refs) {
      const closed = linked.get(key) ?? []
      closed.push(known.has(id) && !open.has(id))
      linked.set(key, closed)
      addEdge(edges, 'idea:' + key, id, 'ideas')
    }
  }
  return appendIdeas(ideas, days, nodes, linked)
}
function appendIdeas(ideas: ProjectIdea[], days: number, nodes: MapNode[], linked: Map<string, boolean[]>) {
  const states = { offen: 'open', verfolgt: 'pursued', umgesetzt: 'done', verworfen: 'dropped' } as const
  let dropped = 0
  for (const idea of ideas) {
    const status = states[ideaStatus(idea, linked.get(idea.id) ?? [])]
    if (status === 'dropped') {
      dropped++
      if (days > 0) continue
    }
    nodes.push({ stage: 'idea', id: 'idea:' + idea.id, title: idea.title, status, path: idea.id })
  }
  return dropped
}

function relate(s: Session, known: Set<string>, source: Sources) {
  const fork = source.forkOf(s.id)
  if (fork && known.has(fork)) return { session: sessionId(fork), how: 'fork' as const }
  if (s.startedFrom && known.has(s.startedFrom)) return { session: sessionId(s.startedFrom), how: 'started' as const }
  const previous = s.replaces?.find((id) => known.has(id))
  if (previous) return { session: sessionId(previous), how: 'successor' as const }
  return undefined
}

function linkedTickets(s: Session, links: Map<string, string[]>, automatic: Map<string, string>) {
  const own = links.get(s.id)
  if (own?.length) return own
  const previous = s.replaces?.flatMap((id) => links.get(id) ?? [])
  if (previous?.length) return previous
  const ticket = automatic.get(s.id)
  return ticket ? [ticket] : []
}

function inherit(row: SessionNode, byId: Map<string, SessionNode>) {
  const visited = new Set<string>()
  let current: SessionNode | undefined = row
  while (current?.from) {
    if (visited.has(current.id)) {
      row.from = undefined
      break
    }
    visited.add(current.id)
    current = byId.get(current.from.session)
    if (!row.ticket && current?.ticket) row.ticket = current.ticket
  }
}

function sessionRow(
  s: Session,
  id: string,
  linked: string[],
  from: SessionNode['from'],
  automatic: boolean
): SessionNode {
  return {
    stage: 'session',
    id,
    path: s.id,
    title: s.title || s.id,
    provider: s.providerId ?? 'claude',
    status: s.status ?? 'ended',
    ticket: linked[0] ?? '',
    from,
    automatic: s.automatic || automatic,
    subagents: s.subagents?.length
  }
}

function visibleSessions({ sessions, days, now }: Sources) {
  const ids = new Map<string, number>()
  for (const row of sessions) ids.set(row.id, (ids.get(row.id) ?? 0) + 1)
  // Bei doppelten Kennungen keine fremden Sessions zuordnen.
  return sessions.filter(
    (s) => ids.get(s.id) === 1 && (!days || s.status !== 'ended' || s.lastActivity >= now - days * 86_400_000)
  )
}
function automaticTickets(runs: Sources['runs'], paths: Map<string, string>) {
  const result = new Map<string, string>()
  for (const run of runs) {
    const ticket = paths.get(run.ticket)
    if (ticket && run.sessionId) result.set(run.sessionId, ticket)
  }
  return result
}
function sessionNodes(input: Sources, board: ReturnType<typeof boardNodes>, nodes: MapNode[], edges: Edges) {
  const visible = visibleSessions(input)
  const known = new Set<string>(visible.map((s) => s.id))
  const automatic = automaticTickets(input.runs, board.paths)
  const rows = new Map<string, SessionNode>()
  const paths = new Map<string, string[]>()
  for (const s of visible) {
    const id = sessionId(s.id)
    const linked = linkedTickets(s, board.assignments, automatic)
    const from = relate(s, known, input)
    rows.set(id, sessionRow(s, id, linked, from, automatic.has(s.id)))
    for (const ticket of linked)
      addEdge(
        edges,
        ticket,
        id,
        board.assignments.has(s.id) ? 'sessions' : automatic.has(s.id) ? 'autopilot' : 'replaces'
      )
    if (s.worktree) {
      const at = paths.get(s.worktree) ?? []
      at.push(id)
      paths.set(s.worktree, at)
    }
  }
  finishSessions(rows, nodes, edges, input)
  return paths
}
function finishSessions(rows: Map<string, SessionNode>, nodes: MapNode[], edges: Edges, input: Sources) {
  for (const row of rows.values()) {
    inherit(row, rows)
    if (row.from) addEdge(edges, row.from.session, row.id, row.from.how)
    if (!row.ticket) row.ticket = 'group:unassigned'
    nodes.push(row)
  }
  if ([...rows.values()].some((s) => s.ticket === 'group:unassigned')) {
    nodes.push(
      { stage: 'feature', id: 'group:unlinked', title: input.unassigned, ideas: [] },
      {
        stage: 'ticket',
        id: 'group:unassigned',
        feature: 'group:unlinked',
        column: input.config.fallback,
        number: '',
        title: input.unassigned
      }
    )
  }
}

function treeNodes(input: Sources, paths: Map<string, string[]>, nodes: MapNode[], edges: Edges) {
  const branches = new Map<string, string>()
  for (const tree of input.worktrees) {
    const id = 'worktree:' + tree.path
    if (tree.branch) branches.set(tree.branch, id)
    const attached = paths.get(tree.path) ?? []
    nodes.push(treeRow(tree, id, attached))
    for (const s of attached) addEdge(edges, s, id, 'worktree')
    const owner = tree.owner
    if (owner.kind === 'ticket') addEdge(edges, owner.feature + '/' + owner.number, id, 'branch')
    if (owner.kind === 'feature') addEdge(edges, featureId(owner.feature), id, 'branch')
  }
  return branches
}
function treeRow(tree: WorktreeView, id: string, attached: string[]): WorktreeNode {
  const state = tree.state
  return {
    stage: 'worktree',
    id,
    path: tree.path,
    title: tree.branch ?? worktreeName(tree.path),
    session: attached[0] ?? '',
    state: state?.kind ?? 'unknown',
    ahead: state && 'commits' in state ? state.commits : undefined
  }
}

function prState(pr: PrSnapshot['items'][number]) {
  if (pr.merged) return 'merged'
  if (pr.closed) return 'closed'
  return 'open'
}
function pullRequestTree(pr: PrSnapshot['items'][number], branches: Map<string, string>) {
  if (pr.worktree) return 'worktree:' + pr.worktree
  return pr.branch ? (branches.get(pr.branch) ?? '') : ''
}
function requests(input: Sources, branches: Map<string, string>, nodes: MapNode[], edges: Edges) {
  const snapshot = input.prs
  if (!snapshot) return
  const asOf = snapshot.syncedAt === null ? '' : new Date(snapshot.syncedAt).toISOString()
  for (const pr of snapshot.items) {
    const id = 'pr:' + pr.id
    const worktree = pullRequestTree(pr, branches)
    nodes.push({
      stage: 'pr',
      id,
      path: pr.id,
      title: pr.title,
      number: pr.platform?.number ?? 0,
      worktree,
      state: prState(pr),
      asOf,
      stale: snapshot.syncedAt === null
    })
    if (worktree) addEdge(edges, worktree, id, pr.worktree ? 'worktree' : 'branch')
    for (const session of pr.sessions ?? []) addEdge(edges, sessionId(session), id, 'sessions')
  }
}

/** Ein Durchgang je Fachquelle. Nur Kennungen und Beschriftungen verlassen die Karte. */
export function projectGraph(input: Sources): MapData {
  const nodes: MapNode[] = []
  const edges: Edges = []
  const board = boardNodes(input, nodes, edges)
  const paths = sessionNodes(input, board, nodes, edges)
  requests(input, treeNodes(input, paths, nodes, edges), nodes, edges)
  const present = new Set(nodes.map((n) => n.id))
  return {
    nodes: nodes.sort((a, b) => a.id.localeCompare(b.id)),
    folded: board.folded,
    dropped: board.dropped,
    edges: edges
      .filter((e) => present.has(e.from) && present.has(e.to))
      .sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to))
  }
}
