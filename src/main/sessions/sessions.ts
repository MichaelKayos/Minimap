/** Die Sessions-Daten für alle Fenster: abfragen und live melden. */
import { sessions as contract } from '../../shared/contract/sessions'
import { publish } from '../page/publish'
import type { HistoryEntry, Session, SessionList, SessionOverviews } from '../../shared/session'
import { inEnvironment } from '../../shared/git/worktrees'
import { pathPlatform } from '../adapters/platform'
import { timeOperation } from '../../shared/util/timing'
import type {
  ClaudeData,
  DesktopArchive,
  LocatedSession,
  TranscriptChange,
  TranscriptIndex
} from '../ports/claude-data'
import type { ClaudeCli } from '../ports/claude-cli'
import type { Disposable } from '../ports/disposable'
import type { HostPlatform } from '../ports/host-platform'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import { watchActivity, type ActivityWatch, type Whereabouts } from './activity'
import {
  cacheSessionList,
  inRemoved,
  isSessionInside,
  overviewOf,
  sessionsOf,
  type EnvironmentFolders,
  type StartedFromSource
} from './session-list'
import { createStartedFromScanner, createStartedFromStore } from './started-from'
import type { AppData } from '../ports/app-data'
import type { WindowRegistry } from '../ports/window-registry'
import type { Logger } from '../ports/logger'

/** Änderungen in diesem Zeitraum ergeben nur eine Meldung. */
const PUSH_DELAY_MS = 250

/** Was die Sessions-Daten von außen brauchen. Kommt aus dem Zusammenbau (app/compose.ts). */
interface SessionSources {
  platform: Pick<HostPlatform, 'id'>
  cli: Pick<ClaudeCli, 'listAgents'>
  data: ClaudeData
  appData: AppData
  registry: Pick<WindowRegistry, 'startPage' | 'environmentPages' | 'showAttention' | 'focusedPage'>
  /** Ein Fenster der App bekommt den Fokus. Die Abfrage des Status läuft dann sofort (sessions/47). */
  onFocus(listener: () => void): Disposable
  /** Hat die App ein Terminal der Session offen? (`terminals.ts`) */
  isAttached(sessionId: string): boolean
  /**
   * Ein Terminal geht auf oder zu (`onAttachmentsChanged` in `terminals.ts`); hat
   * sich sein `attach` von selbst beendet, kommt die ID mit. Der Abbau meldet ab.
   */
  onAttachmentsChanged(listener: (exitedId?: string) => void): Disposable
  /** Hält die App die Session gerade an? (`stop.ts`) */
  isStopping(sessionId: string): boolean
  /** Die Umgebungen der Startseite (`open-environment.ts`). */
  recentEnvironments(): readonly { path: string }[]
  /**
   * Die Ordner der Worktrees einer Umgebung, sofort aus dem letzten Stand
   * (`createWorktrees` in `src/main/git/`); leer ohne Git und solange kein
   * Fenster der Umgebung sie beobachtet. Ändern sie sich, ruft der Zusammenbau `schedulePush`.
   */
  worktreeRootsOf(environmentPath: string): readonly string[]
  /**
   * Die entfernten Worktrees einer Umgebung (worktree-management/11): Ihre
   * Sessions gehören weiter dazu, nur lesbar, als „Worktree entfernt“.
   */
  removedWorktreesOf?(environmentPath: string): readonly string[]
  /** Die Arbeitsordner der gemeldeten Sessions einer Umgebung sind andere. */
  sessionCwdsChanged?(environmentPath: string): void
  log: Pick<Logger, 'error'>
}

/** Dieselben Einträge in derselben Reihenfolge. */
const sameList = (a: readonly string[] | undefined, b: readonly string[]): boolean =>
  a !== undefined && a.length === b.length && a.every((entry, index) => entry === b[index])

/**
 * Die Sessions-Daten des Hauptprozesses, einmal im Zusammenbau angelegt. Was sie
 * beobachten und zwischenspeichern, gehört zu diesem Objekt; ein Test legt sein eigenes an.
 */
