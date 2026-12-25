/**
 * Welche Sessions zu einer Umgebung gehören, der reine Teil (architecture/44): der
 * Abgleich des Ordners, die laufenden ohne Transkript, die Reihenfolge, die
 * Übersicht für die Startseite und was eine Kachel aus mehreren IDs zeigt.
 * Das Lesen aus Agent SDK, Transkripten und Abfrage steht in
 * `src/main/sessions/session-list.ts`, der Zwischenspeicher in `session-inventory.ts`.
 */
import type { AgentProviderId } from '../agent-provider'
import type { AbsolutePath, SessionId } from '../brands'
import { inEnvironment } from '../git/worktrees'
import type { PathPlatform } from '../path-containment'
import {
  sessionRank,
  sessionStatuses,
  type Origin,
  type SessionLocation,
  type SessionOverview,
  type SessionStatus,
  type Subagent
} from '../session'
import type { ListedDetails } from './listed-activity'
import { subagentStatus } from './subagent-status'

/**
 * Eine Session, wie das Agent SDK sie nennt. Die Form entspricht
 * `LocatedSession` aus `src/main/ports/claude-data.ts`.
 */
interface ListedSession {
  sessionId: SessionId
  providerId?: AgentProviderId | undefined
  cwd: AbsolutePath
  summary: string
  lastModified: number
  createdAt?: number | undefined
  archived?: boolean | undefined
}

/**
 * Ohne Nachricht hat eine Session noch kein Transkript, und das SDK kennt sie
 * nicht. Läuft sie im Hintergrund, kommt sie darum aus der Abfrage dazu.
 */
function unrecorded(all: readonly ListedSession[], background: readonly [SessionId, ListedDetails][]): ListedSession[] {
  const recorded = new Set(all.map((info) => info.sessionId))
  return background.flatMap(([sessionId, { cwd, runningSince: since, name }]) => {
    if (recorded.has(sessionId) || !cwd || since === undefined) return []
    return [{ sessionId, cwd, summary: name ?? '', createdAt: since, lastModified: since }]
  })
}

/**
 * Die Sessions im Ordner der Umgebung: die des SDK und die laufenden im
 * Hintergrund ohne Transkript (`background`, aus der Abfrage). Der Ordner
 * passt nach `cwdMatches` für `platform`, oder er liegt in einem der Worktrees
 * der Umgebung (`roots`, `inEnvironment`), wo diese auch liegen.
 */
export function sessionsInside(
  environmentPath: string,
  all: readonly ListedSession[],
  background: readonly [SessionId, ListedDetails][],
  platform: PathPlatform,
  roots: readonly string[] = []
): ListedSession[] {
  return [...all, ...unrecorded(all, background)].filter((info) =>
    inEnvironment(environmentPath, info.cwd, roots, platform)
  )
}

/** Eine der beiden Quellen genügt, auch wenn die andere widerspricht. */
export function isArchived(
  info: Pick<ListedSession, 'sessionId' | 'archived'>,
  desktop: { isArchived(sessionId: SessionId): boolean }
): boolean {
  return info.archived === true || desktop.isArchived(info.sessionId)
}

/** Die Übersicht aus dem Status jeder Session, die zählt (nicht archiviert). */
export function overviewFrom(statuses: readonly (SessionStatus | undefined)[]): SessionOverview {
  const present = new Set(statuses)
  const urgent = sessionStatuses
    .filter((status) => present.has(status))
    .sort((a, b) => sessionRank[a] - sessionRank[b])[0]
  // *beendet* hieße: Nichts läuft mehr. Das steht nicht fest, solange ein Status fehlt.
  const undetermined = urgent === 'ended' && present.has(undefined)
  return { count: statuses.length, status: undetermined ? undefined : urgent }
}

/**
 * Nach Startzeit, älteste zuerst; `sort` ordnet `sessions` selbst um. Das
 * Transkript kann erst mit der ersten Nachricht beginnen, lange nach dem
 * Start. War der Start schon einmal zu sehen (`firstStartOf`), zählt darum der
 * frühere Zeitpunkt. Auch frühere IDs (`idsOf`) zählen: So behält die Session
 * ihren Platz im Raster.
 */
export function sortByStart(
  sessions: ListedSession[],
  idsOf: (sessionId: SessionId) => SessionId[],
  createdAtOf: (sessionId: SessionId) => number | undefined,
  firstStartOf: (sessionId: SessionId) => number | undefined
): ListedSession[] {
  const startOf = (info: ListedSession): number => {
    const starts = idsOf(info.sessionId).flatMap((id) => [createdAtOf(id) ?? Infinity, firstStartOf(id) ?? Infinity])
    const known = Math.min(info.createdAt ?? Infinity, ...starts)
    return Number.isFinite(known) ? known : info.lastModified
  }
  return sessions.sort((a, b) => startOf(a) - startOf(b) || a.sessionId.localeCompare(b.sessionId))
}

/** Was ein Transkript für die Kachel sagt. Die Form entspricht `TranscriptSummary` aus `src/main/ports/claude-data.ts`. */
interface SummaryOfTranscript {
  model?: string | undefined
  origin?: Origin | undefined
  lastMessage?: string | undefined
  lastMessageAt?: number | undefined
  recentMessages?: string[] | undefined
  continuedIn?: string | undefined
  lastTurnInterrupted?: true | undefined
}

/**
 * Was eine Kachel aus den Transkripten zeigt: `own` unter der heutigen ID,
 * `earlier` unter den früheren. Direkt nach `/bg` steht unter der neuen ID
 * noch keine Nachricht. Dann gilt, was unter der früheren steht.
 */
export function summaryAcrossIds(
  own: SummaryOfTranscript,
  earlier: readonly SummaryOfTranscript[]
): Omit<SummaryOfTranscript, 'continuedIn'> {
  const { continuedIn: _own, ...summary } = own
  // Die Herkunft gilt über alle IDs, auch wenn die neue schon Nachrichten hat.
  const origin = summary.origin ?? earlier.find((found) => found.origin)?.origin
  const before = summary.lastMessage ? undefined : earlier.find((found) => found.lastMessage)
  if (!before) return origin ? { ...summary, origin } : summary
  const { model, lastMessage, recentMessages } = before
  return { ...summary, model: summary.model ?? model, origin, lastMessage, recentMessages }
}

/**
 * Die Subagents mit Status, die laufenden zuerst: Die Kachel hat nur für
 * wenige Zeilen Platz. Die Form von `found` entspricht `FoundSubagent` aus
 * `src/main/ports/claude-data.ts`.
 */
export function subagentsWithStatus(
  found: readonly {
    id: string
    meta: { name: string; ended: boolean }
    ending?: { at: number; ended: boolean } | undefined
  }[],
  location: SessionLocation | undefined
): Subagent[] {
  const parentRuns = location !== undefined && location !== 'nowhere'
  const subagents = found.map(({ id, meta, ending }) => ({
    id,
    name: meta.name,
    status: subagentStatus(meta, ending, parentRuns)
  }))
  return subagents.sort((a, b) => Number(b.status === 'running') - Number(a.status === 'running'))
}
