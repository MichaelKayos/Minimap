/** Vertrag für den Bereich Vorschau. */
import { historyAction, historyReply } from '../markdown-history'
import { FILE_REASONS } from '../file-problem'
import { markdownPath, draftRead, draftWrite, draftWritten } from '../markdown-draft'
import { reviewSaved, reviewChange, reviewPath, reviewList } from '../review-notes'
import * as v from 'valibot'
import {
  PREVIEW_IMAGE_BYTES,
  PREVIEW_TEXT_BYTES,
  type FilePreview,
  type FileSaveResult,
  type PreviewLinkRequest,
  type PreviewUpdate
} from '../explorer'
import { event, message, request, schemaOf } from './define'
import { bytes, entry, filledEntry, filledPath, paneId } from './values'

/**
 * Text zum Speichern. Mehr als `PREVIEW_TEXT_BYTES` Bytes schreibt die App
 * nicht; das sagt sie aber selbst mit einem Grund. Erst weit darüber ist die
 * Seite kaputt.
 */
const MAX_SAVE_TEXT = 2 * PREVIEW_TEXT_BYTES

/** Das Kennzeichen eines Stands, wie es `FilePreview` mitbringt. */
const hash = v.pipe(v.string(), v.maxLength(200))

/** Das Feld, in dem eine Vorschau oder Canvas steht: seine ID (`shared/pane.ts`). */
export const previewSlot = paneId

/** Was nicht zu lesen ist; auch für eine Canvas. */
export const unavailableReason = v.picklist(['missing', 'outside', 'unreadable'])

export const filePreview = schemaOf<FilePreview>()(
  v.variant('kind', [
    v.object({
      kind: v.literal('text'),
      text: v.string(),
      truncated: v.boolean(),
      readOnly: v.exactOptional(v.boolean()),
      markdownMode: v.exactOptional(v.picklist(['deferred', 'large'])),
      hash: v.string(),
      frameUrl: v.exactOptional(v.string()),
      tooLargeToRender: v.exactOptional(v.boolean())
    }),
    v.object({ kind: v.literal('image'), url: v.string() }),
    v.object({ kind: v.literal('none'), tooLarge: v.exactOptional(v.boolean()) }),
    v.object({ kind: v.literal('unavailable'), reason: unavailableReason, movedTo: v.exactOptional(markdownPath) })
  ])
)

const previewUpdate = schemaOf<PreviewUpdate>()(v.object({ slot: previewSlot, path: v.string(), preview: filePreview }))

const previewLinkRequest = schemaOf<PreviewLinkRequest>()(
  v.object({ slot: previewSlot, path: v.string(), address: v.string() })
)

const fileSaveResult = schemaOf<FileSaveResult>()(
  v.variant('ok', [
    v.object({ ok: v.literal(true), hash: v.string(), historyFailed: v.exactOptional(v.literal(true)) }),
    v.object({ ok: v.literal(false), reason: v.picklist(['changed', 'failed']), message: v.string() })
  ])
)

