import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { contract, type MinimapApi } from '../shared/contract'
import { leaveRequested } from '../shared/contract/app'
import { terminalData, terminalReadScreen } from '../shared/contract/terminal'
import { hostInfo } from '../shared/host'
import { languageFromArguments } from '../shared/i18n'
import { bySession } from './by-session'
import { apiOf } from './contract'
import { leaveListener } from './leave'

const app = apiOf(contract.app)

const api: MinimapApi = {
  // Auch in der Sandbox kennt das Preload-Skript beides, ohne zu warten: Das
  // Terminal braucht es schon beim Anlegen.
  host: hostInfo(process.platform, process.getSystemVersion()),
  language: languageFromArguments(process.argv),
  app: {
    ...app,
    // Wer das Fenster schließen will, wartet auf die Antwort. Ist die Oberfläche
    // noch nicht so weit, hat sie nichts zu verlieren.
    onLeaveRequested: leaveListener(ipcRenderer, leaveRequested.channel, (requestId) =>
      app.answerLeave({ requestId, allowed: true })
    )
  },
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
  git: apiOf(contract.git),
  workflow: apiOf(contract.workflow),
  setup: apiOf(contract.setup),
  pathOfFile: (file) => webUtils.getPathForFile(file)
}

contextBridge.exposeInMainWorld('minimap', api)
