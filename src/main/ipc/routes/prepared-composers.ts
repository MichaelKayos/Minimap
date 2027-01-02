/** Nur die neu geladene Seite darf ihre eigene, noch unveränderte Vorbereitung wieder aufnehmen. */
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { ConnectionScope } from '../../page/connection-scope'
import type { Connection } from '../../ports/connection'

interface Preparation {
  scope: ConnectionScope
  digest: string
}

export function preparedComposers(observed: (id: NativeSnapshot['sessionId']) => boolean) {
  const pages = new WeakMap<Connection, WeakMap<NativeSnapshot, Preparation>>()
  return (page: Connection, scope: ConnectionScope, current: () => boolean) => {
    const owners = pages.get(page) ?? new WeakMap<NativeSnapshot, Preparation>()
    pages.set(page, owners)
    function remember(snapshot: NativeSnapshot, digest: string) {
      owners.set(snapshot, { scope, digest })
    }
    function reclaim(snapshot: NativeSnapshot, digest: string) {
      const previous = owners.get(snapshot)
      if (!previous?.scope.reloading || previous.digest !== digest) return false
      if (!scope.alive || scope.leaving || !current() || observed(snapshot.sessionId)) return false
      // Vor der Rückgabe belegen, auch wenn zwei Aufrufe gleichzeitig auf das Konto gewartet haben.
      remember(snapshot, digest)
      return true
    }
    return { remember, reclaim }
  }
}
