/**
 * „Automatisch speichern“: Speichert eine Weile nach der letzten Eingabe, nicht
 * währenddessen.
 */

/** So lange muss die Eingabe ruhen. */
export const AUTO_SAVE_DELAY_MS = 1000

export interface AutoSaverOptions {
  /** Der Schalter in der App. */
  enabled(): boolean
  /** Es gibt etwas zu speichern, und nichts steht im Weg, etwa ein Konflikt. */
  ready(): boolean
  save(): Promise<unknown>
  delay?: number
}

export function createAutoSaver({ enabled, ready, save, delay = AUTO_SAVE_DELAY_MS }: AutoSaverOptions) {
  let timer: ReturnType<typeof setTimeout> | undefined

  function cancel(): void {
    clearTimeout(timer)
    timer = undefined
  }

  return {
    /** Es wurde eingegeben, oder es kann wieder gespeichert werden: Die Frist beginnt neu. */
    touch(): void {
      cancel()
      if (!enabled()) return
      timer = setTimeout(() => {
        timer = undefined
        // Im Konflikt wartet das Speichern, bis der Nutzer gewählt hat.
        if (enabled() && ready()) void save()
      }, delay)
    },
    cancel
  }
}
