/** Die Sessions-Daten für alle Fenster: abfragen und live melden. */
import { sessions as contract } from '../../shared/contract/sessions'
import { publish } from '../ipc/publish'
import type { HistoryEntry, Session, SessionOverviews } from '../../shared/session'
import { cwdMatches } from '../../shared/path-containment'
import { pathPlatform } from '../adapters/platform'
import { recentEnvironments } from '../open-environment'
import { timeOperation } from '../../shared/timing'
import { isStopping } from '../stop'
import { isAttached } from '../terminals'
import { environmentWindowContents, startWindowContents } from '../windows'
import type {
  ClaudeData,
  DesktopArchive,
  LocatedSession,
  TranscriptChange,
  TranscriptIndex
} from '../ports/claude-data'
import type { ClaudeCli } from '../ports/claude-cli'
import type { HostPlatform } from '../ports/host-platform'
import { watchActivity, type ActivityWatch, type ListedNow, type Whereabouts } from './activity'
import {
  cacheSessionList,
  isSessionInside,
  overviewOf,
  sessionsOf,
  type StartedFromSource
} from './session-list'
import { createStartedFromScanner, createStartedFromStore } from './started-from'
import { logError } from '../logger'
import { app, BrowserWindow } from 'electron'
import { join } from 'node:path'
import { showAttention } from '../attention-window'

/** Änderungen in diesem Zeitraum ergeben nur eine Meldung. */
const PUSH_DELAY_MS = 250

/** Was die Sessions-Daten von außen brauchen. Kommt aus dem Zusammenbau (app/compose.ts). */
interface SessionSources {
  platform: Pick<HostPlatform, 'id'>
  cli: Pick<ClaudeCli, 'listAgents'>
  data: ClaudeData
}

let sources: SessionSources | undefined
/** So lange gilt eine Abfrage des SDK. Das vollständige Inventar ist unter Windows vergleichsweise teuer. */
let sessionListReuseMs = 0
let sessionList = cacheSessionList(0, () => Promise.reject(new Error('initSessions fehlt.')))

/** Vor jeder anderen Funktion dieses Moduls, einmal beim Start. */
export function initSessions(given: SessionSources): void {
  sources = given
  sessionListReuseMs = given.platform.id === 'win32' ? 2_500 : 0
  sessionList = cacheSessionList(sessionListReuseMs, () => given.data.listSessions())
}

function ready(): SessionSources {
  if (!sources) throw new Error('initSessions fehlt.')
  return sources
}

let startedFromSource: StartedFromSource | undefined

/** Merkt sich in `userData/started-from.json`, welche Session welche gestartet hat. */
function startedFrom(): StartedFromSource {
  if (!startedFromSource) {
    const store = createStartedFromStore(join(app.getPath('userData'), 'started-from.json'))
    const scanner = createStartedFromScanner(store, schedulePush, (error) =>
      logError('Sessions gestartet aus', error)
    )
    startedFromSource = { pairs: () => store.pairs(), scan: scanner.request }
  }
  return startedFromSource
}

let transcripts: Promise<TranscriptIndex> | undefined
let desktopArchive: Promise<DesktopArchive> | undefined
let activity: ActivityWatch | undefined
let pushTimer: NodeJS.Timeout | undefined
/** Der laufende Lauf von `push`. */
let pushing: Promise<void> | undefined
let changedAgain = false
let metadataTimer: NodeJS.Timeout | undefined
let lastAppendAt = -Infinity

// Beobachtet und abgefragt wird erst, wenn ein Fenster nach Sessions fragt.
function watchedTranscripts(): Promise<TranscriptIndex> {
  transcripts ??= ready().data.watchTranscripts(transcriptChanged)
  return transcripts
}

function watchedDesktopArchive(): Promise<DesktopArchive> {
  desktopArchive ??= ready().data.watchDesktopArchive(invalidateSessionMetadata)
  return desktopArchive
}

