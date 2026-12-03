import { setTimeout as pause } from 'node:timers/promises'
import { renameSession as writeSessionTitle } from '@anthropic-ai/claude-agent-sdk'
import {
  app,
  BrowserWindow,
  ipcMain,
  nativeTheme,
  session
} from 'electron'
import { channels } from '../shared/channels'
import type { ClaudeCheckResult } from '../shared/claude-check'
import { checkClaude } from './claude-check'
import { finishDiagnosticsOnQuit } from './diagnostics'
import { showEntryMenu } from './explorer/context-menu'
import { startFileSearch, stopFileSearch } from './explorer/file-search'
import { openEntry } from './explorer/open-entry'
import { showPreview } from './explorer/preview-watch'
import { showExplorerFolders } from './explorer/watch'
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
import { environmentOf, showStartWindow } from './windows'
import { spawnWindowsPty } from './windows-pty'
import { logError, logToFolder, logUncaught } from './logger'
import { allowsPermission } from './permissions'
import { createRouter } from './ipc/router'
import { fromAppWindow } from './ipc/sender'
import { trackWindowScopes } from './ipc/window-scope'
import { routeEnvironments } from './ipc/routes/environments'
import { routeNewSession } from './ipc/routes/new-session'
import { routeSessions } from './ipc/routes/sessions'
import { routeTerminal } from './ipc/routes/terminal'
import { environmentPathOf } from './ipc/routes/window'

// So früh wie möglich: Auch Fehler beim Start landen in der Datei.
logToFolder(app.getPath('logs'))
logUncaught()

/** Bereiche, die schon über den Vertrag laufen (Arbeitspaket 1.3 zieht die übrigen um). */
const router = createRouter(ipcMain, fromAppWindow, logError)

let claudeCheck: Promise<ClaudeCheckResult> | undefined

/**
 * Ein Erfolg gilt, bis die App beendet wird: Weitere Fenster prüfen nicht neu.
 * Nach einem Fehler prüft der nächste Aufruf wieder.
 */
function checkClaudeOnce(): Promise<ClaudeCheckResult> {
  claudeCheck ??= checkClaude(platform).then((result) => {
    if (!result.ok) claudeCheck = undefined
    return result
  })
  return claudeCheck
}

function handleRequests(): void {
  ipcMain.handle(channels.checkClaude, checkClaudeOnce)
  ipcMain.handle(channels.windowEnvironment, (event) => environmentOf(event.sender))
  ipcMain.handle(channels.showStartPage, showStartWindow)
  routeEnvironments(router)
  routeNewSession(router, platform)
  routeTerminal(router, {
    platform,
    spawnPty: process.platform === 'win32' ? spawnWindowsPty : undefined
  })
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

function handleTerminalRequests(): void {
  onAttachmentsChanged((exitedId) => {
    // Vor dem Melden: Sonst hängt sich das Fenster nach altem Stand neu an.
    if (exitedId) forgetLocation(exitedId)
    schedulePush()
  })
}

function handleExplorerRequests(): void {
  ipcMain.on(channels.showExplorerFolders, (event, folders: unknown) => {
    const environment = environmentOf(event.sender)
    if (!environment || !Array.isArray(folders)) return
    const paths = folders.filter((folder) => typeof folder === 'string')
    showExplorerFolders(environment.path, paths, event.sender)
  })
  ipcMain.handle(channels.showExplorerMenu, (event, path: string, canInsert: unknown) =>
    showEntryMenu(environmentPathOf(event.sender), path, canInsert === true, event.sender)
  )
  ipcMain.on(channels.showPreview, (event, slot: unknown, path: unknown) => {
    const environment = environmentOf(event.sender)
    if (!environment || (slot !== 'primary' && slot !== 'secondary')) return
    showPreview(environment.path, slot, typeof path === 'string' ? path : undefined, event.sender)
  })
  ipcMain.handle(channels.openFile, (event, path: unknown) =>
    openEntry(environmentPathOf(event.sender), path)
  )
  ipcMain.on(channels.startFileSearch, (event, searchId: unknown) => {
    const environment = environmentOf(event.sender)
    if (environment) startFileSearch(environment.path, Number(searchId), event.sender)
  })
  ipcMain.on(channels.stopFileSearch, (event) => stopFileSearch(event.sender))
}

nativeTheme.themeSource = 'dark'

// Was eine Seite belegt, endet mit ihr: siehe `ipc/window-scope.ts`.
trackWindowScopes(app, logError)
askBeforeQuit({ ...stopDependencies, openSessions: openWindowSessions })
let drainingTerminals = false
app.on('will-quit', (event) => {
  detachAllTerminals()
  if (process.platform !== 'win32') return
  const exits = pendingTerminalExits()
  if (!exits.length) return
  event.preventDefault()
  if (drainingTerminals) return
  drainingTerminals = true
  void Promise.allSettled(exits).then(() => app.quit())
})
finishDiagnosticsOnQuit()

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_contents, permission, decide) =>
    decide(allowsPermission(permission))
  )
  handleRequests()
  handleTerminalRequests()
  handleExplorerRequests()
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
