import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { contract, type MinimapApi } from '../shared/contract'
import { terminalData, terminalReadScreen } from '../shared/contract/terminal'
import { hostInfo } from '../shared/host'
import { languageFromArguments } from '../shared/i18n'
import { bySession } from './by-session'
import { apiOf } from './contract'

const api: MinimapApi = {
  // Auch in der Sandbox kennt das Preload-Skript beides, ohne zu warten: Das
  // Terminal braucht es schon beim Anlegen.
  host: hostInfo(process.platform, process.getSystemVersion()),
  language: languageFromArguments(process.argv),
  app: apiOf(contract.app),
  environments: apiOf(contract.environments),
  sessions: apiOf(contract.sessions),
  newSession: apiOf(contract.newSession),
  terminal: {
    ...apiOf(contract.terminal),
    onData: bySession(ipcRenderer, terminalData.channel),
    onSessionExit: bySession(ipcRenderer, contract.terminal.exit.channel),
    onReadScreen: bySession(ipcRenderer, terminalReadScreen.channel)
  },
  explorer: apiOf(contract.explorer),
  preview: apiOf(contract.preview),
  canvas: apiOf(contract.canvas),
  search: apiOf(contract.search),
  clipboard: apiOf(contract.clipboard),
  go: apiOf(contract.go),
  pathOfFile: (file) => webUtils.getPathForFile(file)
}

contextBridge.exposeInMainWorld('minimap', api)
