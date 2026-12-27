import * as v from 'valibot'
import { MAX_TICKET_IMAGE_BYTES, ticketImageTypes } from './model'
import { relativePath } from './paths'

const id = v.pipe(v.string(), v.uuid())
const key = v.pipe(v.string(), v.nonEmpty(), v.maxLength(8192))
const text = v.pipe(v.string(), v.maxLength(50000))
const name = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(255),
  v.check((value) => !value.includes('/') && relativePath(value) === value)
)
export const pointAsset = v.object({
  id,
  name,
  src: v.pipe(v.string(), v.regex(/^assets\/\d+-proof-[a-f0-9-]{36}-1\.(?:png|jpg|webp|gif|bin)$/)),
  size: v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(MAX_TICKET_IMAGE_BYTES)),
  mime: v.nullable(v.picklist(ticketImageTypes)),
  hash: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
})
const point = { pointId: key, revision: key, anchorKey: key, target: v.picklist(['point', 'objection']) }
export const pointProof = v.object({ ...point, text })
const evidence = v.object({ ...point, text, files: v.array(pointAsset) })
export const evidenceState = v.object({ entries: v.array(evidence) })
const refusal = v.object({ reason: v.picklist(['size', 'count', 'invalid', 'failed', 'changed', 'missing']) })
export const evidenceReply = v.union([evidenceState, refusal])
const bytes = v.pipe(
  v.instance(Uint8Array),
  v.check((data) => data.byteLength > 0 && data.byteLength <= MAX_TICKET_IMAGE_BYTES)
)
export const assetReply = v.union([v.object({ data: bytes }), refusal])
export const assetRequest = v.object({ path: key, id })
export const changeEvidence = v.object({
  ...point,
  path: key,
  change: v.variant('kind', [
    v.object({ kind: v.literal('text'), text }),
    v.object({ kind: v.literal('add'), name, data: bytes }),
    v.object({ kind: v.literal('remove'), id })
  ])
})
export type EvidenceChange = v.InferOutput<typeof changeEvidence>
export type EvidenceReply = v.InferOutput<typeof evidenceReply>
export type PointEvidence = v.InferOutput<typeof evidence>
export type PointAsset = v.InferOutput<typeof pointAsset>

export function samePoint(
  a: Pick<PointEvidence, 'pointId' | 'revision'>,
  b: Pick<PointEvidence, 'pointId' | 'revision'>
) {
  return a.pointId === b.pointId && a.revision === b.revision
}
