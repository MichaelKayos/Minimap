import { setTimeout as pause } from 'node:timers/promises'
import { renameSession as writeSessionTitle } from '@anthropic-ai/claude-agent-sdk'
import {
  app,
  BrowserWindow,
  ipcMain,
  nativeTheme,
  session
} from 'electron'
import { finishDiagnosticsOnQuit } from './diagnostics'
import { initLanguage } from './language'
import { installMenu } from './menu'
import { platform } from './platform'
import { askBeforeQuit } from './quit'
import type { RenameDependencies } from './rename/rename'
import { isResuming, type ResumeDependencies } from './resume'
import {
  continuationOf,
  cwdInEnvironment,
  environmentSessions,
  forgetLocation,
  invalidateSessionMetadata,
  listedAfresh,
  listedNow,
  openWindowSessions,
  pushNow,
  schedulePush,
  sessionIdOfAttachId,
  whereabouts
} from './sessions'
import { isStopping, type StopDependencies } from './stop'
import {
  detachAllTerminals,
  onAttachmentsChanged,
  pendingTerminalExits,
  terminalForRenaming
} from './terminals'
import { showStartWindow } from './windows'
import { spawnWindowsPty, startPtyHelper, stopPtyHelper } from './windows-pty'
import { logError, logToFolder, logUncaught } from './logger'
import { allowsPermission } from './permissions'
import { createRouter } from './ipc/router'
import { fromAppWindow } from './ipc/sender'
import { trackWindowScopes } from './ipc/window-scope'
import { routeApp } from './ipc/routes/app'
import { routeClipboard } from './ipc/routes/clipboard'
import { routeEnvironments } from './ipc/routes/environments'
import { routeExplorer } from './ipc/routes/explorer'
import { routePreview } from './ipc/routes/preview'
import { routeSearch } from './ipc/routes/search'
import { routeNewSession } from './ipc/routes/new-session'
import { routeSessions } from './ipc/routes/sessions'
import { routeTerminal } from './ipc/routes/terminal'

// So früh wie möglich: Auch Fehler beim Start landen in der Datei.
logToFolder(app.getPath('logs'))
logUncaught()

/** Alle Anfragen der Oberfläche laufen über den Vertrag (`shared/contract`). */
const router = createRouter(ipcMain, fromAppWindow, logError)

function handleRequests(): void {
  routeApp(router, platform)
  routeClipboard(router)
  routeEnvironments(router)
  // Unter Windows laufen Terminals in einem eigenen Prozess.
  const spawnPty = process.platform === 'win32' ? spawnWindowsPty : undefined
  routeNewSession(router, platform, spawnPty)
  routeExplorer(router)
  routePreview(router)
  routeSearch(router)
  routeTerminal(router, { platform, spawnPty })
  routeSessions(router, {
    resume: resumeDependencies,
    stop: stopDependencies,
    rename: renameDependencies
  })
}

const resumeDependencies: ResumeDependencies = {
  platform,
  whereabouts,
  cwdInEnvironment,
  sessionIdOf: sessionIdOfAttachId,
  continuationOf
}

const stopDependencies: StopDependencies = {
  platform,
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
  writeTitle: (sessionId, title, dir) => writeSessionTitle(sessionId, title, { dir }),
  schedulePush: invalidateSessionMetadata,
  pause: (milliseconds) => pause(milliseconds)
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
askBeforeQuit({ ...stopDependencies, openSessions: openWindowSessions })
let drainingTerminals = false
/** So lange wartet das Beenden höchstens auf die Terminals, dann endet der Helfer trotzdem. */
const QUIT_WAIT_MS = 5_000
app.on('will-quit', (event) => {
  detachAllTerminals()
  if (process.platform !== 'win32') return
  const exits = pendingTerminalExits()
  if (!exits.length) return stopPtyHelper()
  event.preventDefault()
  if (drainingTerminals) return
  drainingTerminals = true
  const limit = new Promise((done) => setTimeout(done, QUIT_WAIT_MS))
  void Promise.race([Promise.allSettled(exits), limit]).then(() => {
    stopPtyHelper()
    app.quit()
  })
})
finishDiagnosticsOnQuit()

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_contents, permission, decide) =>
    decide(allowsPermission(permission))
  )
  initLanguage()
  // Der Helfer für alle Terminals steht bereit, bevor das erste anhängt.
  if (platform.id === 'win32') startPtyHelper()
  handleRequests()
  followAttachments()
  installMenu()
  showStartWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) showStartWindow()
  })
})

// Auf macOS bleibt die App ohne Fenster im Dock.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
