/**
 * Der Schritt, der dasteht (remote-control/358): Was gleich wieder vorbei ist, blitzt nicht auf; dafür bleibt so lange das
 * vorige Wort stehen.
 */
import { computed, onScopeDispose, shallowRef, watch } from 'vue'

/** Kürzer läuft ein Schritt unerwähnt. */
export const BRIEF_MS = 300

/** `atOnce`: Dieser Schritt wartet nicht. */
export function useStep<T extends string>(now: () => T, atOnce: (step: T) => boolean) {
  /** `since`: seit wann er läuft; fehlt beim ersten, denn der kann schon vorher begonnen haben. */
  const shown = shallowRef<{ step: T; since?: number }>({ step: now() })
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(now, (next) => {
    clearTimeout(timer)
    if (next === shown.value.step) return
    const since = performance.now()
    const show = (): void => {
      shown.value = { step: next, since }
    }
    if (atOnce(next)) show()
    else timer = setTimeout(show, BRIEF_MS)
  })
  onScopeDispose(() => clearTimeout(timer))
  return { step: computed(() => shown.value.step), since: computed(() => shown.value.since) }
}
