import { CALL_REFUSALS } from '../cli-calls/types'
import * as v from 'valibot'
import { isStudioId } from '../studio/ids'
import { request, none, nothing } from './define'

const id = v.pipe(v.string(), v.uuid())
const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(4000))
const designSystemId = v.pipe(
  v.string(),
  v.check((value) => isStudioId('ds', value))
)
const requestFields = {
  idea: text,
  parent: v.optional(id),
  feedback: v.optional(v.pipe(v.string(), v.regex(/\S/), v.maxLength(4000))),
  /**
   * Das Designsystem der Fassung (design-systems/11, D19); `null`: „Keins“.
   * Ältere Fassungen ohne das Feld haben keins.
   */
  designSystem: v.optional(v.nullable(designSystemId))
}
/** Der Auftrag nennt die Wahl immer ausdrücklich: „Keins“ fällt nie still auf den Standard zurück. */
const start = v.object({ ...requestFields, designSystem: v.nullable(designSystemId), research: v.boolean() })
const job = v.object({ id })
export const ideaVersion = v.object({
  ...requestFields,
  id,
  createdAt: v.pipe(v.string(), v.isoTimestamp()),
  path: v.pipe(v.string(), v.regex(/^\.minimap\/studio\/ideas\/[a-f0-9-]{36}\/index\.html$/))
})
/**
 * Warum keine Fassung entsteht. Für das Designsystem (D12, D20):
 * - `design-system-too-large`: seine `DESIGN.md` hat mehr als 24 KB.
 * - `design-system-invalid`: seine Tokens gelten nicht, oder es liest sich nicht.
 * - `missing`: auch, wenn es das gewählte Designsystem nicht gibt.
 */
const refused = v.object({
  reason: v.picklist([
    'denied',
    'auth',
    'unavailable',
    'invalid',
    ...CALL_REFUSALS,
    'sensitive',
    'cancelled',
    'failed',
    'storage',
    'missing',
    'busy',
    'design-system-too-large',
    'design-system-invalid'
  ])
})
export type IdeaRequest = v.InferOutput<typeof start>
export type IdeaVersion = v.InferOutput<typeof ideaVersion>
export type IdeaFailure = v.InferOutput<typeof refused>
export const ideation = {
  proposals: request('ideation.proposals', {
    in: v.strictObject({
      environment: v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096)),
      idea: text,
      revision: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      types: v.pipe(v.array(v.pipe(text, v.maxLength(160))), v.maxLength(32))
    }),
    out: v.union([v.object({ body: v.pipe(v.string(), v.maxLength(64000)) }), refused])
  }),
  start: request('ideation.start', { in: start, out: v.union([job, refused]) }),
  generate: request('ideation.generate', { in: job, out: v.union([ideaVersion, refused]) }),
  research: request('ideation.research', { in: job, out: v.union([v.object({ insights: v.array(text) }), refused]) }),
  cancel: request('ideation.cancel', { in: job, out: nothing }),
  history: request('ideation.history', {
    in: none,
    out: v.union([v.object({ versions: v.array(ideaVersion) }), refused]),
    reads: true
  })
}
