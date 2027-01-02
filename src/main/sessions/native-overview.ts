import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { IdeaPull } from '../../shared/sessions/native-idea'
import type { ChatNotice } from '../../shared/sessions/chat-notices'
import type { Session, SessionList } from '../../shared/session'
import { nativeStatus, type NativeEvent, type NativeSnapshot } from '../../shared/sessions/native-session'
import { isAccountStop, type AccountStop } from '../../shared/cli-calls/types'
import { nativeName } from '../../shared/sessions/native-name'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeEntry } from './native-store'
import { originsOf } from './native-branches'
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

/** Der letzte Turn, wenn er am Limit endete und die Session seitdem ruht (mehrere-konten/10, Q4). */
function limitedRun({ phase, lastRun }: NativeSnapshot) {
  if (phase !== 'free' || lastRun?.result.kind !== 'failed' || lastRun.result.reason !== 'rate-limited')
    return undefined
  return { runId: lastRun.runId, until: lastRun.result.until }
}

/** Der Status in der Liste; hielt das Konto oder sein Limit die ruhende Session an, braucht sie den Nutzer. */
function shownStatus(snapshot: NativeSnapshot, uncertain: boolean, { denied, settled }: Held) {
  if (denied && snapshot.phase !== 'active') return { status: 'needs-you', waitingFor: denied } as const
  const limited = limitedRun(snapshot)
  if (limited && limited.runId !== settled)
    return { status: 'needs-you', waitingFor: 'rate-limited', limitUntil: limited.until } as const
  return { status: uncertain ? undefined : nativeStatus(snapshot) }
}

/** Was die ruhende Session anhält; `settled`: der Lauf, dessen Limit mit der alten Anmeldung verfiel (D14). */
interface Held {
  denied: AccountStop | undefined
  settled: string | undefined
}

function summary(entry: NativeEntry, accountNumber: number, held: Held): Session {
  const { snapshot, history } = entry.conversation
  const turn = history.at(-1)
  const uncertain =
    snapshot.phase === 'ended' &&
    (snapshot.lastRun?.result.kind === 'unknown' ||
      (!snapshot.lastRun && turn?.events.at(-1)?.kind === 'connection-lost'))
  const model = snapshot.phase === 'active' ? snapshot.config.model : snapshot.lastRun?.config.model
  const lastMessage = turn?.prompt.slice(0, 500)
  return {
    id: snapshot.sessionId,
    kind: 'native',
    providerId: snapshot.providerId,
    accountNumber,
    ...(uncertain && { unclear: true as const }),
    hasNativeDraft: hasDraft(entry),
    cwd: entry.cwd,
    worktree: entry.cwd === entry.environment ? undefined : entry.cwd,
    archived: archived(entry),
    ...shownStatus(snapshot, uncertain, held),
    location: uncertain ? undefined : snapshot.phase === 'ended' ? 'nowhere' : 'app',
    origin: 'app',
    model,
    lastActivity: entry.lastActivity ?? 0,
    title: nativeName(entry.title, history[0]?.prompt),
    lastMessage,
    recentMessages: snapshot.phase === 'active' ? [] : recentText(turn?.events)
  }
}

/**
 * Woraus die Session abzweigte oder zusammengeführt wurde (remote-control/72). Einen Zweig, den ein Agent begann, führt
 * der Session-Baum unter seinem Ursprung (211).
 */
