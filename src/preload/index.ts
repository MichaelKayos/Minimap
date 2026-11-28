import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { MinimapApi } from '../shared/api'
import { channels } from '../shared/channels'
import type { RecentEnvironment } from '../shared/environment'

const api: MinimapApi = {
  checkClaude: () => ipcRenderer.invoke(channels.checkClaude),
  windowEnvironment: () => ipcRenderer.invoke(channels.windowEnvironment),
  recentEnvironments: () => ipcRenderer.invoke(channels.recentEnvironments),
  onRecentEnvironmentsChanged(listener) {
    const handler = (_event: IpcRendererEvent, environments: RecentEnvironment[]): void =>
      listener(environments)
    ipcRenderer.on(channels.recentEnvironmentsChanged, handler)
    return () => ipcRenderer.removeListener(channels.recentEnvironmentsChanged, handler)
  },
  chooseEnvironment: () => ipcRenderer.invoke(channels.chooseEnvironment),
  openEnvironment: (path) => ipcRenderer.invoke(channels.openEnvironment, path)
}

contextBridge.exposeInMainWorld('minimap', api)
