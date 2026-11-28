import { contextBridge, ipcRenderer } from 'electron'
import type { MinimapApi } from '../shared/claude-check'

const api: MinimapApi = {
  checkClaude: () => ipcRenderer.invoke('claude:check')
}

contextBridge.exposeInMainWorld('minimap', api)
