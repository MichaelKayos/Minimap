import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { Session, SessionList } from '../../shared/session'
import { nativeStatus, type NativeEvent } from '../../shared/sessions/native-session'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeEntry } from './native-store'
import { createStateSource } from '../page/state-source'
import type { NativeReason } from '../../shared/sessions/native-values'

/** Von hinten lesen, damit lange Antworten nur bis zum Vorschaulimit Arbeit machen. */
function recentText(events: readonly NativeEvent[] = []) {
  const text: string[] = []
  let remaining = 800
  for (let i = events.length - 1; i >= 0 && remaining > 0; i--) {
    const event = events[i]
    if (event?.kind !== 'text-delta') continue
    text.unshift(event.text.slice(-remaining))
    remaining -= event.text.length
  }
  return text.length ? [text.join('')] : []
}

/** Eine fortgesetzte Session steht nie unsichtbar im Archiv. */
function archived({ archived, conversation }: NativeEntry) {
  return !!archived && conversation.snapshot.phase === 'ended'
}

function summary(entry: NativeEntry, accountNumber: number): Session {
  const { snapshot, history } = entry.conversation
  const uncertain = snapshot.phase === 'ended' && snapshot.lastRun?.result.kind === 'unknown'
  const turn = history.at(-1)
  const model = snapshot.phase === 'active' ? snapshot.config.model : snapshot.lastRun?.config.model
  const lastMessage = turn?.prompt.slice(0, 500)
  return {
    id: snapshot.sessionId,
    kind: 'native',
    providerId: snapshot.providerId,
    accountNumber,
    hasNativeDraft: hasDraft(entry),
    cwd: entry.cwd,
    worktree: entry.cwd === entry.environment ? undefined : entry.cwd,
    archived: archived(entry),
    status: uncertain ? undefined : nativeStatus(snapshot),
    location: uncertain ? undefined : snapshot.phase === 'ended' ? 'nowhere' : 'app',
    origin: 'app',
    model,
    lastActivity: entry.lastActivity ?? 0,
    title: entry.title || history[0]?.prompt.slice(0, 100),
    lastMessage,
    recentMessages: snapshot.phase === 'active' ? [] : recentText(turn?.events)
  }
}

function hasDraft({ draft }: NativeEntry) {
  return (
    !!draft &&
    !!(
      draft.mail ||
      draft.review ||
      draft.plan ||
      draft.planning ||
      draft.text ||
      draft.quote ||
      draft.references.length ||
      draft.items.length
    )
  )
}

type Overview = SessionList & { reason?: NativeReason }
type Listener = (list: Overview) => void
export function nativeOverview(
  entries: () => NativeReply<NativeEntry[]>,
  save: () => NativeReply<true>,
  unsaved?: (entry: NativeEntry) => boolean
) {
  let revision = 0
  const accounts = new Map<string, number>()
  function summarize(entry: NativeEntry) {
    const { providerId, accountId } = entry.conversation.snapshot
    const key = JSON.stringify([providerId, accountId])
    const number = accounts.get(key) ?? accounts.size + 1
    accounts.set(key, number)
    const row = summary(entry, number)
    if (unsaved?.(entry)) row.historyUnsaved = true
    return row
  }
  const listeners = new Map<Listener, AbsolutePath>()
  const changes = createStateSource<[root: AbsolutePath]>()
  function onChanged(listener: (root: AbsolutePath) => void) {
    return changes.on(listener)
  }
  function list(root: AbsolutePath): Overview {
    const read = entries()
    if ('reason' in read) return { revision, sessions: [], unavailable: true, reason: read.reason }
    return {
      revision,
      sessions: read.value
        .filter((item) => item.environment === root)
        .map(summarize)
        .sort((a, b) => b.lastActivity - a.lastActivity)
    }
  }
  function follow(root: AbsolutePath, listener: Listener) {
    listeners.set(listener, root)
    return { dispose: () => void listeners.delete(listener) }
  }
  function changed(root: AbsolutePath) {
    revision++
    changes.emit(root)
    for (const [listener, path] of listeners) if (root === path) listener(list(path))
  }
  function rename(root: AbsolutePath, id: SessionId, title: string): NativeReply<true> {
    const read = entries()
    if ('reason' in read) return read
    const item = read.value.find((entry) => entry.environment === root && entry.conversation.snapshot.sessionId === id)
    if (!item) return { reason: 'missing' }
    const before = item.title
    item.title = title.trim()
    const result = save()
    if ('reason' in result) item.title = before
    else changed(root)
    return result
  }
  return { list, follow, onChanged, changed, rename }
}
