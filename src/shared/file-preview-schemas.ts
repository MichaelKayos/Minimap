import * as v from 'valibot'
import { markdownPath } from './markdown-draft'
/** Das Kennzeichen eines Stands, wie es `FilePreview` mitbringt. */
export const hash = v.pipe(v.string(), v.maxLength(200))
/** Was nicht zu lesen ist; auch für eine Canvas. */
export const unavailableReason = v.picklist(['missing', 'outside', 'unreadable'])

export const textPreview = v.object({
  kind: v.literal('text'),
  text: v.string(),
  truncated: v.boolean(),
  readOnly: v.exactOptional(v.boolean()),
  markdownMode: v.exactOptional(v.picklist(['deferred', 'large'])),
  hash: v.string(),
  frameUrl: v.exactOptional(v.string()),
  tooLargeToRender: v.exactOptional(v.boolean())
})
export const noPreview = [
  v.object({ kind: v.literal('none'), tooLarge: v.exactOptional(v.boolean()) }),
  v.object({ kind: v.literal('unavailable'), reason: unavailableReason, movedTo: v.exactOptional(markdownPath) })
] as const

/** Was ein Leser ohne Fenster bekommt: Nur das Fenster vergibt eine Adresse für ein Bild. */
export const previewRead = v.variant('kind', [
  v.omit(textPreview, ['frameUrl']),
  v.object({ kind: v.literal('image') }),
  ...noPreview
])

export const reviewVersion = v.strictObject({
  path: v.pipe(markdownPath, v.brand('EntryPath')),
  version: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
})

export const markdownVersion = v.object({ path: v.pipe(markdownPath, v.brand('EntryPath')), expectedHash: hash })
