import { observedWaitSchema, triggerSchema, waitSchema } from './triggers'
import { unwatchedPath } from './trigger-events'
import { fitsInputs } from './trigger-inputs'
import * as v from 'valibot'
import { parseCondition, templateReferences } from './bindings'
import { decisionFields } from './decision'
import { rowAction, rowFields } from './decision-row'
import { factReferences, factsOf, meansFacts } from './facts'
import { grantablePrompt, taskEffect } from './effects'
import { blockedJoins } from './joins'
import { readWorkflow, type WorkflowDefinition, type WorkflowNode, type WorkflowProblem } from './model'
import {
  commandPrompt,
  definitionSettingsSchema,
  promptCompletion,
  taskSettingsSchema,
  type TaskSettings,
  type WorkflowField
} from './settings'

type FindingCode =
  | WorkflowProblem['reason']
  | 'missingName'
  | 'missingStart'
  | 'multipleStarts'
  | 'unsupportedCompletion'
  | 'factsCompletion'
  | 'missingEnd'
  | 'unreachable'
  | 'openPath'
  | 'dependencyCycle'
  | 'invalidSettings'
  | 'missingCompletion'
  | 'invalidCondition'
  | 'typeMismatch'
  | 'unwatchedPath'
  | 'triggerInputs'
  | 'commandPrompt'
  | 'sessionRights'
  | 'blockedJoin'
interface WorkflowFinding {
  elementId: string
  code: FindingCode
  severity: 'warning' | 'error'
}
type Report = (id: string, code: FindingCode) => void
type Fields = Map<string, WorkflowField['type']>
type Edges = Map<string, string[]>

function connect(edges: Edges, source: string, target: string) {
  const next = edges.get(source)
  if (next) next.push(target)
  else edges.set(source, [target])
}

/** Wegen getrennter Teilprozessgrenzen in readWorkflow reicht je ein Durchlauf über alle Starts und Enden. */
function reachable(seeds: string[], edges: Edges) {
  const seen = new Set(seeds)
  for (const id of seen) {
    for (const next of edges.get(id) ?? []) seen.add(next)
  }
  return seen
}

function checkEvents(def: WorkflowDefinition, starts: WorkflowNode[], ends: WorkflowNode[], report: Report) {
  const started = new Set<string | undefined>()
  for (const start of starts) {
    if (started.has(start.parentId)) report(start.parentId ?? def.id, 'multipleStarts')
    started.add(start.parentId)
  }
  const ended = new Set(ends.map((n) => n.parentId))
  const scopes = [undefined, ...def.nodes.filter((n) => n.kind === 'subprocess').map((n) => n.id)]
  for (const parent of scopes) {
    if (!started.has(parent)) report(parent ?? def.id, 'missingStart')
    if (!ended.has(parent)) report(parent ?? def.id, 'missingEnd')
  }
}

function checkPaths(def: WorkflowDefinition, report: Report) {
  const forward: Edges = new Map()
  const backward: Edges = new Map()
  for (const flow of def.flows) {
    connect(forward, flow.sourceId, flow.targetId)
    connect(backward, flow.targetId, flow.sourceId)
  }
  const starts = def.nodes.filter((n) => n.kind === 'start')
  const ends = def.nodes.filter((n) => n.kind === 'end')
  checkEvents(def, starts, ends, report)
  const reached = reachable(
    starts.map((n) => n.id),
    forward
  )
  const closed = reachable(
    ends.map((n) => n.id),
    backward
  )
  for (const node of def.nodes) {
    if (!reached.has(node.id)) report(node.id, 'unreachable')
    if (!closed.has(node.id)) report(node.id, 'openPath')
  }
}

/** Nur Abhängigkeiten müssen azyklisch sein. BPMN-Schleifen mit Ausgang bleiben erlaubt. */
function dependencies(tasks: TaskSettings['taskList'], report: Report) {
  const counts = new Map(tasks.map((t) => [t.id, t.dependsOn.length]))
  const next: Edges = new Map()
  for (const task of tasks) {
    for (const id of task.dependsOn) {
      if (!counts.has(id)) {
        report(task.id, 'invalidReference')
        return
      }
      connect(next, id, task.id)
    }
  }
  const ready = tasks.filter((t) => !t.dependsOn.length).map((t) => t.id)
  for (const id of ready) {
    counts.delete(id)
    for (const other of next.get(id) ?? []) {
      const remaining = (counts.get(other) ?? 0) - 1
      if (remaining === 0) ready.push(other)
      counts.set(other, remaining)
    }
  }
  for (const id of counts.keys()) report(id, 'dependencyCycle')
}

