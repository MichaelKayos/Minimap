import { type AbsolutePath, ROOT_ENTRY, childEntry } from '../../shared/brands'
import { INBOX_OWNER } from '../../shared/agent-inbox/questions'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import type { DeliverySnapshot } from '../../shared/agent-inbox/delivery'
import type { InboxMemory } from '../../shared/agent-inbox/view-memory'
import type { InboxProfile } from '../ports/inbox-profile'
import type { EnvironmentFiles } from '../ports/environment-files'
import { readInboxMemory } from './notices'
import type { InboxThreadWriter } from './thread-writer'
import type { InboxDelivery } from './delivery-service'
import type { InboxCoordinator } from './coordinator'

type Conversation = InboxSnapshot['threads'][number]

/** Nur abgeschlossene Informationsverläufe. Bei möglicher Arbeit gilt die explizite Archivierung. */
export function archiveEligible(
  thread: Conversation,
  deliveries: DeliverySnapshot,
  memory: InboxMemory,
  now: number,
  draft: boolean
) {
  const days = memory.archiveDays
  if (!days || draft || thread.lifecycle !== 'open' || !thread.messages.length) return false
  if (memory.preferences.selected === thread.id || memory.pinned.includes(thread.id)) return false
  if (!deliveries.journalAvailable || deliveries.settings.paused || deliveries.pausedThreads.includes(thread.id))
    return false
  if (deliveries.deliveries.some((d) => d.threadId === thread.id)) return false
  const cutoff = now - days * 86_400_000
  const seen = new Set(memory.seen)
  return Date.parse(thread.createdAt) <= cutoff && thread.messages.every((message) => settled(message, cutoff, seen))
}

function settled(message: Conversation['messages'][number], cutoff: number, seen: ReadonlySet<string>) {
  if (message.kind !== 'message' && message.kind !== 'status') return false
  if (message.question || message.questionAction || message.round || message.expectsResponse) return false
  if (message.replyTo || message.correlationId !== message.id || message.archivedHistory) return false
  return Date.parse(message.createdAt) <= cutoff && (message.from === INBOX_OWNER || seen.has(message.id))
}

async function unchanged(files: EnvironmentFiles, root: AbsolutePath, thread: Conversation) {
  const dir = childEntry(childEntry(childEntry(ROOT_ENTRY, '.minimap'), 'chats'), thread.id)
  if (!dir) return false
  for (const message of thread.messages) {
    const path = childEntry(dir, message.id + '.md')
    if (!path) return false
    const current = await files.readText(root, path, { maxBytes: 65536 })
    if ('reason' in current || current.version !== message.fingerprint) return false
  }
  const listed = await files.list(root, dir, { links: true })
  if (!Array.isArray(listed)) return false
  const allowed = new Set(['thread.md', ...thread.messages.map((m) => m.id + '.md')])
  return listed.length === allowed.size && listed.every((item) => item.kind === 'file' && allowed.has(item.name))
}

interface Parts {
  context: AbsolutePath
  visible: string | null
  coordinator: Pick<InboxCoordinator, 'run'>
  files: EnvironmentFiles
  writer: Pick<InboxThreadWriter, 'change'>
  delivery: Pick<InboxDelivery, 'read'>
  data: InboxProfile
  current: (root: AbsolutePath) => InboxSnapshot | undefined
  live: () => boolean
}

export async function archiveInactive(parts: Parts) {
  const { context, coordinator, data, files, writer, delivery, current, live } = parts
  const result = await coordinator.run(context, async (binding) => {
    const root = binding.root
    const snapshot = current(root)
    if (!snapshot || !snapshot.baseline || snapshot.checkout === undefined || snapshot.diagnostics.length || !live())
      return 0
    const memory = readInboxMemory(data, root)
    if (!memory.archiveDays) return 0
    const status = await delivery.read(root)
    let count = 0
    for (const thread of snapshot.threads) {
      if (thread.id === parts.visible) continue
      if (!archiveEligible(thread, status, memory, Date.now(), data.hasDraft(root, thread.id))) continue
      const saved = await writer.change(root, { threadId: thread.id, change: { kind: 'archive' } }, async (loaded) => {
        if (
          loaded.lifecycle !== 'open' ||
          loaded.title !== thread.title ||
          loaded.createdAt !== thread.createdAt ||
          !(await unchanged(files, root, thread))
        )
          return false
        const latest = await delivery.read(root)
        return (
          live() &&
          current(root) === snapshot &&
          archiveEligible(thread, latest, readInboxMemory(data, root), Date.now(), data.hasDraft(root, thread.id))
        )
      })
      if ('ok' in saved) count++
    }
    return count
  })
  return typeof result === 'number' ? result : 0
}
