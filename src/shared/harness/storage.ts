import * as v from 'valibot'
import { logPolicy } from '../sessions/log-policy'
const number = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const entry = v.object({
  sequence: number,
  id: v.string(),
  session: v.string(),
  ordinal: number,
  at: v.nullable(number),
  path: v.nullable(v.string()),
  bytes: number,
  cause: v.nullable(v.picklist(['manual', 'rule', 'age', 'size']))
})
export type StorageRow = v.InferOutput<typeof entry>
const storagePlan = v.object({
  policy: logPolicy,
  version: v.string(),
  rows: v.array(entry),
  bytes: number,
  release: number
})
export type StoragePlan = v.InferOutput<typeof storagePlan>
export const storageRequest = v.object({
  policy: v.nullable(logPolicy),
  selected: v.array(v.string()),
  confirm: v.nullable(v.string())
})
export type StorageRequest = v.InferOutput<typeof storageRequest>
export const storageReply = v.union([
  v.object({ value: storagePlan }),
  v.object({ reason: v.picklist(['busy', 'stale', 'storage', 'missing']) })
])
export type StorageReply = v.InferOutput<typeof storageReply>
