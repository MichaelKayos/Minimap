/**
 * „Lesedarstellung zurücksetzen“ auf der Seite Einstellungen (app-rahmen/85; Critique Runde 2, F27): Das Zurücksetzen
 * gilt sofort; danach steht einige Sekunden „Zurückgesetzt · Rückgängig“, und „Rückgängig“ stellt den Stand davor her.
 * Wer den Abschnitt verlässt, hängt ihn aus: Die Frist feuert danach nicht mehr.
 */
import { computed, onBeforeUnmount, shallowRef } from 'vue'
import { readerDefaults, type ReaderSettings } from '../../../shared/settings'
import { useSettingsStore } from '../stores/settings'

/** So lange steht „Rückgängig“ nach dem Zurücksetzen. */
export const READER_UNDO_MS = 8000

export function useReaderReset() {
  const settings = useSettingsStore()
  /** Der Stand vor dem Zurücksetzen, solange „Rückgängig“ steht. */
  const before = shallowRef<ReaderSettings>()
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop(): void {
    clearTimeout(timer)
    timer = undefined
  }

  function reset(): void {
    before.value = { ...settings.values.markdownReader }
    settings.set('markdownReader', readerDefaults())
    stop()
    timer = setTimeout(() => {
      timer = undefined
      before.value = undefined
    }, READER_UNDO_MS)
  }

  function undo(): void {
    const stored = before.value
    stop()
    before.value = undefined
    if (stored) settings.set('markdownReader', stored)
  }

  onBeforeUnmount(stop)
  return { done: computed(() => before.value !== undefined), reset, undo }
}
