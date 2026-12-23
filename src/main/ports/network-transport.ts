/**
 * Port „Netztransport der Interaktionsseiten“ (agent-driven-interactions/35, sicherheit.md „Netzwerkvermittlung
 * ohne App-Cookies oder implizite Zugangsdaten“): Der Host ruft eine freigegebene Anfrage einer Custom-Seite ab,
 * nie der Gast. Der Port tut nur, was ihm gesagt wird, und prüft nichts davon selbst; was erlaubt ist (Ziel, lokale
 * Adressen, Weiterleitungen, Format), entscheidet `interaction-frame/network-relay.ts`.
 *
 * Verbindlich für jede Umsetzung:
 * - `lookup` löst nur auf; `send` verbindet sich mit genau der übergebenen, vorher geprüften Adresse (kein zweites
 *   Auflösen, so wechselt das Ziel nicht zwischen Prüfung und Verbindung) und prüft das Zertifikat für den Namen.
 * - Keine Cookies, kein Cookie-Speicher, keine Zugangsdaten, kein Proxy der App, keine Kopfzeile außer `headers`
 *   (und denen, die HTTP selbst braucht).
 * - Keiner Weiterleitung folgen: Ein 3xx kommt mit `location` zurück.
 * - Nach `maxBytes` abbrechen (`too-large`), nach `timeoutMs` abbrechen (`timeout`).
 *
 * Gründe: `offline` (kein Netz, Name nicht auflösbar), `timeout`, `too-large`, `failed` (sonst; die Ursache steht
 * nicht im Ergebnis). Eine echte Umsetzung gibt es noch nicht; Tests nutzen `tests/fakes/network-transport.ts`.
 */
import type { Refused } from '../../shared/file-problem'
import type { NetworkMethod } from '../../shared/interactions/network-access'

type TransportReason = 'offline' | 'timeout' | 'too-large' | 'failed'

export interface TransportRequest {
  method: NetworkMethod
  url: string
  /** Die geprüfte Adresse, mit der sich `send` verbindet. */
  address: string
  headers: Readonly<Record<string, string>>
  body?: string
  maxBytes: number
  timeoutMs: number
}

export interface TransportResponse {
  status: number
  /** Der Kopf `Location` einer Weiterleitung, roh. */
  location?: string
  /** Der Kopf `Content-Type`, roh. */
  contentType?: string
  body: Uint8Array
}

export interface NetworkTransport {
  /** Die Adressen eines Namens, ohne Klammern; leer oder `offline`, wenn er sich nicht auflösen lässt. */
  lookup(hostname: string): Promise<readonly string[] | Refused<'offline' | 'failed'>>
  send(request: TransportRequest): Promise<TransportResponse | Refused<TransportReason>>
}