export function createSessions({
  platform,
  cli,
  data,
  appData,
  registry,
  isAttached,
  onAttachmentsChanged,
  isStopping,
  recentEnvironments,
  worktreeRootsOf,
  removedWorktreesOf = () => [],
  sessionCwdsChanged = () => {},
  onFocus,
  log
}: SessionSources) {
  /** Die Umgebung mit ihren Worktrees, wie die Zuordnung der Sessions sie braucht. */
  const foldersOf = (path: string): EnvironmentFolders => ({
    path,
    roots: worktreeRootsOf(path),
    removed: removedWorktreesOf(path)
  })

  /** So lange gilt eine Abfrage des SDK. Das vollständige Inventar ist unter Windows vergleichsweise teuer. */
  const sessionListReuseMs = platform.id === 'win32' ? 2_500 : 0
  const sessionList = cacheSessionList(sessionListReuseMs, () => data.listSessions())

  let startedFromSource: StartedFromSource | undefined

  /** Merkt sich in `userData/started-from.json`, welche Session welche gestartet hat. */
  function startedFrom(): StartedFromSource {
    if (!startedFromSource) {
      const store = createStartedFromStore(appData)
      const scanner = createStartedFromScanner(store, schedulePush, (error) =>
        log.error('Sessions gestartet aus', error)
      )
      startedFromSource = { pairs: () => store.pairs(), scan: scanner.request }
    }
    return startedFromSource
  }

  let transcripts: Promise<TranscriptIndex> | undefined
  let desktopArchive: Promise<DesktopArchive> | undefined
  let jobs: Promise<{ close(): void }> | undefined
  let focusListener: Disposable | undefined
  let activity: ActivityWatch | undefined
  let pushTimer: NodeJS.Timeout | undefined
  /** Der laufende Lauf von `push`. */
  let pushing: Promise<void> | undefined
  let changedAgain = false
  let metadataTimer: NodeJS.Timeout | undefined
  let lastAppendAt = -Infinity
  /** Nach `dispose`: kein Zeitgeber und keine Abfrage mehr (technik/148). */
  let disposed = false
  /**
   * Der Zähler der Stände (technik/149). Vergeben, bevor ein Stand gelesen wird:
   * Ein Stand, dessen Lesen später begann, ist mindestens so neu.
   */
  let revision = 0

  // Beobachtet und abgefragt wird erst, wenn ein Fenster nach Sessions fragt.
  function watchedTranscripts(): Promise<TranscriptIndex> {
    transcripts ??= data.watchTranscripts(transcriptChanged)
    return transcripts
  }

  function watchedDesktopArchive(): Promise<DesktopArchive> {
    desktopArchive ??= data.watchDesktopArchive(invalidateSessionMetadata)
    return desktopArchive
  }

  function transcriptChanged(change?: TranscriptChange): void {
    // Auch Metadaten und Subagents: Jede Datei von Claude kann einen Statuswechsel bedeuten.
    activity?.wake()
    if (!change || change === 'metadata') return invalidateSessionMetadata()
    if (change === 'append' && sessionListReuseMs > 0 && !disposed) {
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
    return !!registry.startPage() || registry.environmentPages().length > 0
  }

  // Ohne offenes Fenster ruht die Abfrage.
  function watchedActivity(): ActivityWatch {
    if (!activity) {
      const created = watchActivity(
        { cli, data, log },
        hasOpenWindow,
        schedulePush,
        isAttached,
        isStopping,
        () => registry.focusedPage() !== null
      )
      activity = created
      // Nach dem Abbau startet nichts mehr.
      if (!disposed) {
        // Ohne den Wächter bleibt die Abfrage bei ihrem Takt: Ein Fehler hier ist nur zu protokollieren.
        jobs = data.watchJobs(() => created.wake())
        jobs.catch((error: unknown) => log.error('Jobs beobachten', error))
        focusListener = onFocus(() => created.wake())
      }
    }
    // Erst nach dem Abbau verlangt, etwa von einer laufenden Anfrage: Sie fragt nicht laufend ab.
    if (disposed) activity.dispose()
    return activity
  }

  function listedNow(sessionId: string): Promise<ListedNow | undefined> {
    return watchedActivity().listedNow(sessionId)
  }

  function listedAfresh(sessionId: string): Promise<ListedNow | undefined> {
    return watchedActivity().listedAfresh(sessionId)
  }

  function whereabouts(sessionId: string): Promise<Whereabouts> {
    return watchedActivity().whereabouts(sessionId)
  }

  /** Der Arbeitsordner, wenn die Session ein Transkript hat und zur Umgebung oder einem ihrer Worktrees gehört. */
  async function cwdInEnvironment(environmentPath: string, sessionId: string): Promise<string | undefined> {
    const info = (await sessionList.fresh()).find((listed) => listed.sessionId === sessionId)
    const roots = [...worktreeRootsOf(environmentPath), ...removedWorktreesOf(environmentPath)]
    return info && inEnvironment(environmentPath, info.cwd, roots, pathPlatform) ? info.cwd : undefined
  }

  /**
   * Liegt der Arbeitsordner in einem aufgeräumten Worktree der Umgebung
   * (worktree-management/11)? Solche Sessions sind nur lesbar: Ihr Verlauf
   * bleibt (`cwdInEnvironment`), Fortsetzen nicht.
   */
  function inRemovedWorktree(environmentPath: string, cwd: string): boolean {
    return inRemoved(cwd, foldersOf(environmentPath)) === true
  }

  /** Die ID, unter der die Session laut ihrem Transkript weiterläuft. */
  async function continuationOf(sessionId: string): Promise<string | undefined> {
    return (await (await watchedTranscripts()).summaryOf(sessionId)).continuedIn
  }

  function sessionIdOfAttachId(attachId: string): Promise<string | undefined> {
    return watchedActivity().sessionIdOf(attachId)
  }

  function forgetLocation(sessionId: string): void {
    watchedActivity().forgetLocation(sessionId)
  }

  async function sessionHistory(sessionId: string): Promise<HistoryEntry[]> {
    return (await watchedTranscripts()).historyOf(sessionId)
  }

  async function environmentSessions(
    environmentPath: string,
    { fresh = false }: { fresh?: boolean } = {}
  ): Promise<Session[]> {
    const liveActivity = watchedActivity()
    const watched = await watchedTranscripts()
    const desktop = await watchedDesktopArchive()
    const all = await (fresh ? sessionList.fresh() : sessionList.read())
    return sessionsOf(foldersOf(environmentPath), all, watched, desktop, liveActivity, startedFrom())
  }

  /**
   * Die Arbeitsordner der Sessions je Umgebung aus der letzten Meldung an ihre
   * Fenster (worktree-management/08): Ändern sie sich, sehen die Worktrees gleich nach.
   */
  let pushedCwds = new Map<string, readonly string[]>()

  /** Die Sessions der Umgebung samt Zähler, für die Anfrage des Fensters. */
  async function environmentList(environmentPath: string): Promise<SessionList> {
    const counted = ++revision
    return { revision: counted, sessions: await environmentSessions(environmentPath) }
  }

  /**
   * Gehört die Session zur Umgebung? Erst aus der zwischengespeicherten Liste,
   * sonst frisch: Eine eben gestartete steht oft noch nicht darin.
   */
  async function sessionInEnvironment(environmentPath: string, sessionId: string): Promise<boolean> {
    const liveActivity = watchedActivity()
    return (
      isSessionInside(foldersOf(environmentPath), sessionId, await sessionList.read(), liveActivity) ||
      isSessionInside(foldersOf(environmentPath), sessionId, await sessionList.fresh(), liveActivity)
    )
  }

  /** Die Sessions aller offenen Umgebungs-Fenster. */
  async function openWindowSessions(): Promise<Session[]> {
    const windows = registry.environmentPages()
    if (!windows.length) return []
    const liveActivity = watchedActivity()
    const watched = await watchedTranscripts()
    const desktop = await watchedDesktopArchive()
    const all = await sessionList.fresh()
    const lists = windows.map(({ environment }) =>
      sessionsOf(foldersOf(environment.path), all, watched, desktop, liveActivity, startedFrom())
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
          const overview = await overviewOf(foldersOf(path), all, watched, desktop, liveActivity)
          return [path, overview] as const
        })
      )
    )
  }

  async function sessionOverviews(): Promise<SessionOverviews> {
    // Neue Sessions ändern die Zahl auf der Startseite.
    const watched = await watchedTranscripts()
    const desktop = await watchedDesktopArchive()
    return overviewsOf(await sessionList.read(), watched, desktop)
  }

  // Kein Aufschieben bei neuen Änderungen: Eine Session, die ununterbrochen
  // schreibt, käme sonst nie in der Oberfläche an.
  function schedulePush(): void {
    if (disposed) return
    if (pushing) changedAgain = true
    else pushTimer ??= setTimeout(() => void startPush(), PUSH_DELAY_MS)
  }

  /** Änderungen am Inventar, nicht bloß an Status oder Terminal. */
  function invalidateSessionMetadata(): void {
    sessionList.invalidate()
    schedulePush()
  }

  /**
   * Liest sofort neu, meldet jedem Fenster den Stand und wartet darauf. Scheitert
   * das Lesen, steht das nur im Protokoll.
   */
  async function pushNow(): Promise<void> {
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
      const targets = registry.environmentPages()
      if (!hasOpenWindow()) return
      const counted = ++revision
      const watched = await watchedTranscripts()
      const desktop = await watchedDesktopArchive()
      const all = await sessionList.read()
      const cwds = new Map<string, readonly string[]>()
      for (const { environment, page } of targets) {
        const live = watchedActivity()
        const sessions = await timeOperation('sessions.project', () =>
          sessionsOf(foldersOf(environment.path), all, watched, desktop, live, startedFrom())
        )
        cwds.set(
          environment.path,
          sessions.map((session) => session.cwd)
        )
        // Das Fenster kann inzwischen zu sein.
        if (page.isDestroyed()) continue
        publish(page, contract.changed, { revision: counted, sessions })
        registry.showAttention(page.id, environment.name, sessions)
      }
      const before = pushedCwds
      pushedCwds = cwds
      for (const [path, now] of cwds) if (!sameList(before.get(path), now)) sessionCwdsChanged(path)
      const start = registry.startPage()
      if (start && !start.isDestroyed()) {
        const overviews = await overviewsOf(all, watched, desktop)
        publish(start, contract.overviewsChanged, overviews)
      }
    } catch (error) {
      // Die Fenster behalten die alte Liste, bis die nächste Änderung kommt.
      log.error('Sessions neu lesen', error)
    }
  }

  /**
   * Der Abbau (technik/148): Die Abfrage des Status endet, die Zeitgeber fürs
   * Melden und für die Titel auch, und die Wächter über Transkripte und Archiv
   * schließen. Ein laufender Lauf von `push` endet noch, plant aber nichts mehr.
   */
  function dispose(): void {
    if (disposed) return
    disposed = true
    activity?.dispose()
    clearTimeout(pushTimer)
    pushTimer = undefined
    clearTimeout(metadataTimer)
    metadataTimer = undefined
    const closed = (error: unknown) => log.error('Sessions abbauen', error)
    transcripts?.then((index) => index.close()).catch(closed)
    desktopArchive?.then((archive) => archive.close()).catch(closed)
    jobs?.then((watching) => watching.close()).catch(closed)
    focusListener?.dispose()
    attachments.dispose()
  }

  // Ändern sich die Terminals, ändern sich auch Ort und Status der Sessions.
  const attachments = onAttachmentsChanged((exitedId) => {
    // Vor dem Melden: Sonst hängt sich das Fenster nach altem Stand neu an.
    if (exitedId) forgetLocation(exitedId)
    schedulePush()
  })

  return {
    dispose,
    listedNow,
    listedAfresh,
    whereabouts,
    cwdInEnvironment,
    inRemovedWorktree,
    continuationOf,
    sessionIdOfAttachId,
    forgetLocation,
    sessionHistory,
    environmentSessions,
    environmentList,
    sessionInEnvironment,
    openWindowSessions,
    sessionOverviews,
    schedulePush,
    invalidateSessionMetadata,
    pushNow
  }
}

/** Die Sessions-Daten, wie `createSessions` sie anlegt. */
export type Sessions = ReturnType<typeof createSessions>
