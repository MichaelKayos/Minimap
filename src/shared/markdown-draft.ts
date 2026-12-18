import * as v from 'valibot'
import { isMarkdownName, PREVIEW_TEXT_BYTES } from './explorer'
import { relativePath } from './workflow/paths'

/** Relativ zum Ordner des anfragenden Fensters. */
export const markdownPath = v.pipe(
  v.string(),
  v.maxLength(4096),
  v.check((path) => isMarkdownName(path) && relativePath(path) === path)
)

const revision = v.pipe(v.string(), v.nonEmpty(), v.maxLength(100))
export const draftReference = v.strictObject({ path: markdownPath, revision })
export type DraftReference = v.InferOutput<typeof draftReference>
const content = {
  text: v.pipe(v.string(), v.maxLength(2 * PREVIEW_TEXT_BYTES)),
  // Bei älteren Sicherungen ist nur der Hash bekannt.
  baseText: v.exactOptional(v.pipe(v.string(), v.maxLength(2 * PREVIEW_TEXT_BYTES))),
  baseHash: v.nullable(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)))
}

export const storedDraft = v.strictObject({ ...content, revision })
export const draftRead = v.union([
  v.object({ draft: v.nullable(storedDraft) }),
  v.object({ reason: v.literal('unavailable') })
])
export const draftWrite = v.strictObject({
  path: markdownPath,
  expected: v.nullable(revision),
  draft: v.nullable(v.strictObject(content))
})
export const draftWritten = v.union([
  v.object({ revision: v.nullable(revision) }),
  v.object({ reason: v.picklist(['unavailable', 'changed']) })
])

export type StoredDraft = v.InferOutput<typeof storedDraft>
export type DraftRead = v.InferOutput<typeof draftRead>
export type DraftWrite = v.InferOutput<typeof draftWrite>
export type DraftWritten = v.InferOutput<typeof draftWritten>
