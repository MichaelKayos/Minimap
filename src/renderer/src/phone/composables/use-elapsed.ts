/** Wie lange etwas schon dauert, in Millisekunden, jede Sekunde neu. */
import { computed, ref, watch, type ComputedRef } from 'vue'
import { useInterval } from '../../composables/use-dom-event'

/** Ab dann steht dabei, wie lange ein Schritt schon dauert (remote-control/358). */
export const LONG_MS = 5_000

/** `since`: der Beginn nach `performance.now()`; ohne ihn steht die Uhr. */
export function useElapsed(since: () => number | undefined): ComputedRef<number | undefined> {
  const now = ref(performance.now())
  const tick = (): void => void (now.value = performance.now())
  watch(since, tick, { flush: 'sync' })
  useInterval(tick, 1000, () => since() !== undefined)
  return computed(() => {
    const from = since()
    return from === undefined ? undefined : Math.max(0, now.value - from)
  })
}
