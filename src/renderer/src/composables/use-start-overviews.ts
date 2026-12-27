import { ref } from 'vue'
import type { SessionOverviews } from '../../../shared/session'
import { latest } from '../util/latest'

/**
 * Die Zahlen der Karten auf der Startseite (infrastructure/24): `load` fragt sie ab, `receive` nimmt
 * eine Meldung des Hauptprozesses. Es zählt, was zuletzt angefragt oder gemeldet wurde; eine
 * ältere Antwort danach ändert nichts. Scheitert die Anfrage, bleiben die alten Zahlen und
 * `unavailable` sagt es.
 */
export function useStartOverviews(fetch: () => Promise<SessionOverviews>) {
  const overviews = ref<SessionOverviews>({})
  const unavailable = ref(false)
  const next = latest()

  async function load(): Promise<void> {
    const isLatest = next()
    try {
      const loaded = await fetch()
      if (!isLatest()) return
      overviews.value = loaded
      unavailable.value = false
    } catch {
      if (isLatest()) unavailable.value = true
    }
  }

  function receive(latest: SessionOverviews): void {
    next()
    overviews.value = latest
    unavailable.value = false
  }

  return { overviews, unavailable, load, receive }
}
