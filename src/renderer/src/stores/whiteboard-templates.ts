/**
 * Ob die Übersicht der Whiteboards die Vorlagen zeigt (whiteboard-vorlagen/01; Clickdummy
 * „Vorlagen“ in der Seitenleiste). Getrennt von der Ansicht der Boards (`whiteboard-overview`),
 * deren Schlüssel auch die persönliche Priorisierung tragen: Vorlagen haben keine. Gilt, bis die
 * Seitenleiste eine Ansicht der Boards wählt oder die App neu startet.
 */
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useWhiteboardTemplatesStore = defineStore('whiteboard-templates', () => {
  const shown = ref(false)

  function show(): void {
    shown.value = true
  }

  function hide(): void {
    shown.value = false
  }

  return { shown, show, hide }
})
