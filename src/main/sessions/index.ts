/** Die Sessions-Daten für alle Fenster: abfragen und live melden. */
import { channels } from '../../shared/channels'
import type { HistoryEntry, Session, SessionOverviews } from '../../shared/session'
import { isInside } from '../folders'
import { recentEnvironments } from '../open-environment'
import { platform } from '../platform'
import { isStopping } from '../stop'
import { isAttached } from '../terminals'
import { environmentWindowContents, startWindowContents } from '../windows'
import { watchActivity, type ActivityWatch, type ListedNow, type Whereabouts } from './activity'
import { watchDesktopArchive, type DesktopArchive } from './desktop-archive'
import { listAllSessions, overviewOf, sessionsOf, type LocatedSession } from './session-list'
import { watchTranscripts, type TranscriptIndex } from './transcripts'

/** Änderungen in diesem Zeitraum ergeben nur eine Meldung. */
const PUSH_DELAY_MS = 250

let transcripts: Promise<TranscriptIndex> | undefined
let desktopArchive: Promise<DesktopArchive> | undefined
let activity: ActivityWatch | undefined
let pushTimer: NodeJS.Timeout | undefined
/** Der laufende Lauf von `push`. */
let pushing: Promise<void> | undefined
let changedAgain = false

// Beobachtet und abgefragt wird erst, wenn ein Fenster nach Sessions fragt.
function watchedTranscripts(): Promise<TranscriptIndex> {
  transcripts ??= watchTranscripts(platform.claudeDir(), schedulePush)
  return transcripts
}

function watchedDesktopArchive(): Promise<DesktopArchive> {
  desktopArchive ??= watchDesktopArchive(platform.desktopSessionsDirs(), schedulePush)
  return desktopArchive
}

function hasOpenWindow(): boolean {
  return !!startWindowContents() || environmentWindowContents().length > 0
}

// Ohne offenes Fenster ruht die Abfrage.
function watchedActivity(): ActivityWatch {
  activity ??= watchActivity(platform, hasOpenWindow, schedulePush, isAttached, isStopping)
  return activity
}

export function listedNow(sessionId: string): Promise<ListedNow | undefined> {
  return watchedActivity().listedNow(sessionId)
}

export function listedAfresh(sessionId: string): Promise<ListedNow | undefined> {
  return watchedActivity().listedAfresh(sessionId)
}

export function whereabouts(sessionId: string): Promise<Whereabouts> {
  return watchedActivity().whereabouts(sessionId)
}

/** Der Arbeitsordner, wenn die Session ein Transkript hat und zur Umgebung gehört. */
export async function cwdInEnvironment(
  environmentPath: string,
  sessionId: string
): Promise<string | undefined> {
  const info = (await listAllSessions()).find((listed) => listed.sessionId === sessionId)
  return info && isInside(environmentPath, info.cwd) ? info.cwd : undefined
}

/** Die ID, unter der die Session laut ihrem Transkript weiterläuft. */
export async function continuationOf(sessionId: string): Promise<string | undefined> {
  return (await (await watchedTranscripts()).summaryOf(sessionId)).continuedIn
}

export function sessionIdOfAttachId(attachId: string): Promise<string | undefined> {
  return watchedActivity().sessionIdOf(attachId)
}

export function forgetLocation(sessionId: string): void {
  watchedActivity().forgetLocation(sessionId)
}

export async function sessionHistory(sessionId: string): Promise<HistoryEntry[]> {
  return (await watchedTranscripts()).historyOf(sessionId)
}

export async function environmentSessions(environmentPath: string): Promise<Session[]> {
  const liveActivity = watchedActivity()
  const watched = await watchedTranscripts()
  const desktop = await watchedDesktopArchive()
  return sessionsOf(environmentPath, await listAllSessions(), watched, desktop, liveActivity)
}

/** Die Sessions aller offenen Umgebungs-Fenster. */
export async function openWindowSessions(): Promise<Session[]> {
  const lists = environmentWindowContents().map(({ environment }) =>
    environmentSessions(environment.path)
  )
  return (await Promise.all(lists)).flat()
}

async function overviewsOf(
  all: LocatedSession[],
  watched: TranscriptIndex,
  desktop: DesktopArchive
): Promise<SessionOverviews> {
  const liveActivity = watchedActivity()
  return Object.fromEntries(
    await Promise.all(
      recentEnvironments().map(async ({ path }) => {
        const overview = await overviewOf(path, all, watched, desktop, liveActivity)
        return [path, overview] as const
      })
    )
  )
}

export async function sessionOverviews(): Promise<SessionOverviews> {
  // Neue Sessions ändern die Zahl auf der Startseite.
  const watched = await watchedTranscripts()
  const desktop = await watchedDesktopArchive()
  return overviewsOf(await listAllSessions(), watched, desktop)
}

// Kein Aufschieben bei neuen Änderungen: Eine Session, die ununterbrochen
// schreibt, käme sonst nie in der Oberfläche an.
export function schedulePush(): void {
  if (pushing) changedAgain = true
  else pushTimer ??= setTimeout(startPush, PUSH_DELAY_MS)
}

/**
 * Liest sofort neu, meldet jedem Fenster den Stand und wartet darauf. Scheitert
 * das Lesen, steht das nur im Protokoll.
 */
export async function pushNow(): Promise<void> {
  // Ein laufender Lauf kann vom Stand davor sein.
  while (pushing) await pushing
  await startPush()
}

function startPush(): Promise<void> {
  clearTimeout(pushTimer)
  pushTimer = undefined
  pushing = push().finally(() => {
    pushing = undefined
    if (changedAgain) {
      changedAgain = false
      schedulePush()
    }
  })
  return pushing
}

/** Schickt jedem Fenster seinen neuen Stand. Nie zwei Läufe zugleich. */
async function push(): Promise<void> {
  try {
    const targets = environmentWindowContents()
    if (!hasOpenWindow()) return
    const watched = await watchedTranscripts()
    const desktop = await watchedDesktopArchive()
    const all = await listAllSessions()
    for (const { environment, contents } of targets) {
      const live = watchedActivity()
      const sessions = await sessionsOf(environment.path, all, watched, desktop, live)
      // Das Fenster kann inzwischen zu sein.
      if (!contents.isDestroyed()) contents.send(channels.sessionsChanged, sessions)
    }
    const start = startWindowContents()
    if (start && !start.isDestroyed()) {
      const overviews = await overviewsOf(all, watched, desktop)
      if (!start.isDestroyed()) start.send(channels.sessionOverviewsChanged, overviews)
    }
  } catch (error) {
    // Die Fenster behalten die alte Liste, bis die nächste Änderung kommt.
    console.error('Sessions neu lesen:', error)
  }
}
