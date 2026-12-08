/**
 * Welche Sessions zu einer Umgebung gehören. Titel, Arbeitsordner und Zeiten
 * kommen aus dem Agent SDK, ohne Transkript aus `claude agents --json`. Model,
 * letzte Nachricht und die aktuelle Änderungszeit kommen aus den Transkripten.
 * Führen `/bg` oder `/clear` eine Session unter neuer ID weiter, zählt nur noch diese.
 * Archiviert ist, was das SDK oder die Desktop-App so nennt.
 */
import {
  sessionStatuses,
  type Session,
  type SessionLocation,
  type SessionOverview,
  type Subagent
} from '../../shared/session'
import { isInside } from '../folders'
import type {
  DesktopArchive,
  FoundSubagent,
  LocatedSession,
  TranscriptIndex,
  TranscriptSummary
} from '../ports/claude-data'
import type { ActivityWatch } from './activity'
import { continuationsAmong } from './continuations'
import { subagentStatus } from './subagent-status'
import type { StartCandidate, StartedFromPairs } from './started-from'
import { withStartedFrom } from './started-from'

export type { LocatedSession } from '../ports/claude-data'

/** Teilt SDK-Abfragen und bewahrt den letzten Stand kurz für die Oberfläche auf. */
export function cacheSessionList(reuseMs: number, load: () => Promise<LocatedSession[]>) {
  let version = 0
  let cached: { version: number; startedAt: number; expiresAt: number; sessions: LocatedSession[] } | undefined
  let pending: { version: number; startedAt: number; result: Promise<LocatedSession[]> } | undefined

  function read(): Promise<LocatedSession[]> {
    if (pending) {
      // Nach einer Änderung darf ein früherer Lauf den Stand nicht festschreiben.
      if (pending.version !== version) return pending.result.then(read, read)
      return pending.result
    }

    const startedAt = performance.now()
    if (cached?.version === version && startedAt < cached.expiresAt) {
      return Promise.resolve(cached.sessions)
    }

    const readVersion = version
    const result = load().then((sessions) => {
      if (readVersion === version) {
        cached = { version: readVersion, startedAt, expiresAt: performance.now() + reuseMs, sessions }
      }
      return sessions
    }).finally(() => (pending = undefined))
    pending = { version: readVersion, startedAt, result }
    return result
  }

  function invalidate(): void {
    version++
  }

  return {
    read,
    invalidate,
    /** Für Entscheidungen, die einen gerade erst gelesenen Stand brauchen. */
    fresh(): Promise<LocatedSession[]> {
      invalidate()
      return read()
    },
    beganSince(when: number): boolean {
      return (pending?.version === version && pending.startedAt >= when) ||
        (cached?.version === version && cached.startedAt >= when)
    }
  }
}

/**
 * Ohne Nachricht hat eine Session noch kein Transkript, und das SDK kennt sie
 * nicht. Läuft sie im Hintergrund, kommt sie darum aus der Abfrage dazu.
 */
function unrecorded(all: LocatedSession[], activity: ActivityWatch): LocatedSession[] {
  const recorded = new Set(all.map((info) => info.sessionId))
  return activity.inBackground().flatMap(([sessionId, { cwd, runningSince: since, name }]) => {
    if (recorded.has(sessionId) || !cwd || since === undefined) return []
    return [{ sessionId, cwd, summary: name ?? '', createdAt: since, lastModified: since }]
  })
}

function sessionsInside(
  environmentPath: string,
  all: LocatedSession[],
  activity: ActivityWatch
): LocatedSession[] {
  return [...all, ...unrecorded(all, activity)].filter((info) =>
    isInside(environmentPath, info.cwd)
  )
}

/** Steht die Session (mit Transkript oder nur laufend) im Ordner der Umgebung? */
export function isSessionInside(
  environmentPath: string,
  sessionId: string,
  all: LocatedSession[],
  activity: ActivityWatch
): boolean {
  return sessionsInside(environmentPath, all, activity).some((info) => info.sessionId === sessionId)
}

interface CurrentSessions {
  sessions: LocatedSession[]
  predecessors: Map<string, string[]>
}

/** Die Sessions der Umgebung ohne die IDs, unter denen sie früher liefen. */
async function currentSessions(
  environmentPath: string,
  all: LocatedSession[],
  transcripts: TranscriptIndex,
  activity: ActivityWatch
): Promise<CurrentSessions> {
  const inside = sessionsInside(environmentPath, all, activity)
  const shown = inside.map((info) => info.sessionId)
  const neighbours = transcripts.neighboursOf(shown)
  const continuedIn = new Map<string, string>()
  /** Nach der ID vor `/clear` die danach. Das sagt erst das neue Transkript. */
  const cleared = new Map<string, string>()
  await Promise.all(
    [...new Set([...shown, ...neighbours])].map(async (sessionId) => {
      const [{ continuedIn: next }, before] = await Promise.all([
        transcripts.summaryOf(sessionId),
        transcripts.clearedFrom(sessionId)
      ])
      if (next) continuedIn.set(sessionId, next)
      // Nennen zwei dieselbe frühere ID, gilt fest die kleinere, nicht die schnellere.
      const known = before && cleared.get(before)
      if (before && (!known || sessionId < known)) cleared.set(before, sessionId)
    })
  )
  // Was das alte Transkript selbst sagt, gilt vor dem Vermerk im neuen.
  for (const [before, after] of cleared) if (!continuedIn.has(before)) continuedIn.set(before, after)
  const { replaced, predecessors } = continuationsAmong(
    shown,
    neighbours,
    continuedIn,
    (sessionId) => activity.activityOf(sessionId).location
  )
  return { sessions: inside.filter((info) => !replaced.has(info.sessionId)), predecessors }
}

