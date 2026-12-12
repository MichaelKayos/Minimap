import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { MinimapApi } from '../shared/contract'
import { createApi } from '../shared/contract/client'
import { hostInfo } from '../shared/host'
import { languageFromArguments } from '../shared/i18n'
import { electronTransport } from './electron-transport'

/**
 * Der Weg zum Hauptprozess unter Electron. Die Oberfläche bekommt ihn nicht
 * selbst, nur das typisierte Objekt: kein allgemeines `invoke` für beliebige Kanäle.
 */
const transport = electronTransport(ipcRenderer, {
  // Auch in der Sandbox kennt das Preload-Skript beides, ohne zu warten: Das
  // Terminal braucht es schon beim Anlegen.
  host: hostInfo(process.platform, process.getSystemVersion()),
  language: languageFromArguments(process.argv)
})

const api: MinimapApi = {
  ...createApi(transport),
  pathOfFile: (file) => webUtils.getPathForFile(file)
}

contextBridge.exposeInMainWorld('minimap', api)
