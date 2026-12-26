/**
 * Schutz vor einem Tipper, der etwas anderem galt (remote-control/28): Freigabe und „Unterbrechen“ erscheinen von selbst
 * genau dort, wo gerade noch „Senden“ stand. Was eben erst erschien, nimmt darum noch nichts an und sieht so aus.
 */
import { onScopeDispose, ref, watch, type Ref } from 'vue'

/** So lange nach dem Erscheinen gilt ein Tipper nicht; ein Doppeltipper dauert höchstens etwa 300 ms. */
export const GUARD_MS = 600

/**
 * `true`, solange der Knopf noch nichts annimmt. `appeared`: Wechselt der Wert, beginnt die Zeit neu. Ohne Angabe zählt
 * sie, seit es die Komponente gibt.
 */
export function useTapGuard(appeared: () => unknown = () => undefined): Readonly<Ref<boolean>> {
  const waiting = ref(true)
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(
    appeared,
    () => {
      waiting.value = true
      clearTimeout(timer)
      timer = setTimeout(() => (waiting.value = false), GUARD_MS)
    },
    { immediate: true, flush: 'sync' }
  )
  onScopeDispose(() => clearTimeout(timer))
  return waiting
}
