/** Schreiben beim Schließen: wiederholen, und was danach gilt; rein, ohne Oberfläche. */

/** So lange wartet ein erneuter Versuch, damit eine kurze Sperre vorbeigehen kann. */
export const RETRY_MS = 300
/** So oft wird beim Schließen versucht zu schreiben. */
export const WRITE_ATTEMPTS = 3

/** Ruft `flush` auf, bis es gelingt; vor jedem weiteren Versuch wird gewartet. */
export async function flushWithRetries(
  flush: () => Promise<boolean>,
  wait: (ms: number) => Promise<void>,
  attempts = WRITE_ATTEMPTS
): Promise<boolean> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt > 0) await wait(RETRY_MS)
    if (await flush()) return true
  }
  return false
}

/**
 * Darf die Hälfte schließen? Ja, wenn alles geschrieben ist (auch der Text eines ruhenden Dokuments), sonst
 * nur, wenn der Nutzer die Änderungen verwerfen will; `discard` fragt erst dann.
 */
export async function canLeave(
  written: boolean,
  textUnsaved: boolean,
  discard: () => Promise<boolean>
): Promise<boolean> {
  return (written && !textUnsaved) || discard()
}
