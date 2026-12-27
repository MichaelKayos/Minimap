import { watch } from 'vue'
import { disables } from '../settings/provider-disable'
import { useProviderSettingsStore } from '../stores/provider-settings'
import type { ProviderDraft } from './use-provider-draft'
import { useSaveSoon, type SaveSoon } from './use-save-soon'

/**
 * Sofort speichern für den Entwurf der Anbieter (app-rahmen/86, Entscheidung 4): Eine Änderung schreibt nach der
 * Frist der Seite, beim Aushängen sofort. Ein neu geladener Entwurf ist keine Änderung (`changed` vergleicht mit dem
 * gespeicherten Stand). Solange die Rückfrage zum Abschalten offen ist, schreibt nichts; nimmt die Änderung das
 * Abschalten zurück, schließt die Rückfrage und es wird wieder gespeichert. Wer den Abschnitt bei offener Rückfrage
 * verlässt, schreibt die anderen Änderungen ohne das Abschalten. Scheitert das, steht es im Protokoll.
 */
export function useProviderAutosave(entry: ProviderDraft): SaveSoon {
  const store = useProviderSettingsStore()
  // Beim Verlassen schreibt der Entwurf auch bei offener Rückfrage, dann ohne das Abschalten (`save`).
  const saver = useSaveSoon(
    (leaving) => (leaving || !entry.confirming.value ? entry.save(false, leaving) : undefined),
    {
      operation: 'Anbieter-Einstellungen speichern',
      unwritten: entry.unwritten
    }
  )
  watch(entry.content, () => {
    const draft = entry.draft.value
    if (!draft) return
    if (entry.confirming.value && !disables(draft, store.current)) entry.confirming.value = false
    if (entry.changed.value && !entry.confirming.value) saver.soon()
  })
  return saver
}
