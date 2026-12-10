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
import { createAutoSave } from '../explorer'
import { createLanguage } from '../i18n'
import type { MenuParts } from '../menu'
import type { Diagnostics } from '../ports/diagnostics'
import type { MenuHost } from '../ports/menu-host'
import { createQuit } from '../quit'
import { createSessions, sessionActions } from '../sessions'
import { createSidebarCollapsed, createSidebarTabs, createSidebarWidth } from '../sidebar'
import { createTerminals } from '../terminal'
import { messages, processLanguage } from '../../shared/i18n/current'
import { pathPlatformFor } from '../../shared/path-containment'
import { createSetupApprovals, createWorktreePreparation, createWorktrees } from '../git'
import { createLayoutStore, createLeave, type AppWindows, type WindowParts } from '../windows'
import type { AppShell, AppShellEvents } from '../ports/app-shell'
import { createEnvironmentOpener } from '../environment'
import { broadcaster } from '../page/publish'
import { ownTerminalDrain, terminalDrain } from './quit-drain'
import { quitFlow } from './quit-flow'
import { createLifecycle } from './lifecycle'
import { quitsWhenAllClosed, showsStartOnActivate } from './window-lifecycle'
import { folderLog, logUncaught, createStartReport, processStartClock, type StartClock } from '../diagnostics'
import { checkClaude, createClaudeReady, claudeStatusKeeper } from '../claude-check'
import { app as appContract } from '../../shared/contract/app'
import type { AppData } from '../ports/app-data'
import type { ClaudeCli } from '../ports/claude-cli'
import type { ClaudeData } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatcher } from '../ports/file-watcher'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles, PreparationFiles, WorktreeFiles } from '../ports/git-files'
import type { SetupShell } from '../ports/setup-shell'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'
import { createRouter } from '../ipc/router'
import { routeAll } from '../ipc/routes/all'
import { followWorkflow } from '../ipc/routes/workflow'
import { fromAppWindow, type AppIpcEvent } from '../ipc/sender'
import { detailOf, showNotice } from '../page/window-notice'
import type { Disposable } from '../ports/disposable'
import { createWindowScopes } from '../page/window-scope'
import { createBacklogSections, createBoard, createBoardPreferences, workflowConfigState } from '../workflow'

/** Was der Hauptprozess von außen bekommt. */
export interface AppParts {
  platform: HostPlatform
  files: EnvironmentFiles
  /** Der eine Wächter der App: Explorer, Board und die Dateien von Claude Code (technik/167). */
  watcher: FileWatcher
  gitFiles: GitFiles & WorktreeFiles & PreparationFiles
  /** `git` aus dem PATH, nur mit den Befehlen aus ADR 0016 und 0017. */
  gitCli: GitCli
  /** Die Shell für die Befehle, die einen neuen Worktree vorbereiten (worktree-management/06). */
  setupShell: SetupShell
  /** Der einzige Weg zur CLI: Alle Bausteine bekommen dieses Objekt. */
  cli: ClaudeCli
  /**
   * Die Terminals: unter Windows im PTY-Helfer, sonst im Hauptprozess. Startet
   * nichts von selbst, erst mit `warmUp` oder dem ersten Terminal.
   */
  pty(log: Logger): PtyPort
  /** Die Dateien der App im Ordner `userData`; den Ordner kennt erst die Hülle. */
  appData(file: AppFiles['file'], log: Logger): AppData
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
  claudeData: ClaudeData
}

/** Wie `appId` in electron-builder.yml: Taskleiste und Blinken gehören so zum Programm Minimap. */
const APP_USER_MODEL_ID = 'local.minimap'

/** So lange wartet das Beenden höchstens auf die Terminals, dann endet der Helfer trotzdem. */
const QUIT_WAIT_MS = 5_000
/** So lange darf ein Schritt beim Beenden höchstens dauern (`quit-flow.ts`). */
const QUIT_STEP_LIMIT_MS = 10_000
/** So lange wartet ein beschlossenes Beenden auf `will-quit`; danach gilt es als abgebrochen (app-rahmen/37). */
const QUIT_ALLOWED_LIMIT_MS = 10_000

