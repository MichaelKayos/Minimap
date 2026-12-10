/**
 * Zusammenbau der App: Aus den Bausteinen von außen (Plattform, Dateien von
 * Claude Code) und der Hülle (`ports/app-shell.ts`) entsteht der Hauptprozess.
 * `main/index.ts` ruft das mit den echten Bausteinen auf (`app/host-parts.ts`),
 * der E2E-Einstieg mit Ersatzteilen aus `tests/fakes/`, der Unit-Test mit einer
 * falschen Hülle. Kein anderes Modul holt sich ein fertiges Plattform-Objekt.
 *
 * Was der Zusammenbau anmeldet, gibt er beim Abbau wieder frei (technik/123):
 * Routen, Ereignisse der Hülle, Rechte und die eigenen Zuhörer, dazu die
 * Zuhörer des Menüs, die Zeitgeber der Sessions und den PTY-Helfer (technik/148).
 * Alles steht in einer Liste (`lifecycle.ts`, technik/163); das Beenden der App
 * leitet seine Schritte daraus ab und endet mit dem Abbau.
 */
import { setTimeout as pause } from 'node:timers/promises'
import { createAppFiles } from '../host/app-files'
import { createAppData } from '../adapters/app-data'
import { createAutoSave } from '../explorer/auto-save'
import { createDiagnostics } from '../diagnostics/diagnostics'
import { createLanguage } from '../i18n/language'
import { installMenu } from '../menu/menu'
import { mayQuit } from '../quit/quit'
import type { RenameDependencies } from '../rename/rename'
import { isResuming, type ResumeDependencies } from '../sessions/resume'
import { createSessions } from '../sessions'
import { createSidebarCollapsed } from '../sidebar/sidebar-collapsed'
import { createSidebarTabs } from '../sidebar/sidebar-tabs'
import { createLayoutStore } from '../windows/layout-store'
import { createSidebarWidth } from '../sidebar/sidebar-width'
import { anyStopping, isStopping, type StopDependencies } from '../quit/stop'
import {
  detachAllTerminals,
  isAttached,
  onAttachmentsChanged,
  pendingTerminalExits,
  terminalForRenaming
} from '../terminal/terminals'
import { messages } from '../../shared/i18n/current'
import { createWindows, showAppMenuOn } from '../windows/windows'
import type { AppShell, AppShellEvents } from '../ports/app-shell'
import { createEnvironmentOpener } from '../environment/open-environment'
import { broadcaster } from '../page/publish'
import { ownTerminalDrain, terminalDrain } from './quit-drain'
import { quitFlow } from './quit-flow'
import { createLifecycle } from './lifecycle'
import { followWindowLifecycle } from './window-lifecycle'
import { folderLog, logUncaught } from '../diagnostics/logger'
import { createStartReport, processStartClock, type StartClock } from '../diagnostics/start-report'
import { allowsPermission } from '../windows/permissions'
import { claudeCli } from '../adapters/claude-cli'
import { checkClaude } from '../claude-check/claude-check'
import { createClaudeReady } from '../claude-check/claude-ready'
import { claudeStatusKeeper } from '../claude-check/claude-status'
import { app as appContract } from '../../shared/contract/app'
import type { ClaudeData } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { GitFiles } from '../ports/git-files'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { SystemHost } from '../host/system-host'
import { createRouter } from '../ipc/router'
import { ptyPortFor } from './pty-spawner'
import { unixPty } from '../adapters/node-pty/unix'
import { windowsPty } from '../adapters/node-pty/win32/pty'
import { routeAll } from '../ipc/routes/all'
import { followWorkflow } from '../ipc/routes/workflow'
import { fromAppWindow, type AppIpcEvent } from '../ipc/sender'
import { detailOf, showNotice } from '../windows/window-notice'
import type { Disposable } from '../ports/disposable'
import { createWindowScopes } from '../page/window-scope'
import { createBacklogSections } from '../workflow/backlog-sections'
import { createBoardPreferences } from '../workflow/preferences'

/** Was der Hauptprozess von außen bekommt. */
export interface AppParts {
  platform: HostPlatform
  files: EnvironmentFiles
  gitFiles: GitFiles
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
  { platform, files, gitFiles, logged, startClock = processStartClock }: AppParts,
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
  const appData = createAppData(appFiles.file, log)
  // Unter Windows laufen Terminals in einem eigenen Prozess. Der Port startet
  // nichts von selbst: erst mit `warmUp` oder dem ersten Terminal. Angemeldet vor
  // den Bereichen der Fenster: Die Liste endet rückwärts, die Terminals darin
  // enden so vor dem Port. Der Abbau beendet den Helfer und jedes Terminal darin.
  const pty = ptyPortFor(platform.id, { windows: windowsPty(log), unix: unixPty(log) })
  own({ dispose: () => pty.shutdown() })
  // Die Bereiche der Fenster: Tabelle und Protokoll leben in diesem Objekt (technik/156).
  const scopes = createWindowScopes(log.error)
  own(scopes)
  const { scopeOf } = scopes
  const startReport = createStartReport(log, startClock)

