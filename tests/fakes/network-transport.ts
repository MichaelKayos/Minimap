/**
 * Ein simulierter Netztransport (Port `NetworkTransport`, Ticket 35) ohne echtes Netz: `names` sagt, wohin ein Name
 * auflöst, `routes` je Adresse, was der Server antwortet. Jede gesendete Anfrage steht in `sent`, mit allen
 * Kopfzeilen, so prüft ein Test, dass nichts Implizites mitgeht. `offline` lässt alles mit `offline` scheitern.
 */
import type { NetworkTransport, TransportRequest, TransportResponse } from '../../src/main/ports/network-transport'

type Reply = Omit<TransportResponse, 'body'> & { body?: string | Uint8Array }

export function fakeNetworkTransport() {
  const names = new Map<string, string[]>([['api.example.com', ['93.184.216.34']]])
  const routes = new Map<string, Reply | { reason: 'timeout' | 'too-large' | 'failed' }>()
  const sent: TransportRequest[] = []
  const state = { offline: false }
  const transport: NetworkTransport = {
    lookup: async (hostname) => {
      if (state.offline) return { reason: 'offline' }
      return names.get(hostname) ?? { reason: 'offline' }
    },
    send: async (request) => {
      sent.push(request)
      if (state.offline) return { reason: 'offline' }
      const reply = routes.get(`${request.method} ${request.url}`)
      if (!reply) return { reason: 'failed' }
      if ('reason' in reply) return reply
      const body =
        typeof reply.body === 'string' ? new TextEncoder().encode(reply.body) : (reply.body ?? new Uint8Array())
      return { ...reply, body }
    }
  }
  /** Eine JSON-Antwort für `METHODE url`. */
  const json = (key: string, value: unknown, status = 200) =>
    routes.set(key, { status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(value) })
  return { transport, names, routes, sent, state, json }
}
