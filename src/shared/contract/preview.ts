/** Vertrag für den Bereich Vorschau. */
import * as v from 'valibot'
import { PREVIEW_TEXT_BYTES, type FilePreview, type FileSaveResult, type PreviewLinkRequest, type PreviewSlot, type PreviewUpdate } from '../explorer'
import { event, message, none, nothing, request, schemaOf } from './define'
import { bytes, filledPath, path } from './values'

/**
 * Text zum Speichern. Mehr als `PREVIEW_TEXT_BYTES` Bytes schreibt die App
 * nicht; das sagt sie aber selbst mit einem Grund. Erst weit darüber ist die
 * Seite kaputt.
 */
const MAX_SAVE_TEXT = 2 * PREVIEW_TEXT_BYTES

/** Das Kennzeichen eines Stands, wie es `FilePreview` mitbringt. */
const hash = v.pipe(v.string(), v.maxLength(200))

/** Die Hälften des Hauptbereichs. */
export const previewSlot = schemaOf<PreviewSlot>()(v.picklist(['primary', 'secondary']))

/** Was nicht zu lesen ist; auch für eine Canvas. */
export const unavailableReason = v.picklist(['missing', 'outside', 'unreadable'])

export const filePreview = schemaOf<FilePreview>()(v.variant('kind', [
  v.object({
    kind: v.literal('text'),
    text: v.string(),
    truncated: v.boolean(),
    hash: v.string(),
    frameUrl: v.exactOptional(v.string()),
    tooLargeToRender: v.exactOptional(v.boolean())
  }),
  v.object({ kind: v.literal('image'), mimeType: v.string(), data: bytes }),
  v.object({ kind: v.literal('none'), tooLarge: v.exactOptional(v.boolean()) }),
  v.object({ kind: v.literal('unavailable'), reason: unavailableReason })
]))

const previewUpdate = schemaOf<PreviewUpdate>()(v.object({ slot: previewSlot, path: v.string(), preview: filePreview }))

const previewLinkRequest = schemaOf<PreviewLinkRequest>()(v.object({ slot: previewSlot, path: v.string(), address: v.string() }))

const fileSaveResult = schemaOf<FileSaveResult>()(v.variant('ok', [
  v.object({ ok: v.literal(true), hash: v.string() }),
  v.object({ ok: v.literal(false), reason: v.picklist(['changed', 'failed']), message: v.string() })
]))

export const preview = {
  /**
   * Die Datei in der Vorschau einer Hälfte, relativ zur Umgebung, ohne `path`
   * keine. Ihr Inhalt kommt über `update`, danach bei jeder Änderung. Dort
   * vorher anmelden.
   */
  show: message('preview.show', {
    in: v.object({ slot: previewSlot, path: v.optional(path) })
  }),
  update: event('preview.update', previewUpdate),
  /** Ein Link aus der HTML-Vorschau; geöffnet ist nichts. Höchstens fünf je Fenster und 10 s. */
  linkRequested: event('preview.link-requested', previewLinkRequest),
  /** Öffnet die Datei im Standardprogramm. Scheitert es, kommt der Grund. */
  openFile: request('preview.open-file', { in: path, out: v.nullable(v.string()) }),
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
    out: fileSaveResult
  }),
  /** Im Menü wurde „Speichern“ gewählt, auch mit dem Kürzel. */
  saveRequested: event('preview.save-requested', nothing),
  /** Ob „Automatisch speichern“ an ist. Gilt für die ganze App. */
  autoSave: request('preview.auto-save', { in: none, out: v.boolean() }),
  /** Jede Änderung des Schalters, auch aus einem anderen Fenster. Geht an alle Fenster. */
  autoSaveChanged: event('preview.auto-save-changed', v.boolean())
}