function addFields(fields: Fields, scope: string, items: WorkflowField[]) {
  for (const item of items) fields.set(scope + '.' + item.name, item.type)
}

function allowedEvents(node: WorkflowNode, settings: TaskSettings) {
  const trigger = settings['trigger']
  if (trigger !== undefined && (node.kind !== 'start' || node.parentId || !v.is(triggerSchema, trigger))) return false
  const wait = settings['wait']
  if (wait === undefined) return true
  return (
    node.kind === 'human' &&
    settings.completion === 'result' &&
    !settings.outputs.length &&
    !settings.humanFields?.length &&
    v.is(waitSchema, wait)
  )
}

/** Ein Pfad, den der Wächter der Umgebung nicht sieht, bekäme nie ein Ereignis (architecture/129). */
function unwatched(settings: TaskSettings) {
  return [v.safeParse(triggerSchema, settings['trigger']), v.safeParse(observedWaitSchema, settings['wait'])].some(
    (parsed) => parsed.success && unwatchedPath(parsed.output)
  )
}

function checkTask(node: WorkflowNode, settings: TaskSettings, report: Report) {
  const { completion, taskList } = settings
  if (!allowedEvents(node, settings)) report(node.id, 'invalidSettings')
  else if (unwatched(settings)) report(node.id, 'unwatchedPath')
  if (['human', 'prompt', 'agent', 'service'].includes(node.kind) && !completion) report(node.id, 'missingCompletion')
  if (node.kind === 'agent' && !node.agentId) report(node.id, 'invalidReference')
  if (node.kind === 'call' && (!node.calledWorkflowId || !node.calledVersion)) report(node.id, 'invalidReference')
  if (new Set(taskList.map((t) => t.id)).size !== taskList.length) report(node.id, 'duplicateId')
  else dependencies(taskList, (_, code) => report(node.id, code))
}

function checkTaskRules(node: WorkflowNode, settings: TaskSettings, sources: Map<string, string>, report: Report) {
  if (node.kind === 'prompt' && settings.completion && !promptCompletion(settings.completion))
    report(node.id, 'unsupportedCompletion')
  for (const field of ['onError', 'onTimeout']) {
    const flow = settings[field]
    if (flow !== undefined && (typeof flow !== 'string' || sources.get(flow) !== node.id))
      report(node.id, 'invalidReference')
  }
}

/**
 * Geprüfte Bedingungen gehören zu einem Promptschritt (workflows/73). Ausgaben und Formularfelder füllt ein Mensch beim
 * Bestätigen; ohne ihn blieben sie leer.
 */
function checkFacts(node: WorkflowNode, settings: TaskSettings, report: Report) {
  if (!factsOf(settings.completion)) return
  if (node.kind !== 'prompt' || settings.outputs.length || settings.humanFields?.length)
    report(node.id, 'factsCompletion')
}

/** Der Pull Request und der Zweig kommen aus Werten, die der Lauf kennt. */
function checkFactReferences(id: string, settings: TaskSettings, fields: Fields, report: Report) {
  const facts = factsOf(settings.completion)
  if (!facts) return
  const { pull, branches } = factReferences(facts)
  const number = pull === undefined || ['string', 'number'].includes(fields.get(pull) ?? '')
  if (!number || branches.some((name) => fields.get(name) !== 'string')) report(id, 'factsCompletion')
}

/** Aufträge, die die App sicher nicht sendet (workflows/67). */
function checkPrompt(def: WorkflowDefinition, node: WorkflowNode, settings: TaskSettings, report: Report) {
  if (node.kind !== 'prompt') return
  if (commandPrompt(settings.prompt ?? '')) report(node.id, 'commandPrompt')
  const effect = taskEffect(def, node)
  if ('right' in effect && !grantablePrompt(node, effect)) report(node.id, 'sessionRights')
}

/** Die Zeile einer Entscheidung braucht ein Gate dieses Ablaufs und nur Werte, die es liefert (workflows/65). */
function checkRow(def: WorkflowDefinition, node: WorkflowNode, report: Report) {
  const row = rowAction(node)
  if (!row) return
  const gate = def.nodes.find((n) => n.id === row.decision.nodeId && n.kind === 'human')
  const known = new Set(['date', 'evidence', ...((gate && decisionFields(gate)) ?? []).map((field) => field.name)])
  if (!gate || rowFields(row.text).some((name) => !known.has(name))) report(node.id, 'invalidReference')
}

