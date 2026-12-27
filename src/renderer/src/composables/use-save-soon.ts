/**
 * Sofort speichern auf der Seite „Einstellungen“ (app-rahmen/84, Entscheidung 4; Critique Runde 2, F1 und F28): eine
 * Frist für alle Abschnitte. `soon` schreibt nach der Frist, `flush` sofort, `cancel` verwirft. Wer den Abschnitt
 * verlässt, hängt ihn aus: Eine wartende Änderung schreibt dann sofort, statt verloren zu gehen; `write` bekommt dabei
 * `leaving`.
 *
 * Ein Abschnitt mit `leave` schreibt beim Verlassen immer (sein `write` prüft selbst, ob es etwas zu schreiben gibt).
 * Was danach ungeschrieben bleibt, zeigt kein Zustandswort mehr: Sobald alle laufenden Schreiben fertig sind, geht der
 * Grund (`leave.unwritten`) einmal ins Protokoll, etwa ein Fehlschlag, ein Konflikt oder ein ungültiger Wert.
 */
import { onBeforeUnmount } from 'vue'
import { reportError } from '../errors/report-error'

/** Die Frist nach der letzten Eingabe, für alle Abschnitte gleich. */
export const SAVE_DELAY_MS = 300

export interface SaveSoon {
  soon(): void
  flush(): void
  cancel(): void
}

/** Was beim Verlassen ins Protokoll geht, wenn es nicht geschrieben ist. */
export interface LeaveReport {
  /** Der Name des Eintrags im Protokoll. */
  operation: string
  /** Was nach dem letzten Schreiben ungeschrieben blieb, als Grund; `undefined`: nichts. */
  unwritten: () => string | undefined
}

/** `write` schreibt, wenn es etwas zu schreiben gibt; ein Promise sagt, wann es fertig ist. */
type Write = (leaving: boolean) => unknown

export function useSaveSoon(write: Write, leave?: LeaveReport): SaveSoon {
  let timer: ReturnType<typeof setTimeout> | undefined
  let left = false
  let reported = false
  /** Schreiben, deren Antwort noch aussteht. */
  let running = 0

  function settle(): void {
    if (!left || running > 0 || reported || !leave) return
    reported = true
    const reason = leave.unwritten()
    if (reason) reportError(leave.operation, reason)
  }

  function run(leaving: boolean): void {
    const result = write(leaving)
    if (!(result instanceof Promise)) return settle()
    running += 1
    void result
      .catch((error: unknown) => reportError(leave?.operation ?? 'Einstellungen speichern', error))
      .finally(() => {
        running -= 1
        settle()
      })
  }

  function flush(): void {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
    run(left)
  }
  function soon(): void {
    clearTimeout(timer)
    timer = setTimeout(flush, SAVE_DELAY_MS)
  }
  function cancel(): void {
    clearTimeout(timer)
    timer = undefined
  }
  onBeforeUnmount(() => {
    left = true
    if (timer !== undefined) return flush()
    if (leave) run(true)
  })
  return { soon, flush, cancel }
}
