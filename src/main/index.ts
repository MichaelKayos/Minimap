import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { renameSession as writeSessionTitle } from '@anthropic-ai/claude-agent-sdk'
import { app, BrowserWindow, ipcMain, nativeTheme, session, type WebContents } from 'electron'
import { channels } from '../shared/channels'
import type { ClaudeCheckResult } from '../shared/claude-check'
import type {
  Model,
  NewSessionForm,
  NewSessionRequest
} from '../shared/new-session'
import type { ResumeSessionResult, SessionMenuEntry } from '../shared/session'
import type { SessionProgress } from '../shared/session-progress'
import type { TerminalScreen, TerminalSize } from '../shared/terminal'
import { checkClaude } from './claude-check'
import { defaultsFrom, readShellVariables, settingsPlaces, type Variables } from './claude-settings'
import { finishDiagnosticsOnQuit } from './diagnostics'
import { showEntryMenu } from './explorer/context-menu'
import { startFileSearch, stopFileSearch } from './explorer/file-search'
import { openEntry } from './explorer/open-entry'
import { closePreviewOf, showPreview } from './explorer/preview-watch'
import { closeExplorerOf, showExplorerFolders } from './explorer/watch'
import { listFolders, resolveFolder } from './folders'
import { installMenu } from './menu'
import { mayAttach, releaseNewSessionsOf, startNewSession, type StartInput } from './new-session'
import { rememberChoices, startChoices, toChoices } from './new-session-choices'
import { chooseEnvironment, openEnvironment, recentEnvironments } from './open-environment'
import { timeOperation } from './performance'
import { platform } from './platform'
import { askBeforeQuit } from './quit'
import { renameSession, type RenameDependencies } from './rename/rename'
import {
  isResuming,
  releaseResume,
  releaseResumesOf,
  resumeClaimFor,
  resumeSession,
  resumingWindow,
  type ResumeClaim,
  type ResumeDependencies
} from './resume'
import { showSessionMenu } from './session-menu'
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
  sessionHistory,
  sessionIdOfAttachId,
  sessionOverviews,
  whereabouts
} from './sessions'
import { isStopping, undisturbedByStop, type StopDependencies } from './stop'
import { stopFromWindow } from './stop-from-window'
import { stopAnswerReceived } from './stop-question'
import {
  attachTerminal,
  detachAllTerminals,
  detachTerminalsOf,
  onAttachmentsChanged,
  pendingTerminalExits,
  resizeTerminal,
  terminalForRenaming,
  terminalOwner,
  terminalScreenReceived,
  writeTerminal
} from './terminals'
import { environmentOf, focusWindowOf, showStartWindow } from './windows'
import { spawnWindowsPty } from './windows-pty'
import { logError, logToFolder, logUncaught } from './logger'
import { allowsPermission } from './permissions'
import { createRouter } from './ipc/router'
import { fromAppWindow } from './ipc/sender'
import { environments } from '../shared/contract/environments'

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
  ipcMain.handle(channels.sessions, async (event) => {
    const environment = environmentOf(event.sender)
    if (!environment) return []
    try {
      return await timeOperation('sessions:list', () => environmentSessions(environment.path))
    } catch (error) {
      logError('sessions:list', error)
      throw error
    }
  })
  ipcMain.handle(channels.history, (_event, sessionId: string) =>
    timeOperation('sessions:history', () => sessionHistory(String(sessionId)))
  )
  ipcMain.handle(channels.sessionOverviews, sessionOverviews)
  router.handle(environments.recent, () => recentEnvironments())
  router.handle(environments.choose, (_input, sender) =>
    chooseEnvironment(BrowserWindow.fromWebContents(sender))
  )
  router.handle(environments.open, (path, sender) =>
    openEnvironment(path, BrowserWindow.fromWebContents(sender))
  )
}

function environmentPathOf(contents: WebContents): string {
  const environment = environmentOf(contents)
  if (!environment) throw new Error('Dieses Fenster zeigt keine Umgebung.')
  return environment.path
}

const choicesFilePath = (): string => join(app.getPath('userData'), 'new-session.json')

function reportSessionProgress(window: WebContents, progress: SessionProgress): void {
  if (Number.isSafeInteger(progress.requestId) && !window.isDestroyed()) {
    window.send(channels.sessionProgress, progress)
  }
}

/** Merkt sich die Wahl aus dem Dialog, ohne Namen und erste Nachricht. */
function dialogInput(environmentPath: string, request: NewSessionRequest): StartInput {
  const choices = toChoices(request)
  try {
    rememberChoices(choicesFilePath(), environmentPath, choices)
  } catch (error) {
    // Der Start geht vor.
    logError('Wahl für den Schnellstart merken', error)
  }
  return { ...choices, name: String(request.name), prompt: String(request.prompt) }
}

