// Gemeinsamer Anfang von `show` der Studio-Beobachtungen (Prototypen, Rückmeldungen): nach dem Schließen nichts,
// dieselbe Umgebung nur neu lesen, eine andere vergisst das laufende Lesen.
import type { AbsolutePath } from '../../shared/brands'
import type { Follower } from '../../shared/util/follow'

/** Ob `show` auf eine andere Umgebung wechselt; sonst hat es schon alles getan. */
export function switchesEnvironment(
  current: { readonly closed: boolean; readonly environment: AbsolutePath | undefined },
  environment: AbsolutePath,
  snapshot: Pick<Follower, 'refresh' | 'forget'>
): boolean {
  if (current.closed) return false
  if (environment === current.environment) {
    void snapshot.refresh()
    return false
  }
  snapshot.forget()
  return true
}
