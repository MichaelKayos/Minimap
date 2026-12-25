import { randomUUID } from 'node:crypto'
import { safeParse } from 'valibot'
import type { SessionId } from '../../shared/brands'
import type { ProjectStop } from '../../shared/cli-calls/types'
import { mailCommand, type MailCommand, type MailJob, type MailState } from '../../shared/sessions/native-mail'
import type { NativeAgentProvider, MailToolHandler, NativeReply } from '../ports/native-agent-provider'
import type { NativeConversation } from './native-conversation'
import type { NativeSessions } from './native-sessions'
import { mailDelivery, type Owner } from './mail-delivery'
import { command, label, outstanding } from './mail-journal'

type Budget = NonNullable<MailState['grant']>
type Input = Parameters<MailToolHandler>[0]
type Send = Extract<MailCommand, { kind: 'send' }>
export interface Grant {
  source: NativeConversation
  owner: Owner
  budget: Budget
  calls: Map<string, { request: string; id: string }>
  timer: ReturnType<typeof setTimeout>
}

function assignment(source: NativeConversation, action: Extract<Input['action'], { kind: 'send' }>) {
  const state = source.snapshot
  if (state.phase !== 'active') return
  const targets = action.targets.map((t) =>
    t.kind === 'session'
      ? t
      : {
          ...t,
          providerId: state.providerId,
          accountId: state.accountId,
          folder: source.entry.folder ?? 'root',
          model: state.config.model
        }
  )
  const result = safeParse(mailCommand, {
    kind: 'send',
    sessionId: state.sessionId,
    id: randomUUID(),
    text: action.text,
    targets
  })
  if (result.success && result.output.kind === 'send') return result.output
}

