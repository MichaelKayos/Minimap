import { nativeStarts } from './native-starts'
import { openRequests } from '../../shared/sessions/native-session'
import type { AbsolutePath } from '../../shared/brands'
import type { AutomationReport, AutomationConfig } from '../../shared/sessions/native-automation'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeConversation } from './native-conversation'
import type { NativeSessions } from './native-sessions'
import type { StoredAutomation } from '../ports/automation-store'
import { messages } from '../../shared/i18n/current'

type Target = Extract<AutomationConfig, { kind: 'agent' }>
type Ci = Extract<AutomationConfig, { kind: 'ci' }>
type Outcome = NativeReply<AutomationReport>
export type ReadyTickets = (cwd: AbsolutePath) => Promise<NativeReply<{ items: string[]; partial: boolean }>>
const denied = { reason: 'permission-required' } as const
const wrong = { reason: 'wrong-account' } as const

export function permitted(sessions: NativeSessions, row: StoredAutomation) {
  const {
    root,
    cwd,
    providerId,
    job: { config }
  } = row
  const use = { kind: 'native', profile: 'read-only', autonomous: true } as const
  if (!sessions.permits(root, { ...use, instanceId: providerId, preview: true, handoff: config.kind === 'agent' }, cwd))
    return false
  if (config.kind !== 'agent') return true
  return sessions.permits(root, { ...use, instanceId: config.providerId, model: config.model, handoff: true }, cwd)
}
/** Warum die Prüfung gerade wartet: Das Konto des Chats oder des Auftrags gilt im Projekt nicht (D26). */
export function heldBy(sessions: NativeSessions, { root, cwd, providerId, job }: StoredAutomation) {
  const own = sessions.accountStop(root, providerId, cwd)
  return own ?? (job.config.kind === 'agent' ? sessions.accountStop(root, job.config.providerId, cwd) : undefined)
}
async function ciStatus(parent: NativeConversation, config: Ci, allowed: () => boolean) {
  const status = await parent.gitStatus(config.base, allowed)
  if ('reason' in status) return status
  const { repository, branch, base } = status.value
  if (repository !== config.repository || branch !== config.branch || base !== config.base)
    return { reason: 'wrong-run' } as const
  return status
}

export async function authorized(
  sessions: NativeSessions,
  parent: NativeConversation,
  row: StoredAutomation,
  allowed: () => boolean
): Promise<NativeReply<true>> {
  if (!allowed()) return denied
  const config = row.job.config
  if (config.kind === 'tickets') return { value: true }
  if (config.kind === 'ci') {
    const status = await ciStatus(parent, config, allowed)
    return 'reason' in status ? status : { value: true }
  }
  const src = await sessions.providerFor(row.providerId)?.connection()
  if (src?.state !== 'ready' || src.accountId !== row.accountId) return wrong
  if (!allowed()) return denied
  const dst = config.providerId === row.providerId ? src : await sessions.providerFor(config.providerId)?.connection()
  if (dst?.state !== 'ready' || dst.accountId !== config.accountId) return wrong
  return allowed() ? { value: true } : denied
}

async function ci(
  parent: NativeConversation,
  config: Ci,
  run: AutomationReport,
  allowed: () => boolean
): Promise<Outcome> {
  const status = await ciStatus(parent, config, allowed)
  if ('reason' in status) return status
  const reply = await parent.gitAction(
    {
      action: 'feedback',
      sessionId: parent.snapshot.sessionId,
      base: config.base,
      version: status.value.version,
      confirmed: true
    },
    allowed
  )
  if ('reason' in reply) return reply
  if (reply.value.action !== 'feedback' || !allowed()) return denied
  const checks = reply.value.items.filter((item) => item.kind === 'check')
  const failed = checks.filter((check) => check.checkState === 'failed')
  const { number } = reply.value
  const items = failed
    .slice(0, 30)
    .map((check) => ('#' + number + ' · ' + check.heading).replace(/[\p{Cc}\p{Cf}]/gu, ' ').slice(0, 500))
  const partial = reply.value.partial || failed.length > 30
  const pending = !checks.length || partial || checks.some((check) => check.checkState !== 'passed')
  return { value: { ...run, state: items.length ? 'findings' : pending ? 'pending' : 'completed', items, partial } }
}

