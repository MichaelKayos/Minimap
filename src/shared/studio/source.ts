/**
 * Die Quelle eines Prototyps (Q7, Spike 07 §1): eine HTML-Datei im Projekt,
 * relativ und ohne `..`, oder eine lokale Dev-URL, gespeichert nur als
 * Loopback-Herkunft plus Route ohne Query und Fragment (N14, Datenminimierung).
 * Alles andere wird abgewiesen, nicht bereinigt.
 */
import * as v from 'valibot'
import { LOOPBACK_HOSTS } from '../browser-policy'
import { isRelativeInside } from '../path-containment'
import type { Refused } from '../file-problem'

/**
 * `hmr_port`: nur von Hand in der Datei registriert, der Port eines HMR-WebSockets
 * neben der Herkunft (etwa Vites `server.hmr.port`); sonst nur `ws://` der
 * Herkunft selbst (design-studio/11, Spike 04).
 */
export type PrototypeSource =
  | { kind: 'file'; path: string }
  | { kind: 'url'; origin: string; route: string; hmr_port?: number }

/** So lang darf ein Pfad oder eine Route werden. */
const MAX_SOURCE_TEXT = 2_000

/** Nur `http`: Ein Gast lädt `https` nicht (`devOriginOf`, S1; HTTPS ist geparkt, Ticket 21). */
const PROTOCOL = 'http:'

/** Ein Pfad relativ zur Umgebung, mit `/`, ohne `..`, ohne Laufwerk oder Wurzel. */
export function isSourcePath(path: string): boolean {
  return path.length <= MAX_SOURCE_TEXT && !path.includes('\\') && isRelativeInside(path)
}

/** Nur Herkunft: Schema, Loopback-Host, Port; keine Anmeldedaten, kein Pfad. */
function isLoopbackOrigin(value: string): boolean {
  const url = parseUrl(value)
  return !!url && url.origin === value && url.protocol === PROTOCOL && LOOPBACK_HOSTS.has(url.hostname)
}

/** Eine Route: beginnt mit `/`, ohne Query und Fragment. */
function isRoute(value: string): boolean {
  return value.startsWith('/') && !value.startsWith('//') && !/[?#\s]/.test(value) && value.length <= MAX_SOURCE_TEXT
}

function parseUrl(value: string): URL | undefined {
  try {
    return new URL(value)
  } catch {
    return undefined
  }
}

/**
 * Warum eine eingegebene Dev-URL nicht gespeichert wird:
 * - `invalid`: keine Adresse mit `http`.
 * - `not-loopback`: kein lokaler Host (`localhost`, `127.0.0.1`, `[::1]`).
 * - `credentials`: mit Name oder Kennwort.
 * - `query`: mit Query oder Fragment.
 */
export type DevUrlReason = 'invalid' | 'not-loopback' | 'credentials' | 'query'

/** Die Dev-URL als Quelle, oder warum nicht. */
export function devUrlSource(input: string): Extract<PrototypeSource, { kind: 'url' }> | Refused<DevUrlReason> {
  const text = input.trim()
  const url = text.length <= MAX_SOURCE_TEXT ? parseUrl(text) : undefined
  if (!url || url.protocol !== PROTOCOL) return { reason: 'invalid' }
  if (!LOOPBACK_HOSTS.has(url.hostname)) return { reason: 'not-loopback' }
  if (url.username || url.password) return { reason: 'credentials' }
  if (url.search || url.hash || /[?#]/.test(text)) return { reason: 'query' }
  const route = url.pathname || '/'
  if (!isRoute(route)) return { reason: 'invalid' }
  return { kind: 'url', origin: url.origin, route }
}

/** Die Quelle als Schema, wie sie in der Datei und im Vertrag steht. */
export const prototypeSourceSchema = v.variant('kind', [
  v.object({ kind: v.literal('file'), path: v.pipe(v.string(), v.check(isSourcePath)) }),
  v.object({
    kind: v.literal('url'),
    origin: v.pipe(v.string(), v.check(isLoopbackOrigin)),
    route: v.pipe(v.string(), v.check(isRoute)),
    hmr_port: v.exactOptional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(65_535)))
  })
])

/** Die Adresse einer Dev-URL zum Anzeigen und Öffnen. */
export function sourceUrl(source: Extract<PrototypeSource, { kind: 'url' }>): string {
  return `${source.origin}${source.route}`
}
