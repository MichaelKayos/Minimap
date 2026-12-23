/**
 * Die zwei Stellen, an denen der Kern die Eingreifer fragt (architecture/136): vor dem Lauf (`beforeRun` in
 * `monitor/index.ts`, für Start, Wiederholung einer Prüfung, Auslöser, Aufruf, Neustart und Abzweigung) und vor jeder
 * Aufgabe (`beforeTask` in `monitor/dispatch.ts`). Hier entstehen die Beschreibungen der Schritte, die Schemas der
 * änderbaren Felder und, was ein Lauf nach dem Urteil der Kette tut. Testläufe fragen niemanden.
 */
import type { RunStep, TaskStep } from '../../../shared/extension-api/intercept'
import { TASK_FIELDS, runFieldsSchema, taskFieldsOf, withTaskFields } from '../../../shared/workflows/intercept'
import type { Intervention } from '../../../shared/workflows/intercept'
import type { WorkflowCheckpoint, WorkflowRun } from '../../../shared/workflows/journal'
import type { EngineCommand, EngineLimits, EngineValues } from '../../../shared/workflows/engine'
import type { WorkflowDefinition, WorkflowNode } from '../../../shared/workflows/model'
import type { AbsolutePath } from '../../../shared/brands'
import type { RunGate } from '../runs'
import { runChain, type Verdict } from './chain'
import type { Interceptors } from './registry'

type TaskKind = TaskStep['kind']
const TASK_KINDS: readonly string[] = ['human', 'prompt', 'service', 'agent', 'call'] satisfies TaskKind[]

/** Ob ein Knoten dieser Art als Aufgabe läuft; Gateways, Start, Ende und Teilprozesse nicht. */
export const runsAsTask = (kind: string): boolean => TASK_KINDS.includes(kind)

/** Was vor einem Lauf gefragt wird. */
export interface RunSubject {
  definition: WorkflowDefinition
  runId: string
  origin: RunStep['origin']
  trigger: RunStep['trigger']
  source?: string | undefined
  /** Die Werte des Laufs (`start.<feld>`, `vars.<feld>`). */
  values: EngineValues
  limits?: Partial<EngineLimits> | undefined
  /** Eingreifer, die eine Person für diesen Lauf übersprang. */
  skip?: ReadonlySet<string> | undefined
  /** Ein Testlauf einer einzelnen Aufgabe (`testNodeId`): Eingreifer fragt er nie. */
  test?: boolean | undefined
}

/** Das Urteil vor dem Lauf, als Daten für das Journal: begonnen mit `values`, angehalten oder abgelehnt. */
export interface RunVerdict {
  values: EngineValues
  gate: RunGate
}

interface Parts {
  interceptors?: Interceptors | undefined
  environment: AbsolutePath
  /** Enthält ein Text ein Geheimnis (Ablage der Geheimnisse, Zugangsdaten)? */
  secret: (text: string) => boolean
}

const START = 'start.'

function inputsOf(values: EngineValues): Record<string, EngineValues[string]> {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([key]) => key.startsWith(START))
      .map(([key, value]) => [key.slice(START.length), value])
  )
}

function stepOf(environment: AbsolutePath, subject: RunSubject): RunStep {
  const { definition, origin } = subject
  const maxSteps = subject.limits?.maxSteps ?? 1000
  const fields =
    origin === 'fork' ? {} : origin === 'restart' ? { maxSteps } : { inputs: inputsOf(subject.values), maxSteps }
  return {
    level: 'run',
    environment,
    workflow: definition.id,
    version: definition.version ?? '',
    run: subject.runId,
    origin,
    trigger: subject.trigger,
    ...(subject.source ? { source: subject.source } : {}),
    fields
  }
}

/** Die Eingreifer, die eine Person für diesen Schritt übersprang; vor dem Lauf aus allen Prüfpunkten davor. */
export function skippedBefore(points: readonly WorkflowCheckpoint[]): Set<string> {
  return new Set(
    points.flatMap((point) =>
      (point.interventions ?? []).filter((entry) => entry.result === 'skipped').map((entry) => entry.interceptor)
    )
  )
}

