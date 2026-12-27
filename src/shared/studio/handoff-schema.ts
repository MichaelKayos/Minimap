/**
 * Ein Eintrag des Zustelljournals als Valibot-Schema (design-studio/17, S5):
 * für das Journal in den App-Daten und den Vertrag. Ungültige Einträge fallen
 * beim Lesen weg.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { FILE_WAY_REASONS, HANDOFF_STATES, MAX_HANDOFF_ITEMS, RUN_OUTCOMES } from './handoff'
import { MAX_AGENT_FIELD, MAX_AGENT_TEXT, MAX_RESULT_NOTES } from './handoff-result'
import { isStudioId, type StudioIdPrefix } from './ids'
import { checkEvidenceSchema, MAX_CHECKS } from './check-tab'
import { STUDIO_REFUSALS } from './studio-refusal'

const studioIdOf = (prefix: StudioIdPrefix) =>
  v.pipe(
    v.string(),
    v.check((value) => isStudioId(prefix, value))
  )

export const handoffIdSchema = studioIdOf('ho')
export const noteIdSchema = studioIdOf('an')
export const prototypeIdSchema = studioIdOf('pr')

/** Ein „Übernehmen“-Auftrag (design-systems/09): Designsystem und der Hash, für den er ging. */
const applySchema = v.object({
  designSystem: v.pipe(
    v.string(),
    v.check((value) => isStudioId('ds', value))
  ),
  guidanceHash: v.pipe(v.string(), v.minLength(1), v.maxLength(200)),
  applied: v.optional(v.boolean())
})

const recordFields = v.object({
  id: handoffIdSchema,
  prototype: prototypeIdSchema,
  session: sessionIdSchema,
  run: v.optional(v.pipe(v.string(), v.maxLength(200))),
  notes: v.pipe(v.array(noteIdSchema), v.maxLength(MAX_HANDOFF_ITEMS)),
  state: v.picklist(HANDOFF_STATES),
  path: v.pipe(v.string(), v.maxLength(2000)),
  where: v.picklist(['session', 'window']),
  updatedAt: v.pipe(v.string(), v.maxLength(64)),
  // Neu mit design-studio/18; was nicht passt, gilt als nicht gesetzt, der Eintrag bleibt.
  outcome: v.fallback(v.optional(v.picklist(RUN_OUTCOMES)), undefined),
  reviewed: v.fallback(v.optional(v.pipe(v.array(noteIdSchema), v.maxLength(MAX_HANDOFF_ITEMS))), undefined),
  // Neu mit design-studio/24, ebenso nachsichtig.
  via: v.fallback(
    v.optional(
      v.variant('kind', [
        v.object({ kind: v.literal('tool') }),
        v.object({ kind: v.literal('file'), reason: v.picklist(FILE_WAY_REASONS) })
      ])
    ),
    undefined
  ),
  refusals: v.fallback(
    v.optional(
      v.pipe(
        v.array(v.object({ reason: v.picklist(STUDIO_REFUSALS), at: v.pipe(v.string(), v.maxLength(64)) })),
        v.maxLength(10)
      )
    ),
    undefined
  ),
  // Neu mit design-studio/20, ebenso nachsichtig.
  checks: v.fallback(v.optional(v.pipe(v.array(checkEvidenceSchema), v.maxLength(MAX_CHECKS))), undefined),
  // Neu mit design-systems/09: Was nicht passt, gilt als nicht gesetzt.
  apply: v.fallback(v.optional(applySchema), undefined)
})

/** Ein Auftrag hat Rückmeldungen, oder er ist ein „Übernehmen“-Auftrag ohne. */
export const handoffRecordSchema = v.pipe(
  recordFields,
  v.check(({ notes, apply }) => notes.length > 0 || apply !== undefined)
)

const textOf = (max: number) => v.pipe(v.string(), v.maxLength(max))

const field = v.optional(textOf(MAX_AGENT_FIELD))
const agentNoteSchema = v.object({
  change: field,
  files: field,
  check: field,
  open: field,
  text: v.optional(textOf(MAX_AGENT_TEXT))
})

/** Was die Oberfläche aus einer Auftragsdatei zeigt (design-studio/18): eingefrorene Kopien und Agentennotizen. */
export const handoffViewSchema = v.object({
  id: handoffIdSchema,
  frozen: v.pipe(
    v.array(
      v.object({
        no: textOf(4),
        note: noteIdSchema,
        revision: v.pipe(v.number(), v.integer(), v.minValue(0)),
        comment: textOf(MAX_AGENT_TEXT)
      })
    ),
    v.maxLength(MAX_RESULT_NOTES)
  ),
  result: v.optional(
    v.object({
      notes: v.pipe(v.array(v.object({ note: noteIdSchema, agent: agentNoteSchema })), v.maxLength(MAX_RESULT_NOTES))
    })
  ),
  problem: v.optional(v.picklist(['missing', 'conflicted', 'invalid-format', 'invalid-fields']))
})