function readTasks(def: WorkflowDefinition, fields: Fields, report: Report) {
  const tasks = new Map<string, TaskSettings>()
  const sources = new Map(def.flows.map((flow) => [flow.id, flow.sourceId]))
  for (const node of def.nodes) {
    const read = v.safeParse(taskSettingsSchema, node.settings ?? {})
    if (!read.success) {
      const completion = node.settings?.['completion']
      report(node.id, meansFacts(completion) && !factsOf(completion) ? 'factsCompletion' : 'invalidSettings')
      continue
    }
    const settings = read.output
    tasks.set(node.id, settings)
    checkTask(node, settings, report)
    checkTaskRules(node, settings, sources, report)
    checkFacts(node, settings, report)
    checkPrompt(def, node, settings, report)
    checkRow(def, node, report)
    if (settings.outputs.length && ['start', 'vars'].includes(node.id)) report(node.id, 'invalidReference')
    else addFields(fields, node.id, settings.outputs)
  }
  return tasks
}

function checkInputs(id: string, settings: TaskSettings, fields: Fields, report: Report) {
  for (const input of settings.inputs) {
    if (!input.binding) continue
    const type = fields.get(input.binding)
    if (!type) report(id, 'invalidReference')
    else if (type !== input.type) report(id, 'typeMismatch')
  }
  for (const name of templateReferences(settings.prompt ?? '') ?? []) {
    if (!fields.has(name)) report(id, 'invalidReference')
  }
}

function checkConditions(def: WorkflowDefinition, fields: Fields, report: Report) {
  for (const flow of def.flows) {
    if (flow.condition === undefined) continue
    const parsed = parseCondition(flow.condition)
    if (!parsed) {
      report(flow.id, 'invalidCondition')
      continue
    }
    const type = fields.get(parsed.reference)
    if (!type) report(flow.id, 'invalidReference')
    else if (type !== typeof parsed.value) report(flow.id, 'typeMismatch')
  }
}

/** Die Zuordnung der Ereignisdaten zu den Startfeldern (workflows/72); die Form prüft `allowedEvents`. */
function checkTriggerInputs(id: string, settings: TaskSettings, startFields: WorkflowField[], report: Report) {
  const trigger = v.safeParse(triggerSchema, settings['trigger'])
  if (trigger.success && trigger.output.kind === 'event' && !fitsInputs(trigger.output, startFields))
    report(id, 'triggerInputs')
}

function checkSettings(def: WorkflowDefinition, report: Report) {
  const fields: Fields = new Map()
  const settings = v.safeParse(definitionSettingsSchema, def.settings ?? {})
  if (settings.success) {
    addFields(fields, 'start', settings.output.startFields)
    addFields(fields, 'vars', settings.output.variables)
  } else report(def.id, 'invalidSettings')
  const tasks = readTasks(def, fields, report)
  dependencies(
    Array.from(tasks, ([id, task]) => ({ id, dependsOn: task.dependsOn })),
    report
  )
  for (const [id, task] of tasks) {
    checkInputs(id, task, fields, report)
    checkFactReferences(id, task, fields, report)
    if (settings.success) checkTriggerInputs(id, task, settings.output.startFields, report)
  }
  checkConditions(def, fields, report)
}

/** Reine Modellprüfung. Speichern eines Entwurfs erfordert nur readWorkflow. Rechte prüft der Hauptprozess. */
export function validateWorkflow(definition: WorkflowDefinition) {
  const findings: WorkflowFinding[] = []
  const seen = new Map<string, Set<FindingCode>>()
  const report: Report = (elementId, code) => {
    const codes = seen.get(elementId) ?? new Set<FindingCode>()
    if (codes.has(code)) return
    seen.set(elementId, codes.add(code))
    findings.push({ elementId, code, severity: code === 'missingName' ? 'warning' : 'error' })
  }
  const read = readWorkflow(definition)
  if ('reason' in read) report('id' in read ? read.id : definition.id, read.reason)
  else {
    if (!definition.name.trim()) report(definition.id, 'missingName')
    checkPaths(read.definition, report)
    checkSettings(read.definition, report)
    for (const id of blockedJoins(read.definition)) report(id, 'blockedJoin')
  }
  const allowed = !findings.some((f) => f.severity === 'error')
  return { findings, canPublish: allowed, canStart: allowed }
}
