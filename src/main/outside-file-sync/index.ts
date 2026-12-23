import { randomUUID } from 'node:crypto'
import type { AbsolutePath } from '../../shared/brands'
import type {
  ImportDecision,
  ImportItem,
  ImportOptions,
  ImportReason,
  ImportResult,
  ImportRun,
  ImportState
} from '../../shared/outside-import'
import type { ConnectionScope } from '../page/connection-scope'
import type { ImportStore } from '../ports/import-store'
import type { OutsideFiles } from '../ports/outside-files'

export interface ImportParts {
  files: OutsideFiles
  store: ImportStore
  git: (env: string, items: ImportItem[], signal: AbortSignal) => Promise<void>
}

interface Scan {
  id: string
  options: ImportOptions
  items: ImportItem[]
  abort: AbortController
  ready: number
  done: boolean
  partial: boolean
  reason?: ImportReason
}

const expired = { reason: 'expired' } as const
const denied = { reason: 'denied' } as const

function priorEntries(state: ImportState, options: ImportOptions, id?: string) {
  const run = state.runs.find((r) => r.id === id)
  const previous =
    run && run.options.target === options.target && run.options.contents === options.contents ? run.items : []
  return { previous, copied: state.runs.flatMap((r) => r.items.filter((item) => item.status === 'copied')) }
}

async function inventory(parts: ImportParts, env: AbsolutePath, sources: string[], scan: Scan, repeat?: string) {
  const loaded = await parts.store.state(env)
  if ('reason' in loaded) {
    scan.reason = loaded.reason
    return
  }
  const history = priorEntries(loaded.value, scan.options, repeat)
  const signal = scan.abort.signal
  let queue = Promise.resolve()
  const result = await parts.files.scan(
    env,
    sources,
    scan.options,
    signal,
    (items) => {
      if (signal.aborted) return
      scan.items.push(...items)
      queue = queue.then(async () => {
        if (signal.aborted) return
        await parts.git(env, items, signal)
        scan.ready += items.length
      })
    },
    history
  )
  await queue
  if ('reason' in result) scan.reason = result.reason
  else scan.partial = !result.value
  scan.done = true
}

function writers(store: ImportStore) {
  const active = new Map<AbsolutePath, { id: string; abort: AbortController }>()
  const failures = new Map<AbsolutePath, ImportReason>()
  async function launch(env: AbsolutePath, id: string, run?: ImportRun) {
    if (active.size > 0) return { reason: 'busy' } as const
    const abort = new AbortController()
    active.set(env, { id, abort })
    try {
      return await (run ? store.execute(env, run, abort.signal) : store.resume(env, id, abort.signal))
    } finally {
      active.delete(env)
    }
  }
  function begin(env: AbsolutePath, id: string, run?: ImportRun): ImportResult<boolean> {
    if (active.size > 0) return { reason: 'busy' } as const
    void launch(env, id, run)
      .then((result) => {
        // Unterbrechungen stehen im Verlauf. Nur ein fehlender Eintrag braucht einen separaten Hinweis.
        if ('reason' in result && ['storage', 'invalid', 'missing', 'busy'].includes(result.reason))
          failures.set(env, result.reason)
      })
      .catch(() => failures.set(env, 'io'))
    return { value: true }
  }
  return {
    async state(env: AbsolutePath) {
      const reason = failures.get(env)
      if (reason) {
        failures.delete(env)
        return { reason }
      }
      return store.state(env)
    },
    enqueue(env: AbsolutePath, run: ImportRun) {
      const started = begin(env, run.id, run)
      return 'reason' in started ? started : { value: run.id }
    },
    resume: (env: AbsolutePath, id: string) => begin(env, id),
    async undo(env: AbsolutePath, id: string) {
      if (active.size > 0) return { reason: 'busy' } as const
      active.set(env, { id, abort: new AbortController() })
      try {
        return await store.undo(env, id)
      } finally {
        active.delete(env)
      }
    },
    cancel(env: AbsolutePath, id: string) {
      const current = active.get(env)
      if (current?.id !== id) return expired
      current.abort.abort()
      return { value: true }
    },
    dispose() {
      for (const { abort } of active.values()) abort.abort()
      store.dispose()
    }
  }
}

function canPlan(scan: Scan, decisions: ImportDecision[]) {
  return scan.done && !scan.reason && decisions.length > 0
}

function createSession(
  parts: ImportParts,
  jobs: ReturnType<typeof writers>,
  scope: ConnectionScope,
  env: AbsolutePath
) {
  let selection: { token: string; sources: string[]; repeat?: string | undefined } | undefined
  let preview: Scan | undefined
  function dispose() {
    preview?.abort.abort()
    preview = undefined
    selection = undefined
  }
  async function start({ id, decisions }: { id: string; decisions: ImportDecision[] }): Promise<ImportResult<string>> {
    const scan = preview
    if (!scan || scan.id !== id || !selection) return expired
    if (!canPlan(scan, decisions)) return { reason: 'invalid' }
    const plan = await parts.files.plan(env, scan.items, decisions)
    if ('reason' in plan) return plan
    if (preview !== scan || !scope.alive) return expired
    const result = jobs.enqueue(env, {
      id: randomUUID(),
      started: Date.now(),
      sources: selection.sources,
      items: plan.value,
      options: scan.options,
      status: 'running'
    })
    if ('value' in result) preview = undefined
    return result
  }
  return {
    env,
    dispose,
    start,
    grant(sources: string[], repeat?: string) {
      dispose()
      selection = { token: randomUUID(), sources, repeat }
      return { token: selection.token, sources }
    },
    scan({ token, options }: { token: string; options: ImportOptions }): ImportResult<string> {
      if (!scope.alive || !selection || selection.token !== token) return denied
      preview?.abort.abort()
      const scan: Scan = {
        id: randomUUID(),
        options,
        items: [],
        ready: 0,
        done: false,
        partial: false,
        abort: new AbortController()
      }
      preview = scan
      void inventory(parts, env, selection.sources, scan, selection.repeat).catch(() => {
        scan.reason = 'io'
      })
      return { value: scan.id }
    },
    page({ id, offset }: { id: string; offset: number }) {
      if (!preview || preview.id !== id) return expired
      if (preview.reason) return { reason: preview.reason }
      const end = Math.min(offset + 256, preview.ready)
      return {
        value: {
          items: preview.items.slice(offset, end),
          done: preview.done && end === preview.ready,
          partial: preview.partial
        }
      }
    },
    discard(id: string) {
      if (preview?.id !== id) return expired
      preview.abort.abort()
      preview = undefined
      return { value: true }
    }
  }
}

export function createImports(parts: ImportParts) {
  const jobs = writers(parts.store)
  const pages = new WeakMap<ConnectionScope, ReturnType<typeof createSession>>()
  return {
    ...jobs,
    session(scope: ConnectionScope, env: AbsolutePath) {
      const current = pages.get(scope)
      if (current?.env === env) return current
      current?.dispose()
      const next = scope.own(createSession(parts, jobs, scope, env))
      pages.set(scope, next)
      return next
    },
    progress: parts.store.progress.bind(parts.store),
    saveProfile: parts.store.saveProfile.bind(parts.store),
    removeProfile: parts.store.removeProfile.bind(parts.store),
    setBudget: parts.store.setBudget.bind(parts.store)
  }
}
export type Imports = ReturnType<typeof createImports>
