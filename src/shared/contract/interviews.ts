import { CALL_REFUSALS } from '../cli-calls/types'
import * as v from 'valibot'
import { request, nothing } from './define'
import { filledPath } from './values'

const id = v.pipe(v.string(), v.uuid())
const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const actor = v.picklist(['alex', 'robin', 'sam'])
const initiative = v.picklist(['ask', 'note', 'active'])
const topics = [
  'direction',
  'problem',
  'audience',
  'outcome',
  'today',
  'assumptions',
  'questions',
  'flow',
  'extra'
] as const
const key = v.picklist(['title', 'idea', ...topics])
const text = v.string()
const nonBlank = v.pipe(text, v.regex(/\S/))
const note = v.strictObject({
  key,
  kind: v.picklist(['conflict', 'blind', 'alternative', 'change']),
  text: nonBlank,
  question: nonBlank,
  hidden: v.boolean()
})
const options = { key, choices: v.array(nonBlank), notes: v.array(note) }
// Eigene Änderungen und der Ausblendstatus gehören der Oberfläche, nicht dem Anbieter.
const providerNote = v.strictObject({
  ...note.entries,
  key: v.picklist(['idea', ...topics]),
  kind: v.picklist(['conflict', 'blind', 'alternative']),
  hidden: v.literal(false)
})
export const interviewReply = v.strictObject({
  key: v.picklist(topics),
  text,
  question: nonBlank,
  choices: v.pipe(options.choices, v.maxLength(6)),
  notes: v.pipe(v.array(providerNote), v.maxLength(3))
})
const interview = v.strictObject({
  id,
  actor,
  values: v.strictObject(v.entriesFromList(key.options, v.exactOptional(text))),
  turns: v.array(v.strictObject({ role: v.picklist(['user', 'actor']), text: nonBlank })),
  unsent: text,
  pending: v.boolean(),
  pendingBase: v.exactOptional(text),
  question: text,
  ...options,
  queued: v.nullable(note),
  deep: v.nullable(note),
  suggestion: v.nullable(v.strictObject({ key, text }))
})
export const interviewState = v.strictObject({
  interviews: v.pipe(
    v.array(interview),
    v.check((items) => new Set(items.map((item) => item.id)).size === items.length)
  ),
  defaultActor: actor,
  initiative: v.strictObject({ alex: initiative, robin: initiative, sam: initiative })
})
const refused = v.strictObject({
  reason: v.picklist([
    'denied',
    'auth',
    'unavailable',
    'invalid',
    ...CALL_REFUSALS,
    'sensitive',
    'cancelled',
    'failed',
    'busy',
    'conflict',
    'corrupt',
    'newer'
  ])
})
export type InterviewActor = v.InferOutput<typeof actor>
export type Initiative = v.InferOutput<typeof initiative>
export type InterviewKey = v.InferOutput<typeof key>
export type InterviewNote = v.InferOutput<typeof note>
export type InterviewReply = v.InferOutput<typeof interviewReply>
export type Interview = v.InferOutput<typeof interview>
export type InterviewState = v.InferOutput<typeof interviewState>
export type InterviewFailure = v.InferOutput<typeof refused>

const scope = { environment: filledPath }
const snapshot = { state: interviewState, revision }
export const interviews = {
  load: request('interviews.load', {
    in: v.strictObject(scope),
    out: v.union([v.strictObject(snapshot), refused]),
    reads: true
  }),
  save: request('interviews.save', {
    in: v.strictObject({ ...scope, ...snapshot }),
    out: v.union([v.strictObject({ revision }), refused])
  }),
  ask: request('interviews.ask', {
    in: v.strictObject({ ...scope, id, revision, critique: v.optional(v.boolean()) }),
    out: v.union([v.strictObject({ reply: interviewReply }), refused])
  }),
  cancel: request('interviews.cancel', { in: v.strictObject({ ...scope, id }), out: nothing })
}
