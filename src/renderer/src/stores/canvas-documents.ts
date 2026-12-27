/**
 * Die offenen Canvas-Dokumente des Fensters (whiteboard-canvas/01): je Datei eines, gleich ob
 * die Explorer-Vorschau oder die Whiteboard-Bibliothek sie zeigt (`canvas/document-registry.ts`).
 * Geschrieben wird nach dem Bereich der Datei, nicht nach dem Einstieg: im Projekt über
 * `canvas.save` wie bisher, persönlich über `whiteboard-library.save`. Beide prüfen den gelesenen Stand.
 */
import { defineStore } from 'pinia'
import { api } from '../app/api'
import { createDocumentRegistry, documentKey, type CanvasSource, type Held } from '../canvas/document-registry'
import { createCanvasDocument } from '../composables/use-canvas-document'
import { cancelableTimer } from '../util/timer'
import { useCanvasWrites } from './canvas-writes'
import { useEnvironmentStore } from './environment'

type CanvasDocument = ReturnType<typeof createCanvasDocument>

export const useCanvasDocumentsStore = defineStore('canvas-documents', () => {
  const writes = useCanvasWrites()
  const environment = useEnvironmentStore()
  const registry = createDocumentRegistry<CanvasDocument>()

  function saveOf({ scope, path }: CanvasSource): Parameters<typeof createCanvasDocument>[0]['save'] {
    if (scope === 'project') return (text, baseHash, create) => writes.save({ path, baseHash, text, create })
    return (text, baseHash, create) => api.whiteboardLibrary.save({ scope, path, baseHash, text, create })
  }

  /** Das gemeinsame Dokument der Datei; die Ansicht gibt es beim Gehen mit `release` frei. */
  function acquire(source: CanvasSource): Held<CanvasDocument> {
    const key = documentKey(source, environment.environment?.path)
    return registry.acquire(key, () => createCanvasDocument({ save: saveOf(source), setTimer: cancelableTimer }))
  }

  /**
   * Schreibt einen offenen Entwurf der Datei, bevor jemand sie als Ganzes liest (whiteboards/07):
   * `true`, wenn nichts offen war oder er geschrieben ist; `false`, wenn er ungeschrieben bleibt.
   */
  async function settle(source: CanvasSource): Promise<boolean> {
    const open = registry.peek(documentKey(source, environment.environment?.path))
    if (!open?.dirty.value) return true
    return open.flush()
  }

  return { acquire, settle }
})
