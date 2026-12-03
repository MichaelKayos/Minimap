import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { contract, type MinimapApi } from '../shared/contract'
import { terminalData } from '../shared/contract/terminal'
import { hostInfo } from '../shared/host'
import type { TerminalData } from '../shared/terminal'
import { apiOf } from './contract'

// Terminalende und Bildschirmabfragen haben je Terminal einen Empfänger.
ipcRenderer.setMaxListeners(0)

// Die häufige Ausgabe wird vor dem Übergang in den Renderer zugeordnet.
const terminalDataListeners = new Map<string, (output: TerminalData) => void>()
ipcRenderer.on(terminalData.channel, (_event: IpcRendererEvent, output: TerminalData) => {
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
  app: apiOf(contract.app),
  environments: apiOf(contract.environments),
  sessions: apiOf(contract.sessions),
  newSession: apiOf(contract.newSession),
  terminal: { ...apiOf(contract.terminal), onData: subscribeTerminalData },
  explorer: apiOf(contract.explorer),
  preview: apiOf(contract.preview),
  search: apiOf(contract.search)
}

contextBridge.exposeInMainWorld('minimap', api)
