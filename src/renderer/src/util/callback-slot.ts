/**
 * Ein Rückruf, den eine Komponente in einem Store anmeldet, weil sie das DOM hält (etwa den
 * Fokus auf einen Knopf). Abmelden kann nur, wer ihn angemeldet hat; ein späterer bleibt stehen.
 */
export function callbackSlot<T extends () => unknown>() {
  let current: T | undefined
  return {
    register(handler: T): () => void {
      current = handler
      return () => {
        if (current === handler) current = undefined
      }
    },
    call: (): unknown => current?.(),
    present: (): boolean => current !== undefined
  }
}
