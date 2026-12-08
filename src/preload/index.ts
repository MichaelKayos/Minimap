import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { MinimapApi } from '../shared/contract'
import { createApi, type Transport } from '../shared/contract/client'
import { hostInfo } from '../shared/host'
import { languageFromArguments } from '../shared/i18n'

/**
 * Der Weg zum Hauptprozess unter Electron. Die Oberfläche bekommt ihn nicht
 * selbst, nur das typisierte Objekt: kein allgemeines `invoke` für beliebige Kanäle.
 */
const electronTransport: Transport = {
  invoke: (channel, input) => ipcRenderer.invoke(channel, input),
  send: (channel, input) => ipcRenderer.send(channel, input),
  // Ohne das Electron-Ereignis: Es trägt den Absender.
  on: (channel, listener) => {
    ipcRenderer.on(channel, (_event, value: unknown) => listener(value))
  },
  // Auch in der Sandbox kennt das Preload-Skript beides, ohne zu warten: Das
  // Terminal braucht es schon beim Anlegen.
  boot: {
    host: hostInfo(process.platform, process.getSystemVersion()),
    language: languageFromArguments(process.argv)
  }
}

const api: MinimapApi = {
  ...createApi(electronTransport),
  pathOfFile: (file) => webUtils.getPathForFile(file)
}

contextBridge.exposeInMainWorld('minimap', api)