/** Eine der beiden Quellen genügt, auch wenn die andere widerspricht. */
function isArchived(info: LocatedSession, desktop: DesktopArchive): boolean {
  return info.archived === true || desktop.isArchived(info.sessionId)
}

/** Archivierte Sessions zählen nicht, auch nicht für die Farbe. */
export async function overviewOf(
  environmentPath: string,
  all: LocatedSession[],
  transcripts: TranscriptIndex,
  desktop: DesktopArchive,
  activity: ActivityWatch
): Promise<SessionOverview> {
  const { sessions } = await currentSessions(environmentPath, all, transcripts, activity)
  const inside = sessions.filter((info) => !isArchived(info, desktop))
  const present = new Set(inside.map((info) => activity.activityOf(info.sessionId).status))
  const urgent = sessionStatuses.find((status) => present.has(status))
  // *beendet* hieße: Nichts läuft mehr. Das steht nicht fest, solange ein Status fehlt.
  const undetermined = urgent === 'ended' && present.has(undefined)
  return { count: inside.length, status: undetermined ? undefined : urgent }
}

/**
 * Was eine Kachel aus den Transkripten zeigt. Direkt nach `/bg` steht unter der
 * neuen ID noch keine Nachricht. Dann gilt, was unter der früheren steht.
 */
async function summaryAcrossIds(
  ids: string[],
  transcripts: TranscriptIndex
): Promise<Omit<TranscriptSummary, 'continuedIn'>> {
  const [own, ...earlier] = await Promise.all(ids.map((id) => transcripts.summaryOf(id)))
  const { continuedIn: _own, ...summary } = own!
  // Die Herkunft gilt über alle IDs, auch wenn die neue schon Nachrichten hat.
  const origin = summary.origin ?? earlier.find((found) => found.origin)?.origin
  const before = summary.lastMessage ? undefined : earlier.find((found) => found.lastMessage)
  if (!before) return origin ? { ...summary, origin } : summary
  const { model, lastMessage, recentMessages } = before
  return { ...summary, model: summary.model ?? model, origin, lastMessage, recentMessages }
}

/** Die laufenden zuerst: Die Kachel hat nur für wenige Zeilen Platz. */
function subagentsWithStatus(
  found: FoundSubagent[],
  location: SessionLocation | undefined
): Subagent[] {
  const parentRuns = location !== undefined && location !== 'nowhere'
  const subagents = found.map(({ id, meta, ending }) => ({
    id,
    name: meta.name,
    status: subagentStatus(meta, ending, parentRuns)
  }))
  return subagents.sort(
    (a, b) => Number(b.status === 'running') - Number(a.status === 'running')
  )
}

/** Wie `sessionsOf` Starts mit `claude --bg` erfährt. */
export interface StartedFromSource {
  /** Die bisher gefundenen Paare, sofort. */
  pairs(): StartedFromPairs
  /** Stößt im Hintergrund die Suche in den Transkripten an. */
  scan(candidates: StartCandidate[], transcripts: TranscriptIndex): void
}

/** Nach Startzeit, älteste zuerst. Das Raster sortiert danach noch nach Status. */
export async function sessionsOf(
  environmentPath: string,
  all: LocatedSession[],
  transcripts: TranscriptIndex,
  desktop: DesktopArchive,
  activity: ActivityWatch,
  startedFrom?: StartedFromSource
): Promise<Session[]> {
  const current = await currentSessions(environmentPath, all, transcripts, activity)
  const idsOf = (sessionId: string): string[] => [
    sessionId,
    ...(current.predecessors.get(sessionId) ?? [])
  ]
  const byId = new Map(all.map((info) => [info.sessionId, info]))
  // Das Transkript kann erst mit der ersten Nachricht beginnen, lange nach dem
  // Start. War der Start schon einmal zu sehen, zählt darum der frühere Zeitpunkt.
  // Auch frühere IDs zählen: So behält die Session ihren Platz im Raster.
  const startOf = (info: LocatedSession): number => {
    const starts = idsOf(info.sessionId).flatMap((id) => [
      byId.get(id)?.createdAt ?? Infinity,
      activity.firstStartOf(id) ?? Infinity
    ])
    const known = Math.min(info.createdAt ?? Infinity, ...starts)
    return Number.isFinite(known) ? known : info.lastModified
  }
  const sorted = current.sessions.sort(
    (a, b) => startOf(a) - startOf(b) || a.sessionId.localeCompare(b.sessionId)
  )
  const sessions = await Promise.all(
    sorted.map(async (info) => {
      const ids = idsOf(info.sessionId)
      const summary = await summaryAcrossIds(ids, transcripts)
      const found = await transcripts.subagentsOf(ids)
      // Erst nach dem Warten: So ist es der neueste Stand.
      const live = activity.activityOf(info.sessionId)
      return {
        id: info.sessionId,
        cwd: info.cwd,
        lastActivity: Math.max(info.lastModified, transcripts.modifiedAt(info.sessionId) ?? 0),
        title: info.summary || undefined,
        archived: isArchived(info, desktop),
        replaces: current.predecessors.get(info.sessionId),
        ...summary,
        subagents: found && subagentsWithStatus(found, live.location),
        ...live
      }
    })
  )
  if (!startedFrom) return sessions
  // Die Suche läuft im Hintergrund: Die erste Liste wartet nicht auf große Transkripte.
  startedFrom.scan(
    sorted.map((info) => ({
      id: info.sessionId,
      ids: idsOf(info.sessionId).map((id) => ({ id, createdAt: byId.get(id)?.createdAt }))
    })),
    transcripts
  )
  return withStartedFrom(sessions, startedFrom.pairs())
}
