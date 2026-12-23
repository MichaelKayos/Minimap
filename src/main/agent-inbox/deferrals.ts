import type { AbsolutePath } from '../../shared/brands'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import { openQuestions } from '../../shared/agent-inbox/questions'
import type { DeferralSnapshot, DeferCommand } from '../../shared/agent-inbox/inbox-search'
import type { InboxProfile } from '../ports/inbox-profile'

type Entries = DeferralSnapshot['entries']
type Listener = (snapshot: DeferralSnapshot) => void

export function readInboxDeferrals(data: InboxProfile, root: AbsolutePath, now: number): Entries {
  return Object.fromEntries(Object.entries(data.deferrals(root)).filter(([, until]) => until > now))
}

function activeQuestions(snapshot: InboxSnapshot) {
  return new Map(
    snapshot.threads
      .filter((t) => t.lifecycle === 'open')
      .flatMap((thread) => openQuestions(thread.messages).map((m) => [m.id, thread.id] as const))
  )
}

/** Nur der lokale Lesedienst weckt die Frage. Der Zusteller erhält keine Nachricht. */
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
  refresh(input?: InboxSnapshot) {
    const entries = Object.entries(this.current.entries)
    if (!entries.length) return
    const active = input ? activeQuestions(input) : undefined
    const keep = entries.filter(([id, until]) => until > Date.now() && (!active || active.has(id)))
    if (keep.length === entries.length) {
      this.schedule()
      return
    }
    const updated = Object.fromEntries(keep)
    this.store(updated)
    this.emit(updated)
  }
  change(snapshot: InboxSnapshot, command: DeferCommand) {
    if (activeQuestions(snapshot).get(command.messageId) !== command.threadId) return false
    const entries = { ...this.current.entries }
    if (command.until === null) delete entries[command.messageId]
    else if (command.until > Date.now()) entries[command.messageId] = command.until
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
    change: (root: AbsolutePath, snapshot: InboxSnapshot, command: DeferCommand) => get(root).change(snapshot, command),
    reconcile: (root: AbsolutePath, snapshot: InboxSnapshot) => environments.get(root)?.refresh(snapshot),
    read: (root: AbsolutePath) => get(root).read().entries,
    dispose() {
      for (const entry of environments.values()) entry.stop()
      environments.clear()
    }
  }
}
export type Deferrals = ReturnType<typeof createDeferrals>
