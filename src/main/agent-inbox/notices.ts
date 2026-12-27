import type { AbsolutePath } from '../../shared/brands'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import type { InboxAttentionItem } from '../../shared/agent-inbox/questions'
import type { DeliverySnapshot } from '../../shared/agent-inbox/delivery'
import { initialMemory, type NoticeKind } from '../../shared/agent-inbox/view-memory'
import { inQuietHours } from '../../shared/agent-inbox/quiet-hours'
import type { InboxProfile } from '../ports/inbox-profile'

export function readInboxMemory(data: InboxProfile, path: AbsolutePath) {
  return data.view(path)
}

type Item = { key: string; threadId: string; kind: NoticeKind; urgent?: boolean }
type Memory = ReturnType<typeof initialMemory>
interface Parts {
  show: (count: number) => void
  read: (root: AbsolutePath) => Memory
  focused: () => AbsolutePath | undefined
  /** Die Uhr der Ruhezeit; ohne Angabe die des Systems. */
  now?: () => number
}
const kinds: Record<InboxAttentionItem['kind'], NoticeKind> = {
  question: 'question',
  decision_request: 'decision',
  approval: 'approval',
  'permission-required': 'approval',
  limit: 'failure',
  stuck: 'failure',
  'signed-out': 'failure',
  'rate-limited': 'failure',
  'account-missing': 'failure',
  'account-duplicate': 'failure',
  'account-unreachable': 'failure',
  'account-off': 'failure',
  'project-unknown': 'failure',
  failed: 'failure',
  uncertain: 'failure'
}
function addressed(message: InboxSnapshot['threads'][number]['messages'][number]) {
  if (!message.isNew || message.from === 'human:owner' || !message.to.includes('human:owner')) return false
  return message.kind !== 'decision_request' && message.kind !== 'question'
}

function events(scan: InboxSnapshot, delivery: DeliverySnapshot | undefined, attention: InboxAttentionItem[]) {
  const items: Item[] = attention.map((item) => ({
    key: item.kind + ':' + item.id,
    threadId: item.threadId,
    kind: kinds[item.kind],
    urgent: item.priority === 'urgent'
  }))
  for (const thread of scan.threads) {
    if (thread.lifecycle !== 'open') continue
    for (const message of thread.messages) {
      if (!addressed(message)) continue
      items.push({ key: 'message:' + message.id, threadId: thread.id, kind: 'message' })
    }
  }
  for (const row of delivery?.deliveries ?? []) {
    if (row.status === 'completed' && !row.bundle)
      items.push({ key: 'completed:' + row.id, threadId: row.threadId, kind: 'completed' })
  }
  return items
}

function enabled(memory: Memory, item: Item, now: number) {
  if (!memory.notices?.enabled || !memory.notices.kinds.includes(item.kind)) return false
  if (!item.urgent && inQuietHours(memory.quiet, now)) return false
  return !['message', 'completed'].includes(item.kind) || !memory.preferences.muted?.includes(item.threadId)
}

// Ein Ereignis pro Stamm, unabhängig von der Anzahl offener Worktrees.
function bundle(root: AbsolutePath, parts: Parts) {
  const contexts = new Map<AbsolutePath, number>()
  const pending = new Map<string, Item>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let known: Set<string> | undefined
  let observedDelivery = false
  let baseline: number | undefined
  function eligible(items: Item[]) {
    if (!items.length) return []
    const focus = parts.focused()
    if (focus && contexts.has(focus)) return []
    try {
      const memory = parts.read(root)
      const now = (parts.now ?? Date.now)()
      return items.filter((item) => enabled(memory, item, now))
    } catch {
      return []
    }
  }
  function flush() {
    timer = undefined
    const count = eligible([...pending.values()]).length
    pending.clear()
    if (count) parts.show(count)
  }
  function receive(scan: InboxSnapshot, delivery: DeliverySnapshot | undefined, attention: InboxAttentionItem[]) {
    if (scan.revision === 0) return
    if (baseline !== scan.baseline) {
      pending.clear()
      known = undefined
      observedDelivery = false
      baseline = scan.baseline
    }
    const items = events(scan, delivery, attention)
    const before = known
    const firstDelivery = !!delivery && !observedDelivery
    if (delivery) observedDelivery = true
    known = new Set(items.map((item) => item.key))
    if (!before) return
    for (const key of pending.keys()) if (!known.has(key)) pending.delete(key)
    const fresh = items.filter(
      (item) => !before.has(item.key) && (!firstDelivery || ['message', 'question', 'decision'].includes(item.kind))
    )
    for (const item of eligible(fresh)) pending.set(item.key, item)
    if (pending.size && !timer) timer = setTimeout(flush, 750)
  }
  return { receive, contexts, stop: () => clearTimeout(timer) }
}
export function createInboxNotices(parts: Parts) {
  const groups = new Map<AbsolutePath, ReturnType<typeof bundle>>()
  function attach(root: AbsolutePath, context: AbsolutePath) {
    const group = groups.get(root) ?? bundle(root, parts)
    groups.set(root, group)
    const { contexts } = group
    contexts.set(context, (contexts.get(context) ?? 0) + 1)
    return {
      receive: group.receive,
      dispose() {
        const count = contexts.get(context) ?? 0
        if (count > 1) contexts.set(context, count - 1)
        else contexts.delete(context)
        if (!contexts.size) {
          group.stop()
          groups.delete(root)
        }
      }
    }
  }
  return { attach }
}
