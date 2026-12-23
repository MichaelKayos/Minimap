import * as v from 'valibot'
import { basisPair } from '../workflow/evidence-basis'
import { isFullHash } from '../git/history'
import { repeatSchema, backgroundStatus } from '../workflow/repeat-check'
import { event, none, request } from './define'
import { name } from './values'
import { effectPlanSchema, secretName, usageSchema } from '../workflows/effects'
import { workflowRunSchema, holdReasonSchema } from '../workflows/journal'
import { interceptorIdSchema } from '../workflows/intercept'

const key = v.pipe(name, v.nonEmpty())
const index = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const reference = { runId: key, sequence: index }
const text = v.pipe(v.string(), v.maxLength(100000))
const control = v.variant('kind', [
  v.object({ ...reference, kind: v.literal('compensate'), targetId: key }),
  v.object({ ...reference, kind: v.picklist(['pause', 'resume', 'stop', 'cancel', 'restart', 'fork']) }),
  v.object({ ...reference, kind: v.literal('answer'), invocationId: index, questionId: text, answer: text }),
  v.object({ ...reference, kind: v.literal('retry'), invocationId: index }),
  // Nach einem Ausfall eines Eingreifers: noch einmal prüfen, auf Wunsch ohne ihn (architecture/136).
  v.object({
    ...reference,
    kind: v.literal('intercept'),
    skip: v.optional(interceptorIdSchema),
    authorize: v.optional(interceptorIdSchema)
  }),
  v.object({
    ...reference,
    kind: v.literal('reconcile'),
    invocationId: index,
    outcome: v.picklist(['completed', 'failed'])
  })
])
const reason = v.picklist([
  ...holdReasonSchema.options,
  'invalidDefinition',
  'invalidState',
  'unsafeRestart',
  'effectPending',
  'invalidTransition',
  'conflict',
  'missing',
  'exists',
  'corrupt',
  'inputs'
])
const issue = v.object({ reason })
const status = v.union([v.object({ runId: key }), issue])
const ok = v.union([v.object({ ok: v.literal(true) }), issue])
const usage = v.object({
  nodeId: key,
  invocationId: index,
  estimate: v.optional(usageSchema),
  measured: v.optional(usageSchema)
})
const item = v.object({ run: workflowRunSchema, usage: v.array(usage) })
const start = v.pipe(
  v.object({
    plan: effectPlanSchema,
    keys: v.pipe(v.array(text), v.maxLength(1000)),
    values: v.record(v.string(), v.union([text, v.boolean(), v.number()]))
  }),
  v.check((value) => JSON.stringify(value).length <= 1000000)
)
const serviceTest = v.strictObject({ run: start, nodeId: key, confirmed: v.literal(true) })
export type ServiceTest = v.InferOutput<typeof serviceTest>
/**
 * Warum eine Aktivierung ausgesetzt ist, als Wort (architecture/129): `unwatched-path`, ihr Pfad liegt außerhalb des
 * Wächters der Umgebung und bekäme nie ein Ereignis. Ohne Grund: Fassung oder Rechte prüfen.
 */
export const PAUSE_REASONS = ['unwatched-path'] as const
const activation = v.object({
  id: key,
  version: key,
  file: key,
  status: v.picklist(['waiting', 'active', 'paused']),
  reason: v.optional(v.picklist(PAUSE_REASONS)),
  next: v.number(),
  missed: v.number()
})
const triggerStatus = v.object({ actor: key, entries: v.array(activation) })
const catchUp = v.object({ file: key, next: v.number(), decision: v.picklist(['latest', 'bounded', 'skip']) })
export type CatchUp = v.InferOutput<typeof catchUp>
export type TriggerStatus = v.InferOutput<typeof triggerStatus>
export type RunReason = v.InferOutput<typeof reason>
export type RunControl = v.InferOutput<typeof control>
export type RunStart = v.InferOutput<typeof start>
export type MonitoredRun = v.InferOutput<typeof item>
export const workflowRuns = {
  basis: request('workflow-runs.basis', {
    in: v.object({ runId: key, head: v.pipe(v.string(), v.check(isFullHash)) }),
    out: v.nullable(basisPair),
    reads: true
  }),
  repeat: request('workflow-runs.repeat', { in: repeatSchema, out: status }),
  list: request('workflow-runs.list', {
    in: none,
    out: v.union([v.object({ items: v.array(item), background: v.optional(v.array(backgroundStatus)) }), issue]),
    reads: true
  }),
  preview: request('workflow-runs.preview', {
    in: v.object({ id: key, version: key, file: key }),
    out: v.union([v.object({ plan: effectPlanSchema }), issue]),
    reads: true
  }),
  testService: request('workflow-runs.test-service', { in: serviceTest, out: status }),
  start: request('workflow-runs.start', { in: start, out: status }),
  control: request('workflow-runs.control', { in: control, out: status }),
  revoke: request('workflow-runs.revoke', { in: v.object({ file: key }), out: ok }),
  saveSecret: request('workflow-runs.save-secret', {
    in: v.object({ name: secretName, value: v.pipe(text, v.nonEmpty()) }),
    out: ok
  }),
  triggers: request('workflow-runs.triggers', { in: none, out: v.union([triggerStatus, issue]) }),
  activate: request('workflow-runs.activate', { in: start, out: ok }),
  deactivate: request('workflow-runs.deactivate', { in: v.object({ file: key }), out: ok }),
  catchUp: request('workflow-runs.catch-up', { in: catchUp, out: ok }),
  /**
   * Die Revision eines Teils der Ansicht dieser Umgebung (architecture/135): `runs` die Liste der Läufe mit ihren
   * Prüfpunkten und Prüfläufen, `triggers` die Aktivierungen. Die Ansicht liest den Teil neu, dessen Revision kam. Die
   * Tatsachen der Läufe stehen im Katalog (`workflow.*`); sie decken nicht jeden Prüfpunkt, keine Testläufe und keine
   * Prüfläufe im Hintergrund, darum bleibt dieser Zustand.
   */
  changed: event(
    'workflow-runs.changed',
    v.object({ part: v.picklist(['runs', 'triggers']), revision: v.pipe(v.number(), v.integer(), v.minValue(1)) }),
    { role: 'state' }
  )
}
