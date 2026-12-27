/**
 * Sofort speichern (app-rahmen/83, Entscheidung 4; Critique Runde 2, F1, F3 und F28): eine Frist für alle Abschnitte,
 * und wer den Abschnitt verlässt, schreibt sofort, statt die letzte Änderung zu verwerfen. Zahlenfelder gelten beim
 * Verlassen, wenn sie gültig sind; sonst markieren sie sich und schreiben nichts. Beim Bau zieht die Datei nach
 * `src/renderer/src/settings/`.
 */
import { onBeforeUnmount } from 'vue'

export const SAVE_DELAY = 300

/** `soon` schreibt nach der Frist, `flush` sofort; beim Aushängen schreibt eine wartende Änderung sofort. */
export function useSaveSoon(write: () => void): { soon(): void; flush(): void; cancel(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined
  function flush(): void {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
    write()
  }
  function soon(): void {
    clearTimeout(timer)
    timer = setTimeout(flush, SAVE_DELAY)
  }
  function cancel(): void {
    clearTimeout(timer)
    timer = undefined
  }
  onBeforeUnmount(flush)
  return { soon, flush, cancel }
}

/** Das Feld eines `change`-Ereignisses, wenn es gültig ist; ein ungültiges trägt `aria-invalid`. */
export function validField(event: Event): HTMLInputElement | undefined {
  const field = event.target
  if (!(field instanceof HTMLInputElement)) return undefined
  const valid = field.checkValidity()
  if (valid) field.removeAttribute('aria-invalid')
  else field.setAttribute('aria-invalid', 'true')
  return valid ? field : undefined
}

/** Merkt, welche Felder eines Abschnitts ungültig sind, damit die Zeile ihren Bereich als Wort zeigt. */
export function toggled(set: ReadonlySet<string>, key: string, on: boolean): Set<string> {
  const next = new Set(set)
  if (on) next.add(key)
  else next.delete(key)
  return next
}
