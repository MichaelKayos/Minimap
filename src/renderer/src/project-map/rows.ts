import { numbered, timestamp, inherited, providerName } from './labels'
import type { MapData, MapNode, TicketNode, MapSessionStatus } from '../../../shared/project-map'
import type { MapTexts } from '../../../shared/i18n/de/project-map'
import { lanesOf, sessionTree, statusTone, statusWord, type Index } from './layout'
interface Row {
  id: string
  node?: MapNode | undefined
  title: string
  level: number
  parent?: string | undefined
  children: boolean
}

interface Parts {
  index: Index
  data: MapData
  texts: MapTexts
  sessionWord: (status: MapSessionStatus) => string
}
function values(node: MapNode | undefined, props: Parts) {
  const { index, texts, sessionWord } = props
  return {
    kind: texts.stages[node?.stage ?? 'idea'],
    status: node ? statusWord(node, texts, sessionWord, index) : '',
    tone: node && statusTone(node, index),
    ...attachments(node, props)
  }
}
function attachments(node: MapNode | undefined, { index, texts, sessionWord }: Parts) {
  const session = node?.stage === 'session' ? node : undefined
  const tree = session && index.worktreeOf.get(session.id)
  const pr = tree && index.prOf.get(tree.id)
  return {
    provider: session ? [providerName(texts, session.provider), session.agent].filter(Boolean).join(' · ') : '',
    worktree: tree ? tree.title + ' · ' + statusWord(tree, texts, sessionWord) : '',
    pullRequest: pr ? numbered(pr) + ' · ' + statusWord(pr, texts, sessionWord) + ' · ' + timestamp(pr.asOf, texts) : ''
  }
}
function name(row: Row, props: Parts) {
  const node = row.node
  if (node?.stage === 'session' && node.from) return '↳ ' + row.title + ' · ' + inherited(props.texts, node)
  if (node?.stage === 'feature' && props.data.folded[node.id])
    return row.title + ' · ' + props.texts.folded(props.data.folded[node.id] ?? 0)
  return row.title
}
function parentInTree(id: string | undefined, visible: Set<string>, fallback: string) {
  return id && visible.has(id) ? id : fallback
}
function shownInColumn(node: MapNode, index: Index): boolean {
  if (node.stage === 'worktree') {
    const session = index.byId.get(node.session)
    return session?.stage === 'session' && session.status !== 'ended' && index.worktreeOf.get(session.id) === node
  }
  if (node.stage !== 'pr') return false
  const tree = index.byId.get(node.worktree)
  return tree?.stage === 'worktree' && index.prOf.get(tree.id) === node && shownInColumn(tree, index)
}
function appendOthers(props: Parts, out: Row[], selected?: string) {
  for (const node of props.data.nodes) {
    if (node.stage !== 'pr' && node.stage !== 'worktree') continue
    if (node.id !== selected && shownInColumn(node, props.index)) continue
    const title = node.stage === 'pr' ? numbered(node) + ' · ' + timestamp(node.asOf, props.texts) : node.title
    out.push({ id: node.id, node, title, level: 1, children: false })
  }
}
export function listRows(props: Parts, collapsed: Set<string>, selected?: string) {
  function appendTicket(ticket: TicketNode, out: Row[]) {
    const all = sessionTree(props.index, ticket.id)
    const tree = all.filter((item) => item.session.status !== 'ended')
    const ended = all.length - tree.length
    out.push({
      id: ticket.id,
      node: ticket,
      title: [numbered(ticket), ended && props.texts.endedSessions(ended)].filter(Boolean).join(' · '),
      level: 3,
      parent: ticket.feature,
      children: tree.length > 0
    })
    if (!open(ticket.id)) return
    const visible = new Set(tree.map(({ session }) => session.id))
    const hidden = new Set<string>()
    for (const { session, depth } of tree) {
      const parent = parentInTree(session.from?.session, visible, ticket.id)
      if (hidden.has(parent)) {
        hidden.add(session.id)
        continue
      }
      const kids = props.index.childrenOf.get(session.id)?.some((n) => visible.has(n.id))
      out.push({
        id: session.id,
        node: session,
        title: session.title,
        level: 4 + depth,
        parent,
        children: !!kids
      })
      if (!open(session.id)) hidden.add(session.id)
    }
  }
  const out: Row[] = []
  const open = (id: string): boolean => !collapsed.has(id)
  function appendFeatures(lane: ReturnType<typeof lanesOf>[number]) {
    for (const feature of lane.features) {
      const tickets = props.index.ticketsOf.get(feature.id) ?? []
      out.push({
        id: feature.id,
        node: feature,
        title: feature.title,
        level: 2,
        parent: lane.id,
        children: tickets.length > 0
      })
      if (!open(feature.id)) continue
      for (const ticket of tickets) {
        appendTicket(ticket, out)
      }
    }
  }
  for (const lane of lanesOf(props.index)) {
    out.push({
      id: lane.id,
      node: lane.idea,
      title: lane.idea?.title ?? props.texts.withoutIdea,
      level: 1,
      children: lane.features.length > 0
    })
    if (!open(lane.id)) continue
    appendFeatures(lane)
  }

  appendOthers(props, out, selected)
  return out.map((row) => ({
    ...row,
    ...values(row.node, props),
    title: name(row, props),
    target: row.node?.id,
    expanded: row.children ? !collapsed.has(row.id) : undefined
  }))
}
