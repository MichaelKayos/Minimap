/**
 * Die Quellpolicy der Gäste des Studios (S9, Spike 04 „Empfohlene Quellpolicy“,
 * design-studio/11) als reine Entscheidungen, ohne Electron: welche Adresse ein
 * Gast lädt, was er anfragen und wohin er navigieren darf, welche Ziele am
 * Proxy vorbei direkt gehen. Den Rest (Haken, Proxy, Schema) setzt der Adapter
 * `src/main/adapters/electron/guest-policy.ts`. Externes HTTPS bleibt aus (S1):
 * Es ergibt „Adresse blockiert“.
 */
import type { EntryPath } from './brands'
import { isHtmlFile } from './explorer'
import type { Refused } from './file-problem'

/** Das eigene, nicht privilegierte Schema für Projekt-HTML (wie `minimap-preview:` aus ADR 0018). */
export const GUEST_SCHEME = 'minimap-studio'

/**
 * Eine aufgelöste Quelle, wie der Browser-Host sie lädt: eine HTML-Datei unter
 * `root` (Arbeitsordner der zugeordneten Session oder Ordner des Fensters, S12)
 * oder eine registrierte Dev-Herkunft mit Route und, wenn registriert, dem Port
 * ihres HMR-WebSockets.
 */
export type GuestSource = (
  | { kind: 'file'; root: string; entry: EntryPath }
  | { kind: 'url'; origin: string; route: string; hmrPort?: number | undefined }
) & {
  /** Der Prüftab (design-studio/20, S9): eine eigene Partition je Prüftab, nie die der anderen Tabs. */
  isolation?: string | undefined
}

/** Warum eine Quelle nicht geladen wird. */
type SourceReason = 'invalid-address' | 'blocked-origin'

/** Die Hosts, die als lokal gelten; `0.0.0.0` und `*.localhost` nicht. Auch die Dev-URL eines Prototyps nimmt nur sie. */
export const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['127.0.0.1', 'localhost', '[::1]'])

function parse(url: string): URL | undefined {
  try {
    return new URL(url)
  } catch {
    return undefined
  }
}

/**
 * Die Herkunft einer Dev-URL in kanonischer Form: nur `http` auf Loopback, ohne
 * Pfad und Zugangsdaten. `https` und jeder andere Host sind `blocked-origin` (S1).
 */
export function devOriginOf(origin: string): string | Refused<SourceReason> {
  const url = parse(origin)
  // Nur eine Herkunft wie `URL.origin` sie schreibt: ohne Pfad, Zugangsdaten, Query.
  if (!url || url.origin === 'null' || url.origin !== origin) return { reason: 'invalid-address' }
  if (url.protocol !== 'http:' || !LOOPBACK_HOSTS.has(url.hostname)) return { reason: 'blocked-origin' }
  return url.origin
}

/** Der Name der Datei in der Gast-Adresse: nur einfache Zeichen, sonst `index.html`. */
function guestFileName(entry: EntryPath): string {
  const name = entry.split('/').at(-1) ?? ''
  return /^[\w.-]+$/u.test(name) ? name : 'index.html'
}

/** Die eine Adresse, unter der der Gast eine Datei lädt; der Handler liefert nur sie. */
export function guestFileUrl(entry: EntryPath): string {
  return `${GUEST_SCHEME}://page/${guestFileName(entry)}`
}

/** Die Adresse, die der Gast lädt, oder warum nicht. */
export function guestUrlOf(source: GuestSource): string | Refused<SourceReason> {
  if (source.kind === 'file')
    return isHtmlFile(source.entry) ? guestFileUrl(source.entry) : { reason: 'invalid-address' }
  const origin = devOriginOf(source.origin)
  if (typeof origin !== 'string') return origin
  // Eine Route wie `@evil.test/` oder `//evil.test/` verschöbe die Herkunft.
  if (!source.route.startsWith('/') || source.route.startsWith('//')) return { reason: 'invalid-address' }
  const url = parse(`${origin}${source.route}`)
  return url && url.origin === origin ? url.href : { reason: 'invalid-address' }
}

const withoutHash = (url: URL): string => url.href.slice(0, url.href.length - url.hash.length)

/**
 * Ob der Gast diese Adresse anfragen oder dorthin navigieren darf. Immer:
 * `data:`, `blob:`, `about:blank`. Projekt-HTML: nur die eine Gast-Adresse.
 * Dev-URL: nur die registrierte Herkunft und `ws://` derselben, dazu `ws://` auf
 * einen registrierten HMR-Port desselben Hosts.
 */
export function allowsGuestRequest(source: GuestSource, url: string): boolean {
  const target = parse(url)
  if (!target) return false
  if (target.protocol === 'data:' || target.protocol === 'blob:') return true
  if (url === 'about:blank') return true
  if (target.username || target.password) return false
  if (source.kind === 'file') return withoutHash(target) === guestFileUrl(source.entry)
  const origin = parse(source.origin)
  if (!origin) return false
  if (target.protocol === 'http:') return target.host === origin.host
  if (target.protocol !== 'ws:') return false
  if (target.host === origin.host) return true
  return source.hmrPort !== undefined && target.hostname === origin.hostname && target.port === String(source.hmrPort)
}

/** Host und Port für eine Regel des Proxys; ohne Port der von `http`. */
const hostPort = (url: URL): string => `${url.hostname}:${url.port || '80'}`

/**
 * Was am Proxy vorbei direkt geht: `<-loopback>` nimmt Chromium die eingebaute
 * Ausnahme für Loopback; eine Dev-URL geht nur mit ihrer einen Herkunft (und
 * ihrem HMR-Port) direkt (Spike 04, ADR 0018).
 */
export function proxyBypassOf(source: GuestSource): string {
  const origin = source.kind === 'url' ? parse(source.origin) : undefined
  if (source.kind !== 'url' || !origin) return '<-loopback>'
  const rules = ['<-loopback>', hostPort(origin)]
  if (source.hmrPort !== undefined) rules.push(`${origin.hostname}:${source.hmrPort}`)
  return rules.join(';')
}

/**
 * Der Schlüssel der Quelle für ihre Partition: Was die Policy einer Session
 * bestimmt (Wurzel und Datei, Herkunft und HMR-Port), steht darin. Eine andere
 * Wurzel ist eine andere Quelle; ein Prüftab hat seine eigene.
 */
export function sourceKeyOf(source: GuestSource): string {
  const own = source.isolation === undefined ? '' : `|check:${source.isolation}`
  if (source.kind === 'file') return `file:${source.root}|${source.entry}${own}`
  return `${source.hmrPort === undefined ? source.origin : `${source.origin}+hmr:${source.hmrPort}`}${own}`
}

/** Chromium: von einem Haken abgebrochen, am Proxy abgewiesen, Proxy nicht erreichbar. */
const BLOCKED_CODES = new Set([-20, -111, -130])

/** Ein gescheitertes Laden des Hauptrahmens, das „Adresse blockiert“ heißt (Zertifikatsfehler: -200 bis -299). */
export function blockedLoadReason(code: number): 'blocked-origin' | undefined {
  return BLOCKED_CODES.has(code) || (code <= -200 && code > -300) ? 'blocked-origin' : undefined
}
