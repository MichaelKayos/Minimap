import type { Messages } from '../../../shared/i18n'
import type { MonitoredRun } from '../../../shared/contract/workflow-runs'
import { haltOf } from '../../../shared/workflows/halt'
import type { WorkflowCheckpoint, WorkflowRun } from '../../../shared/workflows/journal'
import type { Intervention } from '../../../shared/workflows/intercept'
import type { EngineState } from '../../../shared/workflows/engine'
import type { WorkflowUsage } from '../../../shared/workflows/effects'

type Labels = Messages['workflows']
export function taskName(run: WorkflowRun, id: string) {
  return run.definition.nodes.find((n) => n.id === id)?.name || id
}
/** Das Zustandswort eines Laufs an diesem Prüfpunkt: „Angehalten“, wenn Minimap ihn anhält, „Pausiert“ von Hand. */
export function runWord({ checkpoints }: WorkflowRun, { sequence, state }: WorkflowCheckpoint, labels: Labels): string {
  const until = checkpoints.filter((point) => point.sequence <= sequence)
  return haltOf({ checkpoints: until }) ? labels.monitor.halted : labels.canvas.simulation.states[state.status]
}
export function activity(run: WorkflowRun, entry: WorkflowCheckpoint, labels: Labels) {
  const previous = run.checkpoints[entry.sequence - 2]
  const id = previous?.state.pending.find((p) => p.invocationId === entry.invocationId)?.nodeId
  const reason = entry.blockedBy ? labels.monitor.errors[entry.blockedBy] : ''
  const result = entry.outcome ? labels.canvas.simulation.states[entry.outcome] : ''
  const decision = entry.decision && labels.decision[entry.decision]
  const steps = (entry.interventions ?? []).map((one) => intervention(run, one, labels))
  const target = entry.targetId && taskName(run, entry.targetId)
  const facts = [decision, target, entry.evidence, ...decisionValues(run, entry, id)]
  return [labels.monitor.kinds[entry.kind], id && taskName(run, id), ...facts, result, reason, ...steps]
    .filter(Boolean)
    .join(' · ')
}

/** Die Werte, die der Mensch mit seiner Entscheidung übergab (workflows/65). */
function decisionValues(run: WorkflowRun, entry: WorkflowCheckpoint, nodeId: string | undefined) {
  if (entry.decision !== 'accept' || !nodeId) return []
  // Die Antwort gibt einen neuen Auftrag aus; ihre Werte stehen in dessen Abschluss.
  const done = run.checkpoints
    .slice(entry.sequence)
    .find((point) => point.kind === 'complete' && entry.issued.includes(point.invocationId ?? 0))
  return Object.entries(done?.state.values ?? {})
    .filter(([key]) => key.startsWith(nodeId + '.'))
    .map(([key, value]) => `${key.slice(nodeId.length + 1)}: ${value}`)
}

/** Ein Eingriff als Zeile (architecture/136): Eingreifer, Ergebnis, Grund, geänderte Felder mit alt und neu. */
function intervention(run: WorkflowRun, one: Intervention, labels: Labels): string {
  const words = labels.monitor.interventions
  const changes = (one.changes ?? []).map(({ field, before, after, hidden }) =>
    hidden ? `${field}: ${words.hidden}` : `${field}: ${shown(before)} → ${shown(after)}`
  )
  if (one.failure === 'permission') return [one.interceptor, words.permission].join(' · ')
  const why = one.failure ?? one.reason
  return [one.interceptor, one.task && taskName(run, one.task), words[one.result], why, ...changes]
    .filter(Boolean)
    .join(' ')
}

const shown = (value: unknown): string => (value === undefined ? '–' : JSON.stringify(value))
export function nodeStatuses(state: EngineState, labels: Labels) {
  const words = labels.canvas.simulation.states
  const entries = new Map(state.completed.map((id) => [id, words.completed]))
  for (const token of state.tokens) {
    const pending = state.pending.filter((p) => p.tokenId === token.id)
    const statuses = pending.map((item) => words[item.status])
    entries.set(token.nodeId, statuses.length ? [...new Set(statuses)].join(' · ') : words[state.status])
  }
  return Object.fromEntries(entries)
}
export function consumption(usage: WorkflowUsage | undefined, l: Labels['monitor']) {
  return [l.tokens + ' ' + (usage?.tokens ?? l.missing), l.cost + ' ' + (usage?.cost ?? l.missing)].join(' · ')
}

function plain(text: string) {
  return text.replace(/[\r\n]+/g, ' ').replace(/[\\`*_{}[\]()#+.!<>|-]/g, '\\$&')
}
export function runReport(item: MonitoredRun, labels: Labels) {
  const { run, usage } = item
  const { monitor: l } = labels
  const steps = run.checkpoints.map((entry) => ({
    sequence: entry.sequence,
    time: new Date(entry.at).toISOString(),
    kind: entry.kind,
    decision: entry.decision,
    evidence: entry.evidence,
    targetId: entry.targetId,
    outcome: entry.outcome,
    interventions: entry.interventions,
    detail: activity(run, entry, labels),
    invocationId: entry.invocationId,
    issued: entry.issued,
    revision: entry.state.revision
  }))
  const current = run.checkpoints.at(-1)?.state
  const pending =
    current?.pending.map((p) => ({ task: taskName(run, p.nodeId), status: p.status, invocationId: p.invocationId })) ??
    []
  const approvals = run.approved?.permissions.map(({ right, target, nodeIds }) => ({ right, target, nodeIds })) ?? []
  const data = {
    runId: run.runId,
    workflow: run.definition.name,
    version: run.definition.version,
    source: run.source,
    status: current?.status,
    steps,
    approvals,
    usage,
    open: pending,
    values: current?.values
  }
  const lines = [
    '# ' + l.report + ' · ' + plain(data.workflow),
    l.run +
      ' ' +
      run.runId +
      ' · ' +
      l.source +
      ' ' +
      plain(data.version ?? '') +
      ' · ' +
      (data.status ? labels.canvas.simulation.states[data.status] : ''),
    '## ' + l.trace,
    ...steps.map((step) => '- ' + step.time + ' · ' + plain(step.detail)),
    '## ' + l.approval,
    ...approvals.map((p) => '- ' + l.rights[p.right] + ' · ' + plain(p.target) + ' · ' + plain(p.nodeIds.join(', '))),
    '## ' + l.resources,
    ...usage.map(
      (entry) =>
        '- ' +
        plain(taskName(run, entry.nodeId)) +
        ' · ' +
        l.estimated +
        ' ' +
        consumption(entry.estimate, l) +
        ' · ' +
        l.measured +
        ' ' +
        consumption(entry.measured, l)
    ),
    '## ' + l.data,
    ...Object.entries(data.values ?? {}).map(([key, value]) => '- ' + plain(key) + ' · ' + plain(String(value))),
    '## ' + l.open,
    ...pending.map((p) => '- ' + plain(p.task) + ' · ' + labels.canvas.simulation.states[p.status])
  ]
  return { json: JSON.stringify(data, null, 2), markdown: lines.join('\n\n') }
}
