import * as v from 'valibot'
import { ecsExpectedSchema } from './ecs-revisions'

import { markingGapSchema as gap } from './marking-contract'
const text = v.pipe(v.string(), v.maxLength(500_000))
const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
export const markingCopySchema = v.strictObject({ major: revision, base: gap, gap })
const stamp = v.nullable(v.pipe(v.string(), v.nonEmpty(), v.maxLength(256)))
export const sourceBaselineSchema = v.strictObject({ code: stamp, test: stamp, docs: stamp })
export type SourceBaseline = v.InferOutput<typeof sourceBaselineSchema>
export const productModelSchema = v.strictObject({
  sourceBaseline: v.exactOptional(sourceBaselineSchema),
  objects: text,
  groups: v.pipe(v.array(text), v.maxLength(100)),
  groupIds: v.exactOptional(
    v.pipe(v.array(v.pipe(v.string(), v.startsWith('group:'), v.maxLength(128))), v.maxLength(100))
  ),
  decisionDraft: v.exactOptional(v.pipe(v.string(), v.maxLength(64_000))),
  copy: v.nullable(markingCopySchema),
  idea: v.pipe(v.string(), v.maxLength(4000))
})
export type ProductModel = v.InferOutput<typeof productModelSchema>
export function emptyModel(): ProductModel {
  return { objects: '', groups: [], copy: null, idea: '' }
}
export const productCommandSchema = v.variant('action', [
  v.strictObject({ action: v.literal('load') }),
  v.strictObject({
    action: v.literal('save'),
    expected: v.nullable(ecsExpectedSchema),
    model: productModelSchema,
    origin: v.picklist(['manual', 'proposal', 'copy'])
  }),
  v.strictObject({ action: v.literal('activate'), expected: ecsExpectedSchema }),
  v.strictObject({ action: v.literal('reset') })
])
export type ProductCommand = v.InferOutput<typeof productCommandSchema>
export const productViewSchema = v.strictObject({
  model: productModelSchema,
  expected: v.nullable(ecsExpectedSchema),
  active: v.nullable(v.strictObject({ gap, revision }))
})
export type ProductView = v.InferOutput<typeof productViewSchema>
export const productResponseSchema = v.union([
  productViewSchema,
  v.strictObject({ reason: v.picklist(['conflict', 'unavailable', 'invalid', 'full', 'incompatible']) })
])
export type ProductResponse = v.InferOutput<typeof productResponseSchema>