/** Was ein Fehler beim Start braucht; füllt sich, während der Zusammenbau läuft. */
interface StartFailure {
  log?: Pick<Logger, 'error'>
  /** Die Meldung im Dialog, sobald es ihn gibt. */
  report?: (reason: string) => void
  lifecycle?: Disposable
}

/**
 * Ein Fehler beim Start (app-rahmen/37): protokollieren, melden, abbauen, mit 1
 * enden. Sonst bliebe ein Prozess ohne Fenster zurück, der die Instanz hält.
 * Vor dem Protokoll steht der Fehler nur auf der Konsole, vor den Dialogen
 * kommt keine Meldung.
 */
function failStart(error: unknown, at: StartFailure, shell: Pick<AppShell, 'exit'>): void {
  const log = at.log ?? folderLog(undefined)
  log.error('Start der App', error)
  try {
    at.report?.(error instanceof Error ? error.message : String(error))
  } finally {
    at.lifecycle?.dispose()
    shell.exit(1)
  }
}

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
    cli,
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
  const events = {
    on<E extends keyof AppShellEvents>(event: E, listener: AppShellEvents[E]): void {
      own(shell.on(event, listener))
    }
  }
  own(logUncaught(process, log))
  const { claudeData, dialog, shell: systemShell, clipboard } = logged(log)
  failure.report = (reason) =>
    dialog.fatal(messages().dialogs.appStart.failed, messages().dialogs.appStart.detail(reason, appFiles.logFolder()))
  const appData = parts.appData(appFiles.file, log)
  // Angemeldet vor den Bereichen der Fenster: Die Liste endet rückwärts, die
  // Terminals darin enden so vor dem Port. Der Abbau beendet jedes Terminal (und
  // unter Windows den Helfer).
  const pty = parts.pty(log)
  own({ dispose: () => pty.shutdown() })
  // Die Bereiche der Fenster: Tabelle und Protokoll leben in diesem Objekt (technik/156).
  const scopes = createWindowScopes(log.error)
  own(scopes)
  const { scopeOf } = scopes
  // Die Terminals und der Zugang zu den Sessions: ein Zustand für alle Fenster (sessions/48).
  const terminals = createTerminals({
    platform,
    pty,
    log,
    scopeOf,
    // Erst bei einem Start oder Anhängen gefragt; die Worktrees entstehen weiter unten.
    worktreeRootsOf: (environmentPath) => worktrees.rootsOf(environmentPath)
  })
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
  const language = createLanguage(appData, log, () => shell.preferredLanguages())
  const windows = parts.windows({
    // Der Rahmen der Fenster hängt vom System ab (app-rahmen/28).
    host: platform.id,
    appFiles,
    appData,
    language,
    dialog,
    scopeOf,
    leave,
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
    windows: { show: windows.showEnvironmentWindow, showRecent: windows.updateStartWindow }
  })
  const claudeReady = createClaudeReady()
  const diagnostics = parts.diagnostics(appFiles, log)
  const autoSave = createAutoSave({ appData, broadcast, log })
  const sidebarCollapsed = createSidebarCollapsed({ appData, broadcast, log })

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
      (await workflowConfigState(appData, files, environmentPath, processLanguage())).config.worktreeLocation,
    // Der Basisordner des Boards (worktree-management/12): Dort sucht er, was im Worktree eines Features committet ist.
    rootOf: async (environmentPath) =>
      (await workflowConfigState(appData, files, environmentPath, processLanguage())).config.root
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
    isStopping: terminals.isStopping,
    recentEnvironments: opener.recentEnvironments,
    worktreeRootsOf: worktrees.rootsOf,
    removedWorktreesOf: worktrees.removedOf,
    sessionCwdsChanged: worktrees.sessionsChanged,
    onFocus: (listener) => shell.on('browser-window-focus', listener),
    log
  })
  own(sessions)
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
    () => checkClaude(platform, cli),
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
        leave,
        quit,
        registry,
        scopes,
        system,
        menus: parts.menus,
        appData,
        appFiles,
        list: sessions,
        opener,
        language,
        claudeReady,
        autoSave,
        sidebarWidth: createSidebarWidth({ appData, broadcast, log }),
        sidebarCollapsed,
        sidebarTabs: createSidebarTabs(appData, log),
        layouts: createLayoutStore(appData, log),
        backlog: createBacklogSections(appData, log),
        preferences: createBoardPreferences({ appData, broadcast, log }),
        log,
        startReport
      })
    )
  }

  /** Was von außen am Board geschieht (workflow.json, Vorlagen), erfahren die Fenster (technik/165). */
  function followBoard(): void {
    own(followWorkflow({ files, board, appData, appFiles, scopeOf, log }))
  }

  shell.useDarkTheme()

  // Was eine Seite belegt, endet mit ihr: siehe `page/window-scope.ts`.
  own(scopes.track(shell))
  // Beim Beenden: Terminals trennen, währenddessen die Aufzeichnung speichern,
  // dann höchstens `QUIT_WAIT_MS` auf die Terminals warten.
  const drain = terminalDrain({
    pty,
    detachAll: terminals.detachAllTerminals,
    pendingExits: terminals.pendingTerminalExits,
    waitMs: QUIT_WAIT_MS
  })
  ownTerminalDrain(own, drain, [{ name: 'diagnostics.stop', shutdown: diagnostics.finishDiagnostics }])
  // Ein Ablauf für das Beenden: Rückfrage, Schritte aus der Liste, genau ein app.quit() (technik/120).
  const quitting = quitFlow(
    { on: events.on, quit: shell.quit.bind(shell) },
    {
      ask: () =>
        quit.mayQuit({ ...actions.stop, openSessions: sessions.openWindowSessions, dialog, windows: registry, log }),
      // Ohne Umgebung und ohne Stoppen gibt es nichts zu fragen; dann hält nichts das Beenden an.
      quiet: () => registry.environmentPages().length === 0 && !terminals.anyStopping(),
      steps: lifecycle.quitSteps,
      log,
      stepLimitMs: QUIT_STEP_LIMIT_MS,
      allowedLimitMs: QUIT_ALLOWED_LIMIT_MS
    }
  )

  // Ein zweiter Start holt das vorhandene Fenster nach vorn (F-2), nicht während des Beendens.
  events.on('second-instance', () => {
    if (shell.isReady() && !quitting.isQuitting()) windows.bringAppToFront()
  })

  shell
    .whenReady()
    .then(() => {
      // Abgebaut, bevor die Hülle bereit war: nichts mehr anmelden.
      if (lifecycle.disposed) return
      startReport.ready()
      // Die Seite bekommt kein Recht, sie zeigt nur eigene Seiten. Auch Zwischenablage
      // und Links laufen über den Vertrag, nicht über `navigator.clipboard`.
      own(shell.restrictPermissions(() => false))
      language.useChosenLanguage()
      // Unter Windows steht der Helfer für alle Terminals bereit, bevor das erste anhängt.
      pty.warmUp()
      handleRequests()
      followBoard()
      own(
        parts.menu({
          menus: parts.menus,
          shell,
          platform,
          appFiles,
          autoSave,
          opener,
          broadcast,
          diagnostics,
          host: system,
          windows,
          registry,
          language,
          claudeReady,
          sidebar: sidebarCollapsed,
          log
        })
      )
      windows.showStartWindow()
      startReport.window(registry.startPage()?.id)
      // Nach dem ersten Fenster: Es lädt seine Projekte, während `claude` antwortet.
      claudeStatus.start()
      // Erst nach „bereit“: Wer die App ohne Fenster aktiviert (macOS), bekommt die Startseite.
      events.on('activate', () => {
        if (!quitting.isQuitting() && showsStartOnActivate(registry.pages().length)) windows.showStartWindow()
      })
    })
    .catch((error: unknown) => failStart(error, failure, shell))

  // Auf macOS bleibt die App ohne Fenster im Dock, sonst endet sie über den Ablauf (mit Rückfrage).
  events.on('window-all-closed', () => {
    if (quitsWhenAllClosed(platform.id)) quitting.request()
  })
  return lifecycle
}