function status(job: MailJob) {
  return JSON.stringify({
    id: job.id,
    voices: job.voices.map(({ sessionId, name, status, answer, partial, reason }) => ({
      sessionId,
      name,
      status,
      answer,
      partial,
      reason
    }))
  })
}
export function mailGrants(
  sessions: NativeSessions,
  submit: (source: NativeConversation, input: Send, grant: Grant) => NativeReply<true>,
  changed: (grant: Grant, off?: ProjectStop) => void
) {
  const grants = new Map<SessionId, Grant>()
  const delivery = mailDelivery(sessions)
  const denied = { reason: 'permission-required' } as const
  /** Warum das Konto des Absenders im Projekt nicht gilt (mehrere-konten/23). */
  function stopOf({ source }: Grant) {
    const { environment, cwd } = source.entry
    return sessions.accountStop(environment, source.snapshot.providerId, cwd)
  }
  function revoke(id: SessionId, off?: ProjectStop) {
    const grant = grants.get(id)
    if (!grant) return
    clearTimeout(grant.timer)
    grants.delete(id)
    changed(grant, off)
  }
  function current(id: SessionId) {
    const grant = grants.get(id)
    if (!grant) return
    if (grant.budget.expires > Date.now() && grant.owner(id) && delivery.permits(grant.source, true)) return grant
    revoke(id, stopOf(grant))
  }
  function allow(source: NativeConversation, input: Extract<MailCommand, { kind: 'grant' }>, owner: Owner) {
    const { sessionId, targets, spawn } = input
    revoke(sessionId)
    const ttl = 8 * 3600 * 1000
    const timer = setTimeout(() => revoke(sessionId), ttl)
    timer.unref?.()
    grants.set(sessionId, {
      source,
      owner,
      calls: new Map(),
      timer,
      budget: { targets: [...new Set(targets)], spawn, remaining: 10, starts: 3, expires: Date.now() + ttl }
    })
  }
  function list(grant: Grant) {
    const { environment } = grant.source.entry
    const sessionsList = grant.budget.targets.flatMap((id) => {
      const item = sessions.find(environment, id)
      if ('reason' in item || !grant.owner(id) || !delivery.permits(item.value, true)) return []
      return [{ sessionId: id, name: label(item.value.entry), status: item.value.snapshot.phase }]
    })
    return JSON.stringify({ ...grant.budget, targets: sessionsList })
  }
  function send(grant: Grant, input: Input): NativeReply<string> {
    const { action, callId, runId } = input
    if (action.kind !== 'send') return denied
    const { source, budget, calls } = grant
    const key = JSON.stringify([runId, callId])
    const prior = calls.get(key)
    const request = JSON.stringify(action)
    if (prior)
      return prior.request === request ? { value: JSON.stringify({ id: prior.id }) } : { reason: 'invalid-input' }
    const data = assignment(source, action)
    if (
      !data ||
      data.targets.some((t) => (t.kind === 'session' ? !budget.targets.includes(t.sessionId) : !budget.spawn))
    )
      return denied
    const starts = data.targets.filter((t) => t.kind === 'new').length
    const cost = data.targets.length + 1
    if (cost > budget.remaining || starts > budget.starts) return { reason: 'rate-limited' }
    // Zwischen Prüfung, Reservierung und Annahme liegt kein asynchroner Schritt.
    budget.remaining -= cost
    budget.starts -= starts
    const accepted = submit(source, data, grant)
    if ('reason' in accepted) {
      budget.remaining += cost
      budget.starts += starts
      return accepted
    }
    calls.set(key, { request, id: data.id })
    return { value: JSON.stringify({ id: data.id }) }
  }
  function route(provider: NativeAgentProvider, grant: Grant, input: Input): NativeReply<string> {
    const { source } = grant
    const state = source.snapshot
    if (state.phase !== 'active' || state.runId !== input.runId || state.control || state.providerId !== provider.id)
      return { reason: 'wrong-run' }
    const { action } = input
    if (action.kind === 'list') return { value: list(grant) }
    const jobs = source.entry.mail ?? []
    if (action.kind === 'status') {
      if (![...grant.calls.values()].some((call) => call.id === action.id)) return denied
      const job = jobs.find((j) => j.id === action.id && j.actor === 'agent')
      return job ? { value: status(job) } : denied
    }
    // Die Auswertung ist ein Rückweg und darf keine weitere Runde auslösen.
    const last = source.entry.conversation.history.at(-1)?.commandId
    if (jobs.some((j) => j.summaries.some((s) => command(s) === last))) return denied
    return send(grant, input)
  }
  function register(provider: NativeAgentProvider) {
    return provider.bindMail?.(async (input) => {
      const held = grants.get(input.sessionId)
      const off = held && stopOf(held)
      const grant = current(input.sessionId)
      if (off) return { reason: off }
      if (!grant || !provider.supportsMail?.(input.sessionId)) return denied
      if (!(await delivery.account(grant.source))) {
        revoke(input.sessionId)
        return { reason: 'wrong-account' }
      }
      if (current(input.sessionId) !== grant) return denied
      return route(provider, grant, input)
    })
  }
  const handlers = sessions.mailProviders.map(register)
  function revokeProvider(id: NativeAgentProvider['id']) {
    for (const [sessionId, grant] of grants) if (grant.source.snapshot.providerId === id) revoke(sessionId)
  }
  function dispose() {
    for (const handle of handlers) handle?.dispose()
    for (const grant of grants.values()) clearTimeout(grant.timer)
    grants.clear()
  }
  return { allow, current, revoke, revokeProvider, dispose }
}

// Eine laufende Auftragskette darf nicht zum Absender zurückführen.
export function cyclic(jobs: MailJob[], input: Send) {
  const reachable = new Set(input.targets.flatMap((t) => (t.kind === 'session' ? [t.sessionId] : [])))
  for (const id of reachable) {
    if (id === input.sessionId) return true
    const recipients = jobs.filter((job) => job.sessionId === id).flatMap((job) => job.voices.filter(outstanding))
    for (const v of recipients) if (v.sessionId) reachable.add(v.sessionId)
  }
  return false
}
