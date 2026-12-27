import * as v from 'valibot'
import { basisPair } from '../workflow/evidence-basis'
import { isFullHash } from '../git/history'
import { repeatSchema, backgroundStatus } from '../workflow/repeat-check'
import { event, none, request } from './define'
import { name } from './values'
import { effectPlanSchema, secretName, usageSchema } from '../workflows/effects'
import { workflowRunSchema, holdReasonSchema } from '../workflows/journal'
import { workflowDefinitionSchema } from '../workflows/model'
import { claimWaitSchema } from '../pull-request-claim'
import { providerTarget } from '../sessions/provider-target'
import { MOST_PARALLEL, MOST_STARTS_PER_DAY } from '../workflows/autopilots/limits'
import { interceptorIdSchema } from '../workflows/intercept'
import { stackViewSchema } from '../workflows/autopilots/stack-view'

/** Ein Anbieter, der jetzt eine Session starten kann; `unattended`, wenn auch ohne Menschen (workflows/77). */
const startableAgent = v.object({ ...providerTarget.entries, unattended: v.optional(v.literal(true)) })
export type StartableAgent = v.InferOutput<typeof startableAgent>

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
  'inputs',
  // Der Anbieter eines Agentenschritts kann nicht unbeaufsichtigt starten (workflows/74).
  'unattended',
  // Beim Einschalten: Der Workflow löste sich selbst wieder aus, auch über andere.
  'loop',
  // Wiederholen oder Neustart: Jemand hält das Ticket, hier oder auf einem anderen Rechner, oder ob es jemand hält,
  // ist nicht bekannt (workflows/28).
  'held',
  'ticket-remote',
  'ticket-unknown'
])
/** `workflow` nennt den aufgerufenen Workflow, an dem ein Start scheitert (workflows/64). */
const issue = v.object({ reason, workflow: v.optional(key) })
const status = v.union([v.object({ runId: key }), issue])
const ok = v.union([v.object({ ok: v.literal(true) }), issue])
const usage = v.object({
  nodeId: key,
  invocationId: index,
  estimate: v.optional(usageSchema),
  measured: v.optional(usageSchema)
})
const item = v.object({ run: workflowRunSchema, usage: v.array(usage) })
const keys = v.pipe(v.array(text), v.maxLength(1000))
/** Ein aufgerufener Workflow mit seinen Rechten; `granted`: Diese Fassung ist auf diesem Gerät schon freigegeben. */
const calledWorkflow = v.object({ plan: effectPlanSchema, definition: workflowDefinitionSchema, granted: v.boolean() })
const startFields = {
  plan: effectPlanSchema,
  keys,
  /** Die Freigaben für die Workflows, die der Lauf aufruft. */
  calls: v.optional(v.pipe(v.array(v.object({ plan: effectPlanSchema, keys })), v.maxLength(100))),
  values: v.record(v.string(), v.union([text, v.boolean(), v.number()]))
}
const bounded = (value: object) => JSON.stringify(value).length <= 1000000
const start = v.pipe(
  v.object(startFields),
  v.check((value) => bounded(value))
)
const serviceTest = v.strictObject({ run: start, nodeId: key, confirmed: v.literal(true) })
export type ServiceTest = v.InferOutput<typeof serviceTest>
/**
 * Warum eine Aktivierung ausgesetzt ist, als Wort (architecture/129): `unwatched-path`, ihr Pfad liegt außerhalb des
 * Wächters der Umgebung und bekäme nie ein Ereignis; `event-inputs`, dem Ereignis fehlte eine zugeordnete Eingabe, oder ihr Wert
 * passte nicht (workflows/72); `version`, es gibt eine neuere veröffentlichte Fassung; `rights`, der Lauf braucht Rechte,
 * denen niemand zugestimmt hat (workflows/76); `sensitive`, ein Wert des Ereignisses sieht aus wie ein Geheimnis; `loop`, er
 * lief in kurzer Zeit zu oft; `cycle`, seine Workflows lösten sich gegenseitig aus; `backlog`, zu viele Ereignisse warten; `unattended`, der Anbieter eines Agentenschritts kann nicht
 * unbeaufsichtigt starten; `unassigned`, der Workflow ist jemand anderem zugewiesen; `missing`, die Fassung oder eine, die sie
 * aufruft, gibt es nicht mehr; `provider`, der Anbieter eines Agentenschritts ist nicht bereit (workflows/74). Jede
 * neue Pause nennt ihren Grund; ohne einen sind nur Aktivierungen aus älteren Versionen der App gespeichert.
 */
