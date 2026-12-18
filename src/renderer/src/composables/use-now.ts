import { effectScope, onScopeDispose, readonly, ref, type EffectScope, type Ref } from 'vue'
import { useInterval } from './use-dom-event'

/** Wie oft die gemeinsame Uhr weitergeht. „vor 5 Min.“ hinkt höchstens so lange nach. */
const NOW_INTERVAL = 30_000

const now = ref(Date.now())
/** Die Uhr läuft, solange jemand sie zeigt; der erste stellt sie, der letzte hält sie an (architecture/100). */
let users = 0
let clock: EffectScope | undefined

/**
 * Eine Uhr für relative Zeitangaben („jetzt“, „vor 5 Min.“): Sie gehen auch weiter,
 * wenn sich an der Session nichts ändert (app-rahmen/21, F8). Eine für alle Kacheln
 * und Listen, damit zwanzig Kacheln nicht zwanzig Timer stellen.
 */
export function useNow(): Readonly<Ref<number>> {
  if (users++ === 0) {
    now.value = Date.now()
    clock = effectScope(true)
    clock.run(() => useInterval(() => (now.value = Date.now()), NOW_INTERVAL))
  }
  onScopeDispose(() => {
    if (--users > 0) return
    clock?.stop()
    clock = undefined
  }, true)
  return readonly(now)
}
