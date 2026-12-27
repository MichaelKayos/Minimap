/**
 * Der feste Live-Bereich des Fensters (T17). App.vue zeigt ihn, nur für
 * Bildschirmleser. Ein Aufbau sagt dort jeden Schritt, seinen Abschluss und
 * einen Fehler je einmal an.
 */
import { nextTick, ref } from 'vue'

export const liveText = ref('')

/** Derselbe Text noch einmal wird auch noch einmal vorgelesen. */
export function announce(text: string | undefined): void {
  if (!text) return
  if (liveText.value !== text) {
    liveText.value = text
    return
  }
  liveText.value = ''
  void nextTick(() => (liveText.value = text))
}
