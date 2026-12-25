import * as v from 'valibot'
const text = v.pipe(v.string(), v.maxLength(4096))
const number = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const section = v.picklist(['input', 'output', 'diff'])
export const turnQuery = v.object({
  text,
  path: text,
  session: text,
  source: v.picklist(['all', 'input', 'output', 'diff']),
  from: v.nullable(number),
  until: v.nullable(number),
  offset: number
})
const hit = v.object({
  key: v.string(),
  session: v.string(),
  ordinal: number,
  at: v.nullable(number),
  section,
  runId: v.optional(v.string()),
  path: v.optional(v.string()),
  previous: v.optional(v.string()),
  verified: v.boolean(),
  sequence: v.optional(number)
})
export const searchPage = v.object({ hits: v.array(hit), total: number })
export type TurnQuery = v.InferOutput<typeof turnQuery>
export type TurnHit = v.InferOutput<typeof hit>
export type SearchPage = v.InferOutput<typeof searchPage>
export const searchSize = 50