export const PAUSE_REASONS = [
  'unwatched-path',
  'event-inputs',
  'version',
  'rights',
  'sensitive',
  'loop',
  'cycle',
  'backlog',
  'unattended',
  'unassigned',
  'missing',
  'provider'
] as const
export const parallelRuns = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(MOST_PARALLEL))
/** So oft startet ein Autopilot durch Pull Requests in 24 Stunden höchstens (workflows/86). */
export const dailyStarts = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(MOST_STARTS_PER_DAY))
/**
 * Warum das letzte Ereignis keinen Lauf startete (workflows/28): `held`, der Autopilot oder ein anderer Lauf hält das
 * Ticket, `remote`, ein anderer Rechner; das Ereignis ist verbraucht. `unknown`, das ist noch nicht bekannt, `headless`,
 * ein Autopilot ohne Fenster könnte es gerade starten; der Start folgt, sobald es frei ist.
 */
const NOT_STARTED_REASONS = ['held', 'remote', 'unknown', 'headless'] as const
export type NotStarted = (typeof NOT_STARTED_REASONS)[number]
const activation = v.object({
  id: key,
  version: key,
  file: key,
  status: v.picklist(['waiting', 'active', 'paused']),
  reason: v.optional(v.picklist(PAUSE_REASONS)),
  parallel: parallelRuns,
  /** Fehlt sie, gilt die Vorgabe `STARTS_PER_DAY`. */
  startsPerDay: v.optional(dailyStarts),
  /** Die schon passenden Pull Requests kommen noch in den Stapel, sobald GitHub gelesen ist (workflows/86). */
  existing: v.optional(v.literal(true)),
  /** Wie viele Ereignisse oder Termine auf ihren Start warten (workflows/74). */
  queued: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  notStarted: v.optional(v.picklist(NOT_STARTED_REASONS)),
  /** Welcher Pull Request auf den Anspruch dieses Rechners wartet und warum (workflows/85). */
  claim: v.optional(claimWaitSchema),
  next: v.number(),
  missed: v.number()
})
const activate = v.pipe(
  v.object({
    ...startFields,
    parallel: v.optional(parallelRuns),
    startsPerDay: v.optional(dailyStarts),
    /** „Vorhandene aufnehmen“ (workflows/86). */
    existing: v.optional(v.boolean())
  }),
  v.check((value) => bounded(value))
)
const triggerStatus = v.object({ actor: key, entries: v.array(activation) })
const catchUp = v.object({ file: key, next: v.number(), decision: v.picklist(['latest', 'bounded', 'skip']) })
export type CatchUp = v.InferOutput<typeof catchUp>
export type TriggerStatus = v.InferOutput<typeof triggerStatus>
export type RunReason = v.InferOutput<typeof reason>
export type RunControl = v.InferOutput<typeof control>
export type CalledWorkflow = v.InferOutput<typeof calledWorkflow>
export type RunStart = v.InferOutput<typeof start>
export type RunActivation = v.InferOutput<typeof activate>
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
  /** Woran die Autopiloten dieses Rechners arbeiten und was wartet, über alle offenen Ordner (workflows/90). */
  stack: request('workflow-runs.stack', { in: none, out: stackViewSchema, reads: true }),
  /** Derselbe Stand, wenn er sich ändert, an jedes Fenster. */
  stackChanged: event('workflow-runs.stack-changed', stackViewSchema, { role: 'state' }),
  /** Womit ein Auftrag gerade starten kann (workflows/82). */
  agents: request('workflow-runs.agents', { in: none, out: v.array(startableAgent), reads: true }),
  preview: request('workflow-runs.preview', {
    in: v.object({ id: key, version: key, file: key }),
    out: v.union([v.object({ plan: effectPlanSchema, calls: v.optional(v.array(calledWorkflow)) }), issue]),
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
  activate: request('workflow-runs.activate', { in: activate, out: ok }),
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
