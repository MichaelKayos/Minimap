import { isDeepStrictEqual } from 'node:util'
import type { SessionId } from '../../shared/brands'
import type { MailCommand, MailJob, MailState, MailTarget } from '../../shared/sessions/native-mail'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeConversation } from './native-conversation'
import type { NativeSessions } from './native-sessions'
import { refusalOf } from './native-access'
import { mailDelivery, type Owner } from './mail-delivery'
import { mailGrants, cyclic, type Grant } from './mail-grants'
import { mailQueue, summarize } from './mail-queue'
import { label, voice, visibleJobs, outstanding } from './mail-journal'

type Send = Extract<MailCommand, { kind: 'send' }>
type Edit = Exclude<MailCommand, Send | { kind: 'grant' | 'revoke' }>
const invalid = { reason: 'invalid-input' } as const
const denied = { reason: 'permission-required' } as const
const ok = { value: true } as const

function duplicate(targets: MailTarget[]) {
  return (
    !targets.length ||
    targets.length !== new Set(targets.map((t) => (t.kind === 'session' ? t.sessionId : t.name.toLowerCase()))).size
  )
}
function nextSummary(job: MailJob, version: number) {
  const last = job.summaries.at(-1)
  if (version !== job.summaries.length || (last && outstanding(last))) return
  const answered = job.voices.filter((v) => v.status === 'answered')
  if (!answered.length || (last?.status === 'answered' && last.included.length === answered.length)) return
  return summarize(job)
}
function edit(job: MailJob, input: Edit) {
  if (input.kind === 'summarize') return nextSummary(job, input.version)
  const v = job.voices.find((item) => item.messageId === input.messageId)
  if (!v) return
  if (input.kind === 'cancel' && ['paused', 'waiting'].includes(v.status)) {
    v.status = 'cancelled'
    return v
  }
  if (input.kind === 'resume' && v.status === 'paused' && job.actor === 'human') {
    v.status = 'waiting'
    return v
  }
  if (input.kind !== 'retry' || v.status !== 'failed') return
  v.attempt++
  v.status = 'waiting'
  delete v.reason
  return v
}

