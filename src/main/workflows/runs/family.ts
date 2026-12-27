import { intercepted, type WorkflowRun } from '../../../shared/workflows/journal'
import { advanceWorkflow } from '../../../shared/workflows/engine'

type End = 'stop' | 'cancel'
const ENDED = ['completed', 'stopped', 'cancelled']

/** Vor der expliziten Kennzeichnung bedeutete nur der erste Eintrag „start“
 * mit einer Quelle einen Aufruf. Kopien bleiben eigenständige Läufe. */
export function caller(run: WorkflowRun) {
  const source = run.source
  if (!source) return undefined
  const called = source.kind ? source.kind === 'call' : run.checkpoints[0]?.kind === 'start'
  return called ? source.runId : undefined
}

/** Der erste Aufrufer des Laufs, sonst er selbst: Die Familie heißt nach ihm, etwa im Halt und in der Fastlane. */
export function rootOf(runId: string, all: readonly WorkflowRun[]): string {
  const seen = new Set<string>()
  let current = runId
  for (;;) {
    const run = all.find((item) => item.runId === current)
    const parent = run && caller(run)
    if (!parent || seen.has(parent)) return current
    seen.add(current)
    current = parent
  }
}

/** Der Lauf, der den Auftrag `invocationId` von `parent` ausführt. Ältere Läufe ohne diese Angabe zählen nicht. */
function called(parent: string, invocationId: number, all: WorkflowRun[]) {
  return all.find((run) => caller(run) === parent && run.source?.invocationId === invocationId)
}

/** Die laufenden Aufträge, deren aufgerufener Lauf noch weitergehen kann: Sie warten auch nach einem Neustart. */
export function openCalls(run: WorkflowRun, all: WorkflowRun[]) {
  const pending = run.checkpoints.at(-1)?.state.pending ?? []
  const open = pending.filter((p) => {
    const child = p.status === 'running' ? called(run.runId, p.invocationId, all) : undefined
    const status = child?.checkpoints.at(-1)?.state.status
    return !!child && !!status && intercepted(child) !== 'rejected' && !ENDED.includes(status)
  })
  return new Set(open.map((p) => p.invocationId))
}

function endOf(run: WorkflowRun): End | undefined {
  const status = run.checkpoints.at(-1)?.state.status
  if (status === 'stopped') return 'stop'
  if (status === 'cancelled') return 'cancel'
  return undefined
}

export function inheritedEnd(run: WorkflowRun, all: WorkflowRun[]): End | undefined {
  const visited = new Set([run.runId])
  let parent = caller(run)
  while (parent) {
    if (visited.has(parent)) return 'cancel'
    visited.add(parent)
    const current = all.find((item) => item.runId === parent)
    if (!current) return 'cancel'
    const end = endOf(current)
    if (end) return end
    parent = caller(current)
  }
  return undefined
}

/** Nur die durch echte Aufrufe entstandenen Läufe, auch über abgeschlossene
 * Zwischenstufen hinweg. Die Menge besucht jede Kennung höchstens einmal. */
export function descendants(runId: string, all: WorkflowRun[]) {
  const children = new Map<string, WorkflowRun[]>()
  for (const run of all) {
    const parent = caller(run)
    if (!parent) continue
    const group = children.get(parent) ?? []
    group.push(run)
    children.set(parent, group)
  }
  const family = new Set([runId])
  for (const id of family) {
    for (const child of children.get(id) ?? []) family.add(child.runId)
  }
  return all.filter((run) => run.runId !== runId && family.has(run.runId))
}

/** Nur auf der privaten Kopie des Journals: der gesamte Baum wird
 * zusammen geschrieben, bevor ein Abbruchsignal den ersten Dienst erreicht. */
export function interruptChildren(root: WorkflowRun, all: WorkflowRun[]) {
  const point = root.checkpoints.at(-1)
  if (!point || (point.kind !== 'stop' && point.kind !== 'cancel')) return []
  const family = descendants(root.runId, all)
  for (const child of family) {
    if (!interrupt(child, point.kind, point.at)) return undefined
  }
  return family.map((run) => run.runId)
}

function interrupt(run: WorkflowRun, kind: End, at: number) {
  const last = run.checkpoints.at(-1)
  if (!last) return false
  if (endOf(run) || last.state.status === 'completed') return true
  const next = advanceWorkflow(run.definition, last.state, { kind, runId: run.runId, revision: last.state.revision })
  if ('reason' in next) return false
  run.checkpoints.push({ kind, sequence: last.sequence + 1, at, state: next.state, issued: [] })
  return true
}