export function progress(sessions: NativeSessions, row: StoredAutomation, run: AutomationReport): AutomationReport {
  const uncertain = { ...run, state: 'uncertain' as const }
  if (!run.child) return uncertain
  const found = sessions.find(row.root, run.child)
  // Auch wenn der Chat des Laufs da, aber nicht zu lesen ist: Hier läuft er nicht mehr, und die Prüfung bliebe sonst belegt.
  if ('reason' in found) return uncertain
  const { entry, snapshot } = found.value
  const link = entry.parentLink
  if (link?.id !== run.id || link.sessionId !== row.job.sessionId || link.kind !== 'automation') return uncertain
  const task = entry.conversation.history.find((task) => task.commandId === run.id)
  const last = task?.events.at(-1)
  if (last?.kind === 'completed') return { ...run, state: 'completed' }
  if (last?.kind === 'failed') return { ...run, state: 'failed', reason: last.reason }
  if (last?.kind === 'interrupted') return { ...run, state: 'failed', reason: 'canceled' }
  if (snapshot.phase !== 'active' || task !== entry.conversation.history.at(-1)) return uncertain
  return { ...run, state: openRequests(snapshot).length ? 'waiting' : 'running' }
}

async function agent(
  sessions: NativeSessions,
  parent: NativeConversation,
  row: StoredAutomation,
  config: Target,
  run: AutomationReport,
  allowed: () => boolean
): Promise<Outcome> {
  const provider = sessions.providerFor(config.providerId)
  if (!provider || !allowed()) return denied
  const grant = await authorized(sessions, parent, row, allowed)
  if ('reason' in grant) return grant
  const name = messages().nativeAutomation.label + ' · ' + config.instruction.slice(0, 60).replace(/\s+/g, ' ')
  const opened = await nativeStarts.linked(sessions, row.root, row.cwd, row.folder, provider, {
    accountId: config.accountId,
    name,
    text: '',
    permitted: allowed,
    parentLink: { id: run.id, sessionId: row.job.sessionId, kind: 'automation' }
  })
  if ('reason' in opened) return opened
  const child = opened.value.snapshot.sessionId
  const linked = { ...run, child }
  const found = sessions.find(row.root, child)
  const refused = () => ({ ...linked, state: 'failed' as const, reason: heldBy(sessions, row) ?? denied.reason })
  if ('reason' in found) return { value: refused() }
  if (!allowed()) {
    await nativeStarts.discard(sessions, found.value)
    return { value: { ...run, state: 'failed', reason: refused().reason } }
  }
  let removed = false
  const result = await nativeStarts.first(
    sessions,
    found.value,
    () =>
      nativeStarts.submit(
        found.value,
        {
          commandId: run.id,
          sessionId: child,
          prompt: config.instruction,
          references: [],
          options: { profile: 'read-only', model: config.model, effort: null }
        },
        async () => allowed()
      ),
    () => {
      removed = true
    }
  )
  if ('reason' in result && removed)
    return {
      value: { ...run, state: 'failed', reason: result.reason === denied.reason ? refused().reason : result.reason }
    }
  if ('reason' in result && result.reason === denied.reason) return { value: refused() }
  if ('reason' in result) return { value: { ...linked, state: 'failed', reason: result.reason } }
  return { value: progress(sessions, row, linked) }
}

export async function runCheck(
  sessions: NativeSessions,
  ready: ReadyTickets,
  parent: NativeConversation,
  row: StoredAutomation,
  run: AutomationReport,
  allowed: () => boolean
): Promise<Outcome> {
  if (!allowed()) return denied
  const { config } = row.job
  if (config.kind === 'agent') return agent(sessions, parent, row, config, run, allowed)
  if (config.kind === 'ci') return ci(parent, config, run, allowed)
  const result = await ready(row.cwd)
  if ('reason' in result) return result
  if (!allowed()) return denied
  return { value: { ...run, ...result.value, state: result.value.items.length ? 'findings' : 'completed' } }
}
