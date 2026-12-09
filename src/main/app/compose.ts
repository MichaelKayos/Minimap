/**
 * Zusammenbau der App: Aus den Bausteinen von außen (Plattform, Dateien von
 * Claude Code) und der Hülle (`ports/app-shell.ts`) entsteht der Hauptprozess.
 * `main/index.ts` ruft das mit den echten Bausteinen auf (`app/host-parts.ts`),
 * der E2E-Einstieg mit Ersatzteilen aus `tests/fakes/`, der Unit-Test mit einer
 * falschen Hülle. Kein anderes Modul holt sich ein fertiges Plattform-Objekt.
 *
 * Was der Zusammenbau anmeldet, gibt er beim Abbau wieder frei (technik/123):
 * Routen, Ereignisse der Hülle, Rechte und die eigenen Zuhörer.
 */
import { setTimeout as pause } from 'node:timers/promises'
import { appFile, initAppFiles, logFolder } from '../app-files'
import { provideAppData } from '../app-data'
import { createAppData } from '../adapters/app-data'
import { finishDiagnostics } from '../diagnostics'
import { initLanguage } from '../language'
import { installMenu } from '../menu'
import { mayQuit } from '../quit'
import type { RenameDependencies } from '../rename/rename'
import { isResuming, type ResumeDependencies } from '../resume'
import {
  continuationOf,
  cwdInEnvironment,
  environmentSessions,
  forgetLocation,
  initSessions,
  invalidateSessionMetadata,
  listedAfresh,
  listedNow,
  openWindowSessions,
  pushNow,
  schedulePush,
  sessionIdOfAttachId,
  whereabouts
} from '../sessions'
import { isStopping, type StopDependencies } from '../stop'
import {
  detachAllTerminals,
  onAttachmentsChanged,
  pendingTerminalExits,
  terminalForRenaming
} from '../terminals'
import { messages } from '../../shared/i18n/current'
import { bringAppToFront, closeWithoutAskingWhen, electronWindows, setWindowHost, showAppMenuOn, showEnvironmentWindow, showStartWindow, updateStartWindow } from '../windows'
import type { AppShell, AppShellEvents } from '../ports/app-shell'
import { provideWindowRegistry } from '../window-registry'
import { provideEnvironmentWindows } from '../open-environment'
import { broadcast, providePages } from '../ipc/publish'
import { terminalDrain } from './quit-drain'
import { appQuitSteps, quitFlow } from './quit-flow'
import { followWindowLifecycle } from './window-lifecycle'
import { logError, logger, logToFolder, logUncaught } from '../logger'
import { allowsPermission } from '../permissions'
import { claudeCli } from '../adapters/claude-cli'
import { checkClaude } from '../claude-check'
import { setClaudeReady } from '../claude-ready'
import { claudeStatusKeeper } from '../claude-status'
import { app as appContract } from '../../shared/contract/app'
import type { ClaudeData } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { GitFiles } from '../ports/git-files'
import { provideEnvironmentFiles } from '../environment-files'
import { provideGitFiles } from '../git-files'
import type { HostPlatform } from '../ports/host-platform'
import { provideSystemHost, type SystemHost } from '../system-host'
import { createRouter } from '../ipc/router'
import { ptyPortFor } from './pty-spawner'
import { unixPty } from '../adapters/node-pty/unix'
import { windowsPty } from '../adapters/node-pty/win32/pty'
import { routeAll } from '../ipc/routes/all'
import { fromAppWindow, type AppIpcEvent } from '../ipc/sender'
import { detailOf, showNotice } from '../window-notice'
import { trackWindowScopes, type Disposable } from '../ipc/window-scope'
import { disposeAll } from '../ipc/routes/dispose-all'

/** Was der Hauptprozess von außen bekommt. */
export interface AppParts extends SystemHost {
  platform: HostPlatform
  claudeData: ClaudeData
  files: EnvironmentFiles
  gitFiles: GitFiles
}

