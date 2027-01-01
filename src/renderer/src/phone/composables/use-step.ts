/**
 * Der Schritt, der dasteht (remote-control/358): Was gleich wieder vorbei ist, blitzt nicht auf; dafür bleibt so lange das
 * vorige Wort stehen.
 */
import { onScopeDispose, readonly, ref, watch } from 'vue'

/** Kürzer läuft ein Schritt unerwähnt. */
export const BRIEF_MS = 300

/** `atOnce`: Dieser Schritt wartet nicht. */
export function useStep<T extends string>(now: () => T, atOnce: (step: T) => boolean) {
  const step = ref<string>(now())
  /** Seit wann er läuft. */
  const since = ref(performance.now())
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(now, (next) => {
    clearTimeout(timer)
    if (next === step.value) return
    const began = performance.now()
    const show = (): void => {
      step.value = next
      since.value = began
    }
    if (atOnce(next)) show()
    else timer = setTimeout(show, BRIEF_MS)
  })
  onScopeDispose(() => clearTimeout(timer))
  return { step: readonly(step) as Readonly<{ value: T }>, since: readonly(since) }
}
