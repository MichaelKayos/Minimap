/**
 * Die Suche der Whiteboard-Seitenleiste (whiteboards/08, Spec Entscheidung 11; Clickdummy
 * `sideSearch`): Die Lupe in der Kopfzeile öffnet und schließt sie, das Feld darunter im Panel
 * trägt das Suchwort. Getrennt von der Suche der Übersicht (`whiteboard-overview`), die nur
 * Kacheln der gewählten Ansicht filtert.
 */
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useWhiteboardSideSearchStore = defineStore('whiteboard-side-search', () => {
  const open = ref(false)
  const query = ref('')

  /** Öffnet oder schließt die Suche; beides beginnt ohne Suchwort. */
  function toggle(): void {
    open.value = !open.value
    query.value = ''
  }

  function close(): void {
    open.value = false
    query.value = ''
  }

  return { open, query, toggle, close }
})