/** Wie `appId` in electron-builder.yml: Taskleiste und Blinken gehören so zum Programm Minimap. */
const APP_USER_MODEL_ID = 'local.minimap'

/** So lange wartet das Beenden höchstens auf die Terminals, dann endet der Helfer trotzdem. */
const QUIT_WAIT_MS = 5_000
/** So lange darf ein Schritt beim Beenden höchstens dauern (`quit-flow.ts`). */
const QUIT_STEP_LIMIT_MS = 10_000

/**
 * Baut den Hauptprozess und startet ihn, sobald die Hülle bereit ist. Einmal je
 * Prozess; der Abbau gibt frei, was der Zusammenbau angemeldet hat.
 */
export function compose(
  { platform, claudeData, files, gitFiles, dialog, shell: systemShell, clipboard }: AppParts,
  shell: AppShell<AppIpcEvent>
): Disposable {
  const owned: Disposable[] = []
  const own = (resource: Disposable): void => void owned.push(resource)
  let disposed = false
  const teardown = disposeAll(owned)
  const composed: Disposable = {
    dispose() {
      if (disposed) return
      disposed = true
      teardown.dispose()
    }
  }
  /** Die Ereignisse der Hülle, so angemeldet, dass der Abbau sie wieder abmeldet. */
  const events = {
    on<E extends keyof AppShellEvents>(event: E, listener: AppShellEvents[E]): void {
      own(shell.on(event, listener))
    }
  }

  // Vor jedem Fenster und vor allem Weiteren, wie vorher in index.ts.
  if (platform.id === 'win32') shell.setAppUserModelId(APP_USER_MODEL_ID)
  // Vor jedem Fenster: Der Rahmen hängt vom System ab (app-rahmen/28).
  setWindowHost(platform.id)
  // Nur eine Instanz je Profil: Zwei schrieben dieselben Dateien und öffneten
  // dieselben Sessions doppelt. Der zweite Start endet sofort.
  if (!shell.requestSingleInstance()) {
    shell.exit(0)
    return composed
  }
  // So früh wie möglich: Auch Fehler beim Start landen in der Datei.
  // Vor dem Protokoll: Die Ordner der App kennt sonst nur die Hülle.
  initAppFiles(shell.info())
  provideAppData(createAppData(appFile, logger))
  logToFolder(logFolder())
  own(logUncaught())
  provideWindowRegistry(electronWindows)
  provideEnvironmentWindows({ show: showEnvironmentWindow, showRecent: updateStartWindow })
  providePages(() => electronWindows.pages())
  provideSystemHost({ dialog, shell: systemShell, clipboard })
  provideEnvironmentFiles(files)
  provideGitFiles(gitFiles)

  // Der einzige Weg zur CLI: Alle Bausteine bekommen dieses Objekt.
  const cli = claudeCli(platform)

  initSessions({ platform, cli, data: claudeData })

  // Claude Code wird im Hintergrund geprüft; kein Fenster wartet darauf (app-rahmen/32).
  const claudeStatus = claudeStatusKeeper(
    () => checkClaude(platform, cli),
    (status) => {
      setClaudeReady(status.state === 'ok')
      broadcast(appContract.claudeStatusChanged, status)
    },
    (error) => logError('Claude Code prüfen', error)
  )

  /** Alle Anfragen der Oberfläche laufen über den Vertrag (`shared/contract`). */
  const router = createRouter(shell.ipc, fromAppWindow, logError, (sender, error) =>
    showNotice(sender, { message: messages().failures.router.messageFailed, detail: detailOf(error) }))

  const resumeDependencies: ResumeDependencies = {
    cli,
    whereabouts,
    cwdInEnvironment,
    sessionIdOf: sessionIdOfAttachId,
    continuationOf
  }

  const stopDependencies: StopDependencies = {
    platform,
    cli,
    listedNow,
    listedAfresh,
    continuationOf,
    pushNow,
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

  // Unter Windows laufen Terminals in einem eigenen Prozess. Der Port startet
  // nichts von selbst: erst mit `warmUp` oder dem ersten Terminal.
  const pty = ptyPortFor(platform.id, { windows: windowsPty(logger), unix: unixPty(logger) })

  function handleRequests(): void {
    own(routeAll(router, {
      platform,
      cli,
      claudeStatus,
      data: claudeData,
      sessionIdOf: sessionIdOfAttachId,
      pty,
      sessions: {
        resume: resumeDependencies,
        stop: stopDependencies,
        rename: renameDependencies,
        archive: {
          sessionsOf: (path) => environmentSessions(path, { fresh: true }),
          archive: (sessionId, dir) => claudeData.archiveSession(sessionId, dir),
          schedulePush: invalidateSessionMetadata
        }
      },
      windows: {
        showStartPage: showStartWindow,
        showMenu: (page, point) => showAppMenuOn(platform.id, page, point)
      }
    }))
  }

  /** Ändern sich die Terminals, ändern sich auch Ort und Status der Sessions. */
  function followAttachments(): void {
    own(onAttachmentsChanged((exitedId) => {
      // Vor dem Melden: Sonst hängt sich das Fenster nach altem Stand neu an.
      if (exitedId) forgetLocation(exitedId)
      schedulePush()
    }))
  }

  shell.useDarkTheme()

  // Was eine Seite belegt, endet mit ihr: siehe `ipc/window-scope.ts`.
  trackWindowScopes(events, logError)
  // Ein Ablauf für das Beenden: Rückfrage, Schritte, genau ein app.quit() (technik/120).
  const terminals = terminalDrain({
    pty,
    detachAll: detachAllTerminals,
    pendingExits: pendingTerminalExits,
    waitMs: QUIT_WAIT_MS
  })
  const quitting = quitFlow({ on: events.on, quit: shell.quit.bind(shell) }, {
    ask: () => mayQuit({ ...stopDependencies, openSessions: openWindowSessions }),
    steps: appQuitSteps({ terminals, finishRecording: finishDiagnostics, pty }),
    log: logger,
    stepLimitMs: QUIT_STEP_LIMIT_MS
  })
  closeWithoutAskingWhen(quitting.isQuitting)

  const lifecycle = {
    platform: platform.id,
    openWindowCount: () => electronWindows.pages().length,
    showStartWindow,
    requestQuit: quitting.request
  }

  // Ein zweiter Start holt das vorhandene Fenster nach vorn (F-2).
  events.on('second-instance', () => {
    if (shell.isReady()) bringAppToFront()
  })

  shell.whenReady().then(() => {
    // Abgebaut, bevor die Hülle bereit war: nichts mehr anmelden.
    if (disposed) return
    // Die Seite bekommt kein Recht; Zwischenablage und Links laufen über den Vertrag.
    own(shell.restrictPermissions(allowsPermission))
    initLanguage()
    // Unter Windows steht der Helfer für alle Terminals bereit, bevor das erste anhängt.
    pty.warmUp()
    handleRequests()
    followAttachments()
    installMenu(platform)
    showStartWindow()
    // Nach dem ersten Fenster: Es lädt seine Projekte, während `claude` antwortet.
    claudeStatus.start()
    followWindowLifecycle(events, 'activate', lifecycle)
  }).catch((error: unknown) => {
    // Sonst bliebe ein Prozess ohne Fenster zurück.
    logError('Start der App', error)
    const text = messages().dialogs.appStart
    dialog.fatal(text.failed, text.detail(error instanceof Error ? error.message : String(error), logFolder()))
    shell.exit(1)
  })

  // Auf macOS bleibt die App ohne Fenster im Dock.
  followWindowLifecycle(events, 'window-all-closed', lifecycle)
  return composed
}
