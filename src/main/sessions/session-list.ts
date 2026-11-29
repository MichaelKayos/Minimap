/**
 * Welche Sessions zu einer Umgebung gehören. Titel, Arbeitsordner und Zeiten
 * kommen aus dem Agent SDK, ohne Transkript aus `claude agents --json`. Model
 * und letzte Nachricht kommen aus den Transkripten.
 * Führt `/bg` eine Session unter neuer ID weiter, zählt nur noch diese.
 * Archiviert ist, was das SDK oder die Desktop-App so nennt.
 */
import { listSessions, type SDKSessionInfo } from '@anthropic-ai/claude-agent-sdk'
import { sessionStatuses, type Session, type SessionOverview } from '../../shared/session'
import { isInside } from '../folders'
import type { ActivityWatch } from './activity'
import { continuationsAmong } from './continuations'
import type { DesktopArchive } from './desktop-archive'
import type { SessionSummary, TranscriptIndex } from './transcripts'

export type LocatedSession = SDKSessionInfo & { cwd: string }

/** Die Sessions aller Projekte, für die ein Arbeitsordner bekannt ist. */
export async function listAllSessions(): Promise<LocatedSession[]> {
  const all = await listSessions()
  return all.filter((info): info is LocatedSession => !!info.cwd)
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
  await Promise.all(
    [...new Set([...shown, ...neighbours])].map(async (sessionId) => {
      const next = (await transcripts.summaryOf(sessionId)).continuedIn
      if (next) continuedIn.set(sessionId, next)
    })
  )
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
): Promise<Omit<SessionSummary, 'continuedIn'>> {
  const [own, ...earlier] = await Promise.all(ids.map((id) => transcripts.summaryOf(id)))
  const { continuedIn: _own, ...summary } = own!
  const before = summary.lastMessage ? undefined : earlier.find((found) => found.lastMessage)
  if (!before) return summary
  const { model, lastMessage, recentMessages } = before
  return { ...summary, model: summary.model ?? model, lastMessage, recentMessages }
}

/** Nach Startzeit, älteste zuerst. Das Raster sortiert danach noch nach Status. */
export async function sessionsOf(
  environmentPath: string,
  all: LocatedSession[],
  transcripts: TranscriptIndex,
  desktop: DesktopArchive,
  activity: ActivityWatch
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
  return Promise.all(
    current.sessions
      .sort((a, b) => startOf(a) - startOf(b) || a.sessionId.localeCompare(b.sessionId))
      .map(async (info) => {
        const summary = await summaryAcrossIds(idsOf(info.sessionId), transcripts)
        return {
          id: info.sessionId,
          cwd: info.cwd,
          lastActivity: info.lastModified,
          title: info.summary || undefined,
          archived: isArchived(info, desktop),
          replaces: current.predecessors.get(info.sessionId),
          ...summary,
          // Erst nach dem Warten: So ist es der neueste Stand.
          ...activity.activityOf(info.sessionId)
        }
      })
  )
}
