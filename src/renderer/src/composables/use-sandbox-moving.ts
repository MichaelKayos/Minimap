import { shallowRef } from 'vue'
import { followValue } from '../../../shared/contract/follow-value'
import { api } from '../app/api'
import { followOnce } from './use-followers'

/**
 * Welche Sandboxes vor dem Beenden noch umziehen (sandbox-projekt/09). Die Startseite kann erst währenddessen
 * entstehen, darum fragt sie den Stand. Ohne Antwort zeigt das Fenster nichts; das nächste Ereignis bringt ihn.
 */
export function useSandboxMoving() {
  const names = shallowRef<readonly string[]>([])
  const follow = followOnce(() => [
    followValue(
      (listener: (moving: string[]) => void) => api.sandbox.onMovingChanged(listener),
      () => api.sandbox.moving(),
      (moving) => (names.value = moving)
    )
  ])
  return { names, follow }
}
