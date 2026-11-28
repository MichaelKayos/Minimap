import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { MinimapApi } from '../shared/api'
import { channels } from '../shared/channels'
import type { RecentEnvironment } from '../shared/environment'
import type { Session, SessionOverviews } from '../shared/session'

/** Meldet jede Nachricht auf dem Kanal. Gibt eine Funktion zum Abmelden zurück. */
function subscribe<T>(channel: string, listener: (value: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, value: T): void => listener(value)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const api: MinimapApi = {
  checkClaude: () => ipcRenderer.invoke(channels.checkClaude),
  windowEnvironment: () => ipcRenderer.invoke(channels.windowEnvironment),
  recentEnvironments: () => ipcRenderer.invoke(channels.recentEnvironments),
  onRecentEnvironmentsChanged: (listener) =>
    subscribe<RecentEnvironment[]>(channels.recentEnvironmentsChanged, listener),
  chooseEnvironment: () => ipcRenderer.invoke(channels.chooseEnvironment),
  openEnvironment: (path) => ipcRenderer.invoke(channels.openEnvironment, path),
  sessions: () => ipcRenderer.invoke(channels.sessions),
  onSessionsChanged: (listener) => subscribe<Session[]>(channels.sessionsChanged, listener),
  sessionOverviews: () => ipcRenderer.invoke(channels.sessionOverviews),
  onSessionOverviewsChanged: (listener) =>
    subscribe<SessionOverviews>(channels.sessionOverviewsChanged, listener)
}

contextBridge.exposeInMainWorld('minimap', api)
