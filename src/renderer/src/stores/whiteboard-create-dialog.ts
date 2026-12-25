/**
 * Der offene Dialog „Neues Whiteboard“ (whiteboard-canvas/02): Bereich, der beim Öffnen gewählt war, und die
 * vorgewählte Vorlage („Verwenden“, whiteboard-vorlagen/02). Übersicht, Kopfzeile und Vorlagen öffnen ihn;
 * `WhiteboardDialogs.vue` zeigt ihn. Getrennt von `whiteboard-create.ts`, das die Bibliothek mitbringt.
 */
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { WhiteboardScope } from '../../../shared/contract/whiteboard-library'

interface CreateRequest {
  scope: WhiteboardScope
  template?: string | undefined
}

export const useWhiteboardCreateDialogStore = defineStore('whiteboard-create-dialog', () => {
  const request = shallowRef<CreateRequest>()
  return {
    request,
    show(next: CreateRequest): void {
      request.value = next
    },
    close(): void {
      request.value = undefined
    }
  }
})
