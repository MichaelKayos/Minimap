/**
 * Der feste Live-Bereich des Fensters (T17). App.vue zeigt ihn, nur für
 * Bildschirmleser. Ein Aufbau sagt dort jeden Schritt, seinen Abschluss und
 * einen Fehler je einmal an.
 */
import { nextTick, ref } from 'vue'
import type { Messages } from '../../../shared/i18n/de'
import { isComplete, stepLine, type Build } from '../sessions/start-steps'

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

/**
 * Was ein Aufbau von `previous` nach `next` ansagt, oder nichts. Ohne Vorgänger
 * sagt ein fertiger Aufbau nichts: Das ist eine Session, die schon lief.
 */
export function buildAnnouncement(
  previous: Build | undefined,
  next: Build | undefined,
  t: Pick<Messages, 'start'>
): string | undefined {
  if (!next) return undefined
  if (next.failure !== undefined) {
    return previous?.failure === next.failure ? undefined : `${stepLine(next)}: ${next.failure}`
  }
  if (isComplete(next)) return previous && !isComplete(previous) ? t.start.steps.ready : undefined
  const line = stepLine(next)
  return line && line !== (previous ? stepLine(previous) : '') ? line : undefined
}