function originIn(entry: NativeEntry): Pick<Session, 'origins' | 'startedFrom'> {
  const origins = originsOf(entry).map(({ sessionId }) => sessionId)
  const [first] = origins
  return first ? { origins, ...(entry.branch?.agent && { startedFrom: first }) } : {}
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

interface Attempts {
  entry: NativeEntry
  start(...args: never[]): Promise<NativeReply<unknown>>
  resume(decision?: import('./session-service').SessionDecision): Promise<NativeReply<unknown>>
}
type Overview = SessionList & { reason?: NativeReason; notices?: ChatNotice[] }
type Listener = (list: Overview) => void
export function nativeOverview(
  entries: () => NativeReply<NativeEntry[]>,
  save: (only: NativeEntry) => NativeReply<true>,
  unsaved?: (entry: NativeEntry) => boolean,
  sessionRegister?: Pick<import('./session-service').SessionService, 'reports'>,
  noticesOf?: (root: AbsolutePath) => ChatNotice[]
) {
  let revision = 0
  const accounts = new Map<string, number>()
  /** Sessions, die ihr Konto zuletzt anhielt (mehrere-konten/04); nur im Speicher, der nächste Start prüft neu. */
  const denied = new WeakMap<NativeEntry, AccountStop>()
  const settled = new WeakMap<NativeEntry, string>()
  function summarize(entry: NativeEntry) {
    const { providerId, accountId } = entry.conversation.snapshot
    const key = JSON.stringify([providerId, accountId])
    const number = accounts.get(key) ?? accounts.size + 1
    accounts.set(key, number)
    const row = summary(entry, number, { denied: denied.get(entry), settled: settled.get(entry) })
    if (unsaved?.(entry)) row.historyUnsaved = true
    const listed = sessionRegister?.reports.listed(entry.environment, row) ?? row
    // Der Verlauf bewahrt den Abbruch auch nach einer bestätigten Klärung im Register.
    if (listed.status === 'ended' && listed.unclear) {
      const { unclear: _resolved, ...resolved } = listed
      return { ...resolved, location: 'nowhere' as const }
    }
    return listed
  }
  const listeners = new Map<Listener, AbsolutePath>()
  const changes = createStateSource<[root: AbsolutePath]>()
  function onChanged(listener: (root: AbsolutePath) => void) {
    return changes.on(listener)
  }
  function list(root: AbsolutePath): Overview {
    const read = entries()
    if ('reason' in read) return { revision, sessions: [], unavailable: true, reason: read.reason }
    const own = read.value.filter((item) => item.environment === root)
    const notices = noticesOf?.(root) ?? []
    return {
      revision,
      ...(notices.length > 0 && { notices }),
      sessions: own
        .map((entry) => ({ ...summarize(entry), ...originIn(entry) }))
        .sort((a, b) => b.lastActivity - a.lastActivity)
    }
  }
  /** Die Umgebungen mit nativen Sessions, auch solche ohne Fenster (remote-control/08). */
  function roots(): AbsolutePath[] {
    const read = entries()
    return 'reason' in read ? [] : [...new Set(read.value.map(({ environment }) => environment))]
  }
  /** Die Chats einer Instanz, die gerade arbeiten, aus allen Umgebungen; `undefined`: Verlauf nicht lesbar. */
  function active(instance: string): SessionId[] | undefined {
    const read = entries()
    if ('reason' in read) return undefined
    const snapshots = read.value.map(({ conversation }) => conversation.snapshot)
    return snapshots
      .filter(({ phase, providerId }) => phase === 'active' && providerId === instance)
      .map(({ sessionId }) => sessionId)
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
  /** Der Ordner des Kontos ist anders angemeldet (D14): Das Limit der alten Anmeldung hält keine Session mehr an. */
  function loginChanged(instance: string) {
    const read = entries()
    if ('reason' in read) return
    for (const entry of read.value) {
      const { snapshot } = entry.conversation
      const limited = snapshot.providerId === instance && limitedRun(snapshot)
      if (!limited || settled.get(entry) === limited.runId) continue
      settled.set(entry, limited.runId)
      changed(entry.environment)
    }
  }
  function noteAccess(entry: NativeEntry, result: NativeReply<unknown>) {
    const before = denied.get(entry)
    if ('value' in result) denied.delete(entry)
    // Ein anderer Grund, etwa „belegt“, sagt nichts über den Zugang.
    else if (isAccountStop(result.reason)) denied.set(entry, result.reason)
    if (denied.get(entry) !== before) changed(entry.environment)
  }
  /** Hielt das Konto einen Start oder das Fortsetzen an, steht die Session auf „braucht dich“ mit dem Grund. */
  function tracked<T extends Attempts>(item: T): T {
    const { entry, start, resume } = item
    // In dieselbe Unterhaltung: Eine Kopie hielte ihre Getter auf dem Stand von jetzt an.
    return Object.assign(item, {
      async start(...args: Parameters<T['start']>) {
        const result = await start(...args)
        noteAccess(entry, result)
        return result
      },
      async resume(decision?: import('./session-service').SessionDecision) {
        const result = await resume(decision)
        noteAccess(entry, result)
        return result
      }
    })
  }
  /** Ändert die Angaben einer Session und sichert sie; misslingt das, gilt wieder, was vorher war. */
  function edit(
    root: AbsolutePath,
    id: SessionId,
    part: (entry: NativeEntry) => Partial<Pick<NativeEntry, 'title' | 'idea'>>
  ): NativeReply<true> {
    const read = entries()
    if ('reason' in read) return read
    const item = read.value.find((entry) => entry.environment === root && entry.conversation.snapshot.sessionId === id)
    if (!item) return { reason: 'missing' }
    const { title, idea } = item
    Object.assign(item, part(item))
    const result = save(item)
    if ('reason' in result) Object.assign(item, { title, idea })
    else changed(root)
    return result
  }
  const rename = (root: AbsolutePath, id: SessionId, title: string) => edit(root, id, () => ({ title: title.trim() }))
  /** Merkt sich den Draft-PR einer Idee (remote-control/22). */
  const linkPull = (root: AbsolutePath, id: SessionId, pull: IdeaPull) =>
    edit(root, id, ({ idea }) => (idea ? { idea: { ...idea, pull } } : {}))
  return { list, roots, active, follow, onChanged, changed, rename, linkPull, tracked, loginChanged }
}
