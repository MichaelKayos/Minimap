/**
 * Freigegebene Netzaufrufe einer Custom-Seite (agent-driven-interactions/35, Q31, Q32, sicherheit.md „Host
 * vermittelt konkrete freigegebene Anfrage mit Methode, Ziel und sichtbaren Daten“): Der Gast selbst erreicht nie
 * das Netz (keine `connect-src`). Der Agent nennt jede Anfrage vollständig im Inhalt (`network`): Zweck, Methode,
 * Ziel, die wenigen erlaubten Kopfzeilen und den Körper. Der Rahmen zeigt genau das, der Nutzer entscheidet wie bei
 * Dateien (ablehnen, einmal, bis Widerruf), und erst beim nächsten Öffnen des Gastes ruft der Host die Anfrage ab.
 * Die Seite bekommt die Antwort über `minimap.response(id)`; sie kann weder Ziel noch Daten ändern.
 *
 * Keine Cookies, keine Zugangsdaten: Kopfzeilen nur aus `NETWORK_HEADERS`, Adressen ohne Nutzer und Passwort.
 * Eine Anfrage, die etwas ändert (nicht `GET`), gibt es nur einmal oder gar nicht: Bis Widerruf liefe sie mit jedem
 * neuen Gast (Entladen, Absturz, anderes Fenster) noch einmal.
 */
import * as v from 'valibot'
import { canonicalJson } from './canonical-json'
import { FILE_DECISIONS, type FileDecision, type GrantBinding } from './file-access'
import { filledText, localIdSchema } from './ids'
import { targetProblem } from './network-targets'
import type { Refused } from '../file-problem'

/** Höchstens so viele Anfragen nennt eine Seite. */
const MAX_NETWORK_REQUESTS = 8

/** Größter Körper einer Anfrage in UTF-16-Einheiten. */
const MAX_BODY_LENGTH = 16 * 1024

export const NETWORK_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const
export type NetworkMethod = (typeof NETWORK_METHODS)[number]

/** Die einzigen Kopfzeilen, die eine Anfrage tragen darf: nichts, was anmeldet oder Cookies mitnimmt. */
const NETWORK_HEADERS = ['accept', 'accept-language', 'content-type'] as const

const urlSchema = v.pipe(
  v.string(),
  v.maxLength(2_048),
  v.check((url) => targetProblem(url) === undefined)
)

const headersSchema = v.pipe(
  v.record(v.picklist(NETWORK_HEADERS), v.pipe(v.string(), v.maxLength(200), v.regex(/^[\t\x20-\x7e]*$/))),
  v.check((headers) => Object.keys(headers).length > 0)
)

const networkRequestSchema = v.pipe(
  v.strictObject({
    id: localIdSchema,
    purpose: filledText(200),
    method: v.picklist(NETWORK_METHODS),
    url: urlSchema,
    headers: v.exactOptional(headersSchema),
    body: v.exactOptional(v.pipe(v.string(), v.maxLength(MAX_BODY_LENGTH)))
  }),
  // Ein `GET` trägt keinen Körper: Was die Seite sendet, steht sichtbar im Ziel.
  v.check((request) => request.method !== 'GET' || request.body === undefined)
)
export type NetworkRequest = v.InferOutput<typeof networkRequestSchema>

/** Die Anfragen einer Seite: eindeutige IDs, höchstens `MAX_NETWORK_REQUESTS`. */
export const networkRequestsSchema = v.pipe(
  v.array(networkRequestSchema),
  v.minLength(1),
  v.maxLength(MAX_NETWORK_REQUESTS),
  v.check((requests) => new Set(requests.map((request) => request.id)).size === requests.length)
)

/** Was der Nutzer entscheiden kann: bei `GET` wie bei Dateien, sonst nur ablehnen oder einmal. */
export function networkChoicesFor(method: NetworkMethod): readonly FileDecision[] {
  return method === 'GET' ? FILE_DECISIONS : ['deny', 'once']
}

/** Warum eine Anfrage keine Antwort brachte; geschlossen, ohne Text des Servers. */
export const NETWORK_FAILURES = [
  /** Keine gültige Freigabe. */
  'not-granted',
  /** Das Ziel ist lokal oder ungültig, auch nach dem Auflösen des Namens. */
  'blocked-target',
  /** Eine Weiterleitung auf eine andere Herkunft, bei einer ändernden Anfrage oder zu viele. */
  'blocked-redirect',
  'offline',
  'timeout',
  'too-large',
  /** Weder JSON noch Text, oder kein gültiges UTF-8 oder JSON. */
  'unsupported-format',
  'failed'
] as const
type NetworkFailure = (typeof NETWORK_FAILURES)[number]

/** Eine Antwort, wie die Seite sie bekommt: Status, Format und Text; `stale` heißt: der letzte Stand, nicht neu. */
export interface NetworkResponse {
  ok: true
  status: number
  format: 'json' | 'text'
  body: string
  stale: boolean
}

/** Keine Antwort: der Grund aus `NETWORK_FAILURES`; `ok: false` gehört zum Vertrag mit der Seite (`minimap.response`). */
interface NetworkRefusal extends Refused<NetworkFailure> {
  ok: false
}

export type NetworkResult = NetworkResponse | NetworkRefusal

/** Ein gescheiterter Abruf über den Host: Freigabe und Verfügbarkeit sind da schon geprüft. */
interface RelayRefusal extends Refused<Exclude<NetworkFailure, 'not-granted'>> {
  ok: false
}

/** Was ein Abruf über den Host ergibt. */
export type RelayResult = NetworkResponse | RelayRefusal

/** Wie der letzte Abruf ausging: neu erhalten, letzter Stand statt neuer Antwort, oder der Grund. */
export type NetworkOutcome = 'received' | 'kept' | Exclude<NetworkFailure, 'not-granted'>

/** Eine Anfrage im Rahmen: alles, was sie sendet, dazu Entscheidung und der letzte Abruf. */
export interface NetworkAccessItem extends NetworkRequest {
  decision: FileDecision | 'ask'
  outcome?: NetworkOutcome
}

/** Wofür eine Freigabe gilt: Fassung, Session und die ganze Anfrage (Methode, Ziel, Kopfzeilen, Körper). */
export function networkBinding(owner: { version: number; sessionId: string }, request: NetworkRequest): GrantBinding {
  const { method, url, headers, body } = request
  return { version: owner.version, sessionId: owner.sessionId, target: canonicalJson({ method, url, headers, body }) }
}
