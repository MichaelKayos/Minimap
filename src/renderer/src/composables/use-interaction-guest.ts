import { onScopeDispose, ref, watch } from 'vue'
import type { Failure } from '../../../shared/failure'
import { useInteractionsStore } from '../stores/interactions'

/**
 * Der Gast einer Frage im App-Rahmen (agent-driven-interactions/04): öffnet ihn
 * zu jeder Fassung neu und schließt ihn mit dem Rahmen. `tabId` ist `undefined`,
 * solange er lädt, und `false`, wenn er nicht öffnen konnte oder an ein anderes
 * Fenster ging; scheiterte die Anfrage selbst, steht der Fehler in `failure`.
 * Überholen sich zwei Aufrufe, zählt nur die Antwort des letzten.
 */
export function useInteractionGuest(interactionId: () => string, version: () => number) {
  const store = useInteractionsStore()
  const tabId = ref<string | false>()
  const failure = ref<Failure>()
  let latest = 0

  async function open(): Promise<void> {
    const call = ++latest
    tabId.value = undefined
    failure.value = undefined
    const opened = await store.openGuest(interactionId())
    if (call !== latest) return
    if ('kind' in opened) failure.value = opened
    tabId.value = 'tabId' in opened ? opened.tabId : false
  }

  /** Der Gast gehört nicht mehr diesem Fenster; ein laufendes Öffnen zählt nicht mehr. */
  function lose(): void {
    latest++
    tabId.value = false
  }

  // Zwei Quellen statt eines neuen Arrays je Lauf: Sonst öffnete jede neue Auswahl den Gast neu.
  watch([interactionId, version], open, { immediate: true })
  onScopeDispose(() => store.closeGuest(interactionId()))

  return { tabId, failure, open, lose }
}
