import { sessionListDelivery } from './session-list-delivery'
import type { SessionSources } from './session-sources'
/** Die Sessions-Daten für alle Fenster: abfragen und live melden. */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { createStateSource } from '../page/state-source'
import type { Session, SessionList, SessionOverviews } from '../../shared/session'
import { inEnvironment } from '../../shared/git/worktrees'
import { containsPath } from '../../shared/path-containment'
import { pathPlatform } from '../adapters/platform'
import { timeOperation } from '../../shared/util/timing'
import { follow } from '../../shared/util/follow'
import type { DesktopArchive, LocatedSession, TranscriptChange, TranscriptIndex } from '../ports/claude-data'
import type { AttachId } from '../ports/claude-cli'
import type { Disposable } from '../ports/disposable'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import { watchActivity, type ActivityWatch, type Whereabouts } from './activity'
import { pendingBackground } from './background-writer'
import { rememberTranscripts, type RememberedTranscripts } from './remembered-transcripts'
import { cacheSessionList } from './session-inventory'
import { environmentFolders, inRemoved, isSessionInside, overviewsOf, type EnvironmentFolders } from './session-list'
import { changedFolders, placesOf } from './session-folders'
import { createSessionEvents } from './session-events'
import { sessionOrigins, unreadAccounts } from './session-origins'
import { sessionsElsewhere } from './sessions-elsewhere'
import { sharedPasses } from './shared-passes'
import { statusWatchers } from './status-watchers'
import type { WindowConnection } from '../ports/connection'

/** Änderungen in diesem Zeitraum ergeben nur eine Meldung. */
const PUSH_DELAY_MS = 250

