/**
 * Zusammenbau der App: Aus den Bausteinen von außen (Plattform, Dateien, Wächter,
 * CLI, PTY, App-Daten, Fenster, Menüs, Aufzeichnung) und der Hülle (`ports/app-shell.ts`) entsteht
 * der Hauptprozess. `compose` importiert keinen Adapter (technik/168): Die echten
 * Bausteine baut `app/host-parts.ts`; `main/index.ts` nimmt sie, der E2E-Einstieg
 * ersetzt einzelne davon, der Unit-Test alle. Kein anderes Modul holt sich ein
 * fertiges Plattform-Objekt.
 *
 * Was der Zusammenbau anmeldet, gibt er beim Abbau wieder frei (technik/123):
 * Routen, Ereignisse der Hülle, Rechte und die eigenen Zuhörer, dazu die
 * Zuhörer des Menüs, die Zeitgeber der Sessions und den PTY-Helfer (technik/148).
 * Alles steht in einer Liste (`lifecycle.ts`, technik/163); das Beenden der App
 * leitet seine Schritte daraus ab und endet mit dem Abbau.
 */
import { createAppFiles, type AppFiles, type SystemHost } from '../host'
import {
  createCanvasWatch,
  createExplorerWatch,
  createFileSearch,
  createPreviewTickets,
  createPreviewWatch,
  guardPreviewFrames,
  handlePreviewScheme
} from '../explorer'
import {
  createBranchWatch,
  createCheckoutWatch,
  createSetupApprovals,
  createWorktreePreparation,
  createNativeFolders,
  createWorktrees
} from '../git'
import { createLanguage } from '../i18n'
import type { MenuParts } from '../menu'
import type { Diagnostics } from '../ports/diagnostics'
import type { MenuHost } from '../ports/menu-host'
import { createQuit, runningShells } from '../quit'
import type { NativeAgentProvider } from '../ports/native-agent-provider'
import { createNativeSessions, createSessions, sessionActions } from '../sessions'
import { createAppInbox } from './inbox-parts'
import { createSettings } from '../settings'
import { createTerminals } from '../terminal'
import { messages } from '../../shared/i18n/current'
import { sameFolder, pathPlatformFor } from '../../shared/path-containment'
import { gitFolder } from '../../shared/git/worktrees'
import { createLayoutStore, createLeave, createWorkspaceLibrary, type AppWindows, type WindowParts } from '../windows'
import type { AppShell, AppShellEvents } from '../ports/app-shell'
import { createEnvironmentOpener } from '../environment'
import { broadcaster } from '../page/publish'
import { ownTerminalDrain, quitWaitMs, terminalDrain } from './quit-drain'
import { quitFlow } from './quit-flow'
import { createLifecycle } from './lifecycle'
import { quitsWhenAllClosed, showsStartOnActivate } from './window-lifecycle'
import { folderLog, logUncaught, createStartReport, processStartClock, type StartClock } from '../diagnostics'
import { checkClaude, createClaudeReady, claudeStatusKeeper } from '../claude-check'
import { app as appContract } from '../../shared/contract/app'
import type { AppData } from '../ports/app-data'
import type { AgentProvider, AgentSessions } from '../ports/agent-provider'
import type { SessionPreferences } from '../ports/claude-data'
import { sessionParts } from './session-parts'
import { failStart, type StartFailure } from './start-failure'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { AutopilotQuestionRuns } from '../ports/autopilot-questions'
import type { OpenInboxJournal } from '../ports/inbox-journal'
import type { FileWatcher } from '../ports/file-watcher'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles, PreparationFiles, WorktreeFiles } from '../ports/git-files'
import type { SetupShell } from '../ports/setup-shell'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'
import { createRouter } from '../ipc/router'
import { routeAll } from '../ipc/routes/all'
import { fromAppWindow, type AppIpcEvent } from '../ipc/sender'
import { detailOf, showNotice } from '../page/window-notice'
import type { Disposable } from '../ports/disposable'
import type { Page } from '../ports/page'
import { createWindowScopes } from '../page/window-scope'
import { guardEveryPage } from '../page/page-guards'
import { createBoard, followWorkflow, workflowState } from '../workflow'

