/** Wie viele Verbindungen ein Absender zugleich hält: Ein Rechner ohne Kopplung belegt so nicht alle des Servers. */
import type { Server, Socket } from 'node:net'

/** Startwert (E224). Ein Browser öffnet je Adresse höchstens sechs Verbindungen. */
const CONNECTIONS_PER_SENDER = 8

/** Schließt jede Verbindung über der Grenze, noch vor TLS und Anmeldung. Offene bleiben unberührt. */
export function limitPerSender(server: Pick<Server, 'on'>) {
  const open = new Map<string, number>()
  server.on('connection', (socket: Socket) => {
    // Nach dem Ende der Verbindung nennt der Socket die Adresse nicht mehr.
    const sender = socket.remoteAddress ?? ''
    const count = open.get(sender) ?? 0
    if (count >= CONNECTIONS_PER_SENDER) return void socket.destroy()
    open.set(sender, count + 1)
    socket.once('close', () => {
      const left = (open.get(sender) ?? 1) - 1
      if (left) open.set(sender, left)
      else open.delete(sender)
    })
  })
}
