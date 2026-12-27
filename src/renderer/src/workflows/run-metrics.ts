/**
 * Flusskennzahlen aus dem Laufjournal (workflows/68): je Schritt Arbeits- und Wartezeit, Wiederholungen und Kosten.
 * Gerechnet wird nur aus Prüfpunkten, die das Journal ohnehin hat.
 */
import type { MonitoredRun } from '../../../shared/contract/workflow-runs'
import type { WorkflowCheckpoint } from '../../../shared/workflows/journal'
import type { WorkflowNode } from '../../../shared/workflows/model'

/** Weniger Läufe tragen keinen Median. */
const MIN_RUNS = 5

interface StepFacts {
  work: number
  wait: number
  orders: number
  cost: number | undefined
}
interface StepMetrics {
  node: WorkflowNode
  runs: number
  /** Fehlt unter `MIN_RUNS` Läufen. */
  figures: { work: number; wait: number; repeated: number; cost: number | undefined } | undefined
}
interface WorkflowMetrics {
  id: string
  name: string
  runs: number
  steps: StepMetrics[]
}

export function median(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  const upper = sorted[middle]
  if (upper === undefined) return undefined
  return sorted.length % 2 ? upper : ((sorted[middle - 1] ?? upper) + upper) / 2
}

type Steps = Map<string, StepFacts>
function factsOf(steps: Steps, nodeId: string) {
  const facts = steps.get(nodeId) ?? { work: 0, wait: 0, orders: 0, cost: undefined }
  steps.set(nodeId, facts)
  return facts
}

/** Die Zeit bis zum nächsten Prüfpunkt gehört jedem offenen Auftrag: laufend als Arbeit, sonst als Warten. */
function addTime(steps: Steps, point: WorkflowCheckpoint, next: WorkflowCheckpoint) {
  const elapsed = Math.max(0, next.at - point.at)
  for (const { nodeId, status } of point.state.pending) {
    const facts = factsOf(steps, nodeId)
    if (status !== 'running') facts.wait += elapsed
    // Vor `recover` war die App zu; wie lange der Auftrag da noch lief, weiß das Journal nicht.
    else if (next.kind !== 'recover') facts.work += elapsed
  }
}

/** Ein Auftrag nach einer Antwort setzt denselben Schritt fort, jeder andere beginnt ihn. Elemente zählen einzeln. */
function addOrders(steps: Steps, counts: Map<string, number>, point: WorkflowCheckpoint) {
  if (point.kind === 'answer') return
  for (const { nodeId, itemId, invocationId } of point.state.pending) {
    if (!point.issued.includes(invocationId)) continue
    const key = JSON.stringify([nodeId, itemId])
    const count = (counts.get(key) ?? 0) + 1
    counts.set(key, count)
    const facts = factsOf(steps, nodeId)
    facts.orders = Math.max(facts.orders, count)
  }
}

function runFacts({ run, usage }: MonitoredRun): Steps {
  const steps: Steps = new Map()
  const counts = new Map<string, number>()
  for (const [index, point] of run.checkpoints.entries()) {
    addOrders(steps, counts, point)
    const next = run.checkpoints[index + 1]
    if (next) addTime(steps, point, next)
  }
  for (const { nodeId, measured } of usage) {
    const facts = steps.get(nodeId)
    if (facts && measured?.cost !== undefined) facts.cost = (facts.cost ?? 0) + measured.cost
  }
  return steps
}

function stepMetrics(node: WorkflowNode, facts: StepFacts[]): StepMetrics {
  const runs = facts.length
  if (runs < MIN_RUNS) return { node, runs, figures: undefined }
  const costs = facts.flatMap(({ cost }) => cost ?? [])
  return {
    node,
    runs,
    figures: {
      work: median(facts.map((one) => one.work)) ?? 0,
      wait: median(facts.map((one) => one.wait)) ?? 0,
      repeated: facts.filter((one) => one.orders > 1).length / runs,
      cost: costs.length < MIN_RUNS ? undefined : median(costs)
    }
  }
}

function workflowMetrics(items: MonitoredRun[]): WorkflowMetrics[] {
  const latest = items.toSorted((a, b) => startedAt(b) - startedAt(a))[0]?.run.definition
  if (!latest) return []
  const facts = items.map(runFacts)
  const steps = latest.nodes.flatMap((node) => {
    const found = facts.flatMap((run) => run.get(node.id) ?? [])
    return found.length ? [stepMetrics(node, found)] : []
  })
  return [{ id: latest.id, name: latest.name, runs: items.length, steps }]
}
const startedAt = ({ run }: MonitoredRun) => run.checkpoints[0]?.at ?? 0

/** Je Workflow über alle Fassungen; Einzeltests eines Schritts zählen nicht. */
export function runMetrics(items: MonitoredRun[]): WorkflowMetrics[] {
  const groups = new Map<string, MonitoredRun[]>()
  for (const item of items) {
    if (item.run.testNodeId) continue
    const { id } = item.run.definition
    groups.set(id, [...(groups.get(id) ?? []), item])
  }
  return [...groups.values()].flatMap(workflowMetrics)
}

/** Ohne Prompts, Werte, Namen, Kennungen und Pfade: nur Nummern, Schrittarten und Zahlen. */
export function metricsExport(metrics: WorkflowMetrics[]) {
  const workflows = metrics.map(({ runs, steps }, index) => ({
    workflow: index + 1,
    runs,
    steps: steps.map(({ node, runs: count, figures }, position) => ({
      step: position + 1,
      kind: node.kind,
      runs: count,
      ...(figures && {
        medianWorkMs: figures.work,
        medianWaitMs: figures.wait,
        repeatedShare: figures.repeated,
        medianCost: figures.cost
      })
    }))
  }))
  return JSON.stringify({ workflows }, null, 2)
}
