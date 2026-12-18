import * as v from 'valibot'
import { FILE_REASONS, type FileReason, type Refused } from '../file-problem'
import { request, schemaOf } from './define'
import { filledPath } from './values'

const required = v.pipe(v.string(), v.regex(/\S/), v.maxLength(4000))
export const personaProfile = v.strictObject({
  id: v.pipe(v.string(), v.uuid(), v.regex(/^[a-f0-9-]+$/)),
  name: required,
  role: required,
  goal: required,
  conditions: required
})
const confidence = v.picklist(['open', 'low', 'medium', 'high'])
const optionalText = v.pipe(v.string(), v.maxLength(4000))
const id = personaProfile.entries.id
const release = v.strictObject({ origin: id, assumption: optionalText, confidence, rationale: required })
export const personaRevision = v.strictObject({
  id,
  origin: v.nullable(id),
  profile: personaProfile,
  assumption: optionalText,
  confidence,
  rationale: optionalText
})
export const personaEvidence = v.strictObject({
  links: v.record(id, v.picklist(['supports', 'contradicts', 'context'])),
  assessment: optionalText,
  experiment: optionalText
})
export type PersonaEvidence = v.InferOutput<typeof personaEvidence>
export const personaDraft = v.strictObject({
  evidence: v.exactOptional(personaEvidence),
  version: v.string(),
  profile: v.strictObject({ id, name: optionalText, role: optionalText, goal: optionalText, conditions: optionalText }),
  origin: id,
  assumption: optionalText,
  confidence,
  rationale: optionalText
})
export type PersonaDraft = v.InferOutput<typeof personaDraft>
export type PersonaRevision = v.InferOutput<typeof personaRevision>
export type PersonaRelease = v.InferOutput<typeof release>
const item = v.strictObject({
  profile: personaProfile,
  version: v.string(),
  evidenceLost: v.exactOptional(v.boolean()),
  history: v.optional(v.array(personaRevision))
})
const reason = v.picklist([...FILE_REASONS, 'unavailable'])
const refusal = v.object({ reason })
export type PersonaProfile = v.InferOutput<typeof personaProfile>
export type PersonaItem = v.InferOutput<typeof item>
export type PersonaFailure = Refused<FileReason | 'unavailable'>
export type PersonaList = { items: PersonaItem[]; problems: string[] } | PersonaFailure
export type PersonaSave =
  | { profile: PersonaProfile; evidenceLost?: boolean; version: string; history?: PersonaRevision[] | undefined }
  | PersonaFailure
const scope = { environment: filledPath }
export const personas = {
  list: request('personas.list', {
    in: v.strictObject(scope),
    out: schemaOf<PersonaList>()(v.union([v.object({ items: v.array(item), problems: v.array(v.string()) }), refusal])),
    reads: true
  }),
  local: request('personas.local', {
    in: v.strictObject({ ...scope, id, draft: v.optional(v.nullable(personaDraft)) }),
    out: v.union([v.object({ draft: v.nullable(personaDraft) }), refusal])
  }),
  evidence: request('personas.evidence', {
    in: v.strictObject({ ...scope, id }),
    out: v.union([v.object({ versions: v.record(id, personaEvidence) }), refusal]),
    reads: true
  }),
  save: request('personas.save', {
    in: v.strictObject({
      ...scope,
      profile: personaProfile,
      version: v.nullable(v.string()),
      release: v.optional(release),
      evidence: v.exactOptional(personaEvidence)
    }),
    out: schemaOf<PersonaSave>()(v.union([item, refusal]))
  })
}
