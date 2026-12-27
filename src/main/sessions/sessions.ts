/** Die Sessions-Daten für alle Fenster: abfragen und live melden. */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { sessions as contract } from '../../shared/contract/sessions'
import { publish } from '../page/publish'
import { createStateSource } from '../page/state-source'
import type { Session, SessionList, SessionOverviews } from '../../shared/session'
import { inEnvironment } from '../../shared/git/worktrees'
import { containsPath } from '../../shared/path-containment'
import { pathPlatform } from '../adapters/platform'
import { timeOperation } from '../../shared/util/timing'
import { follow } from '../../shared/util/follow'
import { sameList } from '../../shared/util/same-list'
import type {
  ClaudeData,
  DesktopArchive,
  LocatedSession,
  TranscriptChange,
  TranscriptIndex
} from '../ports/claude-data'
import type { AttachId, ClaudeCli } from '../ports/claude-cli'
import type { Disposable } from '../ports/disposable'
import type { HostPlatform } from '../ports/host-platform'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import { watchActivity, type ActivityWatch, type Whereabouts } from './activity'
import { pendingBackground } from './background-writer'
import { cacheSessionList } from './session-inventory'
import { environmentFolders, inRemoved, isSessionInside, overviewsOf, type EnvironmentFolders } from './session-list'
import { createSessionEvents } from './session-events'
import { sessionOrigins, unreadAccounts } from './session-origins'
import { sessionsElsewhere } from './sessions-elsewhere'
import { statusWatchers } from './status-watchers'
import type { OriginStores } from '../ports/session-origins'
import type { GitFiles } from '../ports/git-files'
import type { WindowRegistry } from '../ports/window-registry'
import type { WindowConnection } from '../ports/connection'
import type { Logger } from '../ports/logger'
import type { EventSink } from '../ports/event-sink'

/** Änderungen in diesem Zeitraum ergeben nur eine Meldung. */
const PUSH_DELAY_MS = 250

/** Ein gelesener Stand aller offenen Fenster, bereit zum Schicken. */
interface ListState {
  revision: number
  windows: { page: WindowConnection; path: AbsolutePath; name: string; sessions: Session[] }[]
  /** Die Startseite, wenn sie offen ist. */
  start: { page: WindowConnection; overviews: SessionOverviews } | undefined
}

/** Was die Sessions-Daten von außen brauchen. Kommt aus dem Zusammenbau (app/compose.ts). */
interface SessionSources {
  headlessRoot?: AbsolutePath | undefined
  enabled?(): boolean
  platform: Pick<HostPlatform, 'id'>
  cli: Pick<ClaudeCli, 'listAgents' | 'accountOf'>
  data: ClaudeData
  /** Für das Projekt eines Worktrees, den kein Fenster beobachtet (remote-control/08). */
  gitFiles: Pick<GitFiles, 'kind' | 'readText'>
  origins: OriginStores
  registry: Pick<WindowRegistry, 'startPage' | 'environmentPages' | 'showAttention' | 'focusedPage'>
  /** Ein Fenster der App bekommt den Fokus. Die Abfrage des Status läuft dann sofort (sessions/47). */
  onFocus(listener: () => void): Disposable
  /** Hat die App ein Terminal der Session offen? (`terminals.ts`) */
  isAttached(sessionId: SessionId): boolean
  /**
   * Ein Terminal geht auf oder zu (`onAttachmentsChanged` in `terminals.ts`); hat
   * sich sein `attach` von selbst beendet, kommt die ID mit. Der Abbau meldet ab.
   */
  onAttachmentsChanged(listener: (exitedId?: SessionId) => void): Disposable
  /** Die Session läuft nach `/clear` unter der neuen ID `movedTo` (`clearedTerminal` in `terminals.ts`, terminal/32). */
  sessionCleared(sessionId: SessionId, movedTo: SessionId): void
  /** Hält die App die Session gerade an? (`stop.ts`) */
  isStopping(sessionId: SessionId): boolean
  /** Die Umgebungen der Startseite (`open-environment.ts`). */
  recentEnvironments(): readonly { path: AbsolutePath }[]
  /**
   * Sessions, die Erweiterungen selbst führen (`ownSessions`, Inbox: ihre Turns), auch aus früheren Läufen. Die Liste
   * zeigt sie nicht (erweiterungen/08).
   */
  pluginSessions?(): Promise<ReadonlySet<SessionId>>
  /** Dieselbe Claude-ID darf nicht gleichzeitig im Terminal fortgesetzt werden. */
  nativeClaudeIds?(): SessionId[]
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
  /** Die Arbeitsordner der gemeldeten Sessions einer Umgebung sind andere, oder eine Session in einem Worktree hat einen anderen Status. */
  sessionCwdsChanged?(environmentPath: string): void
  /**
   * Der Sink der Ereignisse: Status und Ende der Sessions (erweiterungen/14, Quelle `session-events.ts`). Die nativen
   * Sessions melden über `watchNative` (session-ereignisse/02).
   */
  events?: Pick<EventSink, 'publish'> | undefined
  log: Pick<Logger, 'error' | 'info'>
}

