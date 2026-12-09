/**
 * Zusammenbau der App: Aus den Bausteinen von außen (Plattform, Dateien von
 * Claude Code) entsteht der Hauptprozess. `main/index.ts` ruft das mit den
 * echten Bausteinen auf (`app/host-parts.ts`), der E2E-Einstieg mit Ersatzteilen
 * aus `tests/fakes/`. Kein anderes Modul holt sich ein fertiges Plattform-Objekt.
 */
import { setTimeout as pause } from 'node:timers/promises'
import { app, BrowserWindow, ipcMain, nativeTheme, session } from 'electron'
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
import { fromAppWindow } from '../ipc/sender'
import { detailOf, showNotice } from '../window-notice'
import { trackWindowScopes } from '../ipc/window-scope'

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

/** Baut den Hauptprozess und startet ihn, sobald Electron bereit ist. Einmal je Prozess. */
export function compose({ platform, claudeData, files, gitFiles, dialog, shell, clipboard }: AppParts): void {
  // Vor jedem Fenster und vor allem Weiteren, wie vorher in index.ts.
  if (platform.id === 'win32') app.setAppUserModelId(APP_USER_MODEL_ID)
  // Vor jedem Fenster: Der Rahmen hängt vom System ab (app-rahmen/28).
  setWindowHost(platform.id)
  // Nur eine Instanz je Profil: Zwei schrieben dieselben Dateien und öffneten
  // dieselben Sessions doppelt. Der zweite Start endet sofort.
  if (!app.requestSingleInstanceLock()) {
    app.exit(0)
    return
  }
  // So früh wie möglich: Auch Fehler beim Start landen in der Datei.
  // Vor dem Protokoll: Die Ordner der App kennt sonst nur Electron.
  initAppFiles({
    userData: app.getPath('userData'),
    logs: app.getPath('logs'),
    appPath: app.getAppPath(),
    version: app.getVersion(),
    packaged: app.isPackaged,
    runtime: process.versions.electron
  })
  provideAppData(createAppData(appFile, logger))
  logToFolder(logFolder())
  logUncaught()
  provideWindowRegistry(electronWindows)
  provideEnvironmentWindows({ show: showEnvironmentWindow, showRecent: updateStartWindow })
  providePages(() => electronWindows.pages())
  provideSystemHost({ dialog, shell, clipboard })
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
  const router = createRouter(ipcMain, fromAppWindow, logError, (sender, error) =>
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
    routeAll(router, {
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
    })
  }

  /** Ändern sich die Terminals, ändern sich auch Ort und Status der Sessions. */
  function followAttachments(): void {
    onAttachmentsChanged((exitedId) => {
      // Vor dem Melden: Sonst hängt sich das Fenster nach altem Stand neu an.
      if (exitedId) forgetLocation(exitedId)
      schedulePush()
    })
  }

  nativeTheme.themeSource = 'dark'

  // Was eine Seite belegt, endet mit ihr: siehe `ipc/window-scope.ts`.
  trackWindowScopes(app, logError)
  // Ein Ablauf für das Beenden: Rückfrage, Schritte, genau ein app.quit() (technik/120).
  const terminals = terminalDrain({
    pty,
    detachAll: detachAllTerminals,
    pendingExits: pendingTerminalExits,
    waitMs: QUIT_WAIT_MS
  })
  const quitting = quitFlow(app, {
    ask: () => mayQuit({ ...stopDependencies, openSessions: openWindowSessions }),
    steps: appQuitSteps({ terminals, finishRecording: finishDiagnostics, pty }),
    log: logger,
    stepLimitMs: QUIT_STEP_LIMIT_MS
  })
  closeWithoutAskingWhen(quitting.isQuitting)

  const lifecycle = {
    platform: platform.id,
    openWindowCount: () => BrowserWindow.getAllWindows().length,
    showStartWindow,
    requestQuit: quitting.request
  }

  // Ein zweiter Start holt das vorhandene Fenster nach vorn (F-2).
  app.on('second-instance', () => {
    if (app.isReady()) bringAppToFront()
  })

  app.whenReady().then(() => {
    // Die Seite bekommt kein Recht; Zwischenablage und Links laufen über den Vertrag.
    session.defaultSession.setPermissionRequestHandler((_contents, permission, decide) =>
      decide(allowsPermission(permission))
    )
    // Auch die stille Abfrage, etwa `navigator.permissions.query`, sagt nein (A12).
    session.defaultSession.setPermissionCheckHandler(() => false)
    initLanguage()
    // Unter Windows steht der Helfer für alle Terminals bereit, bevor das erste anhängt.
    pty.warmUp()
    handleRequests()
    followAttachments()
    installMenu(platform)
    showStartWindow()
    // Nach dem ersten Fenster: Es lädt seine Projekte, während `claude` antwortet.
    claudeStatus.start()
    followWindowLifecycle(app, 'activate', lifecycle)
  }).catch((error: unknown) => {
    // Sonst bliebe ein Prozess ohne Fenster zurück.
    logError('Start der App', error)
    const text = messages().dialogs.appStart
    dialog.fatal(text.failed, text.detail(error instanceof Error ? error.message : String(error), logFolder()))
    app.exit(1)
  })

  // Auf macOS bleibt die App ohne Fenster im Dock.
  followWindowLifecycle(app, 'window-all-closed', lifecycle)
}
