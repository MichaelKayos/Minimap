import { compareAttention, type InboxAttentionItem } from '../../../shared/agent-inbox/questions'
import type { Delivery } from '../../../shared/agent-inbox/delivery'
import type { AgentOverview } from '../../../shared/contract/minimap-agents'
import { agentWorkLines } from './agent-work'
import { matchesFilter, type InboxRow, type InboxFilter } from './threads'

type Group = 'pinned' | 'needs' | 'running' | 'others'
export interface ListRow extends InboxRow {
  key: string
  group?: Group
  target?: string
  action?: InboxAttentionItem
  excerpt?: string
  deferred?: boolean
}

function groupOf(row: InboxRow, running: Set<string>, pinned: Set<string>): Group {
  if (pinned.has(row.thread.id)) return 'pinned'
  if (row.attention) return 'needs'
  if (running.has(row.thread.id)) return 'running'
  return 'others'
}

function grouped(rows: ListRow[], running: Set<string>, pinned: Set<string>) {
  const groups: Record<Group, ListRow[]> = { pinned: [], needs: [], running: [], others: [] }
  for (const row of rows) {
    const group = groupOf(row, running, pinned)
    if (groups[group].length) groups[group].push(row)
    else groups[group].push({ ...row, group })
  }
  return Object.values(groups).flat()
}

function actionsByThread(items: InboxAttentionItem[]) {
  const actions = new Map<string, InboxAttentionItem[]>()
  for (const item of items) {
    const group = actions.get(item.threadId) ?? []
    group.push(item)
    actions.set(item.threadId, group)
  }

  return actions
}
type ThreadWork = Pick<Delivery, 'threadId' | 'status'>

/** Der Stand der Minimap-Agenten in den Wörtern einer Zustellung, wie ihn der geöffnete Chat zeigt. */
const agentStates = (rows: InboxRow[], agents: readonly AgentOverview[]): ThreadWork[] =>
  rows.flatMap(({ thread }) => agentWorkLines(thread, agents).map(({ status }) => ({ threadId: thread.id, status })))

function classify(deliveries: ThreadWork[], paused: string[]) {
  const active = new Set<string>()
  const failed = new Set<string>()
  const halted = new Set(paused)
  for (const row of deliveries) {
    if (row.status === 'running') active.add(row.threadId)
    if (row.status === 'failed' || row.status === 'uncertain') failed.add(row.threadId)
    if (row.status === 'blocked') halted.add(row.threadId)
  }

  return { active, failed, halted }
}
function sortActions(lists: Record<InboxFilter, ListRow[]>, deferred: InboxAttentionItem[]) {
  const byThread = new Map(lists.all.map((row) => [row.thread.id, row]))
  for (const action of deferred) {
    const row = byThread.get(action.threadId)
    if (row)
      lists.later.push({
        ...row,
        key: action.id,
        target: action.messageId,
        action,
        deferred: true,
        latest: row.thread.messages.find((m) => m.id === action.messageId)
      })
  }
  lists.needs.sort((a, b) => (a.action && b.action ? compareAttention(a.action, b.action) : 0))
}
export function inboxLists(
  rows: InboxRow[],
  items: InboxAttentionItem[],
  deliveries: Delivery[],
  paused: string[],
  pinned: Set<string>,
  deferred: InboxAttentionItem[] = [],
  agents: readonly AgentOverview[] = []
) {
  const actions = actionsByThread(items)
  const lists: Record<InboxFilter, ListRow[]> = {
    all: [],
    archive: [],
    unread: [],
    needs: [],
    running: [],
    failed: [],
    halted: [],
    later: []
  }
  const { active, failed, halted } = classify([...deliveries, ...agentStates(rows, agents)], paused)
  for (const source of rows) {
    const key = source.thread.id
    const pending = actions.get(key) ?? []
    const row = { ...source, key, attention: pending.length }
    if (matchesFilter(row, 'archive')) {
      lists.archive.push(row)
      continue
    }
    lists.all.push(row)
    if (row.unread) lists.unread.push(row)
    if (active.has(key)) lists.running.push(row)
    if (failed.has(key)) lists.failed.push(row)
    if (halted.has(key)) lists.halted.push(row)
    for (const action of pending)
      lists.needs.push({
        ...row,
        key: action.id,
        target: action.messageId,
        action,
        latest: source.thread.messages.find((m) => m.id === action.messageId)
      })
  }
  sortActions(lists, deferred)
  lists.all = grouped(lists.all, active, pinned)
  return lists
}

// Die Vorschau bleibt Text. Auch bei langen Verläufen nur einen kurzen
// Ausschnitt lesen und weder HTML erzeugen noch externe Inhalte laden.
export function messagePreview(body: string) {
  return body
    .slice(0, 256)
    .replace(/<[/a-zA-Z][^>]*>/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|~~|\x60)(.+?)\1/g, '$2')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function highlight(terms: readonly { value: string }[], text?: string) {
  if (!text) return
  const lower = text.toLowerCase()
  const term = terms.find((t) => lower.includes(t.value))
  if (!term) return { before: text, match: '', after: '' }
  const start = lower.indexOf(term.value)
  const end = start + term.value.length
  return { before: text.slice(0, start), match: text.slice(start, end), after: text.slice(end) }
}
