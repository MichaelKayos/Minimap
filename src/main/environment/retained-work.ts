/**
 * Nach dem letzten Halter fragt der EnvironmentService nur die laufende Arbeit dieser Öffnung ab (ADR 0073).
 * Für das gemeinsame Ende von Sessions, Shells und Aufträgen gibt es kein Ereignis. Darum folgt auf eine
 * positive oder unklare Antwort eine neue Prüfung, nie parallel. Ein neuer Halter bricht die alte Prüfung ab.
 */
import type { AbsolutePath } from '../../shared/brands'

const RECHECK_MS = 2_000

/** Ruft `done` einmal bei bestätigtem Stillstand und nie nach Abbruch. Die Prüfung hält den Prozess nicht offen. */
export function createRetainedWork(worksIn: (root: AbsolutePath) => Promise<boolean>) {
  return (root: AbsolutePath, signal: AbortSignal, done: () => void): void => {
    if (signal.aborted) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const cancel = () => clearTimeout(timer)
    signal.addEventListener('abort', cancel, { once: true })
    async function check(): Promise<void> {
      let busy: boolean
      try {
        busy = await worksIn(root)
      } catch {
        // Ein Lesefehler ist kein Beleg für das Ende der Arbeit.
        busy = true
      }
      if (signal.aborted) return
      if (busy) {
        timer = setTimeout(() => void check(), RECHECK_MS).unref()
        return
      }
      signal.removeEventListener('abort', cancel)
      done()
    }
    void check()
  }
}