const diagramExportFields = { path: filledEntry, name: v.pipe(v.string(), v.nonEmpty(), v.maxLength(140)) }
const drawingPart = v.union([
  v.null(),
  v.string(),
  v.object({ tag: v.string(), attributes: v.record(v.string(), v.string()) })
])
const reviewVersion = v.strictObject({
  path: v.pipe(markdownPath, v.brand('EntryPath')),
  version: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
})
export const preview = {
  reviewSource: request('preview.review-source', { in: reviewVersion, out: v.nullable(v.string()), reads: true }),
  reviewCurrent: request('preview.review-current', {
    in: reviewVersion,
    out: v.boolean(),
    reads: true
  }),
  markdownCurrent: request('preview.markdown-current', {
    in: v.object({ path: v.pipe(markdownPath, v.brand('EntryPath')), expectedHash: hash }),
    out: v.boolean(),
    reads: true
  }),
  exportDiagram: request('preview.export-diagram', {
    in: v.variant('format', [
      v.object({
        ...diagramExportFields,
        format: v.literal('svg'),
        parts: v.pipe(v.array(drawingPart), v.maxLength(50_000))
      }),
      v.object({
        ...diagramExportFields,
        format: v.literal('png'),
        data: v.pipe(
          bytes,
          v.check((data) => data.byteLength > 0 && data.byteLength <= PREVIEW_IMAGE_BYTES)
        )
      })
    ]),
    out: v.union([v.object({ path: v.string() }), v.object({ reason: v.picklist([...FILE_REASONS, 'invalid']) })])
  }),
  externalImage: request('preview.external-image', {
    reads: true,
    in: v.object({ address: filledPath, once: v.boolean() }),
    out: v.union([
      v.object({ data: bytes, mimeType: v.string() }),
      v.object({ redirect: v.string() }),
      v.object({ reason: v.picklist(['approval', 'blocked', 'failed', 'too-large', 'type']) })
    ])
  }),
  markdownHistory: request('preview.markdown-history', { in: historyAction, out: historyReply }),
  saveDocumentImage: request('preview.save-document-image', {
    in: v.object({
      path: filledEntry,
      folder: filledPath,
      name: v.pipe(v.string(), v.nonEmpty(), v.maxLength(140)),
      data: v.pipe(
        bytes,
        v.check((data) => data.byteLength > 0 && data.byteLength <= PREVIEW_IMAGE_BYTES)
      )
    }),
    out: v.union([
      v.object({ path: v.string() }),
      v.object({ reason: v.picklist([...FILE_REASONS, 'type', 'invalid']) })
    ])
  }),
  readMarkdownDraft: request('preview.read-markdown-draft', { in: markdownPath, out: draftRead, reads: true }),
  writeMarkdownDraft: request('preview.write-markdown-draft', { in: draftWrite, out: draftWritten }),
  documentImage: request('preview.document-image', {
    in: filledEntry,
    reads: true,
    out: v.union([
      v.object({ data: bytes, mimeType: v.string() }),
      v.object({ reason: v.picklist(['missing', 'not-a-file', 'outside', 'too-large', 'failed', 'type']) })
    ])
  }),
  reviewNotes: request('preview.review-notes', { in: reviewPath, out: reviewList, reads: true }),
  saveReviewNote: request('preview.save-review-note', { in: reviewChange, out: reviewSaved }),
  /**
   * Die Datei in der Vorschau eines Feldes (`slot`: seine ID), relativ zur Umgebung, ohne `path`
   * keine. Ihr Inhalt kommt über `update`, danach bei jeder Änderung. Dort
   * vorher anmelden.
   */
  show: message('preview.show', {
    in: v.object({ slot: previewSlot, path: v.optional(entry) }),
    reads: true
  }),
  update: event('preview.update', previewUpdate, { role: 'state' }),
  /** Ein Link aus der HTML-Vorschau; geöffnet ist nichts. Höchstens fünf je Fenster und 10 s. */
  linkRequested: event('preview.link-requested', previewLinkRequest, { role: 'command' }),
  /** Öffnet die Datei im Standardprogramm. Scheitert es, kommt der Grund. */
  openFile: request('preview.open-file', { in: entry, out: v.nullable(v.string()), reads: true }),
  /**
   * Schreibt den Text in die Datei der Umgebung. `expectedHash` ist der Stand,
   * den der Editor geladen hat (`null`: Die Datei sollte fehlen). Hat sie sich
   * seitdem geändert, schreibt die App nichts, außer mit `overwrite`.
   */
  save: request('preview.save', {
    in: v.object({
      path: filledEntry,
      text: v.pipe(v.string(), v.maxLength(MAX_SAVE_TEXT)),
      expectedHash: v.nullable(hash),
      overwrite: v.boolean()
    }),
    out: fileSaveResult
  })
}
