import type { AbsolutePath } from '../../shared/brands'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import type { DeliverySnapshot } from '../../shared/agent-inbox/delivery'
import { deferralKey, inboxAttention } from '../../shared/agent-inbox/questions'
import type { DeferralSnapshot, DeferCommand } from '../../shared/agent-inbox/inbox-search'
import type { InboxProfile } from '../ports/inbox-profile'

type Entries = DeferralSnapshot['entries']
type Listener = (snapshot: DeferralSnapshot) => void
/** Der Stand der Inbox mit ihren Zustellungen; ohne lesbares Journal bleiben deren Fristen bestehen. */
type Deliveries = Pick<DeliverySnapshot, 'deliveries' | 'journalAvailable'>

export function readInboxDeferrals(data: InboxProfile, root: AbsolutePath, now: number): Entries {
  return Object.fromEntries(Object.entries(data.deferrals(root)).filter(([, until]) => until > now))
}

function activeItems(snapshot: InboxSnapshot, deliveries?: Deliveries) {
  return new Map(inboxAttention(snapshot, deliveries).map((item) => [deferralKey(item), item]))
}

/** Welche vertagten Einträge es noch gibt. Über Zustellungen entscheidet nur ein lesbares Journal. */
function stillWaiting(snapshot: InboxSnapshot, deliveries?: Deliveries) {
  const active = activeItems(snapshot, deliveries)
  const messages = new Set(snapshot.threads.flatMap((thread) => thread.messages.map((message) => message.id)))
  return (key: string) => active.has(key) || (!deliveries?.journalAvailable && !messages.has(key))
}

/** Nur der lokale Lesedienst weckt den Eintrag. Der Zusteller erhält keine Nachricht. */
class Reminders {
  readonly listeners = new Set<Listener>()
  private timer: ReturnType<typeof setTimeout> | undefined
  private current: DeferralSnapshot

  private readonly root: AbsolutePath
  private readonly data: InboxProfile | undefined
  constructor(root: AbsolutePath, data: InboxProfile | undefined) {
    this.root = root
    this.data = data
    this.current = { revision: 0, entries: data ? readInboxDeferrals(data, root, Date.now()) : {} }
  }
  read() {
    return this.current
  }
  stop() {
    clearTimeout(this.timer)
  }
  schedule() {
    this.stop()
    if (!this.listeners.size) return
    const next = Object.values(this.current.entries).reduce((a, b) => Math.min(a, b), Infinity)
    if (!Number.isFinite(next)) return
    this.timer = setTimeout(() => this.refresh(), Math.max(1, Math.min(next - Date.now(), 2_147_483_647)))
    this.timer.unref()
  }
  private store(entries: Entries) {
    if (!this.data) return false
    return this.data.setDeferrals(this.root, entries)
  }
  private emit(entries: Entries) {
    this.current = { revision: this.current.revision + 1, entries }
    this.schedule()
    for (const listener of this.listeners) listener(this.current)
  }
  refresh(input?: InboxSnapshot, deliveries?: Deliveries) {
    const entries = Object.entries(this.current.entries)
    if (!entries.length) return
    const waits = input ? stillWaiting(input, deliveries) : () => true
    const keep = entries.filter(([key, until]) => until > Date.now() && waits(key))
    if (keep.length === entries.length) {
      this.schedule()
      return
    }
    const updated = Object.fromEntries(keep)
    this.store(updated)
    this.emit(updated)
  }
  change(snapshot: InboxSnapshot, command: DeferCommand, deliveries?: Deliveries) {
    const key = deferralKey(command)
    const item = activeItems(snapshot, deliveries).get(key)
    if (item?.threadId !== command.threadId || item.messageId !== command.messageId) return false
    const entries = { ...this.current.entries }
    if (command.until === null) delete entries[key]
    else if (command.until > Date.now()) entries[key] = command.until
    else return false
    if (!this.store(entries)) return false
    this.emit(entries)
    return true
  }
}

export function createDeferrals(data?: InboxProfile) {
  const environments = new Map<AbsolutePath, Reminders>()
  function get(root: AbsolutePath) {
    const item = environments.get(root) ?? new Reminders(root, data)
    environments.set(root, item)
    return item
  }
  return {
    watch(root: AbsolutePath, listener: Listener) {
      const entry = get(root)
      entry.listeners.add(listener)
      entry.schedule()
      return {
        read: () => entry.read(),
        dispose() {
          entry.listeners.delete(listener)
          if (!entry.listeners.size) {
            entry.stop()
            environments.delete(root)
          }
        }
      }
    },
    change: (root: AbsolutePath, snapshot: InboxSnapshot, command: DeferCommand, deliveries?: Deliveries) =>
      get(root).change(snapshot, command, deliveries),
    reconcile: (root: AbsolutePath, snapshot: InboxSnapshot, deliveries?: Deliveries) =>
      environments.get(root)?.refresh(snapshot, deliveries),
    read: (root: AbsolutePath) => get(root).read().entries,
    dispose() {
      for (const entry of environments.values()) entry.stop()
      environments.clear()
    }
  }
}
export type Deferrals = ReturnType<typeof createDeferrals>
