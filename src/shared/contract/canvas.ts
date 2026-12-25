/** Vertrag für den Bereich Canvas. */
import * as v from 'valibot'
import { CANVAS_EDIT_BYTES, type CanvasSaveResult, type CanvasState, type CanvasUpdate } from '../canvas/model'
import type { FilePreview } from '../explorer'
import { event, message, request, schemaOf } from './define'
import { filePreview, previewSlot, unavailableReason } from './preview'
import { entry, fileProblemFields, path } from './values'

/** Das Feld, in dem die Canvas steht. */
const slot = previewSlot

/** Ein Dateiknoten: `path` ist sein Ziel relativ zur Umgebung (Vault-Wurzel plus Pfad im Knoten). */
export interface CanvasFilePreview {
  path: string
  preview: FilePreview
}

/** So viele Dateiknoten einer Canvas hält die App höchstens aktuell. */
export const MAX_CANVAS_FILES = 50

export const canvasState = schemaOf<CanvasState>()(
  v.variant('kind', [
    v.object({ kind: v.literal('text'), text: v.string(), hash: v.string() }),
    v.object({ kind: v.literal('tooLarge') }),
    v.object({ kind: v.literal('unavailable'), reason: unavailableReason })
  ])
)

const canvasUpdate = schemaOf<CanvasUpdate>()(v.object({ slot, path: v.string(), state: canvasState }))

export const canvasSaveResult = schemaOf<CanvasSaveResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved'), hash: v.string() }),
    v.object({ kind: v.literal('changed'), state: canvasState }),
    v.object({ kind: v.literal('failed'), ...fileProblemFields })
  ])
)

export const canvasFilePreview = schemaOf<CanvasFilePreview>()(v.object({ path: v.string(), preview: filePreview }))

export const canvas = {
  /**
   * Die Canvas in einem Feld, relativ zur Umgebung, ohne `path` keine. Ihr
   * Inhalt kommt über `update`, danach bei jeder Änderung. Ohne `path` endet
   * auch die Beobachtung ihrer Dateiknoten.
   */
  show: message('canvas.show', { in: v.object({ slot, path: v.optional(entry) }), reads: true }),
  update: event('canvas.update', canvasUpdate, { role: 'state' }),
  /**
   * Schreibt die Canvas, wenn die Datei noch den Stand `baseHash` hat. `create`
   * legt eine gelöschte Datei wieder an.
   */
  save: request('canvas.save', {
    in: v.object({
      path: entry,
      baseHash: v.pipe(v.string(), v.maxLength(128)),
      text: v.pipe(v.string(), v.maxLength(CANVAS_EDIT_BYTES)),
      create: v.optional(v.boolean())
    }),
    out: canvasSaveResult
  }),
  /** Die Dateiknoten der gezeigten Canvas, Pfade wie im Knoten. Ersetzt die bisherigen. */
  watchFiles: message('canvas.watch-files', {
    in: v.object({ slot, canvasPath: entry, files: v.pipe(v.array(path), v.maxLength(MAX_CANVAS_FILES)) }),
    reads: true
  }),
  /**
   * Der neue Stand von Dateiknoten, je Pfad wie im Knoten. Zuerst alle, danach
   * die geänderten, je Datei ein Ereignis. Ein Bild trägt nur seine Adresse.
   * Die Oberfläche setzt den Stand je Datei.
   */
  files: event('canvas.files', v.object({ slot, files: v.record(v.string(), canvasFilePreview) }), { role: 'state' })
}
