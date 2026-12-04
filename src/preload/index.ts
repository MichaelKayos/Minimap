import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { MinimapApi } from '../shared/api'
import { channels } from '../shared/channels'
import type { RecentEnvironment } from '../shared/environment'
import type { ExplorerListing, FileSearchChunk, PreviewUpdate } from '../shared/explorer'
import type { Session, SessionMenuChoice, SessionOverviews } from '../shared/session'
import type { TerminalData, TerminalExit, TerminalScreenRequest } from '../shared/terminal'

// Terminalende und Bildschirmabfragen haben je Terminal einen Empfänger.
ipcRenderer.setMaxListeners(0)

/** Meldet jede Nachricht auf dem Kanal. Gibt eine Funktion zum Abmelden zurück. */
function subscribe<T>(channel: string, listener: (value: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, value: T): void => listener(value)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

// Die häufige Ausgabe wird vor dem Übergang in den Renderer zugeordnet.
const terminalDataListeners = new Map<string, (output: TerminalData) => void>()
ipcRenderer.on(channels.terminalData, (_event: IpcRendererEvent, output: TerminalData) => {
  terminalDataListeners.get(output.sessionId)?.(output)
})

/** Pro Session gibt es in diesem Fenster genau ein Terminal. */
function subscribeTerminalData(
  sessionId: string,
  listener: (output: TerminalData) => void
): () => void {
  const handler = (output: TerminalData): void => listener(output)
  terminalDataListeners.set(sessionId, handler)
  return () => {
    // Beim Ersetzen eines Terminals darf die alte Abmeldung das neue nicht löschen.
    if (terminalDataListeners.get(sessionId) === handler) terminalDataListeners.delete(sessionId)
  }
}

// Wer das Fenster schließen will, wartet auf die Antwort. Ist die Oberfläche
// noch nicht so weit, hat sie nichts zu verlieren.
let leaveListener: ((requestId: number) => void) | undefined
ipcRenderer.on(channels.leaveRequested, (_event: IpcRendererEvent, requestId: number) => {
  if (leaveListener) leaveListener(requestId)
  else ipcRenderer.send(channels.leaveAnswered, requestId, true)
})

const api: MinimapApi = {
  checkClaude: () => ipcRenderer.invoke(channels.checkClaude),
  windowEnvironment: () => ipcRenderer.invoke(channels.windowEnvironment),
  watchGitBranch: () => ipcRenderer.send(channels.watchGitBranch),
  onGitBranch: (listener) => subscribe<string | undefined>(channels.gitBranch, listener),
  showStartPage: () => ipcRenderer.invoke(channels.showStartPage),
  recentEnvironments: () => ipcRenderer.invoke(channels.recentEnvironments),
  onRecentEnvironmentsChanged: (listener) =>
    subscribe<RecentEnvironment[]>(channels.recentEnvironmentsChanged, listener),
  chooseEnvironment: () => ipcRenderer.invoke(channels.chooseEnvironment),
  openEnvironment: (path) => ipcRenderer.invoke(channels.openEnvironment, path),
  sessions: () => ipcRenderer.invoke(channels.sessions),
  onSessionsChanged: (listener) => subscribe<Session[]>(channels.sessionsChanged, listener),
  history: (sessionId) => ipcRenderer.invoke(channels.history, sessionId),
  sessionOverviews: () => ipcRenderer.invoke(channels.sessionOverviews),
  onSessionOverviewsChanged: (listener) =>
    subscribe<SessionOverviews>(channels.sessionOverviewsChanged, listener),
  startSession: (request) => ipcRenderer.invoke(channels.startSession, request),
  resumeSession: (sessionId) => ipcRenderer.invoke(channels.resumeSession, sessionId),
  stopSession: (sessionId, title) => ipcRenderer.invoke(channels.stopSession, sessionId, title),
  renameSession: (sessionId, name) =>
    ipcRenderer.invoke(channels.renameSession, sessionId, name),
  showSessionMenu: (sessionId, entries) =>
    ipcRenderer.send(channels.showSessionMenu, sessionId, entries),
  onSessionMenuChosen: (listener) =>
    subscribe<SessionMenuChoice>(channels.sessionMenuChosen, listener),
  onNewSessionRequested: (listener) => subscribe<void>(channels.newSessionRequested, listener),
  onNewSessionDialogRequested: (listener) =>
    subscribe<void>(channels.newSessionDialogRequested, listener),
  newSessionForm: () => ipcRenderer.invoke(channels.newSessionForm),
  newSessionFolders: () => ipcRenderer.invoke(channels.newSessionFolders),
  claudeDefaults: (folder, model) => ipcRenderer.invoke(channels.claudeDefaults, folder, model),
  showTerminalElsewhere: (sessionId) =>
    ipcRenderer.invoke(channels.showTerminalElsewhere, sessionId),
  onShowTerminal: (listener) => subscribe<string>(channels.showTerminal, listener),
  attachTerminal: (sessionId, size) => ipcRenderer.invoke(channels.attachTerminal, sessionId, size),
  writeTerminal: (sessionId, data) => ipcRenderer.send(channels.writeTerminal, sessionId, data),
  resizeTerminal: (sessionId, size) => ipcRenderer.send(channels.resizeTerminal, sessionId, size),
  onTerminalData: subscribeTerminalData,
  onTerminalExit: (listener) => subscribe<TerminalExit>(channels.terminalExit, listener),
  onReadTerminalScreen: (listener) =>
    subscribe<TerminalScreenRequest>(channels.readTerminalScreen, listener),
  sendTerminalScreen: (requestId, screen) =>
    ipcRenderer.send(channels.terminalScreen, requestId, screen),
  showExplorerFolders: (folders) => ipcRenderer.send(channels.showExplorerFolders, folders),
  onExplorerListing: (listener) => subscribe<ExplorerListing>(channels.explorerListing, listener),
  showExplorerMenu: (path, canInsert) =>
    ipcRenderer.invoke(channels.showExplorerMenu, path, canInsert),
  onExplorerInsertChosen: (listener) => subscribe<string>(channels.explorerInsertChosen, listener),
  showPreview: (slot, path) => ipcRenderer.send(channels.showPreview, slot, path),
  onPreviewUpdate: (listener) => subscribe<PreviewUpdate>(channels.previewUpdate, listener),
  openFile: (path) => ipcRenderer.invoke(channels.openFile, path),
  saveFile: (path, text, expectedHash, overwrite) =>
    ipcRenderer.invoke(channels.saveFile, path, text, expectedHash, overwrite),
  onSaveRequested: (listener) => subscribe<void>(channels.saveRequested, listener),
  autoSave: () => ipcRenderer.invoke(channels.autoSave),
  onAutoSaveChanged: (listener) => subscribe<boolean>(channels.autoSaveChanged, listener),
  onLeaveRequested(listener) {
    leaveListener = listener
    return () => {
      if (leaveListener === listener) leaveListener = undefined
    }
  },
  answerLeave: (requestId, allowed) =>
    ipcRenderer.send(channels.leaveAnswered, requestId, allowed),
  focusWindow: () => ipcRenderer.send(channels.focusWindow),
  onFileSearchRequested: (listener) => subscribe<void>(channels.fileSearchRequested, listener),
  startFileSearch: (searchId) => ipcRenderer.send(channels.startFileSearch, searchId),
  stopFileSearch: () => ipcRenderer.send(channels.stopFileSearch),
  onFileList: (listener) => subscribe<FileSearchChunk>(channels.fileList, listener)
}

contextBridge.exposeInMainWorld('minimap', api)
