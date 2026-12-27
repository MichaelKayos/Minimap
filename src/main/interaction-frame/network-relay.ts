/**
 * Vermittelt eine freigegebene Anfrage einer Custom-Seite (agent-driven-interactions/35, sicherheit.md
 * „Netzwerkvermittlung … Ziele, Weiterleitungen, lokale Adressen, Größe, Zeit und Antwortformat begrenzen. Keine
 * freien Proxy-Aufrufe“): genau die Anfrage aus dem Inhalt, an eine Adresse, die nach dem Auflösen geprüft ist, nur
 * mit ihren eigenen Kopfzeilen. Eine Weiterleitung zählt nur bei `GET`, auf dieselbe Herkunft, höchstens
 * `NETWORK_LIMITS.redirects` mal, und ihr Ziel wird wie das erste geprüft. Die Antwort ist JSON oder Text in UTF-8,
 * sonst `unsupported-format`. Ob die Anfrage freigegeben ist, prüft der Aufrufer (`network-grants.ts`).
 */
import type { NetworkRequest, RelayResult } from '../../shared/interactions/network-access'
import { isLocalAddress, literalAddressOf, sameOrigin, targetProblem } from '../../shared/interactions/network-targets'
import type { NetworkTransport, TransportResponse } from '../ports/network-transport'

export const NETWORK_LIMITS = {
  /** Größte Antwort in Bytes. */
  bytes: 256 * 1024,
  /** Höchste Wartezeit je Schritt (Anfrage oder Weiterleitung). */
  timeoutMs: 8_000,
  redirects: 3,
  /** Höchste Wartezeit des ganzen Abrufs, auch wenn der Transport nie antwortet: Solange wartet das Öffnen des Gastes. */
  totalMs: 12_000
} as const

type Vetted = { address: string } | { ok: false; reason: 'blocked-target' | 'offline' | 'failed' }

/** Die Adresse, mit der sich der Transport verbindet: das Ziel geprüft, jeder aufgelöste Eintrag öffentlich. */
async function vetted(transport: NetworkTransport, url: string): Promise<Vetted> {
  if (targetProblem(url)) return { ok: false, reason: 'blocked-target' }
  const { hostname } = new URL(url)
  const literal = literalAddressOf(hostname)
  if (literal) return { address: literal }
  const addresses = await transport.lookup(hostname)
  if ('reason' in addresses) return { ok: false, reason: addresses.reason }
  // Ein einziger lokaler Eintrag reicht zum Sperren: Sonst entschiede der Zufall der Reihenfolge.
  if (addresses.length === 0 || addresses.some(isLocalAddress)) return { ok: false, reason: 'blocked-target' }
  return { address: addresses[0] ?? '' }
}

const blockedRedirect: RelayResult = { ok: false, reason: 'blocked-redirect' }

const isRedirect = (status: number): boolean => status >= 300 && status < 400

/** Das Ziel einer Weiterleitung, wenn sie gilt; sonst `undefined`. */
function redirectTarget(request: NetworkRequest, from: string, location: string | undefined): string | undefined {
  if (request.method !== 'GET' || !location) return undefined
  let next: string
  try {
    next = new URL(location, from).href
  } catch {
    return undefined
  }
  return sameOrigin(from, next) && !targetProblem(next) ? next : undefined
}

const decoder = new TextDecoder('utf-8', { fatal: true })

/** Die Antwort als JSON oder Text; anderes Format, ungültiges UTF-8 oder JSON ist `unsupported-format`. */
function resultOf(response: TransportResponse): RelayResult {
  if (response.body.byteLength > NETWORK_LIMITS.bytes) return { ok: false, reason: 'too-large' }
  const type = (response.contentType ?? '').split(';', 1)[0]?.trim().toLowerCase() ?? ''
  const json = type === 'application/json' || type.endsWith('+json')
  if (!json && !type.startsWith('text/')) return { ok: false, reason: 'unsupported-format' }
  let body: string
  try {
    body = decoder.decode(response.body)
    if (json) JSON.parse(body)
  } catch {
    return { ok: false, reason: 'unsupported-format' }
  }
  return { ok: true, status: response.status, format: json ? 'json' : 'text', body, stale: false }
}

/**
 * Ruft die Anfrage über den Transport ab und gibt das Ergebnis für die Seite zurück, nie einen Wurf; nach
 * `NETWORK_LIMITS.totalMs` ist es `timeout`, was auch immer der Transport noch tut.
 */
export async function relayRequest(transport: NetworkTransport, request: NetworkRequest): Promise<RelayResult> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<RelayResult>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, reason: 'timeout' }), NETWORK_LIMITS.totalMs)
  })
  try {
    return await Promise.race([relayHops(transport, request), deadline])
  } finally {
    clearTimeout(timer)
  }
}

async function relayHops(transport: NetworkTransport, request: NetworkRequest): Promise<RelayResult> {
  let url = request.url
  for (let hop = 0; hop <= NETWORK_LIMITS.redirects; hop++) {
    const target = await vetted(transport, url)
    if (!('address' in target)) return hop > 0 && target.reason === 'blocked-target' ? blockedRedirect : target
    const sent = await transport.send({
      method: request.method,
      url,
      address: target.address,
      headers: { ...request.headers },
      ...(request.body !== undefined && { body: request.body }),
      maxBytes: NETWORK_LIMITS.bytes,
      timeoutMs: NETWORK_LIMITS.timeoutMs
    })
    if ('reason' in sent) return { ok: false, reason: sent.reason }
    if (!isRedirect(sent.status)) return resultOf(sent)
    const next = redirectTarget(request, url, sent.location)
    if (!next) return blockedRedirect
    url = next
  }
  return blockedRedirect
}
