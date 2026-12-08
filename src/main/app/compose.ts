/**
 * Zusammenbau der App: Aus den Bausteinen von außen (Plattform, Dateien von
 * Claude Code) entsteht der Hauptprozess. `main/index.ts` ruft das mit den
 * echten Bausteinen auf (`app/host-parts.ts`), der E2E-Einstieg mit Ersatzteilen
 * aus `tests/fakes/`. Kein anderes Modul holt sich ein fertiges Plattform-Objekt.
 */
import { setTimeout as pause } from 'node:timers/promises'
import { app, BrowserWindow, dialog, ipcMain, nativeTheme, session } from 'electron'
import { finishDiagnosticsOnQuit } from '../diagnostics'
import { initLanguage } from '../language'
import { installMenu } from '../menu'
import { askBeforeQuit } from '../quit'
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
import { bringAppToFront, setWindowHost, showStartWindow } from '../windows'
import { quitAfterTerminals } from './quit-drain'
import { followWindowLifecycle } from './window-lifecycle'
import { spawnWindowsPty, startPtyHelper, stopPtyHelper } from '../windows-pty'
import { logError, logToFolder, logUncaught } from '../logger'
import { allowsPermission } from '../permissions'
import { claudeCli } from '../adapters/claude-cli'
import { checkClaude } from '../claude-check'
import { setClaudeReady } from '../claude-ready'
import { claudeStatusKeeper } from '../claude-status'
import { app as appContract } from '../../shared/contract/app'
import { publish } from '../ipc/publish'
import type { ClaudeData } from '../ports/claude-data'
import type { HostPlatform } from '../ports/host-platform'
import { createRouter } from '../ipc/router'
import { ptySpawnerFor } from './pty-spawner'
import { fromAppWindow } from '../ipc/sender'
import { trackWindowScopes } from '../ipc/window-scope'
import { routeApp } from '../ipc/routes/app'
import { routeCanvas } from '../ipc/routes/canvas'
import { routeClipboard } from '../ipc/routes/clipboard'
import { routeEnvironments } from '../ipc/routes/environments'
import { routeExplorer } from '../ipc/routes/explorer'
import { routeGit } from '../ipc/routes/git'
import { routePreview } from '../ipc/routes/preview'
import { routeSearch } from '../ipc/routes/search'
import { routeNewSession } from '../ipc/routes/new-session'
import { routeSessions } from '../ipc/routes/sessions'
import { routeTerminal } from '../ipc/routes/terminal'
import { routeWorkflow } from '../ipc/routes/workflow'
import { routeSetup } from '../ipc/routes/setup'

/** Was der Hauptprozess von außen bekommt. */
export interface AppParts {
  platform: HostPlatform
  claudeData: ClaudeData
}

/** So lange wartet das Beenden höchstens auf die Terminals, dann endet der Helfer trotzdem. */
const QUIT_WAIT_MS = 5_000

/** Baut den Hauptprozess und startet ihn, sobald Electron bereit ist. Einmal je Prozess. */
export function compose({ platform, claudeData }: AppParts): void {
  // Vor jedem Fenster: Der Rahmen hängt vom System ab (app-rahmen/28).
  setWindowHost(platform.id)
  // Nur eine Instanz je Profil: Zwei schrieben dieselben Dateien und öffneten
  // dieselben Sessions doppelt. Der zweite Start endet sofort.
  if (!app.requestSingleInstanceLock()) {
    app.exit(0)
    return
  }
  // So früh wie möglich: Auch Fehler beim Start landen in der Datei.
  logToFolder(app.getPath('logs'))
  logUncaught()

  // Der einzige Weg zur CLI: Alle Bausteine bekommen dieses Objekt.
  const cli = claudeCli(platform)

  initSessions({ platform, cli, data: claudeData })

  // Claude Code wird im Hintergrund geprüft; kein Fenster wartet darauf (app-rahmen/32).
  const claudeStatus = claudeStatusKeeper(
    () => checkClaude(platform, cli),
    (status) => {
      setClaudeReady(status.state === 'ok')
      for (const window of BrowserWindow.getAllWindows()) publish(window.webContents, appContract.claudeStatusChanged, status)
    },
    (error) => logError('Claude Code prüfen', error)
  )

  /** Alle Anfragen der Oberfläche laufen über den Vertrag (`shared/contract`). */
  const router = createRouter(ipcMain, fromAppWindow, logError)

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

  function handleRequests(): void {
    routeApp(router, platform, claudeStatus)
    routeClipboard(router)
    routeEnvironments(router)
    // Unter Windows laufen Terminals in einem eigenen Prozess.
    const spawnPty = ptySpawnerFor(platform.id, spawnWindowsPty)
    routeNewSession(router, { platform, cli, data: claudeData, sessionIdOf: sessionIdOfAttachId, spawnPty })
    routeExplorer(router, platform.id)
    routeGit(router)
    routePreview(router, platform.id)
    routeCanvas(router)
    routeSearch(router)
    routeWorkflow(router)
    routeSetup(router)
    routeTerminal(router, { platform, data: claudeData, spawnPty })
    routeSessions(router, {
      resume: resumeDependencies,
      stop: stopDependencies,
      rename: renameDependencies,
      archive: {
        sessionsOf: (path) => environmentSessions(path, { fresh: true }),
        archive: (sessionId, dir) => claudeData.archiveSession(sessionId, dir),
        schedulePush: invalidateSessionMetadata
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

  const lifecycle = {
    platform: platform.id,
    openWindowCount: () => BrowserWindow.getAllWindows().length,
    showStartWindow,
    quit: () => app.quit()
  }

  nativeTheme.themeSource = 'dark'

  // Was eine Seite belegt, endet mit ihr: siehe `ipc/window-scope.ts`.
  trackWindowScopes(app, logError)
  askBeforeQuit({ ...stopDependencies, openSessions: openWindowSessions })
  app.on('will-quit', quitAfterTerminals({
    usesHelper: platform.id === 'win32',
    detachAll: detachAllTerminals,
    pendingExits: pendingTerminalExits,
    stopHelper: stopPtyHelper,
    quit: () => app.quit(),
    waitMs: QUIT_WAIT_MS
  }))
  finishDiagnosticsOnQuit()

  // Ein zweiter Start holt das vorhandene Fenster nach vorn (F-2).
  app.on('second-instance', () => {
    if (app.isReady()) bringAppToFront()
  })

  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_contents, permission, decide) =>
      decide(allowsPermission(permission))
    )
    // Auch die stille Abfrage, etwa `navigator.permissions.query`, sagt nein (A12).
    session.defaultSession.setPermissionCheckHandler(() => false)
    initLanguage()
    // Der Helfer für alle Terminals steht bereit, bevor das erste anhängt.
    if (platform.id === 'win32') startPtyHelper()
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
    dialog.showErrorBox(text.failed, text.detail(error instanceof Error ? error.message : String(error), app.getPath('logs')))
    app.exit(1)
  })

  // Auf macOS bleibt die App ohne Fenster im Dock.
  followWindowLifecycle(app, 'window-all-closed', lifecycle)
}
