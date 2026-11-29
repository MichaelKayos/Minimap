/**
 * Welche Sessions zu einer Umgebung gehören. Titel, Arbeitsordner und Zeiten
 * kommen aus dem Agent SDK, ohne Transkript aus `claude agents --json`. Model
 * und letzte Nachricht kommen aus den Transkripten.
 * Archiviert ist, was das SDK oder die Desktop-App so nennt.
 */
import { isAbsolute, relative, sep } from 'node:path'
import { listSessions, type SDKSessionInfo } from '@anthropic-ai/claude-agent-sdk'
import { sessionStatuses, type Session, type SessionOverview } from '../../shared/session'
import type { ActivityWatch } from './activity'
import type { DesktopArchive } from './desktop-archive'
import type { TranscriptIndex } from './transcripts'

export type LocatedSession = SDKSessionInfo & { cwd: string }

/** Liegt der Ordner in der Umgebung, auch in einem Unterordner? */
function isInside(environmentPath: string, folder: string): boolean {
  // Das SDK liefert Pfade in NFC, die Festplatte nicht unbedingt.
  const path = relative(environmentPath.normalize('NFC'), folder.normalize('NFC'))
  return path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path)
}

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

/** Eine der beiden Quellen genügt, auch wenn die andere widerspricht. */
function isArchived(info: LocatedSession, desktop: DesktopArchive): boolean {
  return info.archived === true || desktop.isArchived(info.sessionId)
}

/** Archivierte Sessions zählen nicht, auch nicht für die Farbe. */
export function overviewOf(
  environmentPath: string,
  all: LocatedSession[],
  desktop: DesktopArchive,
  activity: ActivityWatch
): SessionOverview {
  const inside = sessionsInside(environmentPath, all, activity).filter(
    (info) => !isArchived(info, desktop)
  )
  const present = new Set(inside.map((info) => activity.activityOf(info.sessionId).status))
  const urgent = sessionStatuses.find((status) => present.has(status))
  // *beendet* hieße: Nichts läuft mehr. Das steht nicht fest, solange ein Status fehlt.
  const undetermined = urgent === 'ended' && present.has(undefined)
  return { count: inside.length, status: undetermined ? undefined : urgent }
}

/** Nach Startzeit, älteste zuerst. Das Raster sortiert danach noch nach Status. */
export function sessionsOf(
  environmentPath: string,
  all: LocatedSession[],
  transcripts: TranscriptIndex,
  desktop: DesktopArchive,
  activity: ActivityWatch
): Promise<Session[]> {
  // Das Transkript kann erst mit der ersten Nachricht beginnen, lange nach dem
  // Start. War der Start schon einmal zu sehen, zählt darum der frühere Zeitpunkt.
  const startOf = (info: LocatedSession): number =>
    Math.min(
      info.createdAt ?? info.lastModified,
      activity.firstStartOf(info.sessionId) ?? Infinity
    )
  return Promise.all(
    sessionsInside(environmentPath, all, activity)
      .sort((a, b) => startOf(a) - startOf(b) || a.sessionId.localeCompare(b.sessionId))
      .map(async (info) => {
        const summary = await transcripts.summaryOf(info.sessionId)
        return {
          id: info.sessionId,
          cwd: info.cwd,
          lastActivity: info.lastModified,
          title: info.summary || undefined,
          archived: isArchived(info, desktop),
          ...summary,
          // Erst nach dem Warten: So ist es der neueste Stand.
          ...activity.activityOf(info.sessionId)
        }
      })
  )
}
