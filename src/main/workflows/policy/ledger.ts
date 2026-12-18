import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { usageSchema, type WorkflowUsage, type TaskEffect } from '../../../shared/workflows/effects'
import { APP_FILES, type AppData } from '../../ports/app-data'

const text = v.pipe(v.string(), v.nonEmpty())
const grant = v.strictObject({
  file: text,
  keys: v.array(text),
  testRun: v.optional(text),
  expiresAt: v.optional(v.pipe(v.number(), v.safeInteger()))
})
const entry = v.strictObject({
  runId: text,
  nodeId: text,
  revision: v.pipe(v.number(), v.safeInteger()),
  invocationId: v.pipe(v.number(), v.safeInteger()),
  estimate: v.optional(usageSchema),
  measured: v.optional(usageSchema)
})
const secret = v.strictObject({ name: text, ciphertext: text })
const ledger = v.strictObject({
  environment: text,
  grants: v.array(grant),
  secrets: v.array(secret),
  entries: v.array(entry)
})
const storage = v.strictObject({ projects: v.array(ledger) })
type Ledger = v.InferOutput<typeof ledger>
type Entry = v.InferOutput<typeof entry>
type LedgerReason = 'unavailable' | 'budget' | 'duplicate' | 'denied' | 'changed'
const file = APP_FILES.workflowPolicy

function decode(value: unknown, environment: AbsolutePath) {
  const parsed = v.safeParse(storage, value === undefined ? { projects: [] } : value)
  if (!parsed.success) return undefined
  const { projects } = parsed.output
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

export function createLedger(data: AppData, environment: AbsolutePath) {
  function read() {
    const result = data.readChecked(file)
    if (!result.ok) return undefined
    return decode(result.value, environment)?.project
  }
  function update(change: (project: Ledger) => LedgerReason | undefined): { ok: true } | { reason: LedgerReason } {
    let status: { ok: true } | { reason: LedgerReason } = { reason: 'unavailable' }
    try {
      if (!data.readChecked(file).ok) return status
      data.update(file, (current) => {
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
      return status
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
  if (granted?.expiresAt !== undefined && granted.expiresAt <= Date.now()) return false
  return !!granted && keys.length > 0 && keys.every((key) => granted.keys.includes(key))
}
export function ciphertext(ledger: Ledger, name: string) {
  return ledger.secrets.find((secret) => secret.name === name)?.ciphertext
}
