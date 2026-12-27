/**
 * Die Startzeiten dieses Fensters für die Zeile `start` im Protokoll des
 * Hauptprozesses (performance/03). Zwei Zeitpunkte, je einmal: das erste Bild
 * (`measureStartup`, `App.vue`) und „bedienbar“. Sind beide da, geht eine
 * Meldung `app.reportStart` hinaus; nichts verlässt den Rechner.
 *
 * „Bedienbar“ heißt je nach Fenster:
 * - Startseite: Die Liste der Umgebungen ist geladen und gezeichnet (`StartPage.vue`).
 *   Der Fokus gehört nicht dazu: Die Startseite setzt beim Start keinen.
 * - Fenster einer Umgebung: Der Baum der Dateien ist gelesen und hat seine Zeilen
 *   (`FileExplorer.vue`, `store.complete`).
 */
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'

/** Jetzt in Millisekunden seit 1970, so genau wie die Zeitachse der Seite. */
const epochNow = (): number => performance.timeOrigin + performance.now()

export const useStartReportStore = defineStore('start-report', () => {
  const firstPaint = ref<number>()
  const usable = ref<number>()
  let sent = false

  function send(): void {
    if (sent || firstPaint.value === undefined || usable.value === undefined) return
    sent = true
    try {
      api.app.reportStart({ firstPaint: firstPaint.value, usable: usable.value })
    } catch (error) {
      reportError('Startzeit melden', error)
    }
  }

  /** Das erste Bild ist da; nur der erste Aufruf zählt. */
  function markFirstPaint(at = epochNow()): void {
    firstPaint.value ??= at
    send()
  }

  /** Das Fenster ist bedienbar; nur der erste Aufruf zählt. */
  function markUsable(at = epochNow()): void {
    usable.value ??= at
    send()
  }

  return { markFirstPaint, markUsable }
})
