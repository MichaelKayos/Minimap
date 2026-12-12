/**
 * Der Weg zum Hauptprozess unter Electron, als `Transport` mit dessen Zusagen
 * (`shared/contract/client.ts`). Anmelden und Reihenfolge liefert `ipcRenderer`
 * selbst: `on` meldet synchron an, eine Leitung trägt alles in Reihenfolge.
 * Die Fehlerform nicht: Electron setzt vor die Meldung einer Ablehnung
 * „Error invoking remote method '<kanal>': “ und den Text des Fehlers im
 * Hauptprozess („Error: …“). Beides nimmt der Transport hier weg.
 */
import type { Transport } from '../shared/contract/client'
import { ipcError, remoteFailure } from '../shared/failure'

/** Der Teil von `ipcRenderer`, den der Transport braucht. */
export interface RendererIpc {
  invoke(channel: string, ...args: unknown[]): Promise<unknown>
  send(channel: string, ...args: unknown[]): void
  on(channel: string, listener: (event: unknown, ...args: unknown[]) => void): unknown
}

/** So schreibt Electron einen Fehler aus dem Hauptprozess: `String(error)`. */
const ERROR_TEXT = 'Error: '

/** Die Ablehnung in der Form, die der Vertrag zusagt: markiert, ohne Vorsatz. */
function withoutPrefix(channel: string, error: unknown): Error {
  const prefix = `Error invoking remote method '${channel}': `
  const raw = error instanceof Error ? error.message : String(error)
  const afterPrefix = raw.startsWith(prefix) ? raw.slice(prefix.length) : raw
  const message = afterPrefix.startsWith(ERROR_TEXT) ? afterPrefix.slice(ERROR_TEXT.length) : afterPrefix
  // Ohne Markierung kommt der Fehler von Electron selbst, etwa „No handler registered“.
  return remoteFailure(message) ? new Error(message) : ipcError(message)
}

export function electronTransport(ipc: RendererIpc, boot: Transport['boot']): Transport {
  return {
    invoke: async (channel, input) => {
      try {
        return await ipc.invoke(channel, input)
      } catch (error) {
        throw withoutPrefix(channel, error)
      }
    },
    send: (channel, input) => ipc.send(channel, input),
    // Ohne das Electron-Ereignis: Es trägt den Absender.
    on: (channel, listener) => {
      ipc.on(channel, (_event, value) => listener(value))
    },
    boot
  }
}