function handleNewSessionRequests(): void {
  ipcMain.handle(channels.startSession, (event, request: NewSessionRequest | undefined, requestId: number) =>
    timeOperation('sessions:start', async () => {
      const path = environmentPathOf(event.sender)
      // Ohne `await` vor einer Eingabe aus dem Dialog: Sie ist schon vollständig.
      const input = request ? dialogInput(path, request) : await startChoices(choicesFilePath(), path)
      return startNewSession(platform, sessionIdOfAttachId, path, input, event.sender, (phase) =>
        reportSessionProgress(event.sender, { kind: 'start', requestId, phase })
      )
    })
  )
  // Die Variablen gelten, bis der Dialog neu aufgeht: Die Login-Shell braucht
  // spürbar lange, und jeder Wechsel im Dialog fragt neu.
  let shellVariables: Promise<Variables> | undefined
  ipcMain.handle(channels.newSessionForm, async (event): Promise<NewSessionForm> => {
    shellVariables = undefined
    return {
      // Wie beim Schnellstart.
      choices: await startChoices(choicesFilePath(), environmentPathOf(event.sender)),
      shortcutModifier: platform.shortcutModifier,
      startShortcut: platform.menuShortcut('Enter')
    }
  })
  ipcMain.handle(channels.claudeDefaults, async (event, folder: string, model?: Model) => {
    const startFolder = await resolveFolder(environmentPathOf(event.sender), folder)
    if (!startFolder) return {}
    shellVariables ??= readShellVariables(platform).catch((error: unknown) => {
      shellVariables = undefined
      throw error
    })
    return defaultsFrom(startFolder, settingsPlaces(platform), await shellVariables, model)
  })
  ipcMain.handle(channels.newSessionFolders, (event) =>
    listFolders(environmentPathOf(event.sender))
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
  const claim = await resumeClaimFor(sessionId, asking)
  if (!claim) return false
  try {
    return await attachNow(sessionId, size, asking, claim)
  } finally {
    releaseResume(sessionId, asking)
  }
}

async function attachNow(
  sessionId: string,
  size: TerminalSize,
  asking: WebContents,
  claim: ResumeClaim
): Promise<boolean> {
  // Eine gestoppte Session ist noch nicht gelistet. Erst `attach` weckt sie.
  // Bis zum Start darf kein Beenden dazwischenkommen: `attach` weckte sie wieder.
  const attachId = await undisturbedByStop(
    sessionId,
    async () => claim.attachId ?? (await listedNow(sessionId))?.attachId
  )
  // Erst nach dem Warten: Das Fenster kann inzwischen zu sein.
  const environment = asking.isDestroyed() ? null : environmentOf(asking)
  // Vor der Fehlermeldung: Ein anderes Fenster kann schneller gewesen sein.
  const owner = terminalOwner(sessionId)
  if (owner && owner !== asking) return false
  if (!environment || !attachId) throw new Error('Die Session läuft nicht im Hintergrund.')
  const session = { id: sessionId, attachId, cwd: environment.path }
  return attachTerminal(platform, session, size, asking, process.platform === 'win32' ? spawnWindowsPty : undefined)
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

/** Ist die Session schon in einem anderen Fenster, kommt dieses nach vorn. */
async function resumeFrom(sessionId: string, asking: WebContents): Promise<ResumeSessionResult> {
  if (showTerminalElsewhere(sessionId, asking)) return { outcome: 'elsewhere' }
  if (terminalOwner(sessionId)) return { outcome: 'resumed' }
  const path = environmentPathOf(asking)
  const result = await resumeSession(resumeDependencies, path, sessionId, asking)
  if (result.outcome === 'elsewhere') {
    // Dort steht das Terminal noch aus. Dann kommt nur das Fenster nach vorn.
    const other = resumingWindow(sessionId)
    if (other) focusWindowOf(other)
  }
  // Die Liste kann vom Stand vor dem Fortsetzen sein.
  schedulePush()
  return result
}

function handleTerminalRequests(): void {
  ipcMain.handle(channels.resumeSession, (event, sessionId: string) =>
    resumeFrom(String(sessionId), event.sender)
  )
  ipcMain.on(channels.stopAnswer, (event, requestId: number, confirmed: boolean) =>
    stopAnswerReceived(Number(requestId), confirmed === true, event.sender)
  )
  ipcMain.handle(channels.stopSession, (event, sessionId: string, title: string, requestId: number) =>
    timeOperation('sessions:stop', () =>
      stopFromWindow(stopDependencies, String(sessionId), String(title), event.sender, (phase) =>
        reportSessionProgress(event.sender, { kind: 'stop', requestId, sessionId: String(sessionId), phase })
      )
    )
  )
  ipcMain.handle(channels.renameSession, (event, sessionId: string, name: string) => {
    const path = environmentPathOf(event.sender)
    return renameSession(renameDependencies, path, String(sessionId), String(name))
  })
  ipcMain.on(channels.terminalScreen, (event, requestId: number, screen: TerminalScreen) =>
    terminalScreenReceived(requestId, screen, event.sender)
  )
  ipcMain.on(channels.showSessionMenu, (event, sessionId: string, entries: SessionMenuEntry[]) =>
    showSessionMenu(String(sessionId), entries, event.sender)
  )
  ipcMain.handle(channels.showTerminalElsewhere, (event, sessionId: string) =>
    showTerminalElsewhere(sessionId, event.sender)
  )
  ipcMain.handle(channels.attachTerminal, (event, sessionId: string, size: TerminalSize) =>
    timeOperation('terminal:attach', () => attach(sessionId, size, event.sender))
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

// Terminals, Datei-Wächter und die Dateiliste der Suche gehören zu der Seite,
// die sie geöffnet hat. Ist
// sie weg, weil das Fenster schließt, neu lädt oder abstürzt, trennt die App.
app.on('web-contents-created', (_event, contents) => {
  const detach = (): void => {
    releaseNewSessionsOf(contents)
    releaseResumesOf(contents)
    detachTerminalsOf(contents)
    closeExplorerOf(contents)
    closePreviewOf(contents)
    stopFileSearch(contents)
  }
  contents.on('destroyed', detach)
  contents.on('render-process-gone', detach)
  // Erst wenn wirklich eine neue Seite da ist. `did-start-navigation` käme auch
  // bei einer Navigation, die das Fenster gleich verhindert.
  contents.on('did-navigate', detach)
})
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
  handleNewSessionRequests()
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
