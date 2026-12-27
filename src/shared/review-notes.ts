import * as v from 'valibot'
import { FILE_REASONS } from './file-problem'
import { relativePath } from './workflow/paths'

const bounded = (limit: number) =>
  v.pipe(
    v.string(),
    v.maxLength(limit),
    v.check((value) => !value.includes('\0'))
  )
const required = (limit: number) =>
  v.pipe(
    bounded(limit),
    v.check((value) => value.trim().length > 0)
  )
const id = v.pipe(v.string(), v.uuid())
const version = required(128)
const kind = v.picklist(['comment', 'question', 'change', 'problem', 'suggestion'])
const status = v.picklist(['open', 'review', 'done'])
const body = required(32000)
export const reviewPath = v.pipe(
  required(4096),
  v.check((value) => relativePath(value) === value && !/^\.minimap\/reviews\//i.test(value))
)
const line = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const anchor = v.pipe(
  v.strictObject({
    offset: v.exactOptional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
    quote: required(32000),
    headings: v.pipe(v.array(bounded(1000)), v.maxLength(6)),
    before: bounded(2000),
    after: bounded(2000),
    startLine: line,
    endLine: line,
    version
  }),
  v.check((value) => value.startLine <= value.endLine)
)

const fields = { path: reviewPath, body, anchor: v.optional(anchor) }
export const reviewNote = v.strictObject({ ...fields, id, kind, status })
export const reviewChange = v.variant('action', [
  v.strictObject({ ...fields, action: v.literal('create'), kind: v.optional(kind) }),
  v.strictObject({ action: v.literal('reanchor'), id, version, path: reviewPath, anchor }),
  v.strictObject({ action: v.literal('status'), id, version, status })
])
export const reviewReference = v.strictObject({ id, version })
const saved = v.object({ note: reviewNote, version })
const refused = v.object({ reason: v.picklist([...FILE_REASONS, 'invalid', 'forbidden']) })
export const reviewSaved = v.union([saved, refused])
export const reviewList = v.union([v.object({ notes: v.array(saved), invalid: v.number() }), refused])
export type ReviewChange = v.InferOutput<typeof reviewChange>
export type ReviewNote = v.InferOutput<typeof reviewNote>
export type SavedReview = v.InferOutput<typeof saved>
export type ReviewSaved = v.InferOutput<typeof reviewSaved>
export type ReviewList = v.InferOutput<typeof reviewList>
