/**
 * Was Dialoge der Whiteboard-Bibliothek am Backend ändern (architecture/77): Gruppen, Vorlagen und das Übertragen
 * zwischen den Bereichen. Gehört zur Kern-Erweiterung Canvas; Argumente und Antwort gehen unverändert durch, was
 * danach neu lädt oder als Grund im Dialog steht, entscheiden die Composables.
 */
import { defineStore } from 'pinia'
import { api } from '../app/api'

type Library = typeof api.whiteboardLibrary
type Write<K extends keyof Library> = (request: Parameters<Library[K]>[0]) => ReturnType<Library[K]>

export const useWhiteboardWrites = defineStore('whiteboard-writes', () => {
  const createGroup: Write<'createGroup'> = (request) => api.whiteboardLibrary.createGroup(request)
  const updateGroup: Write<'updateGroup'> = (request) => api.whiteboardLibrary.updateGroup(request)
  const setBoardGroup: Write<'setBoardGroup'> = (request) => api.whiteboardLibrary.setBoardGroup(request)
  const dissolveGroup: Write<'dissolveGroup'> = (request) => api.whiteboardLibrary.dissolveGroup(request)
  const saveTemplate: Write<'saveTemplate'> = (request) => api.whiteboardLibrary.saveTemplate(request)
  const renameTemplate: Write<'renameTemplate'> = (request) => api.whiteboardLibrary.renameTemplate(request)
  const removeTemplate: Write<'removeTemplate'> = (request) => api.whiteboardLibrary.removeTemplate(request)
  const transfer: Write<'transfer'> = (request) => api.whiteboardLibrary.transfer(request)

  return {
    createGroup,
    updateGroup,
    setBoardGroup,
    dissolveGroup,
    saveTemplate,
    renameTemplate,
    removeTemplate,
    transfer
  }
})
