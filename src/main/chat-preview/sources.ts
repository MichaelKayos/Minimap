/**
 * Löst die Quelle eines Browser-Tabs auf (design-studio/11, S1, S9, S12), bevor
 * der Browser-Host sie lädt: Eine Datei gilt relativ zur Wurzel ihres Prototyps
 * (Arbeitsordner der zugeordneten Session, sonst Ordner des Fensters); eine
 * Dev-URL nur nach ausdrücklicher Herkunftsentscheidung, also wenn ein Prototyp
 * der Umgebung ihre Herkunft registriert hat. Alles andere, auch `https:` und
 * fremde Hosts, ist „Adresse blockiert“ (`blocked-origin`).
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import type { BrowserReason, TabSource } from '../../shared/browser'
import { devOriginOf, guestUrlOf, type GuestSource } from '../../shared/browser-policy'
import type { Refused } from '../../shared/file-problem'
import type { Connection } from '../ports/connection'

interface SourceLookups {
  /** Die Umgebung des Fensters; ohne Umgebung lädt kein Tab. */
  environmentOf(page: Pick<Connection, 'id'>): AbsolutePath | undefined
  /** Die registrierte Dev-Herkunft mit HMR-Port, oder `undefined`. */
  registeredOrigin(environment: AbsolutePath, origin: string): Promise<{ hmrPort?: number } | undefined>
  /** Die Wurzel einer Dateiquelle (S12). */
  fileRoot(environment: AbsolutePath, prototypeId: string | undefined): Promise<string>
}

export type ResolveSource = (
  owner: Pick<Connection, 'id'>,
  source: TabSource,
  prototypeId: string | undefined
) => Promise<GuestSource | Refused<BrowserReason>>

export function createSourceResolver(lookups: SourceLookups): ResolveSource {
  return async (owner, source, prototypeId) => {
    const environment = lookups.environmentOf(owner)
    if (!environment) return { reason: 'blocked-origin' }
    if (source.kind === 'file') {
      const entry = childEntry(ROOT_ENTRY, ...source.path.split('/'))
      if (!entry) return { reason: 'invalid-address' }
      const resolved: GuestSource = { kind: 'file', root: await lookups.fileRoot(environment, prototypeId), entry }
      const url = guestUrlOf(resolved)
      return typeof url === 'string' ? resolved : url
    }
    const origin = devOriginOf(source.origin)
    if (typeof origin !== 'string') return origin
    const registered = await lookups.registeredOrigin(environment, origin)
    if (!registered) return { reason: 'blocked-origin' }
    const resolved: GuestSource = { kind: 'url', origin, route: source.route, hmrPort: registered.hmrPort }
    const url = guestUrlOf(resolved)
    return typeof url === 'string' ? resolved : url
  }
}
