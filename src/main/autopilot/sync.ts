import type { AbsolutePath } from '../../shared/brands'
import type { RemoteClaim } from '../../shared/autopilot/queue'
import type { AutopilotConfig } from '../../shared/autopilot/config'
import type { SyncState } from '../ports/git-autopilot'
/** Je Ordner eine Frist. Geholt wird in der seriellen Lesung des Wächters. */
export function syncSchedule(later: (ms: number, run: () => void) => () => void, read: () => void) {
  let cancel: (() => void) | undefined
  let closed = false
  let claims: RemoteClaim[] = []
  let pending = false
  let problem: SyncState['problem']
  function request() {
    pending = true
    read()
  }
  function schedule(config: AutopilotConfig) {
    cancel?.()
    if (!config.on) {
      pending = false
      problem = undefined
    }
    cancel = config.on && config.fetchMinutes ? later(config.fetchMinutes * 60000, request) : undefined
  }
  return {
    pick(candidates: string[], synced: boolean) {
      if (!candidates.length) return []
      if (!synced) {
        request()
        return []
      }
      if (problem === 'offline') return []
      if (candidates.length > 1) request()
      return candidates.slice(0, 1)
    },
    claims: () => claims,
    schedule,
    request,
    close: () => {
      closed = true
      cancel?.()
    },
    problem: () => problem,
    async beforeRead(sync: () => Promise<SyncState>, config: () => AutopilotConfig) {
      if (!pending || !config().on) return false
      pending = false
      const result = await sync()
      if (closed) return false
      if (result.problem !== 'offline') claims = result.claims ?? []
      problem = result.problem
      schedule(config())
      return true
    }
  }
}

type Issues = ReadonlyMap<string, 'dirty' | 'diverged'>
export interface SyncHooks {
  synced?(root: AbsolutePath, event: 'fetched' | 'advanced' | 'offline'): void
  afterFetch?(root: AbsolutePath, remote: string, active: () => boolean): Promise<Issues>
  sync?(root: AbsolutePath, active: () => boolean): Promise<SyncState>
}

export function syncReader(hooks: SyncHooks, root: AbsolutePath, active: () => boolean) {
  let issues: Issues | undefined
  function report(result: SyncState) {
    if (result.problem === 'offline') hooks.synced?.(root, 'offline')
    if (result.remote) hooks.synced?.(root, 'fetched')
    if (result.advanced) hooks.synced?.(root, 'advanced')
  }
  return {
    issues: () => issues,
    async run() {
      const result = (await hooks.sync?.(root, active)) ?? {}
      report(result)
      if (result.problem !== 'offline')
        issues = result.remote && active() ? await hooks.afterFetch?.(root, result.remote, active) : undefined
      return result
    }
  }
}

export const afterTimeout = (ms: number, run: () => void): (() => void) => {
  const timer = setTimeout(run, ms)
  return () => clearTimeout(timer)
}
