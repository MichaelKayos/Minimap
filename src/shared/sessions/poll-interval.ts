/**
 * Wann die App `claude agents --json` das nächste Mal ruft (sessions/47). Eine
 * Entscheidung ohne Uhr: Die Zeiten kommen als Parameter.
 *
 * - Hat ein Fenster den Fokus, gilt wie bisher alle 2 Sekunden: Wer hinsieht,
 *   sieht einen Statuswechsel nach höchstens einem Intervall.
 * - Hat keins den Fokus und änderte sich 30 Sekunden nichts, genügen 10
 *   Sekunden. Der Status wird dann nur gebraucht, wenn jemand wieder hinsieht;
 *   was Claude in Transkripte und Job-Dateien schreibt, ruft die Abfrage ohnehin
 *   früher. Fünf Mal so selten spart Prozesse (unter Windows teuer), ohne dass
 *   die Anzeige beim Zurückkehren lange falsch bleibt: Der Fokus ist selbst ein Ereignis.
 * - Ein Ereignis (Datei, Fokus) zählt wie ein Fenster mit Fokus: höchstens ein
 *   Intervall nach dem Beginn der letzten Abfrage, nie häufiger als heute.
 */

/** Das Intervall mit Fokus, nach einem Ereignis und kurz nach einer Änderung. Unverändert seit der ersten Fassung. */
export const ACTIVE_POLL_MS = 2_000
/** Das Intervall ohne Fokus, nachdem sich eine Weile nichts änderte. */
export const QUIET_POLL_MS = 10_000
/** So lange darf sich ohne Fokus nichts ändern, bevor die Abfrage seltener läuft. */
export const QUIET_AFTER_MS = 30_000

export interface PollMoment {
  /** Hat ein Fenster der App den Fokus? */
  focused: boolean
  /** Seit wann sich der sichtbare Stand nicht änderte. */
  quietForMs: number
  /** Seit dem Beginn der letzten Abfrage. */
  sinceLastPollMs: number
  /** Ein Ereignis der Transkript- oder Job-Dateien oder des Fokus seit der letzten Abfrage. */
  event: boolean
}

/** Wie lange, ab jetzt, bis die nächste Abfrage beginnt. `0`: sofort. */
export function nextPollInMs({ focused, quietForMs, sinceLastPollMs, event }: PollMoment): number {
  const resting = !focused && !event && quietForMs >= QUIET_AFTER_MS
  const interval = resting ? QUIET_POLL_MS : ACTIVE_POLL_MS
  return Math.max(0, interval - sinceLastPollMs)
}
