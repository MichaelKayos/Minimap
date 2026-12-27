/**
 * Die Kette der Eingreifer vor einem Lauf oder einer Aufgabe (architecture/136): der Reihe nach, jeder sieht den
 * Schritt mit den Änderungen der vorigen. Die erste Ablehnung beendet die Kette, ebenso der erste Ausfall
 * (fail-closed): keine Antwort in `INTERCEPT_MS`, Absturz, ungültige Antwort, ein Grund außerhalb der erklärten Menge
 * oder eine Änderung außerhalb der änderbaren Felder. Ohne Eingreifer: sofort erlaubt, ohne Uhr.
 */
import * as v from 'valibot'
import { isRecord } from '../../../shared/util/as-object'
import { INTERCEPT_MS, type RunStep, type TaskStep } from '../../../shared/extension-api/intercept'
import { changedFields, changesOf, type Intervention } from '../../../shared/workflows/intercept'
import type { Interceptor, InterceptReply } from './registry'

type Step = RunStep | TaskStep

export type Verdict<S extends Step> =
  | { kind: 'allow'; step: S; interventions: Intervention[] }
  | { kind: 'reject'; by: string; reason: string; interventions: Intervention[] }
  | { kind: 'failed'; by: string; interventions: Intervention[] }

interface ChainOptions<S extends Step> {
  /** Das Schema der änderbaren Felder dieses Schritts (`TASK_FIELDS`, `runFieldsSchema`). */
  schema: v.GenericSchema
  /** Eingreifer, die eine Person für diesen Schritt übersprang. */
  skip?: ReadonlySet<string> | undefined
  /** Enthält ein Wert ein Geheimnis? Dann steht er im Journal nur als `hidden`. */
  secret: (text: string) => boolean
  /** Der Schritt mit neuen Feldern. */
  with: (step: S, fields: S['fields']) => S
}

const answerSchema = v.union([
  v.strictObject({ allow: v.literal(true) }),
  v.strictObject({ allow: v.literal(true), change: v.record(v.string(), v.unknown()) }),
  v.strictObject({ reject: v.string() })
])

/** Die Antwort eines Eingreifers, höchstens `INTERCEPT_MS` lang; ein Wurf ist ein Absturz. */
async function ask(interceptor: Interceptor, step: Step): Promise<InterceptReply> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<InterceptReply>((resolve) => {
    timer = setTimeout(() => resolve({ failure: 'timeout' }), INTERCEPT_MS)
  })
  const answered = Promise.resolve()
    .then(() => interceptor.handle(step))
    .catch((): InterceptReply => ({ failure: 'crash' }))
  try {
    return await Promise.race([answered, late])
  } finally {
    clearTimeout(timer)
  }
}

/** Ein Schritt der Kette: weiter mit dem (vielleicht geänderten) Schritt oder fertig mit dem Urteil. */
type Turn<S extends Step> = { next: S } | { done: Verdict<S> }

/** Fragt einen Eingreifer und hält fest, was er tat. */
async function consult<S extends Step>(
  interceptor: Interceptor,
  step: S,
  options: ChainOptions<S>,
  interventions: Intervention[]
): Promise<Turn<S>> {
  const entry = { interceptor: interceptor.id, ...(step.level === 'task' ? { task: step.task } : {}) }
  const failed = (failure: Intervention['failure']): Turn<S> => {
    interventions.push({ ...entry, result: 'failed', failure })
    return { done: { kind: 'failed', by: interceptor.id, interventions } }
  }
  // Ein Eingreifer bekommt eine Kopie: Was er daran ändert, gilt nicht.
  const raw = await ask(interceptor, structuredClone(step))
  if ('failure' in raw) return failed(raw.failure)
  const read = v.safeParse(answerSchema, raw.answer)
  if (!read.success) return failed('invalid')
  const answer = read.output
  if ('reject' in answer) {
    if (!interceptor.reasons.includes(answer.reject)) return failed('invalid')
    interventions.push({ ...entry, result: 'rejected', reason: answer.reject })
    return { done: { kind: 'reject', by: interceptor.id, reason: answer.reject, interventions } }
  }
  if (!('change' in answer)) {
    interventions.push({ ...entry, result: 'allowed' })
    return { next: step }
  }
  const fields = changedFields(options.schema, step.fields, answer.change)
  if (!fields) return failed('forbidden')
  const changes = changesOf(flat(step.fields), flat(fields), options.secret)
  interventions.push({
    ...entry,
    result: changes.length ? 'changed' : 'allowed',
    ...(changes.length ? { changes } : {})
  })
  return { next: options.with(step, fields as S['fields']) }
}

/** Fragt `list` der Reihe nach; ohne Eingreifer kein Aufruf und keine Uhr. */
export async function runChain<S extends Step>(
  list: readonly Interceptor[],
  first: S,
  options: ChainOptions<S>
): Promise<Verdict<S>> {
  const interventions: Intervention[] = []
  let step = first
  for (const interceptor of list) {
    if (options.skip?.has(interceptor.id)) continue
    const turn = await consult(interceptor, step, options, interventions)
    if ('done' in turn) return turn.done
    step = turn.next
  }
  return { kind: 'allow', step, interventions }
}

/** Die Felder als eine Ebene: Eingaben eines Laufs als `inputs.<name>`. */
function flat(fields: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(fields)) {
    if (key === 'inputs' && isRecord(value))
      for (const [name, input] of Object.entries(value)) result[`inputs.${name}`] = input
    else result[key] = value
  }
  return result
}
