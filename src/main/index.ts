import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron'
import { channels } from '../shared/channels'
import type { ClaudeCheckResult } from '../shared/claude-check'
import { checkClaude } from './claude-check'
import { installMenu } from './menu'
import { chooseEnvironment, openEnvironment, recentEnvironments } from './open-environment'
import { platform } from './platform'
import { environmentSessions, sessionOverviews } from './sessions'
import { environmentOf, showStartWindow } from './windows'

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
  ipcMain.handle(channels.sessions, (event) => {
    const environment = environmentOf(event.sender)
    return environment ? environmentSessions(environment.path) : []
  })
  ipcMain.handle(channels.sessionOverviews, sessionOverviews)
  ipcMain.handle(channels.recentEnvironments, recentEnvironments)
  ipcMain.handle(channels.chooseEnvironment, (event) =>
    chooseEnvironment(BrowserWindow.fromWebContents(event.sender))
  )
  ipcMain.handle(channels.openEnvironment, (event, path: string) =>
    openEnvironment(path, BrowserWindow.fromWebContents(event.sender))
  )
}

nativeTheme.themeSource = 'dark'

app.whenReady().then(() => {
  handleRequests()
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