/** Was der Hauptprozess von außen bekommt. */
export interface AppParts {
  platform: HostPlatform
  files: EnvironmentFiles
  /** Der eine Wächter der App: Explorer, Board und die Dateien von Claude Code (technik/167). */
  watcher: FileWatcher
  inboxJournal(file: AppFiles['file']): OpenInboxJournal
  autopilotQuestions?: AutopilotQuestionRuns
  gitFiles: GitFiles & WorktreeFiles & PreparationFiles
  /** `git` aus dem PATH, nur mit den Befehlen aus ADR 0016 und 0017. */
  gitCli: GitCli
  /** Die Shell für die Befehle, die einen neuen Worktree vorbereiten (worktree-management/06). */
  setupShell: SetupShell
  /**
   * Die Terminals: unter Windows im PTY-Helfer, sonst im Hauptprozess. Startet
   * nichts von selbst, erst mit `warmUp` oder dem ersten Terminal.
   */
  pty(log: Logger, appFiles: AppFiles): PtyPort
  /** Die Dateien der App im Ordner `userData`; den Ordner kennt erst die Hülle. */
  appData(file: AppFiles['file'], log: Logger): AppData
  nativeProvider(appFiles: AppFiles): NativeAgentProvider & Disposable
  /** Die Fenster der App (`windows/windows.ts` über den Port `WindowHost`). */
  windows(parts: WindowParts): AppWindows
  /** Das native Menü und die Kontextmenüs (Port `MenuHost`, technik/169). */
  menus: MenuHost
  /** Das Menü der App (`menu/menu.ts`); der Abbau nimmt seine Zuhörer ab. */
  menu(parts: MenuParts): Disposable
  /** Die Performance-Aufzeichnung im Ordner `diagnostics` der App-Daten (Port `Diagnostics`). */
  diagnostics(appFiles: Pick<AppFiles, 'file' | 'info'>, log: Pick<Logger, 'error'>): Diagnostics
  /**
   * Die Teile, die ins Protokoll schreiben. Den Ordner der Protokolle kennt erst
   * die Hülle; `compose` legt das Protokoll an und baut damit diese Teile (technik/147).
   */
  logged(log: Logger): LoggedParts
  /** Die Uhr für die Zeile `start`; nur Tests geben eine andere (technik/151). */
  startClock?: StartClock
}

/** Was `AppParts.logged` mit dem Protokoll baut. */
interface LoggedParts extends SystemHost {
  agentProvider: AgentProvider & { sessions: AgentSessions }
  sessionPreferences: SessionPreferences
}

/** Wie `appId` in electron-builder.yml: Taskleiste und Blinken gehören so zum Programm Minimap. */
const APP_USER_MODEL_ID = 'local.minimap'

/** So lange darf ein Schritt beim Beenden höchstens dauern (`quit-flow.ts`). */
const QUIT_STEP_LIMIT_MS = 10_000
/** So lange wartet ein beschlossenes Beenden auf `will-quit`; danach gilt es als abgebrochen (app-rahmen/37). */
const QUIT_ALLOWED_LIMIT_MS = 10_000

/**
 * Baut den Hauptprozess und startet ihn, sobald die Hülle bereit ist. Einmal je
 * Prozess; der Abbau gibt frei, was der Zusammenbau angemeldet hat.
 */
export function compose(parts: AppParts, shell: AppShell<AppIpcEvent>): Disposable {
  // Vor jedem Fenster und vor allem Weiteren, wie vorher in index.ts.
  if (parts.platform.id === 'win32') shell.setAppUserModelId(APP_USER_MODEL_ID)
  // Nur eine Instanz je Profil: Zwei schrieben dieselben Dateien und öffneten
  // dieselben Sessions doppelt. Der zweite Start endet sofort.
  if (!shell.requestSingleInstance()) {
    shell.exit(0)
    return { dispose() {} }
  }
  const failure: StartFailure = {}
  try {
    return build(parts, shell, failure)
  } catch (error) {
    failStart(error, failure, shell)
    return failure.lifecycle ?? { dispose() {} }
  }
}

