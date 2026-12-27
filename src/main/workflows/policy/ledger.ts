import type * as v from 'valibot'
import type { policies } from '../../ports/workflow-profile'
import type { AbsolutePath } from '../../../shared/brands'
import { stillValid } from '../../../shared/workflows/confirmation'
import { type WorkflowUsage, type TaskEffect } from '../../../shared/workflows/effects'
import type { WorkflowProfile } from '../../ports/workflow-profile'

type Ledger = v.InferOutput<typeof policies>['projects'][number]
type Entry = Ledger['entries'][number]
type LedgerReason = 'unavailable' | 'budget' | 'duplicate' | 'denied' | 'changed'

function decode(value: { projects: Ledger[] } | undefined, environment: AbsolutePath) {
  const projects = value?.projects ?? []
  if (new Set(projects.map((p) => p.environment)).size !== projects.length) return undefined
  let project = projects.find((p) => p.environment === environment)
  if (!project) {
    project = { environment, grants: [], entries: [], secrets: [] }
    projects.push(project)
  }
  return { projects, project }
}

function fits(entries: Entry[], next: Entry, budget: WorkflowUsage | undefined) {
  if (!budget) return true
  for (const metric of ['cost', 'tokens'] as const) {
    const limit = budget[metric]
    if (limit === undefined) continue
    let total = next.estimate?.[metric] ?? Infinity
    for (const used of entries) total += used.measured?.[metric] ?? used.estimate?.[metric] ?? Infinity
    if (total > limit) return false
  }
  return true
}

function same(a: Entry, b: Entry) {
  return a.runId === b.runId && a.invocationId === b.invocationId && a.revision === b.revision
}

export function conflict(ledger: Ledger, entry: Entry, effect: TaskEffect): LedgerReason | undefined {
  const prior = ledger.entries.filter((item) => item.runId === entry.runId)
  if (prior.some((item) => same(item, entry))) return 'duplicate'
  if (!fits(prior, entry, effect.runBudget)) return 'budget'
  if (
    !fits(
      prior.filter((item) => item.nodeId === entry.nodeId),
      entry,
      effect.budget
    )
  )
    return 'budget'
  return undefined
}

export function createLedger(data: WorkflowProfile, environment: AbsolutePath) {
  function read() {
    const result = data.policy.read()
    if ('reason' in result) return undefined
    return decode(result.value, environment)?.project
  }
  function update(change: (project: Ledger) => LedgerReason | undefined): { ok: true } | { reason: LedgerReason } {
    let status: { ok: true } | { reason: LedgerReason } = { reason: 'unavailable' }
    try {
      const saved = data.policy.change((current) => {
        const store = decode(current, environment)
        if (!store) return undefined
        const reason = change(store.project)
        if (reason) {
          status = { reason }
          return undefined
        }
        status = { ok: true }
        return { projects: store.projects }
      })
      return saved === 'saved' || saved === 'unchanged' ? status : { reason: 'unavailable' }
    } catch {
      return { reason: 'unavailable' }
    }
  }
  function grant(file: string, keys: string[], testRun?: string) {
    return update((project) => {
      project.grants = project.grants.filter((g) => g.file !== file || (!!keys.length && g.testRun !== testRun))
      if (keys.length) project.grants.push({ file, keys, ...(testRun && { testRun }) })
      return undefined
    })
  }
  function usage(runId: string) {
    const ledger = read()
    return ledger
      ? { entries: ledger.entries.filter((item) => item.runId === runId) }
      : ({ reason: 'unavailable' } as const)
  }
  function claim(
    entry: Entry,
    effect: TaskEffect,
    file: string,
    keys: string[],
    secrets: Map<string, string>,
    testRun?: string
  ) {
    return update((ledger) => {
      if (!permitted(ledger, file, keys, testRun)) return 'denied'
      for (const [name, text] of secrets) if (ciphertext(ledger, name) !== text) return 'changed'
      const reason = conflict(ledger, entry, effect)
      if (!reason) ledger.entries.push(entry)
      return reason
    })
  }
  function measure(entry: Entry, usage: WorkflowUsage) {
    return update((ledger) => {
      const recorded = ledger.entries.find((item) => same(item, entry))
      if (!recorded) return 'unavailable'
      recorded.measured = usage
      return undefined
    })
  }
  return { read, update, grant, usage, claim, measure }
}

export function permitted(ledger: Ledger, file: string, keys: string[], testRun?: string) {
  const granted = ledger.grants.find((item) => item.file === file && item.testRun === testRun)
  if (!granted) return false
  const { expiresAt } = granted
  return (
    'ok' in
    stillValid(
      { target: granted.file, rights: granted.keys, expiresAt },
      { target: file, rights: keys, now: Date.now() }
    )
  )
}
export function ciphertext(ledger: Ledger, name: string) {
  return ledger.secrets.find((secret) => secret.name === name)?.ciphertext
}