function transcriptChanged(change?: TranscriptChange): void {
  if (!change || change === 'metadata') return invalidateSessionMetadata()
  if (change === 'append' && sessionListReuseMs > 0) {
    lastAppendAt = performance.now()
    // Nach dem letzten Schreiben auch den Titel aus dem SDK nachziehen.
    // Weitere Zeilen schieben den Termin nicht nach hinten.
    metadataTimer ??= setTimeout(() => {
      metadataTimer = undefined
      if (!sessionList.beganSince(lastAppendAt)) invalidateSessionMetadata()
    }, sessionListReuseMs)
  }
  schedulePush()
}

function hasOpenWindow(): boolean {
  return !!startWindowContents() || environmentWindowContents().length > 0
}

// Ohne offenes Fenster ruht die Abfrage.
function watchedActivity(): ActivityWatch {
  const { cli, data } = ready()
  activity ??= watchActivity(
    { cli, data },
    hasOpenWindow,
    schedulePush,
    isAttached,
    isStopping
  )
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
  const info = (await sessionList.fresh()).find((listed) => listed.sessionId === sessionId)
  return info && cwdMatches(environmentPath, info.cwd, pathPlatform) ? info.cwd : undefined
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

export async function environmentSessions(
  environmentPath: string,
  { fresh = false }: { fresh?: boolean } = {}
): Promise<Session[]> {
  const liveActivity = watchedActivity()
  const watched = await watchedTranscripts()
  const desktop = await watchedDesktopArchive()
  const all = await (fresh ? sessionList.fresh() : sessionList.read())
  return sessionsOf(environmentPath, all, watched, desktop, liveActivity, startedFrom())
}

/**
 * Gehört die Session zur Umgebung? Erst aus der zwischengespeicherten Liste,
 * sonst frisch: Eine eben gestartete steht oft noch nicht darin.
 */
export async function sessionInEnvironment(environmentPath: string, sessionId: string): Promise<boolean> {
  const liveActivity = watchedActivity()
  return isSessionInside(environmentPath, sessionId, await sessionList.read(), liveActivity) ||
    isSessionInside(environmentPath, sessionId, await sessionList.fresh(), liveActivity)
}

/** Die Sessions aller offenen Umgebungs-Fenster. */
export async function openWindowSessions(): Promise<Session[]> {
  const windows = environmentWindowContents()
  if (!windows.length) return []
  const liveActivity = watchedActivity()
  const watched = await watchedTranscripts()
  const desktop = await watchedDesktopArchive()
  const all = await sessionList.fresh()
  const lists = windows.map(({ environment }) =>
    sessionsOf(environment.path, all, watched, desktop, liveActivity, startedFrom())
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
  return overviewsOf(await sessionList.read(), watched, desktop)
}

// Kein Aufschieben bei neuen Änderungen: Eine Session, die ununterbrochen
// schreibt, käme sonst nie in der Oberfläche an.
export function schedulePush(): void {
  if (pushing) changedAgain = true
  else pushTimer ??= setTimeout(startPush, PUSH_DELAY_MS)
}

/** Änderungen am Inventar, nicht bloß an Status oder Terminal. */
export function invalidateSessionMetadata(): void {
  sessionList.invalidate()
  schedulePush()
}

/**
 * Liest sofort neu, meldet jedem Fenster den Stand und wartet darauf. Scheitert
 * das Lesen, steht das nur im Protokoll.
 */
export async function pushNow(): Promise<void> {
  // Ein laufender Lauf kann vom Stand davor sein.
  while (pushing) await pushing
  sessionList.invalidate()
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
    const all = await sessionList.read()
    for (const { environment, contents } of targets) {
      const live = watchedActivity()
      const sessions = await timeOperation('sessions.project', () =>
        sessionsOf(environment.path, all, watched, desktop, live, startedFrom())
      )
      // Das Fenster kann inzwischen zu sein.
      if (contents.isDestroyed()) continue
      publish(contents, contract.changed, sessions)
      const window = BrowserWindow.fromWebContents(contents)
      if (window) showAttention(ready().platform.id, window, environment.name, sessions)
    }
    const start = startWindowContents()
    if (start && !start.isDestroyed()) {
      const overviews = await overviewsOf(all, watched, desktop)
      if (!start.isDestroyed()) publish(start, contract.overviewsChanged, overviews)
    }
  } catch (error) {
    // Die Fenster behalten die alte Liste, bis die nächste Änderung kommt.
    logError('Sessions neu lesen', error)
  }
}