/** Dieselben Einträge in derselben Reihenfolge. */
/**
 * Die Sessions-Daten des Hauptprozesses, einmal im Zusammenbau angelegt. Was sie
 * beobachten und zwischenspeichern, gehört zu diesem Objekt; ein Test legt sein eigenes an.
 */
export function createSessions({
  headlessRoot,
  platform,
  cli,
  data,
  gitFiles,
  origins,
  registry,
  isAttached,
  onAttachmentsChanged,
  sessionCleared,
  isStopping,
  recentEnvironments,
  pluginSessions,
  enabled = () => true,
  nativeClaudeIds,
  worktreeRootsOf,
  removedWorktreesOf = () => [],
  sessionCwdsChanged = () => {},
  onFocus,
  events,
  log
}: SessionSources) {
  /** Die Umgebung mit ihren Worktrees, wie die Zuordnung der Sessions sie braucht. */
  const foldersOf = (path: AbsolutePath) => environmentFolders(path, worktreeRootsOf, removedWorktreesOf)

  /** Die eine Quelle von `session.*`; die Umgebung einer Session folgt aus den offenen Fenstern (session-ereignisse/01). */
  const openFolders = () => registry.environmentPages().map(({ environment }) => foldersOf(environment.path))
  const sessionSource = createSessionEvents({ sink: events, environments: openFolders, cliIgnores: nativeClaudeIds })

  const noHiddenSessions = new Set<SessionId>()
  const hiddenSessionIds = async () => {
    const own = (await pluginSessions?.()) ?? noHiddenSessions
    const native = nativeClaudeIds?.()
    return native?.length ? new Set([...own, ...native]) : own
  }

  async function visibleFoldersOf(path: AbsolutePath): Promise<EnvironmentFolders> {
    return { ...foldersOf(path), hiddenSessionIds: await hiddenSessionIds() }
  }

  /** Eine Session, die die Liste nicht zeigt: eine eigene einer Erweiterung oder eine native. */
  async function isHiddenSession(id: SessionId): Promise<boolean> {
    return (await hiddenSessionIds()).has(id)
  }

  // Zugangsentscheidungen bleiben so frisch wie bisher, auch bei einem verpassten Ereignis.
  const accessReuseMs = platform.id === 'win32' ? 2_500 : 0
  const sessionList = cacheSessionList(data, schedulePush)

  const { markAutomatic, listedSessions } = sessionOrigins(origins, log, schedulePush, visibleFoldersOf, cli)

  let transcripts: Promise<TranscriptIndex> | undefined
  let desktopArchive: Promise<DesktopArchive> | undefined
  let jobs: Promise<{ close(): void }> | undefined
  let focusListener: Disposable | undefined
  let activity: ActivityWatch | undefined
  const background = pendingBackground(pathPlatform)
  /** Nach `dispose`: kein Zeitgeber und keine Abfrage mehr (architecture/81). */
  let disposed = false
  /**
   * Der Zähler der Stände (architecture/82). Vergeben, bevor ein Stand gelesen wird:
   * Ein Stand, dessen Lesen später begann, ist mindestens so neu.
   */
  let revision = 0

  // Beobachtet und abgefragt wird erst, wenn ein Fenster nach Sessions fragt.
  function watchedTranscripts(): Promise<TranscriptIndex> {
    transcripts ??= data.watchTranscripts(transcriptChanged).then((index) => {
      // Der erste Durchgang meldet keine Ereignisse. Eine frühere Abfrage für
      // den Zugang kann Änderungen aus dieser Zeit noch nicht enthalten.
      sessionList.invalidate()
      return index
    })
    return transcripts
  }

  function watchedDesktopArchive(): Promise<DesktopArchive> {
    desktopArchive ??= data.watchDesktopArchive(schedulePush)
    return desktopArchive
  }

  function transcriptChanged(change?: TranscriptChange): void {
    // Auch Metadaten und Subagents: Jede Datei von Claude kann einen Statuswechsel bedeuten.
    activity?.wake()
    if (!change) return invalidateSessionMetadata()
    sessionList.changed(change)
    schedulePush()
  }

  const hasWindows = () => !!headlessRoot || !!registry.startPage() || registry.environmentPages().length > 0
  const { hasSubscribers, keepWatching } = statusWatchers(hasWindows, () => watchedActivity().wake())

  // Ohne Fenster, ohne Freigabe und ohne Autopilot ruht die Abfrage.
  function watchedActivity(): ActivityWatch {
    if (!activity) {
      const created = watchActivity(
        { cli, data, log, background, events: sessionSource },
        () => hasSubscribers() && enabled(),
        schedulePush,
        isAttached,
        isStopping,
        () => registry.focusedPage() !== null,
        sessionCleared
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

  /**
   * Ein Fenster einer Umgebung ist aufgegangen (erweiterungen/20): Die Abfrage des Status beginnt jetzt, nicht erst,
   * wenn ein Fenster nach Sessions fragt. So melden `session.status-changed` und `session.ended` auch ohne Zutun der
   * Oberfläche. Es bleibt die eine Abfrage; sie ruht wie immer ohne offenes Fenster.
   */
  function watchStatus(): void {
    if (!disposed) watchedActivity()
  }

  function listedNow(sessionId: SessionId): Promise<ListedNow | undefined> {
    return watchedActivity().listedNow(sessionId)
  }

  function listedAfresh(sessionId: SessionId): Promise<ListedNow | undefined> {
    return watchedActivity().listedAfresh(sessionId)
  }

  function whereabouts(sessionId: SessionId): Promise<Whereabouts> {
    return watchedActivity().whereabouts(sessionId)
  }

  /** Die Leseansicht fragt bei jeder neuen Nachricht. Niemals den zwischengespeicherten Ordner verwenden. */
  async function freshInfo(sessionId: SessionId): Promise<LocatedSession | undefined> {
    const watched = await transcripts
    if (watched && (await watched.canReadSingle(sessionId))) {
      const info = await data.getSessionInfo(sessionId).catch(() => undefined)
      if (info?.sessionId === sessionId) return info
    }
    return (await sessionList.fresh()).find((listed) => listed.sessionId === sessionId)
  }

  /** Der Arbeitsordner, wenn die Session ein Transkript hat und zur Umgebung oder einem ihrer Worktrees gehört. */
  async function cwdInEnvironment(
    environmentPath: AbsolutePath,
    sessionId: SessionId
  ): Promise<AbsolutePath | undefined> {
    const info = await freshInfo(sessionId)
    if (!info || (await isHiddenSession(sessionId))) return undefined
    const roots = [...worktreeRootsOf(environmentPath), ...removedWorktreesOf(environmentPath)]
    // Der Arbeitsordner, wie Claude Code ihn ins Transkript schreibt: ein voller Pfad.
    return inEnvironment(environmentPath, info.cwd, roots, pathPlatform) ? info.cwd : undefined
  }

  /**
   * Liegt der Arbeitsordner in einem aufgeräumten Worktree der Umgebung
   * (worktree-management/11)? Solche Sessions sind nur lesbar: Ihr Verlauf
   * bleibt (`cwdInEnvironment`), Fortsetzen nicht.
   */
  function inRemovedWorktree(environmentPath: AbsolutePath, cwd: string): boolean {
    return inRemoved(cwd, foldersOf(environmentPath)) === true
  }

  /** Nur ein aktiver Arbeitsordner der Umgebung darf einen Schreiber bekommen. */
  function activeFolder(root: AbsolutePath, cwd: AbsolutePath) {
    return (
      !inRemovedWorktree(root, cwd) &&
      [root, ...worktreeRootsOf(root)].some((folder) => containsPath(folder, cwd, pathPlatform))
    )
  }

  /** Die ID, unter der die Session laut ihrem Transkript weiterläuft. */
  async function continuationOf(sessionId: SessionId): Promise<SessionId | undefined> {
    return (await (await watchedTranscripts()).summaryOf(sessionId)).continuedIn
  }

  function sessionIdOfAttachId(attachId: string): Promise<SessionId | undefined> {
    return watchedActivity().sessionIdOf(attachId)
  }

  function holdStarting(attachId: AttachId, sessionId: SessionId): void {
    watchedActivity().holdStarting(attachId, sessionId)
  }

  function forgetLocation(sessionId: SessionId): void {
    watchedActivity().forgetLocation(sessionId)
  }

  /** Endet der letzte Zug mit einem Abbruch durch den Nutzer, frisch aus dem Transkript (N11)? */
  async function lastTurnInterrupted(sessionId: SessionId): Promise<boolean> {
    const watched = await watchedTranscripts()
    return !!(await watched.summaryOf(sessionId, { fresh: true })).lastTurnInterrupted
  }

  const sessionHistory: TranscriptIndex['historyOf'] = async (...args) =>
    (await watchedTranscripts()).historyOf(...args)

  /** Womit jede Liste entsteht: Inventar, Transkripte, Archiv und der letzte Stand der Abfrage. */
  async function readings(inventory: () => Promise<LocatedSession[]> = sessionList.read) {
    const liveActivity = watchedActivity()
    const watched = await watchedTranscripts()
    const desktop = await watchedDesktopArchive()
    return [await inventory(), watched, desktop, liveActivity] as const
  }

  async function environmentSessions(
    environmentPath: AbsolutePath,
    { fresh = false }: { fresh?: boolean } = {}
  ): Promise<Session[]> {
    return listedSessions(environmentPath, ...(await readings(fresh ? sessionList.fresh : sessionList.read)))
  }

  /**
   * Die Arbeitsordner der Sessions je Umgebung aus der letzten Meldung an ihre
   * Fenster (worktree-management/08), in einem Worktree mit Status (worktree-management/21):
   * Ändern sie sich, sehen die Worktrees gleich nach.
   */
  let pushedCwds = new Map<string, readonly string[]>()

  /** Die Sessions der Umgebung samt Zähler, für die Anfrage des Fensters. */
  async function environmentList(environmentPath: AbsolutePath): Promise<SessionList> {
    const counted = ++revision
    const unavailable: SessionList = { revision: counted, sessions: [], unavailable: true }
    if (!enabled()) return unavailable
    const sessions = await environmentSessions(environmentPath)
    return enabled() ? { revision: counted, sessions, ...unreadAccounts(data) } : unavailable
  }

  /**
   * Gehört die Session zur Umgebung? Erst aus der zwischengespeicherten Liste,
   * sonst frisch: Eine eben gestartete steht oft noch nicht darin.
   */
  async function sessionInEnvironment(environmentPath: AbsolutePath, sessionId: SessionId): Promise<boolean> {
    const folders = await visibleFoldersOf(environmentPath)
    if (folders.hiddenSessionIds?.has(sessionId)) return false
    const liveActivity = watchedActivity()
    return (
      isSessionInside(folders, sessionId, await sessionList.forAccess(accessReuseMs), liveActivity) ||
      isSessionInside(folders, sessionId, await sessionList.fresh(), liveActivity)
    )
  }

  /** Die Sessions aller offenen Umgebungs-Fenster. */
  async function openWindowSessions(): Promise<Session[]> {
    const windows = registry.environmentPages()
    if (!windows.length) return []
    const read = await readings(sessionList.fresh)
    const lists = windows.map(({ environment }) => listedSessions(environment.path, ...read))
    return (await Promise.all(lists)).flat()
  }

  /** Die Pfade sind gespeichert, wie das Öffnen sie aufgelöst hat (`open-environment.ts`), markiert beim Lesen. */
  const recentOverviews = (...read: Awaited<ReturnType<typeof readings>>) =>
    overviewsOf(recentEnvironments(), visibleFoldersOf, ...read)

  const readElsewhere = sessionsElsewhere(gitFiles, pathPlatform)

  /**
   * Die laufenden Sessions des Rechners, die zu keinem offenen Fenster gehören, für Remote Control (remote-control/08).
   * Aus dem letzten Stand der Abfrage: Wer das liest, startet keine `claude agents`.
   */
  async function runningElsewhere(): ReturnType<typeof readElsewhere> {
    if (!enabled() || !hasSubscribers()) return []
    const [read, hidden] = [await readings(), await hiddenSessionIds()]
    const known = recentEnvironments().map(({ path }) => path)
    const found = await readElsewhere({ open: openFolders(), known, hiddenSessionIds: hidden }, ...read)
    return enabled() ? found : []
  }

  async function sessionOverviews(): Promise<SessionOverviews> {
    if (!enabled()) return {}
    // Neue Sessions ändern die Zahl auf der Startseite.
    return recentOverviews(...(await readings()))
  }

  /** Wer erfährt, dass die Sessions einer Umgebung neu gelesen und ihren Fenstern gemeldet sind (always-on-agents/04). */
  const listedListeners = createStateSource<[environmentPath: AbsolutePath]>()

  /** Meldet jeden gemeldeten Stand der Sessions einer Umgebung; der Abbau meldet ab. */
  function onListed(listener: (environmentPath: AbsolutePath) => void): Disposable {
    return listedListeners.on(listener)
  }

  /** Kennt die App den Status der Sessions schon? Vor der ersten gelungenen Abfrage gilt keine als lebend. */
  function statusKnown(): boolean {
    return activity?.known() ?? false
  }

  // Ohne Vergleich: Jeder gelesene Stand geht an alle offenen Fenster (sessions/49).
  // `follow` schiebt bei neuen Änderungen nicht auf, liest nie zweimal zugleich
  // und liest nach einem Lesen noch einmal, wenn währenddessen etwas kam.
  const lists = follow<ListState | undefined>({
    read: readListState,
    same: () => false,
    publish: sendListState,
    collectMs: PUSH_DELAY_MS,
    // Die Fenster behalten die alte Liste, bis die nächste Änderung kommt.
    failed: (error) => log.error('Sessions neu lesen', error)
  })

  function schedulePush(): void {
    lists.touch()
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
    // Ein laufendes Lesen kann vom Stand davor sein: `now` wartet es ab und liest dann frisch.
    sessionList.invalidate()
    await lists.now()
  }

  /** Liest den Stand jedes offenen Fensters; ohne offenes Fenster nichts. */
  async function readListState(): Promise<ListState | undefined> {
    if (!hasWindows()) return undefined
    // Vor dem Lesen vergeben (architecture/82), siehe `revision`.
    const counted = ++revision
    try {
      if (enabled()) {
        const state = await readEnabled(counted)
        if (enabled()) return state
      }
    } catch (error) {
      log.error('Sessions neu lesen', error)
    }
    if (!disposed)
      for (const { page } of registry.environmentPages()) {
        if (!page.isClosed()) publish(page, contract.changed, { revision: counted, sessions: [], unavailable: true })
      }
    return undefined
  }

  async function readEnabled(counted: number): Promise<ListState> {
    const targets = registry.environmentPages()
    const watched = await watchedTranscripts()
    const desktop = await watchedDesktopArchive()
    const all = await sessionList.read()
    const windows: ListState['windows'] = []
    for (const { environment, page } of targets) {
      const live = watchedActivity()
      const sessions = await timeOperation('sessions.project', () =>
        listedSessions(environment.path, all, watched, desktop, live)
      )
      windows.push({ page, path: environment.path, name: environment.name, sessions })
    }
    const start = registry.startPage()
    const home =
      start && !start.isClosed()
        ? { page: start, overviews: await recentOverviews(all, watched, desktop, watchedActivity()) }
        : undefined
    return { revision: counted, windows, start: home }
  }

  /** Meldet `onListed` jede Umgebung, deren Fenster eben ihren Stand bekamen. */
  function announceListed(state: ListState): void {
    if (headlessRoot) listedListeners.emit(headlessRoot)
    for (const { path } of state.windows) listedListeners.emit(path)
  }

  /** Schickt jedem Fenster seinen Stand. */
  function sendListState(state: ListState | undefined): void {
    if (!state) return
    const cwds = new Map<string, readonly string[]>()
    for (const { page, path, name, sessions } of state.windows) {
      // In einem Worktree zählt auch der Status: Wechselt er, hat der Agent wohl committet (worktree-management/21).
      cwds.set(
        path,
        sessions.map((session) => (session.worktree ? `${session.cwd}\n${session.status ?? ''}` : session.cwd))
      )
      // Das Fenster kann inzwischen zu sein.
      if (page.isClosed()) continue
      publish(page, contract.changed, { revision: state.revision, sessions, ...unreadAccounts(data) })
      registry.showAttention(page.pageId, name, sessions)
    }
    const before = pushedCwds
    pushedCwds = cwds
    for (const [path, now] of cwds) if (!sameList(before.get(path), now)) sessionCwdsChanged(path)
    announceListed(state)
    const { start } = state
    if (start && !start.page.isClosed()) publish(start.page, contract.overviewsChanged, start.overviews)
  }

  /**
   * Der Abbau (architecture/81): Die Abfrage des Status endet, das Melden und der
   * Zeitgeber für den Abgleich auch, und die Wächter über Transkripte und Archiv
   * schließen. Ein laufendes Lesen der Liste meldet nichts mehr.
   */
  function dispose(): void {
    if (disposed) return
    disposed = true
    activity?.dispose()
    lists.close()
    sessionList.close()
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
    watchStatus,
    keepWatching,
    listedNow,
    listedAfresh,
    whereabouts,
    cwdInEnvironment,
    async attachCwd(root: AbsolutePath, id: SessionId, live?: AbsolutePath): Promise<string | undefined> {
      const cwd = live ?? (await cwdInEnvironment(root, id))
      if (cwd && activeFolder(root, cwd)) return cwd
    },
    inRemovedWorktree,
    continuationOf,
    lastTurnInterrupted,
    sessionIdOfAttachId,
    holdBackground: background.hold,
    holdStarting,
    forgetLocation,
    sessionHistory,
    isHiddenSession,
    environmentSessions,
    environmentList,
    runningElsewhere,
    sessionInEnvironment,
    openWindowSessions,
    sessionOverviews,
    schedulePush,
    markAutomatic,
    invalidateSessionMetadata,
    pushNow,
    onListed,
    statusKnown,
    watchNative: sessionSource.watchNative
  }
}

/** Die Sessions-Daten, wie `createSessions` sie anlegt. */
export type Sessions = ReturnType<typeof createSessions>