/** Ein gelesener Stand aller offenen Fenster, bereit zum Schicken. */
interface ListState {
  revision: number
  windows: { page: WindowConnection; path: AbsolutePath; name: string; sessions: Session[] }[]
  /** Die Startseite, wenn sie offen ist. */
  start: { page: WindowConnection; overviews: SessionOverviews } | undefined
}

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
  sessionRegister,
  registry,
  isAttached,
  onAttachmentsChanged,
  sessionCleared,
  isStopping,
  recentEnvironments,
  openEnvironments = () => registry.environmentPages().map(({ environment }) => environment.path),
  chosenEnvironments = openEnvironments,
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

  /** Die eine Quelle von `session.*`; die Umgebung einer Session folgt aus den offenen, auch ohne Fenster (session-ereignisse/01). */
  const openFolders = () => openEnvironments().map(foldersOf)
  const sessionSource = createSessionEvents({
    sessionRegister,
    sink: events,
    environments: openFolders,
    cliIgnores: nativeClaudeIds
  })

  const hiddenSessionIds = async () => {
    const own = (await pluginSessions?.()) ?? new Set<SessionId>()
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
  const { onList, reportList, reportOverviews, sendAnyway } = sessionListDelivery()
  /** Was die Verläufe sagen, je Session gemerkt; fehlt, bis der Wächter steht. */
  let remembered: RememberedTranscripts | undefined
  // Der seltene Abgleich fängt auch hier auf, was der Wächter verpasste.
  const sessionList = cacheSessionList(data, invalidateTranscripts)

  const { markAutomatic, listedSessions: fromProvider } = sessionOrigins(
    origins,
    log,
    schedulePush,
    visibleFoldersOf,
    cli
  )
  async function listedSessions(...args: Parameters<typeof fromProvider>) {
    const listed = sessionRegister?.reports.listing()
    const rows = await fromProvider(...args)
    if (!listed || disposed) return rows
    return rows.map((row) => listed(args[0], row))
  }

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
      remembered = rememberTranscripts(index)
      return remembered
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
    remembered?.forget(change)
    sessionList.changed(change)
    schedulePush()
  }

  const hasWindows = () => !!headlessRoot || !!registry.startPage() || registry.environmentPages().length > 0
  const { hasSubscribers, keepWatching } = statusWatchers(hasWindows, openEnvironments, () => watchedActivity().wake())

  // Ohne offene Umgebung, ohne Startseite, ohne Freigabe und ohne Autopilot ruht die Abfrage.
  const checked = createStateSource<[]>()
  function watchedActivity(): ActivityWatch {
    if (!activity) {
      const created = watchActivity(
        { cli, data, log, background, events: sessionSource, checked: checked.emit },
        () => hasSubscribers() && enabled(),
        schedulePush,
        isAttached,
        isStopping,
        () => registry.focusedPage() !== null,
        (id, next) => {
          sessionRegister?.reports.moved(id, next)
          sessionCleared(id, next)
        }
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

  /** Diese eine Session frisch aus ihrer Datei; nichts, wenn nur die ganze Liste sicher sagt, welche gilt. */
  async function singleInfo(sessionId: SessionId): Promise<LocatedSession | undefined> {
    const watched = await transcripts
    if (!watched || !(await watched.canReadSingle(sessionId))) return undefined
    const info = await data.getSessionInfo(sessionId).catch(() => undefined)
    return info?.sessionId === sessionId ? info : undefined
  }

  /** Die Leseansicht fragt bei jeder neuen Nachricht. Niemals den zwischengespeicherten Ordner verwenden. */
  async function freshInfo(sessionId: SessionId): Promise<LocatedSession | undefined> {
    const single = await singleInfo(sessionId)
    if (single) return single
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

  /** Die laufenden Durchgänge je Umgebung. */
  const passes = sharedPasses<AbsolutePath, Session[]>()

  async function environmentSessions(
    environmentPath: AbsolutePath,
    { fresh = false }: { fresh?: boolean } = {}
  ): Promise<Session[]> {
    if (fresh) return listedSessions(environmentPath, ...(await readings(sessionList.fresh)))
    return passes.of(environmentPath, async () => listedSessions(environmentPath, ...(await readings())))
  }

  /**
   * Die Arbeitsordner der Sessions je Umgebung aus der letzten Meldung an ihre
   * Fenster (worktree-management/08), in einem Worktree mit Status (worktree-management/21):
   * Ändern sie sich, sehen die Worktrees gleich nach.
   */
  let pushedCwds = new Map<string, ReturnType<typeof placesOf>>()

  /** Die Sessions der Umgebung samt Zähler, für die Anfrage des Fensters. */
  async function environmentList(environmentPath: AbsolutePath): Promise<SessionList> {
    const counted = ++revision
    sendAnyway()
    const unavailable: SessionList = { revision: counted, sessions: [], unavailable: true }
    if (!enabled()) return unavailable
    const sessions = await environmentSessions(environmentPath)
    return enabled() ? { revision: counted, sessions, ...unreadAccounts(data) } : unavailable
  }

  /**
   * Gehört die Session zur Umgebung? Zuerst nur aus ihrer eigenen Datei: Der Bildschirm eines Terminals am Handy fragt
   * das bei jedem Bild, und die ganze Liste öffnet jeden Verlauf (remote-control/350). Sagt die Datei nicht Ja, zählt
   * die zwischengespeicherte Liste, sonst eine frische: Eine eben gestartete steht oft noch nicht darin.
   */
  async function sessionInEnvironment(environmentPath: AbsolutePath, sessionId: SessionId): Promise<boolean> {
    const folders = await visibleFoldersOf(environmentPath)
    if (folders.hiddenSessionIds?.has(sessionId)) return false
    const liveActivity = watchedActivity()
    const single = await singleInfo(sessionId)
    if (single && isSessionInside(folders, sessionId, [single], liveActivity)) return true
    return (
      isSessionInside(folders, sessionId, await sessionList.forAccess(accessReuseMs), liveActivity) ||
      isSessionInside(folders, sessionId, await sessionList.fresh(), liveActivity)
    )
  }

  /** Die Sessions aller offenen Umgebungen, auch ohne Fenster; ohne `fresh` aus dem vorhandenen Inventar. */
  async function openWindowSessions({ fresh = true }: { fresh?: boolean } = {}): Promise<Session[]> {
    const open = openEnvironments()
    if (!open.length) return []
    const read = await readings(fresh ? sessionList.fresh : sessionList.read)
    return (await Promise.all(open.map((path) => listedSessions(path, ...read)))).flat()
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
    const open = chosenEnvironments().map(foldersOf)
    const found = await readElsewhere({ open, known, hiddenSessionIds: hidden }, ...read)
    return enabled() ? found : []
  }

  async function sessionOverviews(): Promise<SessionOverviews> {
    if (!enabled()) return {}
    sendAnyway()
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
  const statusKnown = (): boolean => activity?.known() ?? false

  // Ob ein Stand für ein Fenster neu ist, vergleicht `sessionListDelivery` je Fenster.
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
    passes.changed()
    lists.touch()
  }

  /** Änderungen am Inventar, nicht bloß an Status oder Terminal. */
  function invalidateSessionMetadata(): void {
    sessionList.invalidate()
    invalidateTranscripts()
  }

  /** Alles aus den Verläufen neu lesen. */
  function invalidateTranscripts(): void {
    remembered?.forget()
    schedulePush()
  }

  /**
   * Liest sofort neu, meldet jedem Fenster den Stand und wartet darauf. Scheitert
   * das Lesen, steht das nur im Protokoll.
   */
  async function pushNow(): Promise<void> {
    // Ein laufendes Lesen kann vom Stand davor sein: `now` wartet es ab und liest dann frisch.
    sessionList.invalidate()
    passes.changed()
    sendAnyway()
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
      for (const { page, environment } of registry.environmentPages()) {
        if (!page.isClosed()) reportList(page, environment.path, { revision: counted, sessions: [], unavailable: true })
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
    const cwds: typeof pushedCwds = new Map()
    for (const { page, path, name, sessions } of state.windows) {
      cwds.set(path, placesOf(sessions))
      // Das Fenster kann inzwischen zu sein.
      if (page.isClosed()) continue
      reportList(page, path, { revision: state.revision, sessions, ...unreadAccounts(data) })
      registry.showAttention(page.pageId, name, sessions)
    }
    const before = pushedCwds
    pushedCwds = cwds
    for (const [path, now] of cwds) {
      const folders = changedFolders(before.get(path) ?? [], now)
      if (folders.length) sessionCwdsChanged(path, folders)
    }
    announceListed(state)
    const { start } = state
    if (start && !start.page.isClosed()) reportOverviews(start.page, start.overviews)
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
    listedNow: (id: SessionId): Promise<ListedNow | undefined> => watchedActivity().listedNow(id),
    listedAfresh: (id: SessionId): Promise<ListedNow | undefined> => watchedActivity().listedAfresh(id),
    whereabouts: (id: SessionId): Promise<Whereabouts> => watchedActivity().whereabouts(id),
    cwdInEnvironment,
    async attachCwd(root: AbsolutePath, id: SessionId, live?: AbsolutePath): Promise<string | undefined> {
      const cwd = live ?? (await cwdInEnvironment(root, id))
      if (cwd && activeFolder(root, cwd)) return cwd
    },
    inRemovedWorktree,
    continuationOf,
    lastTurnInterrupted,
    sessionIdOfAttachId: (id: string): Promise<SessionId | undefined> => watchedActivity().sessionIdOf(id),
    holdBackground: background.hold,
    holdStarting: (attachId: AttachId, id: SessionId): void => watchedActivity().holdStarting(attachId, id),
    forgetLocation,
    sessionHistory,
    hiddenSessionIds,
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
    onList,
    onListed,
    onStatusChecked: checked.on,
    statusKnown,
    /** Was über den Status nicht bekannt ist; `undefined`: Noch fragte niemand. */
    statusGaps: () => activity?.gaps(),
    unlistedAccounts: () => data.unreadAccounts?.() ?? [],
    /** Fragt Minimap überhaupt nach dem Status? Ohne einen freigegebenen Agenten mit Sessions nicht. */
    asksStatus: enabled,
    sessionRegister,
    watchNative: sessionSource.watchNative
  }
}

/** Die Sessions-Daten, wie `createSessions` sie anlegt. */
export type Sessions = ReturnType<typeof createSessions>
