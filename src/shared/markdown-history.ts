import * as v from 'valibot'
import { PREVIEW_TEXT_BYTES } from './explorer'
import { reviewReference } from './review-notes'
import { markdownPath } from './markdown-draft'

const integer = (min: number, max: number) => v.pipe(v.number(), v.safeInteger(), v.minValue(min), v.maxValue(max))
export const historyPolicy = v.object({
  enabled: v.boolean(),
  days: integer(1, 3650),
  perFile: integer(1, 500),
  mib: integer(1, 4096)
})

const notes = v.exactOptional(v.array(reviewReference))
const path = markdownPath
const id = v.pipe(v.string(), v.uuid())
const name = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(100),
  v.check((value) => value.trim().length > 0)
)
export const versionText = v.pipe(v.string(), v.maxLength(2 * PREVIEW_TEXT_BYTES))
export const localVersion = v.strictObject({
  id,
  path,
  at: integer(0, Number.MAX_SAFE_INTEGER),
  bytes: integer(0, 8 * PREVIEW_TEXT_BYTES),
  kind: v.picklist(['automatic', 'named', 'before', 'review', 'handoff']),
  notes,
  name: v.nullable(name)
})
export type LocalVersion = v.InferOutput<typeof localVersion>

export const historyAction = v.variant('action', [
  v.strictObject({ action: v.literal('list'), path }),
  v.strictObject({
    action: v.literal('checkpoint'),
    path,
    notes,
    expected: v.exactOptional(v.nullable(id)),
    kind: v.picklist(['review', 'handoff']),
    text: versionText
  }),
  v.strictObject({ action: v.literal('open'), path, id }),
  v.strictObject({ action: v.literal('name'), path, name, text: versionText }),
  v.strictObject({ action: v.literal('restore'), path, id, current: versionText }),
  v.strictObject({ action: v.literal('remove'), path, id })
])
export const historyReply = v.union([
  v.object({ entries: v.array(localVersion), text: v.exactOptional(versionText) }),
  v.object({ reason: v.picklist(['unavailable', 'missing', 'full']) })
])
export type HistoryAction = v.InferOutput<typeof historyAction>
export type HistoryReply = v.InferOutput<typeof historyReply>