/**
 * Vor einer Aufgabe: die übersprungenen aus dem Prüfpunkt, der den Auftrag erteilte, und den Halten und
 * Wiederholungen derselben Aufgabe davor.
 */
function skippedForTask(run: WorkflowRun, command: EngineCommand): Set<string> {
  const issuing = run.checkpoints.findIndex((point) => point.issued.includes(command.invocationId))
  const skipped = new Set<string>()
  for (let index = issuing; index >= 0; index--) {
    const point = run.checkpoints[index]
    if (!point) break
    const series = point.kind === 'retry' || (point.kind === 'blocked' && point.blockedBy === 'interceptor')
    if (index !== issuing && !series) break
    for (const entry of point.interventions ?? [])
      if (entry.result === 'skipped' && entry.task === command.nodeId) skipped.add(entry.interceptor)
  }
  return skipped
}

export function createGates(parts: Parts) {
  const { environment, secret } = parts

  /** Vor dem Lauf; ohne Eingreifer sofort, mit den unveränderten Werten. */
  async function beforeRun(subject: RunSubject): Promise<RunVerdict> {
    if (!subject.test) await parts.interceptors?.ready?.()
    const list = subject.test ? [] : (parts.interceptors?.list('run', environment) ?? [])
    if (!list.length) return { values: subject.values, gate: { interventions: [] } }
    const first = stepOf(environment, subject)
    const verdict = await runChain(list, first, {
      schema: runFieldsSchema(subject.definition, subject.origin),
      skip: subject.skip,
      secret,
      with: (step, fields) => ({ ...step, fields })
    })
    if (verdict.kind !== 'allow') {
      const hold = verdict.kind === 'reject' ? 'rejected' : 'held'
      return { values: subject.values, gate: { interventions: verdict.interventions, hold } }
    }
    const { inputs, maxSteps } = verdict.step.fields
    const values = { ...subject.values }
    for (const [name, value] of Object.entries(inputs ?? {})) values[START + name] = value
    const narrower = maxSteps !== undefined && maxSteps !== first.fields.maxSteps ? { maxSteps } : undefined
    return { values, gate: { interventions: verdict.interventions, limits: narrower } }
  }

  /**
   * Vor einer Aufgabe, beim ersten Auftrag (nicht nach einer Antwort) und nie in Testläufen. `undefined`: niemand
   * fragt, die Aufgabe läuft unverändert.
   */
  async function beforeTask(
    run: WorkflowRun,
    node: WorkflowNode,
    command: EngineCommand
  ): Promise<Verdict<TaskStep> | undefined> {
    if (run.testNodeId || command.kind !== 'execute' || !runsAsTask(node.kind)) return undefined
    await parts.interceptors?.ready?.()
    const list = parts.interceptors?.list('task', environment) ?? []
    if (!list.length) return undefined
    const kind = node.kind as TaskKind
    const step: TaskStep = {
      level: 'task',
      environment,
      workflow: run.definition.id,
      version: run.definition.version ?? '',
      run: run.runId,
      task: node.id,
      kind,
      ...(command.itemId ? { item: command.itemId } : {}),
      fields: taskFieldsOf(node.settings, kind)
    }
    return runChain(list, step, {
      schema: TASK_FIELDS[kind],
      skip: skippedForTask(run, command),
      secret,
      with: (current, fields) => ({ ...current, fields })
    })
  }

  return { beforeRun, beforeTask }
}

/** Der Knoten mit den Feldern, die die Eingreifer änderten; der Lauf mit diesem Knoten in seiner Definition. */
export function changedTask(run: WorkflowRun, node: WorkflowNode, fields: TaskStep['fields']) {
  const changed = { ...node, settings: withTaskFields(node.settings, fields) }
  const nodes = run.definition.nodes.map((item) => (item.id === node.id ? changed : item))
  return { node: changed, run: { ...run, definition: { ...run.definition, nodes } } }
}

/** Der Eintrag, mit dem eine Person einen Eingreifer überspringt. */
export function skipped(interceptor: string, task?: string): Intervention {
  return { interceptor, result: 'skipped', ...(task ? { task } : {}) }
}