  // Was der Hauptprozess hält, entsteht hier und wird weitergereicht (technik/124).
  const system: SystemHost = { dialog, shell: systemShell, clipboard }
  const language = createLanguage(appData, log)
  const windows = createWindows({
    // Der Rahmen der Fenster hängt vom System ab (app-rahmen/28).
    host: platform.id,
    appFiles,
    appData,
    language,
    dialog,
    scopeOf,
    log,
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
  const diagnostics = createDiagnostics(appFiles, log)
  const autoSave = createAutoSave({ appData, broadcast, log })
  const sidebarCollapsed = createSidebarCollapsed({ appData, broadcast, log })

  // Der einzige Weg zur CLI: Alle Bausteine bekommen dieses Objekt.
  const cli = claudeCli(platform)

  const sessions = createSessions({
    platform,
    cli,
    data: claudeData,
    appData,
    registry,
    isAttached,
    isStopping,
    recentEnvironments: opener.recentEnvironments,
    onFocus: (listener) => shell.on('browser-window-focus', listener),
    log
  })
  own(sessions)
  const {
    continuationOf,
    environmentSessions,
    forgetLocation,
    invalidateSessionMetadata,
    listedAfresh,
    schedulePush,
    sessionIdOfAttachId
  } = sessions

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
  const router = createRouter(shell.ipc, fromAppWindow(windows.isAppPage), log.error, (sender, error) =>
    showNotice(dialog, sender, { message: messages().failures.router.messageFailed, detail: detailOf(error) })
  )

  const resumeDependencies: ResumeDependencies = {
    cli,
    files,
    whereabouts: sessions.whereabouts,
    cwdInEnvironment: sessions.cwdInEnvironment,
    sessionIdOf: sessionIdOfAttachId,
    continuationOf,
    scopeOf
  }

  const stopDependencies: StopDependencies = {
    platform,
    cli,
    listedNow: sessions.listedNow,
    listedAfresh,
    continuationOf,
    pushNow: sessions.pushNow,
    forgetLocation,
    schedulePush
  }

  const renameDependencies: RenameDependencies = {
    sessionsOf: (path) => environmentSessions(path, { fresh: true }),
    listedAfresh,
    continuationOf,
    isChanging: (sessionId) => isResuming(sessionId) || isStopping(sessionId),
    terminalOf: terminalForRenaming,
    writeTitle: (sessionId, title, dir) => claudeData.renameSession(sessionId, title, dir),
    schedulePush: invalidateSessionMetadata,
    pause: (milliseconds) => pause(milliseconds)
  }

  function handleRequests(): void {
    own(
      routeAll(router, {
        platform,
        cli,
        claudeStatus,
        data: claudeData,
        sessionIdOf: sessionIdOfAttachId,
        pty,
        sessions: {
          resume: resumeDependencies,
          stop: { ...stopDependencies, dialog, scopeOf },
          rename: renameDependencies,
          archive: {
            sessionsOf: (path) => environmentSessions(path, { fresh: true }),
            archive: (sessionId, dir) => claudeData.archiveSession(sessionId, dir),
            schedulePush: invalidateSessionMetadata
          }
        },
        windows: {
          showStartPage: windows.showStartWindow,
          showMenu: (page, point) => showAppMenuOn(platform.id, page, point)
        },
        gitFiles,
        files,
        registry,
        scopes,
        system,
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
    own(followWorkflow({ files, appData, appFiles, scopeOf, log }))
  }

  /** Ändern sich die Terminals, ändern sich auch Ort und Status der Sessions. */
  function followAttachments(): void {
    own(
      onAttachmentsChanged((exitedId) => {
        // Vor dem Melden: Sonst hängt sich das Fenster nach altem Stand neu an.
        if (exitedId) forgetLocation(exitedId)
        schedulePush()
      })
    )
  }

  shell.useDarkTheme()

  // Was eine Seite belegt, endet mit ihr: siehe `page/window-scope.ts`.
  own(scopes.track(shell))
  // Beim Beenden: Terminals trennen, währenddessen die Aufzeichnung speichern,
  // dann höchstens `QUIT_WAIT_MS` auf die Terminals warten.
  const terminals = terminalDrain({
    pty,
    detachAll: detachAllTerminals,
    pendingExits: pendingTerminalExits,
    waitMs: QUIT_WAIT_MS
  })
  ownTerminalDrain(own, terminals, [{ name: 'diagnostics.stop', shutdown: diagnostics.finishDiagnostics }])
  // Ein Ablauf für das Beenden: Rückfrage, Schritte aus der Liste, genau ein app.quit() (technik/120).
  const quitting = quitFlow(
    { on: events.on, quit: shell.quit.bind(shell) },
    {
      ask: () =>
        mayQuit({
          ...stopDependencies,
          openSessions: sessions.openWindowSessions,
          dialog,
          windows: registry,
          scopeOf,
          log
        }),
      // Ohne Umgebung und ohne Stoppen gibt es nichts zu fragen; dann hält nichts das Beenden an.
      quiet: () => registry.environmentPages().length === 0 && !anyStopping(),
      steps: lifecycle.quitSteps,
      log,
      stepLimitMs: QUIT_STEP_LIMIT_MS,
      allowedLimitMs: QUIT_ALLOWED_LIMIT_MS
    }
  )

  const windowLifecycle = {
    platform: platform.id,
    openWindowCount: () => registry.pages().length,
    showStartWindow: windows.showStartWindow,
    requestQuit: quitting.request,
    quitting: quitting.isQuitting
  }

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
      // Die Seite bekommt kein Recht; Zwischenablage und Links laufen über den Vertrag.
      own(shell.restrictPermissions(allowsPermission))
      language.useChosenLanguage()
      // Unter Windows steht der Helfer für alle Terminals bereit, bevor das erste anhängt.
      pty.warmUp()
      handleRequests()
      followBoard()
      followAttachments()
      own(
        installMenu({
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
      followWindowLifecycle(events, 'activate', windowLifecycle)
    })
    .catch((error: unknown) => failStart(error, failure, shell))

  // Auf macOS bleibt die App ohne Fenster im Dock.
  followWindowLifecycle(events, 'window-all-closed', windowLifecycle)
  return lifecycle
}
