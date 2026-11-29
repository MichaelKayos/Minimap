import { app, BrowserWindow, ipcMain, nativeTheme, type WebContents } from 'electron'
import { channels } from '../shared/channels'
import type { ClaudeCheckResult } from '../shared/claude-check'
import type { TerminalSize } from '../shared/terminal'
import { checkClaude } from './claude-check'
import { installMenu } from './menu'
import { mayAttach, releaseNewSessionsOf, startNewSession } from './new-session'
import { chooseEnvironment, openEnvironment, recentEnvironments } from './open-environment'
import { platform } from './platform'
import {
  currentAttachId,
  environmentSessions,
  forgetLocation,
  schedulePush,
  sessionIdOfAttachId,
  sessionOverviews
} from './sessions'
import {
  attachTerminal,
  detachAllTerminals,
  detachTerminalsOf,
  onAttachmentsChanged,
  resizeTerminal,
  terminalOwner,
  writeTerminal
} from './terminals'
import { environmentOf, focusWindowOf, showStartWindow } from './windows'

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
  ipcMain.handle(channels.startSession, (event) => {
    const environment = environmentOf(event.sender)
    if (!environment) throw new Error('Dieses Fenster zeigt keine Umgebung.')
    return startNewSession(platform, sessionIdOfAttachId, environment.path, event.sender)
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

function showTerminalElsewhere(sessionId: string, asking: WebContents): boolean {
  const owner = terminalOwner(sessionId)
  if (!owner || owner === asking) return false
  focusWindowOf(owner)
  owner.send(channels.showTerminal, sessionId)
  return true
}

/** `false`: Ein anderes Fenster hat die Session schon offen. */
async function attach(sessionId: string, size: TerminalSize, asking: WebContents): Promise<boolean> {
  if (!(await mayAttach(sessionId, asking))) return false
  const attachId = await currentAttachId(sessionId)
  // Erst nach dem Warten: Das Fenster kann inzwischen zu sein.
  const environment = asking.isDestroyed() ? null : environmentOf(asking)
  // Vor der Fehlermeldung: Ein anderes Fenster kann schneller gewesen sein.
  const owner = terminalOwner(sessionId)
  if (owner && owner !== asking) return false
  if (!environment || !attachId) throw new Error('Die Session läuft nicht im Hintergrund.')
  const session = { id: sessionId, attachId, cwd: environment.path }
  return attachTerminal(platform, session, size, asking)
}

function handleTerminalRequests(): void {
  ipcMain.handle(channels.showTerminalElsewhere, (event, sessionId: string) =>
    showTerminalElsewhere(sessionId, event.sender)
  )
  ipcMain.handle(channels.attachTerminal, (event, sessionId: string, size: TerminalSize) =>
    attach(sessionId, size, event.sender)
  )
  ipcMain.on(channels.writeTerminal, (event, sessionId: string, data: string) =>
    writeTerminal(sessionId, data, event.sender)
  )
  ipcMain.on(channels.resizeTerminal, (event, sessionId: string, size: TerminalSize) =>
    resizeTerminal(sessionId, size, event.sender)
  )
  onAttachmentsChanged((exitedId) => {
    // Vor dem Melden: Sonst hängt sich das Fenster nach altem Stand neu an.
    if (exitedId) forgetLocation(exitedId)
    schedulePush()
  })
}

nativeTheme.themeSource = 'dark'

// Ein Terminal gehört zu der Seite, die es geöffnet hat. Ist sie weg, weil das
// Fenster schließt, neu lädt oder abstürzt, trennt die App.
app.on('web-contents-created', (_event, contents) => {
  const detach = (): void => {
    releaseNewSessionsOf(contents)
    detachTerminalsOf(contents)
  }
  contents.on('destroyed', detach)
  contents.on('render-process-gone', detach)
  contents.on('did-start-navigation', (details) => {
    if (details.isMainFrame && !details.isSameDocument) detach()
  })
})
app.on('will-quit', detachAllTerminals)

app.whenReady().then(() => {
  handleRequests()
  handleTerminalRequests()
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
