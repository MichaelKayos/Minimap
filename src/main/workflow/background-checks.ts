import type { AbsolutePath } from '../../shared/brands'
import type { Ticket, WorkflowConfig } from '../../shared/workflow/model'
import type { Assignment } from '../../shared/workflow/assignment'
import { columnOf, isReviewColumn, isOpenWork } from '../../shared/workflow/board'
import { planLine } from '../../shared/workflow/check-plan'
import { planIndexes, repeatInput, type BackgroundStatus, type RepeatInput } from '../../shared/workflow/repeat-check'
import type { WindowConnection } from '../ports/connection'
import type { RunReason } from '../../shared/contract/workflow-runs'

interface Parts {
  original(root: AbsolutePath, path: string): Pick<Assignment, 'criteria' | 'plans'> | null | undefined
  head(root: AbsolutePath, item: Ticket): Promise<string | undefined>
  start(
    root: AbsolutePath,
    page: WindowConnection,
    input: RepeatInput
  ): Promise<{ runId: string } | { reason: RunReason }>
  changed(root: AbsolutePath): void
}
function agreed(original: ReturnType<Parts['original']>, item: Ticket, index: number) {
  const before = original?.plans?.[index]
  const point = item.criteria[index]
  return before && point?.plan && original?.criteria[index] === point.label && planLine(before) === planLine(point.plan)
}

function markFailure(group: BackgroundStatus[], reason: string) {
  const state = reason === 'denied' || reason === 'changed' ? reason : 'unavailable'
  for (const row of group) row.state = state
}

/** Die Vormerkung endet mit der Übergabe ans Laufjournal. Ohne passenden
 * ursprünglichen Auftrag bleibt eine Prüfung manuell erreichbar. */
export function createBackgroundChecks(parts: Parts) {
  const waiting = new WeakMap<BackgroundStatus, { item: Ticket; group: BackgroundStatus[] }>()
  const updates = new Map<AbsolutePath, number>()
  const previous = new Map<AbsolutePath, Set<string>>()
  const statuses = new Map<AbsolutePath, BackgroundStatus[]>()
  const status = (root: AbsolutePath) => statuses.get(root) ?? []
  function busy(root: AbsolutePath, path: string) {
    return status(root).some((row) => row.path === path && row.state === 'pending')
  }
  async function launch(root: AbsolutePath, page: WindowConnection, item: Ticket, group: BackgroundStatus[]) {
    const first = group[0]!
    const live = () => status(root).includes(first)
    try {
      const before = updates.get(root)
      let head = await parts.head(root, item)
      // Der Commit kann bereits während der ersten Git-Abfrage gemeldet worden sein.
      if (!head && live() && updates.get(root) !== before) head = await parts.head(root, item)
      const input = repeatInput(item, first.index, head)
      if (!live()) return
      if (!input) {
        waiting.set(first, { item, group })
        markFailure(group, 'changed')
        return
      }
      const result = await parts.start(root, page, input)
      if (!live()) return
      if ('runId' in result)
        statuses.set(
          root,
          status(root).filter((row) => !group.includes(row))
        )
      else markFailure(group, result.reason)
    } catch {
      markFailure(group, 'unavailable')
    } finally {
      parts.changed(root)
    }
  }

  function prepare(root: AbsolutePath, page: WindowConnection, item: Ticket) {
    const original = parts.original(root, item.path)
    const tasks = []
    for (const [index, criterion] of item.criteria.entries()) {
      if (criterion.plan?.reference.kind !== 'workflow') continue
      const indexes = planIndexes(item, index)
      if (indexes[0] !== index || !indexes.every((i) => agreed(original, item, i))) continue
      const group = indexes.map((i): BackgroundStatus => ({
        path: item.path,
        hash: item.hash,
        index: i,
        state: 'pending'
      }))
      status(root).push(...group)
      tasks.push(launch(root, page, item, group))
    }
    return tasks
  }

  /** Nur die beim Spaltenwechsel vorgemerkten Prüfungen erneut aufgreifen.
   * Eine Ablehnung oder einen abgebrochenen Lauf nie automatisch wiederholen. */
  async function retry(root: AbsolutePath, page: WindowConnection) {
    updates.set(root, (updates.get(root) ?? 0) + 1)
    const tasks = []
    for (const row of status(root)) {
      const job = waiting.get(row)
      if (!job) continue
      waiting.delete(row)
      for (const entry of job.group) entry.state = 'pending'
      tasks.push(launch(root, page, job.item, job.group))
    }
    if (tasks.length) parts.changed(root)
    await Promise.all(tasks)
  }
  async function observe(root: AbsolutePath, page: WindowConnection, tickets: Ticket[], config: WorkflowConfig) {
    const before = previous.get(root)
    const active = tickets.filter((t) => isOpenWork(t) && isReviewColumn(columnOf(t, config), config))
    previous.set(root, new Set(active.map((t) => t.path)))
    if (!before) return
    const old = status(root)
    const kept = old.filter((row) => active.some((t) => t.path === row.path && t.hash === row.hash))
    statuses.set(root, kept)
    const retrying = retry(root, page)
    const tasks = active.flatMap((item) => (before.has(item.path) ? [] : prepare(root, page, item)))
    if (tasks.length || kept.length !== old.length) parts.changed(root)
    await Promise.all([...tasks, retrying])
  }
  return { observe, busy, status, retry }
}
