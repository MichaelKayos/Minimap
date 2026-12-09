/** Vertrag für den Bereich Canvas. */
import * as v from 'valibot'
import { CANVAS_EDIT_BYTES, type CanvasUpdate, type CanvasSaveResult } from '../canvas/model'
import type { FilePreview } from '../explorer'
import type { PaneId } from '../pane'
import { event, message, request, type } from './define'
import { paneId, path } from './values'

/** Das Feld, in dem die Canvas steht. */
const slot = paneId

/** Ein Dateiknoten: `path` ist sein Ziel relativ zur Umgebung (Vault-Wurzel plus Pfad im Knoten). */
export interface CanvasFilePreview {
  path: string
  preview: FilePreview
}

/** So viele Dateiknoten einer Canvas hält die App höchstens aktuell. */
export const MAX_CANVAS_FILES = 50

export const canvas = {
  /**
   * Die Canvas in einem Feld, relativ zur Umgebung, ohne `path` keine. Ihr
   * Inhalt kommt über `update`, danach bei jeder Änderung. Ohne `path` endet
   * auch die Beobachtung ihrer Dateiknoten.
   */
  show: message('canvas.show', { in: v.object({ slot, path: v.optional(path) }) }),
  update: event('canvas.update', type<CanvasUpdate>()),
  /**
   * Schreibt die Canvas, wenn die Datei noch den Stand `baseHash` hat. `create`
   * legt eine gelöschte Datei wieder an.
   */
  save: request('canvas.save', {
    in: v.object({
      path,
      baseHash: v.pipe(v.string(), v.maxLength(128)),
      text: v.pipe(v.string(), v.maxLength(CANVAS_EDIT_BYTES)),
      create: v.optional(v.boolean())
    }),
    out: type<CanvasSaveResult>()
  }),
  /** Die Dateiknoten der gezeigten Canvas, Pfade wie im Knoten. Ersetzt die bisherigen. */
  watchFiles: message('canvas.watch-files', {
    in: v.object({ slot, canvasPath: path, files: v.pipe(v.array(path), v.maxLength(MAX_CANVAS_FILES)) })
  }),
  /**
   * Der neue Stand von Dateiknoten, je Pfad wie im Knoten. Zuerst alle, danach
   * die geänderten, je Datei ein Ereignis (eine Vorschau kann 20 MiB groß sein).
   * Die Oberfläche setzt den Stand je Datei.
   */
  files: event('canvas.files', type<{ slot: PaneId; files: Record<string, CanvasFilePreview> }>())
}