/** Der Zusammenbau nach der Instanz; ein Fehler darin endet in `failStart`. */
function build(
  {
    platform,
    files,
    watcher,
    gitFiles,
    gitCli,
    setupShell,
    logged,
    startClock = processStartClock,
    ...parts
  }: AppParts,
  shell: AppShell<AppIpcEvent>,
  failure: StartFailure
): Disposable {
  // So früh wie möglich: Auch Fehler beim Start landen in der Datei.
  // Vor dem Protokoll: Die Ordner der App kennt sonst nur die Hülle.
  const appFiles = createAppFiles(shell.info())
  // Das eine Protokoll des Prozesses; jeder Teil bekommt es von hier (technik/147).
  const log = folderLog(appFiles.logFolder())
  failure.log = log
  // Die eine Liste der Ressourcen: Abbau und Beenden entstehen daraus (technik/163).
  const lifecycle = createLifecycle(log)
  failure.lifecycle = lifecycle
  const { own } = lifecycle
  /** Die Ereignisse der Hülle, so angemeldet, dass der Abbau sie wieder abmeldet. */
  const on = <E extends keyof AppShellEvents>(event: E, listener: AppShellEvents[E]): void =>
    void own(shell.on(event, listener))
  own(logUncaught(process, log))
  const { agentProvider, sessionPreferences, dialog, shell: systemShell, clipboard } = logged(log)
  const { cli, data: claudeData, attach } = sessionParts(agentProvider.sessions, sessionPreferences)
  failure.report = (reason) =>
    dialog.fatal(messages().dialogs.appStart.failed, messages().dialogs.appStart.detail(reason, appFiles.logFolder()))
  const appData = parts.appData(appFiles.file, log)
  // Angemeldet vor den Bereichen der Fenster: Die Liste endet rückwärts, die
  // Terminals darin enden so vor dem Port. Der Abbau beendet jedes Terminal (und
  // unter Windows den Helfer).
  const pty = parts.pty(log, appFiles)
  own({ dispose: () => pty.shutdown() })
  // Die Bereiche der Fenster: Tabelle und Protokoll leben in diesem Objekt (technik/156);
  // jeder Bereich ist ein Kind der Liste und endet spätestens mit ihr (technik/177).
  const scopes = createWindowScopes(log.error, lifecycle)
  const { scopeOf } = scopes
  // Die Terminals und der Zugang zu den Sessions: ein Zustand für alle Fenster (sessions/48).
  const terminals = createTerminals({
    attachSession: attach,
    pty,
    log,
    scopeOf,
    // Erst bei einem Start oder Anhängen gefragt; die Worktrees entstehen weiter unten.
    worktreeRootsOf: (environmentPath) => worktrees.rootsOf(environmentPath)
  })
  const { inbox, inboxDelivery, inboxWriter, autopilotInbox, watchInbox } = createAppInbox(
    { files, watcher, log, gitFiles, appFiles, agentProvider, terminals, platform: platform.id },
    parts.inboxJournal(appFiles.file),
    () => sessions,
    parts.autopilotQuestions
  )
  own(inbox)
  own(inboxDelivery)
  const startReport = createStartReport(log, startClock)
  // Was die Rückfragen und das Board sich merken, gehört zu dieser einen Instanz (technik/170).
  const leave = createLeave()
  const quit = createQuit(leave)
  const board = createBoard({
    files,
    watcher,
    scopeOf,
    log,
    // Das Board liest auch die aktiven Worktrees (worktree-management/12); sie entstehen weiter unten.
    worktreesOf: (environmentPath) => worktrees.viewsOf(environmentPath)
  })

  // Was der Hauptprozess hält, entsteht hier und wird weitergereicht (technik/124).
  const system: SystemHost = { dialog, shell: systemShell, clipboard }
  // Die Tickets der HTML-Vorschau: Die Vorschau stellt sie aus, das Schema löst sie ein, der Wächter prüft sie.
  const previewTickets = createPreviewTickets()
  // Die Fenster entstehen erst nach der Sprache; gemeldet wird eine Einstellung nur, wenn es sie gibt.
  const settings = createSettings({ appData, broadcast: (entry, value) => broadcast(entry, value), log })
  const language = createLanguage(settings, () => shell.preferredLanguages())
  // Erst beim Schließen oder Wechseln gelesen; `registry` steht dann längst (terminal/44).
  const mayCloseShells = async (page: Page): Promise<boolean> => {
    const count = await runningShells(terminals, page)
    return !count || quit.askCloseWindow(page, count, { dialog, scopeOf, windows: registry })
  }
  const windows = parts.windows({
    // Der Rahmen der Fenster hängt vom System ab (app-rahmen/28).
    host: platform.id,
    appFiles,
    appData,
    language,
    dialog,
    scopeOf,
    leave,
    mayCloseShells,
    onEnvironmentOpen: (root) => watchInbox(root, (ids) => registry.showInboxAttention?.(root, ids)),
    log,
    workAreas: () => shell.workAreas(),
    // Erst beim Schließen eines Fensters gefragt; der Ablauf steht weiter unten.
    quitting: () => quitting.isQuitting()
  })
  const registry = windows.registry
  const broadcast = broadcaster(() => registry.pages())
  const opener = createEnvironmentOpener({
    appData,
    dialog,
    registry,
    windows: { show: windows.showEnvironmentWindow, showRecent: windows.updateStartWindow },
    mayCloseShells
  })
  const claudeReady = createClaudeReady()
  const diagnostics = parts.diagnostics(appFiles, log)
  // Vor `ready`; die Berichte bleiben auf dem Rechner (technik/183).
  diagnostics.startCrashReports()

  // Die Worktrees der Umgebungen (worktree-management/08): Ihre Ordner gehören zur Zuordnung der Sessions.
  const worktrees = createWorktrees({
    cli: gitCli,
    files: gitFiles,
    platform: pathPlatformFor(platform.id),
    appData,
    log,
    rootsChanged: () => sessions.schedulePush(),
    // Der Ort aus „Workflow konfigurieren“ (worktree-management/05): aus dem Repository oder lokal.
    locationOf: async (environmentPath) =>
      (await workflowState({ appData, files }, gitFolder(environmentPath))).config.worktreeLocation,
    // Der Basisordner des Boards (worktree-management/12): Dort sucht er, was im Worktree eines Features committet ist.
    rootOf: async (environmentPath) => (await workflowState({ appData, files }, gitFolder(environmentPath))).config.root
  })
  // Die Vorbereitung neuer Worktrees (worktree-management/06); beim Beenden bricht sie laufende Befehle ab.
  const preparation = own(
    createWorktreePreparation({
      cli: gitCli,
      files: gitFiles,
      setup: setupShell,
      platform: pathPlatformFor(platform.id),
      // Befehle aus dem Repo erst nach Zustimmung je Ordner (Q34), gemerkt im Benutzerdatenordner.
      approvals: createSetupApprovals(appData, log, pathPlatformFor(platform.id))
    })
  )
  // Ändern sich die Worktrees einer Umgebung, liest ihr Board neu und beobachtet deren Ticket-Ordner.
  own(worktrees.onViewsChanged((environmentPath) => board.watch.worktreesChanged(environmentPath)))
  const sessions = createSessions({
    platform,
    cli,
    data: claudeData,
    appData,
    registry,
    isAttached: terminals.isAttached,
    onAttachmentsChanged: terminals.onAttachmentsChanged,
    sessionCleared: terminals.clearedTerminal,
    isStopping: terminals.isStopping,
    recentEnvironments: opener.recentEnvironments,
    knownInboxSessions: inboxDelivery.knownSessionIds,
    worktreeRootsOf: worktrees.rootsOf,
    removedWorktreesOf: worktrees.removedOf,
    sessionCwdsChanged: worktrees.sessionsChanged,
    onFocus: (listener) => shell.on('browser-window-focus', listener),
    log
  })
  own(sessions)
  const nativeFolders = createNativeFolders({
    platform: pathPlatformFor(platform.id),
    linked: worktrees.linkedFolders,
    realPath: gitFiles.realPath,
    directoryId: gitFiles.directoryId,
    reserve: worktrees.reserveShellFolder,
    async occupied(root) {
      const active = await sessions.environmentSessions(root, { fresh: true })
      return (path) =>
        terminals.isStartingIn(path) ||
        active.some(
          (item) =>
            sameFolder(item.worktree ?? item.cwd, path, pathPlatformFor(platform.id)) &&
            (item.location !== 'nowhere' || terminals.isResuming(item.id))
        )
    }
  })
  const nativeSessions = own(createNativeSessions(appData, own(parts.nativeProvider(appFiles)), nativeFolders, files))
  // Die Bündel für Fortsetzen, Beenden, Umbenennen und Archivieren baut das Modul Sessions.
  const actions = sessionActions(sessions, {
    platform,
    cli,
    data: claudeData,
    files,
    dialog,
    scopeOf,
    terminals,
    worktrees
  })

  // Claude Code wird im Hintergrund geprüft; kein Fenster wartet darauf (app-rahmen/32).
  const claudeStatus = claudeStatusKeeper(
    () => checkClaude(platform, cli, log),
    (status) => {
      claudeReady.set(status.state === 'ok')
      broadcast(appContract.claudeStatusChanged, status)
    },
    (error) => log.error('Claude Code prüfen', error)
  )

  /** Alle Anfragen der Oberfläche laufen über den Vertrag (`shared/contract`). */
  const router = createRouter(shell.ipc, fromAppWindow(windows), log.error, (sender, error) =>
    showNotice(dialog, sender, { message: messages().failures.router.messageFailed, detail: detailOf(error) })
  )

  function handleRequests(): void {
    const checkouts = createCheckoutWatch()
    own(
      routeAll(router, {
        platform,
        cli,
        claudeStatus,
        data: claudeData,
        sessionIdOf: sessions.sessionIdOfAttachId,
        pty,
        terminals,
        sessions: actions,
        nativeSessions,
        windows: {
          showStartPage: windows.showStartWindow,
          showMenu: (page, point) => parts.menus.popupAppMenu(page, point)
        },
        gitFiles,
        gitCli,
        worktrees: { ...worktrees, prepare: preparation.prepare, expectsSetup: preparation.expectsSetup },
        files,
        watcher,
        board,
        inbox,
        inboxDelivery,
        inboxWriter,
        autopilotInbox,
        leave,
        quit,
        registry,
        scopes,
        explorers: createExplorerWatch({ files, watcher, scopeOf, log }),
        previews: createPreviewWatch({ files, scopeOf, log, tickets: previewTickets }),
        canvases: createCanvasWatch({ files, scopeOf, log }),
        searches: createFileSearch(),
        branches: createBranchWatch(checkouts),
        checkouts,
        system,
        menus: parts.menus,
        appData,
        appFiles,
        list: sessions,
        opener,
        language,
        claudeReady,
        settings,
        layouts: createLayoutStore(appData, log),
        workspaceLibrary: createWorkspaceLibrary(appData, log),
        log,
        startReport
      })
    )
  }

  shell.useDarkTheme()

  // Was eine Seite belegt, endet mit ihr: siehe `page/window-scope.ts`.
  own(scopes.track(shell))
  // Kein Weg weg von der App, kein neues Fenster, kein `webview`: für jede Seite an einer Stelle (technik/182).
  own(guardEveryPage(shell))
  // Die Rahmen der HTML-Vorschau kommen nur zu einem gültigen Ticket; ein Link wird zur Anfrage (html-vorschau 4.3).
  own(guardPreviewFrames(shell, { tickets: previewTickets, log }))
  // Beim Beenden: Terminals trennen, währenddessen die Aufzeichnung speichern,
  // dann höchstens `quitWaitMs` auf die Terminals warten.
  const drain = terminalDrain({
    pty,
    detachAll: terminals.detachAllTerminals,
    pendingExits: terminals.pendingTerminalExits,
    waitMs: quitWaitMs(platform.id)
  })
  ownTerminalDrain(own, drain, [{ name: 'diagnostics.stop', shutdown: diagnostics.finishDiagnostics }])
  // Ein Ablauf für das Beenden: Rückfrage, Schritte aus der Liste, genau ein app.quit() (technik/120).
  const quitting = quitFlow(
    { on, quit: shell.quit.bind(shell) },
    {
      ask: () =>
        quit.mayQuit({
          ...actions.stop,
          openSessions: sessions.openWindowSessions,
          runningShells: () => runningShells(terminals),
          runningInboxTurns: inboxDelivery.runningCount,
          dialog,
          windows: registry,
          log
        }),
      // Ohne Umgebung und ohne Stoppen gibt es nichts zu fragen; dann hält nichts das Beenden an.
      quiet: () =>
        registry.environmentPages().length === 0 && !terminals.anyStopping() && !inboxDelivery.runningCount(),
      steps: lifecycle.quitSteps,
      log,
      stepLimitMs: QUIT_STEP_LIMIT_MS,
      allowedLimitMs: QUIT_ALLOWED_LIMIT_MS
    }
  )

  // Ein zweiter Start holt das vorhandene Fenster nach vorn (F-2), nicht während des Beendens.
  on('second-instance', () => {
    if (shell.isReady() && !quitting.isQuitting()) windows.bringAppToFront()
  })

  shell
    .whenReady()
    .then(() => {
      // Abgebaut, bevor die Hülle bereit war: nichts mehr anmelden.
      if (!lifecycle.alive) return
      startReport.ready()
      // Die Seite bekommt kein Recht, sie zeigt nur eigene Seiten. Auch Zwischenablage
      // und Links laufen über den Vertrag, nicht über `navigator.clipboard`.
      own(shell.restrictPermissions(() => false))
      // Vor dem ersten Fenster: Die Vorschau zeigt HTML über dieses Schema.
      own(handlePreviewScheme(shell, files, previewTickets))
      language.useChosenLanguage()
      // Unter Windows steht der Helfer für alle Terminals bereit, bevor das erste anhängt.
      pty.warmUp()
      handleRequests()
      // Änderungen an workflow.json und Vorlagen gehen an alle Fenster (technik/165).
      own(followWorkflow({ files, board, appData, appFiles, log }))
      own(
        parts.menu({
          menus: parts.menus,
          shell,
          platform,
          appFiles,
          settings,
          opener,
          broadcast,
          diagnostics,
          host: system,
          windows,
          registry,
          language,
          claudeReady,
          log
        })
      )
      windows.showStartWindow()
      startReport.window(registry.startPage()?.id)
      // Nach dem ersten Fenster: Es lädt seine Projekte, während `claude` antwortet.
      claudeStatus.start()
      // Erst nach „bereit“: Wer die App ohne Fenster aktiviert (macOS), bekommt die Startseite.
      on('activate', () => {
        if (!quitting.isQuitting() && showsStartOnActivate(registry.pages().length)) windows.showStartWindow()
      })
    })
    .catch((error: unknown) => failStart(error, failure, shell))

  // Auf macOS bleibt die App ohne Fenster im Dock, sonst endet sie über den Ablauf (mit Rückfrage).
  on('window-all-closed', () => {
    if (quitsWhenAllClosed(platform.id)) quitting.request()
  })
  return lifecycle
}
