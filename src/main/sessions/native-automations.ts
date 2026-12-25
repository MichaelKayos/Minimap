import { randomUUID } from 'node:crypto'
import type { AbsolutePath } from '../../shared/brands'
import type {
  Automation,
  AutomationCommand,
  AutomationNotice,
  AutomationReport
} from '../../shared/sessions/native-automation'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeSessions } from './native-sessions'
import type { NativeConversation } from './native-conversation'
import type { AutomationStore, StoredAutomation } from '../ports/automation-store'
import { isProjectStop } from '../../shared/cli-calls/types'
import { authorized, heldBy, permitted, progress, runCheck, type ReadyTickets } from './automation-run'

type Parts = {
  sessions: NativeSessions
  store: AutomationStore
  active(root: AbsolutePath): boolean
  ready: ReadyTickets
  notify(root: AbsolutePath, notice: AutomationNotice): void
}
type Result = NativeReply<Automation[]>
const busy = { reason: 'busy' } as const
const denied = { reason: 'permission-required' } as const
const invalid = { reason: 'invalid-input' } as const
function bound(row: StoredAutomation, parent: NativeConversation) {
  const { snapshot, entry } = parent
  return (
    entry.environment === row.root &&
    entry.cwd === row.cwd &&
    entry.folder === row.folder &&
    snapshot.sessionId === row.job.sessionId &&
    snapshot.providerId === row.providerId &&
    snapshot.accountId === row.accountId
  )
}
function schedule(
  source: NativeConversation,
  input: Extract<AutomationCommand, { action: 'save' }>
): StoredAutomation | undefined {
  const { entry, snapshot } = source
  if (!entry.folder || input.sessionId !== snapshot.sessionId) return
  const { sessionId, id, revision, config } = input
  const job = {
    sessionId,
    id,
    config,
    revision: revision + 1,
    enabled: true,
    next: Date.now() + config.minutes * 60000
  }
  return {
    confirmed: true,
    root: entry.environment,
    cwd: entry.cwd,
    folder: entry.folder,
    providerId: snapshot.providerId,
    accountId: snapshot.accountId,
    job
  }
}
function active(job: Automation) {
  return job.last?.state === 'running' || job.last?.state === 'waiting'
}
/** Was die Prüfung ausschaltet. Ein Konto, das im Projekt nicht gilt, lässt sie nur warten (D26). */
function stops({ state, reason }: AutomationReport) {
  if (isProjectStop(reason)) return false
  return state === 'waiting' || state === 'failed' || state === 'uncertain'
}
function changed(row: StoredAutomation, patch: Partial<Automation>) {
  return { ...row, job: { ...row.job, ...patch, revision: row.job.revision + 1 } }
}

