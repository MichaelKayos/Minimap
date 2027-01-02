/** Ob das Warten schon auffällt (remote-control/374): Dann sagt die Ansicht, dass es länger dauert. */
import { onScopeDispose, readonly, ref, type Ref } from 'vue'

export const LATE_MS = 3_000

/** Zählt ab jetzt. */
export function useLate(ms = LATE_MS): Readonly<Ref<boolean>> {
  const late = ref(false)
  const timer = setTimeout(() => (late.value = true), ms)
  onScopeDispose(() => clearTimeout(timer))
  return readonly(late)
}
