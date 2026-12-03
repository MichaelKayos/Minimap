import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { MinimapApi } from '../shared/api'
import { channels } from '../shared/channels'
import { environments } from '../shared/contract/environments'
import type { ExplorerListing, FileSearchChunk, PreviewUpdate } from '../shared/explorer'
import { hostInfo } from '../shared/host'
import { invoker, listener } from './contract'
import type { Session, SessionMenuChoice, SessionOverviews, StopQuestion } from '../shared/session'
import type { SessionProgress } from '../shared/session-progress'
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

const api: MinimapApi = {
  // Auch in der Sandbox kennt das Preload-Skript beides, ohne zu warten: Das
  // Terminal braucht es schon beim Anlegen.
  host: hostInfo(process.platform, process.getSystemVersion()),
  checkClaude: () => ipcRenderer.invoke(channels.checkClaude),
  windowEnvironment: () => ipcRenderer.invoke(channels.windowEnvironment),
  showStartPage: () => ipcRenderer.invoke(channels.showStartPage),
  recentEnvironments: invoker(environments.recent),
  onRecentEnvironmentsChanged: listener(environments.recentChanged),
  chooseEnvironment: invoker(environments.choose),
  openEnvironment: invoker(environments.open),
  sessions: () => ipcRenderer.invoke(channels.sessions),
  onSessionsChanged: (listener) => subscribe<Session[]>(channels.sessionsChanged, listener),
  history: (sessionId) => ipcRenderer.invoke(channels.history, sessionId),
  sessionOverviews: () => ipcRenderer.invoke(channels.sessionOverviews),
  onSessionOverviewsChanged: (listener) =>
    subscribe<SessionOverviews>(channels.sessionOverviewsChanged, listener),
  startSession: (request, requestId) => ipcRenderer.invoke(channels.startSession, request, requestId),
  resumeSession: (sessionId) => ipcRenderer.invoke(channels.resumeSession, sessionId),
  stopSession: (sessionId, title, requestId) =>
    ipcRenderer.invoke(channels.stopSession, sessionId, title, requestId),
  onStopQuestion: (listener) => subscribe<StopQuestion>(channels.askStop, listener),
  answerStop: (requestId, confirmed) => ipcRenderer.send(channels.stopAnswer, requestId, confirmed),
  onSessionProgress: (listener) => subscribe<SessionProgress>(channels.sessionProgress, listener),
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
  onFileSearchRequested: (listener) => subscribe<void>(channels.fileSearchRequested, listener),
  startFileSearch: (searchId) => ipcRenderer.send(channels.startFileSearch, searchId),
  stopFileSearch: () => ipcRenderer.send(channels.stopFileSearch),
  onFileList: (listener) => subscribe<FileSearchChunk>(channels.fileList, listener)
}

contextBridge.exposeInMainWorld('minimap', api)
