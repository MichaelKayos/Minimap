import * as v from 'valibot'
import { request, none, nothing } from './define'

const id = v.pipe(v.string(), v.uuid())
const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(4000))
const requestFields = {
  idea: text,
  parent: v.optional(id),
  feedback: v.optional(v.pipe(v.string(), v.regex(/\S/), v.maxLength(4000)))
}
const start = v.strictObject({ ...requestFields, research: v.boolean() })
const job = v.strictObject({ id })
export const ideaVersion = v.strictObject({
  ...requestFields,
  id,
  createdAt: v.pipe(v.string(), v.isoTimestamp()),
  path: v.pipe(v.string(), v.regex(/^\.minimap\/studio\/ideas\/[a-f0-9-]{36}\/index\.html$/))
})
const refused = v.object({
  reason: v.picklist([
    'denied',
    'auth',
    'unavailable',
    'invalid',
    'sensitive',
    'cancelled',
    'failed',
    'storage',
    'missing',
    'busy'
  ])
})
export type IdeaRequest = v.InferOutput<typeof start>
export type IdeaVersion = v.InferOutput<typeof ideaVersion>
export type IdeaFailure = v.InferOutput<typeof refused>
export const ideation = {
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
