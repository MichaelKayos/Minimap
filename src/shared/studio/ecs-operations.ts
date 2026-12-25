import * as v from 'valibot'
import { markingGapSchema, markingInputError, operatorVersion } from './marking-contract'
import { markingTable } from './marking-definition'
import { candidateDefinition, markingDefinition, compileMarking } from './marking-rule'
import { copyMarkingDraft, readMarkingDraft } from './marking-draft'
import { replayMarking } from './marking-replay'

// Öffentliche Definitionen und ausdrücklich übergebene Daten. Keine Projektauflösung,
// keine Aktivierung und keine implizite Berechtigung durch einen Werkzeugnamen.
const version = v.optional(v.literal(1))
const revision = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(Number.MAX_SAFE_INTEGER))
const snapshot = v.strictObject({ revision, draft: v.pipe(v.string(), v.maxLength(64000)) })
const source = v.optional(snapshot)
const score = v.pipe(v.number(), v.minValue(0), v.maxValue(100))
const probe = v.strictObject({ version, source, top: score, second: v.nullable(score), keyed: v.boolean() })
const list = v.strictObject({ version })
const inspect = v.strictObject({ version, source, id: v.optional(v.picklist(['studio:candidate', markingTable.id])) })
const edit = v.strictObject({ version, source, expectedRevision: revision, gap: markingGapSchema })
const replay = v.strictObject({ version, record: v.pipe(v.string(), v.maxLength(65536)) })
const base = { version: 1, id: markingTable.id, operators: operatorVersion } as const
const meta = { version: v.literal(1), id: v.literal(markingTable.id), operators: v.literal(operatorVersion) }
const outcome = {
  rule: v.string(),
  decision: v.picklist(['attached', 'suggested', 'ambiguous', 'missing']),
  trace: v.array(v.strictObject({ id: v.string(), matched: v.boolean() }))
}
const explained = v.strictObject({ ...meta, revision, ...outcome })
const invalid = { reason: 'invalid' } as const

function read(input: v.InferOutput<typeof inspect>) {
  const supplied = input.source
  if (input.id === 'studio:candidate') {
    if (supplied || candidateDefinition?.kind !== 'component') return invalid
    const definition = { ...structuredClone(candidateDefinition), kind: candidateDefinition.kind }
    return { ok: true, result: { ...base, id: input.id, definition } } as const
  }
  const draft = readMarkingDraft(supplied?.draft ?? copyMarkingDraft(markingTable.parameters.gap))
  if (draft?.table.id !== base.id) return invalid
  const table = { ...draft.table, id: base.id }
  return { ok: true, result: { ...base, revision: supplied?.revision ?? 0, table } } as const
}

function revise(input: v.InferOutput<typeof edit>) {
  const current = input.source?.revision ?? 0
  if (current === Number.MAX_SAFE_INTEGER) return invalid
  if (input.expectedRevision !== current) return { reason: 'conflict' } as const
  const draft = readMarkingDraft(input.source?.draft ?? copyMarkingDraft(markingTable.parameters.gap))
  if (!draft) return invalid
  const table = { ...draft.table, parameters: { ...draft.table.parameters, gap: input.gap } }
  const raw = JSON.stringify({ ...draft, table })
  if (!readMarkingDraft(raw)) return invalid
  return { ok: true, result: { ...base, source: { revision: current + 1, draft: raw } } } as const
}

function evaluate(input: v.InferOutput<typeof probe>) {
  const draft = readMarkingDraft(input.source?.draft ?? copyMarkingDraft(markingTable.parameters.gap))
  if (!draft) return invalid
  const current = input.source?.revision ?? 0
  const second = input.second ?? undefined
  if (markingInputError(input.top, second, input.keyed, draft.table.parameters.gap)) return invalid
  const plan = compileMarking(draft.table, draft.operators)
  if ('reason' in plan) return invalid
  return { ok: true, result: { ...base, revision: current, ...plan.explain(input.top, second, input.keyed) } } as const
}

function define<
  const Name extends string,
  I extends v.GenericSchema,
  O extends v.GenericSchema,
  R extends { ok: true; result: unknown } | { reason: 'invalid' | 'mismatch' | 'conflict' }
>(cli: Name, description: string, input: I, output: O, handler: (value: v.InferOutput<I>) => R) {
  return {
    id: `ecs.${cli}`,
    cli,
    tool: `ecs_${cli}`,
    description,
    input,
    output,
    version: 1,
    scope: 'public-input',
    effect: 'read',
    needsApp: false,
    call(value: unknown) {
      const parsed = v.safeParse(input, value)
      if (!parsed.success) return invalid
      const answer = handler(parsed.output)
      if ('ok' in answer && !v.is(output, answer.result)) return invalid
      return answer
    }
  } as const
}
const ids = v.strictObject({
  id: v.string(),
  kind: v.picklist(['component', 'system']),
  version: v.object({ major: v.number(), minor: v.number() })
})
const publicList = v.strictObject({ ...meta, definitions: v.array(ids) })
// `looseObject`: Das Tor der Agenten-API gibt den gelesenen Wert weiter; Tabelle und Definition bleiben ganz.
const inspection = v.union([
  v.strictObject({ ...meta, revision, table: v.looseObject({ id: v.literal(markingTable.id) }) }),
  v.strictObject({
    ...meta,
    id: v.literal('studio:candidate'),
    definition: v.looseObject({ kind: v.literal('component') })
  })
])
const recorded = v.strictObject({
  ...meta,
  ...outcome,
  gap: markingGapSchema,
  facts: v.strictObject({ top: score, second: v.nullable(score), keyed: v.boolean() })
})

// Diese fünf nimmt der Katalog der Agenten-API auf (`agent-api/operations/ecs.ts`, `ecs-decision.ts`), mit demselben
// Handler. `draft` gibt es nur am Server `studio`: `ecs.edit` im Katalog speichert, diese gibt nur eine Kopie zurück.
export const ecsList = define(
  'list',
  'List the public Studio marking definitions.',
  list,
  publicList,
  () =>
    ({
      ok: true,
      result: {
        ...base,
        definitions: [candidateDefinition, markingDefinition].flatMap((item) =>
          item ? [{ id: item.owner + ':' + item.name, kind: item.kind, version: { ...item.version } }] : []
        )
      }
    }) as const
)
export const ecsInspect = define(
  'inspect',
  'Inspect a public definition or a supplied draft.',
  inspect,
  inspection,
  read
)
export const ecsSimulate = define(
  'simulate',
  'Simulate a marking decision on explicit scores.',
  probe,
  explained,
  evaluate
)

export const markingExplain = define(
  'explain',
  'Explain a marking decision with the matching row and ordered checks.',
  probe,
  explained,
  evaluate
)
export const markingReplay = define(
  'replay',
  'Verify a recorded decision using only its saved inputs.',
  replay,
  recorded,
  (input) => {
    const result = replayMarking(input.record)
    if (result.reason !== undefined) return { reason: result.reason } as const
    return { ok: true, result: { ...base, ...result.value } } as const
  }
)

export const ecsOperations = [
  ecsList,
  ecsInspect,
  define(
    'draft',
    'Return a revised draft with a new minimum gap. Does not write or activate it.',
    edit,
    v.strictObject({ ...meta, source: snapshot }),
    revise
  ),
  ecsSimulate,
  markingExplain,
  markingReplay
] as const

export function callEcs(id: string, input: unknown) {
  const entry = ecsOperations.find((item) => item.id === id)
  return entry ? entry.call(input) : ({ reason: 'unknown-operation' } as const)
}
