/** Vertrag für den Bereich Vorschau. */
import * as v from 'valibot'
import { PREVIEW_TEXT_BYTES, type PreviewUpdate, type FileSaveResult } from '../explorer'
import { event, message, none, request, type } from './define'
import { filledPath, path } from './values'

/**
 * Text zum Speichern. Mehr als `PREVIEW_TEXT_BYTES` Bytes schreibt die App
 * nicht; das sagt sie aber selbst mit einem Grund. Erst weit darüber ist die
 * Seite kaputt.
 */
const MAX_SAVE_TEXT = 2 * PREVIEW_TEXT_BYTES

/** Das Kennzeichen eines Stands, wie es `FilePreview` mitbringt. */
const hash = v.pipe(v.string(), v.maxLength(200))

export const preview = {
  /**
   * Die Datei in der Vorschau einer Hälfte, relativ zur Umgebung, ohne `path`
   * keine. Ihr Inhalt kommt über `update`, danach bei jeder Änderung. Dort
   * vorher anmelden.
   */
  show: message('preview.show', {
    in: v.object({ slot: v.picklist(['primary', 'secondary']), path: v.optional(path) })
  }),
  update: event('preview.update', type<PreviewUpdate>()),
  /** Öffnet die Datei im Standardprogramm. Scheitert es, kommt der Grund. */
  openFile: request('preview.open-file', { in: path, out: type<string | undefined>() }),
  /**
   * Schreibt den Text in die Datei der Umgebung. `expectedHash` ist der Stand,
   * den der Editor geladen hat (`null`: Die Datei sollte fehlen). Hat sie sich
   * seitdem geändert, schreibt die App nichts, außer mit `overwrite`.
   */
  save: request('preview.save', {
    in: v.object({
      path: filledPath,
      text: v.pipe(v.string(), v.maxLength(MAX_SAVE_TEXT)),
      expectedHash: v.nullable(hash),
      overwrite: v.boolean()
    }),
    out: type<FileSaveResult>()
  }),
  /** Im Menü wurde „Speichern“ gewählt, auch mit dem Kürzel. */
  saveRequested: event('preview.save-requested', type<void>()),
  /** Ob „Automatisch speichern“ an ist. Gilt für die ganze App. */
  autoSave: request('preview.auto-save', { in: none, out: type<boolean>() }),
  /** Jede Änderung des Schalters, auch aus einem anderen Fenster. Geht an alle Fenster. */
  autoSaveChanged: event('preview.auto-save-changed', type<boolean>())
}