/** `texts`: die Prompttexte für die Zusammenfassung (cli-aufrufe/22); fehlen sie, die Vorgaben. */
export function createNativeMail(sessions: NativeSessions, notify: (id: SessionId) => void, texts?: PromptTextOf) {
  const delivery = mailDelivery(sessions)
  const grants = mailGrants(
    sessions,
    (source, input, grant) => submit(source, input, grant.owner, grant),
    (g, off) => queue.revoke(g, off)
  )
  const queue = mailQueue(sessions, notify, (id): Grant | undefined => grants.current(id), texts)
  function supported(item: NativeConversation) {
    return !!(
      item.entry.mailTools && sessions.providerFor(item.snapshot.providerId)?.supportsMail?.(item.snapshot.sessionId)
    )
  }
  function available(source: NativeConversation, id: SessionId, owner: Owner, automatic: boolean) {
    const item = sessions.find(source.entry.environment, id)
    return 'value' in item && id !== source.snapshot.sessionId && owner(id) && delivery.permits(item.value, automatic)
  }
  function state(source: NativeConversation, owner: Owner): NativeReply<MailState> {
    const { environment } = source.entry
    const { sessionId } = source.snapshot
    queue.restore(environment)
    const entries = sessions.relations(environment)
    if ('reason' in entries) return entries
    const unavailable = entries.value
      .map((e) => e.conversation.snapshot.sessionId)
      .filter((id) => !available(source, id, owner, false))
    const grant = grants.current(sessionId)?.budget
    return { value: { jobs: visibleJobs(entries.value, sessionId), unavailable, supported: supported(source), grant } }
  }
  function prepare(
    source: NativeConversation,
    targets: MailTarget[],
    owner: Owner,
    automatic: boolean
  ): NativeReply<MailJob['voices']> {
    const voices = []
    for (const t of targets) {
      if (t.kind === 'new') {
        if (!sessions.providerFor(t.providerId)) return { reason: 'unsupported' }
        voices.push(voice(t))
        continue
      }
      const peer = sessions.find(source.entry.environment, t.sessionId)
      if (!available(source, t.sessionId, owner, automatic))
        return 'value' in peer ? refusalOf(sessions, peer.value) : denied
      if ('reason' in peer) return peer
      voices.push(voice(t, peer.value.entry))
    }
    return { value: voices }
  }
  function submit(source: NativeConversation, input: Send, owner: Owner, grant?: Grant): NativeReply<true> {
    const { sessionId, text, id, targets } = input
    const entries = sessions.relations(source.entry.environment)
    if ('reason' in entries) return entries
    const jobs = entries.value.flatMap((e) => e.mail ?? [])
    const old = jobs.find((j) => j.id === id)
    const actor = grant ? 'agent' : 'human'
    if (old)
      return old.sessionId === sessionId &&
        old.actor === actor &&
        old.text === text &&
        isDeepStrictEqual(
          old.voices.map((v) => v.target),
          targets
        )
        ? ok
        : invalid
    if (duplicate(targets) || (grant && cyclic(jobs, input))) return invalid
    if (!owner(sessionId) || !delivery.permits(source, !!grant)) return refusalOf(sessions, source)
    const recipients = prepare(source, targets, owner, !!grant)
    if ('reason' in recipients) return recipients
    const voices = recipients.value
    const job: MailJob = {
      id,
      sessionId,
      text,
      actor,
      voices,
      name: label(source.entry),
      created: Date.now(),
      summaries: []
    }
    const mail = (source.entry.mail ??= [])
    mail.push(job)
    const saved = sessions.saveLinks()
    if ('reason' in saved) {
      mail.pop()
      return saved
    }
    queue.accept(source, job, owner, grant)
    return ok
  }
  function change(source: NativeConversation, input: Edit, owner: Owner): NativeReply<true> {
    const job = source.entry.mail?.find((j) => j.id === input.id && j.sessionId === input.sessionId)
    if (!job) return invalid
    const before = structuredClone(job)
    const part = edit(job, input)
    if (!part) return invalid
    const saved = sessions.saveLinks()
    if ('reason' in saved) {
      if ('messageId' in part) {
        const previous = before.voices.find((v) => v.messageId === part.messageId)
        if (previous) Object.assign(part, previous)
      } else job.summaries.pop()
      return saved
    }
    if (part.status === 'waiting') queue.attach(source, part, owner)
    queue.publish(job)
    return ok
  }
  async function allow(
    source: NativeConversation,
    input: Extract<MailCommand, { kind: 'grant' }>,
    owner: Owner
  ): Promise<NativeReply<MailState>> {
    const { sessionId } = input
    if (!supported(source)) return { reason: 'unsupported' }
    if (!(await delivery.account(source))) return { reason: 'wrong-account' }
    if (!owner(sessionId) || !delivery.permits(source, true)) return refusalOf(sessions, source)
    const targets = prepare(
      source,
      input.targets.map((id) => ({ kind: 'session', sessionId: id })),
      owner,
      true
    )
    if ('reason' in targets) return targets
    grants.allow(source, input, owner)
    notify(sessionId)
    return state(source, owner)
  }
  async function command(
    source: NativeConversation,
    input: MailCommand,
    owner: Owner
  ): Promise<NativeReply<MailState>> {
    const { sessionId } = input
    if (sessionId !== source.snapshot.sessionId || !owner(sessionId)) return denied
    queue.restore(source.entry.environment)
    if (input.kind === 'grant') return allow(source, input, owner)
    if (input.kind === 'revoke') grants.revoke(sessionId)
    else {
      const result = input.kind === 'send' ? submit(source, input, owner) : change(source, input, owner)
      if ('reason' in result) return result
    }
    return state(source, owner)
  }
  function dispose() {
    queue.dispose()
    grants.dispose()
  }
  return { state, command, dispose, revokeProvider: grants.revokeProvider }
}
