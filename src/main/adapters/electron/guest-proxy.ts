/**
 * Der Proxy der Gäste (S9, Spike 04 Modus `deny`): ein Lauscher auf 127.0.0.1,
 * der jede Verbindung mit 403 abweist. Jede Gast-Session schickt alles über ihn,
 * außer ihrer einen Dev-Herkunft (`proxyBypassOf`). Chromium fällt bei einem
 * nicht erreichbaren Proxy nicht auf direkte Verbindungen zurück: Ist er weg,
 * bleibt alles zu. Er startet beim ersten Gast und hält den Prozess nicht am Leben.
 */
import { createServer, type Server } from 'node:net'

const REFUSAL = 'HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'

export interface DenyProxy {
  /** Der Port des Proxys; `undefined`, wenn er nicht starten konnte. */
  port(): Promise<number | undefined>
}

export function createDenyProxy(): DenyProxy {
  let started: Promise<number | undefined> | undefined
  function start(): Promise<number | undefined> {
    const server: Server = createServer((socket) => {
      socket.on('error', () => socket.destroy())
      socket.end(REFUSAL)
    })
    return new Promise((resolve) => {
      server.once('error', () => resolve(undefined))
      server.listen(0, '127.0.0.1', () => {
        server.unref()
        const address = server.address()
        resolve(typeof address === 'object' && address ? address.port : undefined)
      })
    })
  }
  return {
    port() {
      started ??= start()
      return started
    }
  }
}