export function createNativeAutomations(parts: Parts) {
  const { sessions } = parts
  const { store } = parts
  const running = new Set<string>()
  let disposed = false
  let scanning = false
  function current(row: StoredAutomation) {
    const found = sessions.find(row.root, row.job.sessionId)
    if ('value' in found && bound(row, found.value)) return found.value
  }
  const held = (row: StoredAutomation) => heldBy(sessions, row)
  function allows(row: StoredAutomation) {
    const parent = current(row)
    if (disposed || !parts.active(row.root) || !parent || !permitted(sessions, row)) return false
    return row.job.config.kind !== 'ci' || sessions.gitAllowed(parent, false)
  }
  async function claimed<T>(row: StoredAutomation, act: () => Promise<NativeReply<T>>): Promise<NativeReply<T>> {
    if (!allows(row)) return { reason: held(row) ?? denied.reason }
    const lease = await sessions.claimFolder(row.root, row.folder, false)
    if ('reason' in lease) return lease
    try {
      if (lease.value.path !== row.cwd) return { reason: 'missing-folder' }
      return await act()
    } finally {
      lease.value.dispose()
    }
  }
  function list(source: NativeConversation): Result {
    const all = store.read()
    if ('reason' in all) return all
    const own = all.value.filter((row) => bound(row, source))
    return {
      value: own.map((row) => {
        const hold = held(row)
        return hold ? { ...row.job, hold } : row.job
      })
    }
  }
  function publish(row: StoredAutomation, result: AutomationReport, previous?: AutomationReport) {
    const { job } = row
    const next = changed(row, { last: result, enabled: job.enabled && !stops(result) })
    const saved = store.write(next, job.revision)
    if ('reason' in saved) return saved
    if (shouldNotify(previous, result))
      parts.notify(row.root, {
        sessionId: job.sessionId,
        kind: job.config.kind,
        state: result.state,
        ...(result.child ? { child: result.child } : {})
      })
    return saved
  }
  function reconcile(row: StoredAutomation) {
    const last = row.job.last
    if (!last || running.has(row.job.id)) return
    const run = last.child ? last : recover(row, last)
    const next = progress(sessions, row, run)
    if (next.state !== last.state || next.child !== last.child) publish(row, next, last)
  }
  function recover(row: StoredAutomation, last: AutomationReport) {
    const all = sessions.relations(row.root)
    if ('reason' in all) return last
    const child = all.value.find(
      (item) =>
        item.parentLink?.kind === 'automation' &&
        item.parentLink.sessionId === row.job.sessionId &&
        item.parentLink.id === last.id
    )
    return child ? { ...last, child: child.conversation.snapshot.sessionId } : last
  }
  async function run(row: StoredAutomation) {
    const { job } = row
    if (!job.enabled || active(job) || running.has(job.id)) return busy
    // Bleibt fällig und läuft einmal nach, sobald das Konto wieder gilt.
    const hold = held(row)
    if (hold) return { reason: hold }
    const now = Date.now()
    const last: AutomationReport = { id: randomUUID(), at: now, state: 'running', items: [], partial: false }
    // Vor jedem externen Aufruf die Fälligkeit dauerhaft verbrauchen. Ein
    // unbestätigter Start wird nach einem Neustart niemals erneut abgesendet.
    const reserved = changed(row, { last, next: now + job.config.minutes * 60000 })
    const saved = store.write(reserved, job.revision)
    if ('reason' in saved) return saved
    running.add(job.id)
    try {
      const result = await execute(reserved, last).catch(() => ({ reason: 'failed' }) as const)
      if (disposed) return denied
      const off = 'reason' in result ? held(reserved) : undefined
      // Unterwegs ausgeschaltet, bevor ein Chat entstand: Die Prüfung bleibt fällig, als hätte sie nicht begonnen.
      if (off) {
        const waiting = store.write(changed(reserved, { last: job.last, next: job.next }), reserved.job.revision)
        return 'reason' in waiting ? waiting : { reason: off }
      }
      const outcome = 'value' in result ? result.value : { ...last, state: 'failed' as const, reason: result.reason }
      // Der Chat entstand noch, bekam aber keinen Auftrag mehr: Auch dann bleibt die Prüfung fällig.
      const due = isProjectStop(outcome.reason) ? { ...reserved, job: { ...reserved.job, next: job.next } } : reserved
      return publish(due, outcome, job.last)
    } finally {
      running.delete(job.id)
    }
  }
  async function execute(row: StoredAutomation, last: AutomationReport): Promise<NativeReply<AutomationReport>> {
    const parent = current(row)
    if (!parent) return { reason: 'missing' }
    return claimed(row, () => runCheck(sessions, parts.ready, parent, row, last, () => allows(row)))
  }
  async function process(row: StoredAutomation) {
    if (!parts.active(row.root)) return
    const source = sessions.find(row.root, row.job.sessionId)
    if ('reason' in source) {
      if (source.reason === 'missing') store.write(row, row.job.revision, true)
      return
    }
    if (active(row.job)) return reconcile(row)
    if (source.value.running()) return
    if (row.job.enabled && row.job.next <= Date.now()) await run(row)
  }
  async function tick() {
    if (scanning || disposed) return
    scanning = true
    try {
      const all = store.read()
      if ('reason' in all) return
      for (const row of all.value) {
        if (disposed) return
        await process(row)
      }
    } finally {
      scanning = false
    }
  }
  async function save(
    source: NativeConversation,
    input: Extract<AutomationCommand, { action: 'save' }>,
    live: () => boolean
  ) {
    const row = schedule(source, input)
    if (!row || !live()) return invalid
    const permit = () => live() && allows(row)
    const result = await claimed(row, () => authorized(sessions, source, row, permit))
    if ('reason' in result) return result
    if (!permit()) return { reason: held(row) ?? denied.reason }
    return store.write(row, input.revision)
  }
  async function command(source: NativeConversation, input: AutomationCommand, live: () => boolean): Promise<Result> {
    const all = store.read()
    if ('reason' in all) return all
    const row = all.value.find((item) => item.job.id === input.id)
    if (row && !bound(row, source)) return denied
    if ((row?.job.revision ?? 0) !== input.revision || running.has(input.id)) return busy
    if (disposed || !live() || source.snapshot.sessionId !== input.sessionId) return denied
    if (row && active(row.job) && input.action !== 'pause') return busy
    try {
      const saved = await apply(source, row, input, live)
      return 'reason' in saved ? saved : list(source)
    } catch {
      return { reason: 'failed' }
    }
  }
  async function apply(
    source: NativeConversation,
    row: StoredAutomation | undefined,
    input: AutomationCommand,
    live: () => boolean
  ) {
    if (input.action === 'save') return save(source, input, live)
    if (!row) return invalid
    if (input.action === 'run') return run(row)
    return store.write(changed(row, { enabled: false }), input.revision, input.action === 'remove')
  }
  const timer = setInterval(() => {
    void tick().catch(() => undefined)
  }, 30000)
  timer.unref?.()
  return {
    list,
    command,
    tick,
    dispose() {
      disposed = true
      clearInterval(timer)
    }
  }
}
function shouldNotify(previous: AutomationReport | undefined, next: AutomationReport) {
  if (next.state === 'running' || next.state === 'pending') return false
  if (next.child || previous?.state !== next.state) return true
  return JSON.stringify(previous.items) !== JSON.stringify(next.items)
}
export type NativeAutomations = ReturnType<typeof createNativeAutomations>
