/**
 * Der aktive Speicherbereich der Whiteboard-Bibliothek (whiteboards/02, Spec Entscheidungen 7
 * und 15): „Projekt“ in der Umgebung oder „Persönlich“ im Profil. Der Einstieg startet im
 * Projekt; die Wahl gilt, bis die App neu startet. Seitenleiste, Übersicht und später der
 * Editor lesen und setzen ihn hier.
 */
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { WHITEBOARD_SCOPES, type WhiteboardScope } from '../../../shared/contract/whiteboard-library'

export { WHITEBOARD_SCOPES }

export const useWhiteboardScopeStore = defineStore('whiteboard-scope', () => {
  const scope = ref<WhiteboardScope>('project')

  function choose(next: WhiteboardScope): void {
    scope.value = next
  }

  return { scope, choose }
})
