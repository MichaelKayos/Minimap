import * as v from 'valibot'
import { CLAIM_REASONS } from '../workflow/ticket-claim'

const label = v.pipe(v.string(), v.nonEmpty(), v.maxLength(512))
export const prBinding = v.object({ id: label, contextId: label, branch: label, head: label })
export type PrBinding = v.InferOutput<typeof prBinding>
const selection = v.object({ path: v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096)), hash: label })
export const prBatch = v.object({
  optionsRevision: v.exactOptional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  binding: prBinding,
  parallel: v.exactOptional(v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(4))),
  startMinutes: v.exactOptional(v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(120))),
  tickets: v.pipe(v.array(selection), v.minLength(1), v.maxLength(4))
})
export type PrBatch = v.InferOutput<typeof prBatch>
const prHolds = [
  'unavailable',
  'wrongBranch',
  'inactive',
  'busy',
  'stale',
  'blocked',
  'capacity',
  'headless',
  'reviewLimit',
  'accountLimit',
  'expired'
] as const
const refused = v.object({ reason: v.picklist(prHolds) })
export type PrRefusal = v.InferOutput<typeof refused>
export const prPreview = v.union([
  refused,
  v.object({
    binding: prBinding,
    free: v.number(),
    tickets: v.array(
      v.object({
        ...selection.entries,
        title: v.string(),
        eligible: v.boolean()
      })
    )
  })
])
export type PrPreview = v.InferOutput<typeof prPreview>
export const prOutcome = v.union([
  refused,
  v.object({
    started: v.array(v.string()),
    failed: v.array(v.string()),
    /** Nicht gestartet, weil ein Workflow das Ticket hält oder halten könnte (workflows/28); kein Fehlstart. */
    held: v.exactOptional(v.array(v.object({ path: v.string(), reason: v.picklist(CLAIM_REASONS) }))),
    unlinked: v.exactOptional(v.array(v.string()))
  })
])
export type PrOutcome = v.InferOutput<typeof prOutcome>
