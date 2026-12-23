import type { AbsolutePath, TerminalId } from '../../shared/brands'
import type { WindowConnection } from '../ports/connection'
import type { RuntimeObserver } from '../ports/runtime-observer'

export interface TerminalObserver {
  runtime?: RuntimeObserver | undefined
  runtimeEnvironment?(owner: WindowConnection): AbsolutePath | undefined
}

/** Ein sehr kurzer Prozess kann noch vor der Fortsetzung von „started“ enden.
 * Die Umgebung gehört zum Start, selbst wenn das Fenster später wechselt. */
export function observeTerminal(observer: TerminalObserver, owner: WindowConnection, id: TerminalId) {
  const environment = observer.runtimeEnvironment?.(owner)
  let outcome: 'ended' | 'unknown' | undefined
  let finish: ReturnType<RuntimeObserver> | undefined
  return {
    started(instanceId?: string) {
      finish = observer.runtime?.(id, environment, instanceId)
      if (outcome) finish?.(outcome)
    },
    ended(result: 'ended' | 'unknown') {
      if (outcome) return
      outcome = result
      finish?.(result)
    }
  }
}
