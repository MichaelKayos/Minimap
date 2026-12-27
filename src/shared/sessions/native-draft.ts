import * as v from 'valibot'
import { prompt } from '../contract/values'
import { nativePlan } from './native-plan'
import { nativeMessage } from './native-provider'
import { identifier, isUnattended, options, nativeSessionId, sequence } from './native-values'
import { markdownPath } from '../markdown-draft'
import { reviewReference } from '../review-notes'
import { mailTargets } from './native-mail'

// Keine Dateiinhalte oder Versandfreigaben. Die Auftragskennung schützt vor erneutem Senden.
const reviewDraft = v.strictObject({
  path: markdownPath,
  version: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)),
  notes: v.array(reviewReference),
  expected: v.nullable(v.pipe(v.string(), v.uuid())),
  sequence,
  commandId: v.exactOptional(identifier)
})
const message = {
  quote: v.pipe(v.string(), v.maxLength(4096)),
  references: nativeMessage.references
}
const savedOptions = v.pipe(
  options,
  v.check((item) => !isUnattended(item.profile) && (!item.shell || item.profile === 'approval'))
)
const queued = v.strictObject({ ...message, id: identifier, text: nativeMessage.prompt, options: savedOptions })
export const savedDraft = v.strictObject({
  mail: v.optional(v.strictObject({ targets: mailTargets, council: v.boolean(), id: v.pipe(v.string(), v.uuid()) })),
  revision: identifier,
  review: v.exactOptional(reviewDraft),
  plan: v.optional(nativePlan),
  planning: v.optional(v.literal(true)),
  ...message,
  text: prompt,
  options: v.optional(savedOptions),
  items: v.pipe(
    v.array(queued),
    v.maxLength(50),
    v.check((rows) => new Set(rows.map((item) => item.id)).size === rows.length)
  )
})
export type SavedDraft = v.InferOutput<typeof savedDraft>
export const nativeDraftWrite = v.strictObject({
  sessionId: nativeSessionId,
  previous: v.nullable(identifier),
  draft: savedDraft
})
export type NativeDraftWrite = v.InferOutput<typeof nativeDraftWrite>
