import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { request, schemaOf } from './define'
import { filledPath } from './values'

// Pflichtfelder prüfen, den ursprünglichen Wortlaut einschließlich Zeilenumbrüchen behalten.
const nonBlank = v.pipe(v.string(), v.regex(/\S/))
const id = v.pipe(v.string(), v.uuid())
const insightFields = {
  text: nonBlank,
  noteIds: v.pipe(
    v.array(id),
    v.minLength(1),
    v.check((ids) => new Set(ids).size === ids.length)
  )
}
export const researchInsight = v.strictObject({ id, ...insightFields })
export type ResearchInsight = v.InferOutput<typeof researchInsight>
export type InsightDraft = Omit<ResearchInsight, 'id'>
const link = v.strictObject({ noteId: id, personaId: id, linked: v.boolean() })
export type ResearchLink = v.InferOutput<typeof link>
const fields = {
  kind: v.picklist(['interview', 'observation']),
  source: nonBlank,
  text: nonBlank
}
export const researchNote = v.strictObject({
  id,
  personaIds: v.optional(
    v.pipe(
      v.array(id),
      v.check((ids) => ids.length === new Set(ids).size)
    )
  ),
  createdAt: v.pipe(v.string(), v.isoTimestamp()),
  ...fields
})
const reason = v.picklist(['unavailable', 'corrupt', 'newer', 'failed'])
export type ResearchNote = v.InferOutput<typeof researchNote>
export type ResearchDraft = Pick<ResearchNote, 'kind' | 'source' | 'text'> & { personaId?: string }
export type ResearchResult =
  | { notes: ResearchNote[]; insights?: ResearchInsight[] }
  | Refused<v.InferOutput<typeof reason>>
const result = schemaOf<ResearchResult>()(
  v.union([
    v.object({ notes: v.array(researchNote), insights: v.exactOptional(v.array(researchInsight)) }),
    v.object({ reason })
  ])
)

// Nur zum Abgleich beim Ordnerwechsel. Maßgeblich ist die Umgebung des Absenders.
const scope = { environment: filledPath }
export const researchPool = {
  list: request('research-pool.list', { in: v.strictObject(scope), out: result, reads: true }),
  create: request('research-pool.create', {
    in: v.strictObject({ ...scope, ...fields, personaId: v.exactOptional(id) }),
    out: result
  }),
  insight: request('research-pool.insight', { in: v.strictObject({ ...scope, ...insightFields }), out: result }),
  link: request('research-pool.link', { in: v.strictObject({ ...scope, ...link.entries }), out: result })
}
