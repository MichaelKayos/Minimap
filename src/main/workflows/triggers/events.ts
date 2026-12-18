import type { WorkflowRun } from '../../../shared/workflows/journal'
import { detects, scheduleDue, type Trigger } from '../../../shared/workflows/triggers'
import type { Activation } from './storage'
import type { TriggerSources } from './sources'

function finished(all: WorkflowRun[], workflowId: string) {
  return all.filter(
    (run) => !run.testNodeId && run.definition.id === workflowId && run.checkpoints.at(-1)?.state.status === 'completed'
  )
}

export async function baseline(trigger: Trigger, source: TriggerSources, all: WorkflowRun[]) {
  const stamp = trigger.kind === 'git' || 'path' in trigger ? await source.read(trigger) : ''
  if (stamp === undefined) return undefined
  const completed = trigger.kind === 'completion' ? finished(all, trigger.workflowId).map((r) => r.runId) : []
  const next = trigger.kind === 'schedule' ? source.now() + trigger.minutes * 60000 : 0
  return { stamp, completed, next }
}

type Occurrence = { key: string; lineage: string[] }
type Update = { patch: Partial<Activation>; events: Occurrence[] }

// Auch Aufrufaktivitäten und Abzweigungen führen die Herkunft fort.
function ancestry(run: WorkflowRun, all: WorkflowRun[], target: string) {
  const lineage = new Set<string>()
  let current: WorkflowRun | undefined = run
  const visited = new Set<string>()
  while (current) {
    if (visited.has(current.runId) || visited.size >= 32) return undefined
    visited.add(current.runId)
    lineage.add(current.definition.id)
    for (const id of current.occurrence?.lineage ?? []) lineage.add(id)
    if (!current.source) break
    const parent: string = current.source.runId
    current = all.find((r) => r.runId === parent)
    if (!current) return undefined
  }
  return lineage.has(target) || lineage.size > 32 ? undefined : [...lineage]
}
function completions(row: Activation, workflowId: string, all: WorkflowRun[]): Update | undefined {
  const fresh = finished(all, workflowId).filter((run) => !row.completed.includes(run.runId))
  if (!fresh.length) return undefined
  const events = fresh.flatMap((run) => {
    const lineage = ancestry(run, all, row.id)
    if (!lineage) return []
    return [{ key: run.runId, lineage }]
  })
  return { patch: { completed: [...row.completed, ...fresh.map((r) => r.runId)] }, events }
}

export async function collectEvents(
  row: Activation,
  source: TriggerSources,
  all: WorkflowRun[],
  decision?: 'latest' | 'bounded' | 'skip'
): Promise<Update | undefined> {
  const { trigger } = row
  if (trigger.kind === 'manual') return undefined
  if (trigger.kind === 'completion') return completions(row, trigger.workflowId, all)
  if (trigger.kind === 'schedule') {
    // Die Zustimmung gilt nur für die gerade gezeigten Termine.
    const until = decision ? row.next + row.missed * trigger.minutes * 60000 - 1 : source.now()
    const due = scheduleDue({ ...trigger, missed: decision ?? trigger.missed }, row.next, until)
    if (!due.missed && due.next === row.next) return undefined
    return {
      patch: { next: due.next, missed: due.missed, status: due.missed ? 'waiting' : 'active' },
      events: due.times.map((time) => ({ key: String(time), lineage: [] }))
    }
  }
  const stamp = await source.read(trigger)
  if (stamp === undefined) return { patch: { status: 'paused' }, events: [] }
  if (row.stamp === stamp) return undefined
  const events = detects(trigger.kind, row.stamp, stamp) ? [{ key: stamp, lineage: [] }] : []
  return { patch: { stamp }, events }
}
