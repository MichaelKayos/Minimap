import { nativeStarts } from './native-starts'
import type { SessionId } from '../../shared/brands'
import { processLanguage } from '../../shared/i18n/current'
import { catalogueTexts, type PromptTextOf } from '../../shared/prompts/text-of'
import type { MailJob, MailVoice } from '../../shared/sessions/native-mail'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeSessions } from './native-sessions'
import type { NativeConversation } from './native-conversation'
import { refusalOf } from './native-access'
import { command, question, synthesis, type Part } from './mail-journal'

export type Owner = (id: SessionId) => boolean
interface Delivery {
  source: NativeConversation
  job: MailJob
  part: Part
  allowed: Owner
  automatic: boolean
}
export function localWork(item: NativeConversation) {
  const draft = item.entry.draft
  return item.running() || !!(draft?.items.length || draft?.plan || draft?.review)
}

/** `texts`: die Prompttexte aus dem Dienst (cli-aufrufe/22); fehlen sie, die Vorgaben in der Sprache des Prozesses. */
export function mailDelivery(sessions: NativeSessions, texts?: PromptTextOf) {
  const summaryTexts = (): PromptTextOf => texts ?? catalogueTexts(processLanguage())
  function permits(item: NativeConversation, automatic: boolean, model?: string) {
    const { environment, cwd } = item.entry
    return (
      item.snapshot.phase !== 'ended' &&
      sessions.permits(
        environment,
        {
          instanceId: item.snapshot.providerId,
          kind: 'native',
          handoff: true,
          autonomous: automatic,
          preview: !model,
          profile: 'read-only',
          model
        },
        cwd
      )
    )
  }
  async function account(item: NativeConversation) {
    const access = await sessions.providerFor(item.snapshot.providerId)?.connection()
    return access?.state === 'ready' && access.accountId === item.snapshot.accountId
  }
  async function open(delivery: Delivery, v: MailVoice): Promise<NativeReply<NativeConversation>> {
    const { source, allowed, automatic } = delivery
    const { target } = v
    const root = source.entry.environment
    if (target.kind !== 'new') return { reason: 'missing' }
    const provider = sessions.providerFor(target.providerId)
    if (!provider) return { reason: 'unsupported' }
    const lease = await sessions.claimFolder(root, target.folder, false)
    if ('reason' in lease) return lease
    const { path, key } = lease.value
    try {
      const off = sessions.accountStop(root, target.providerId, path)
      if (off) return { reason: off }
      const permitted = () =>
        allowed(source.snapshot.sessionId) &&
        permits(source, automatic) &&
        (!automatic || source.entry.cwd === path) &&
        sessions.permits(
          root,
          {
            instanceId: target.providerId,
            kind: 'native',
            handoff: true,
            autonomous: automatic,
            profile: 'read-only',
            model: target.model
          },
          path
        )
      const reply = await nativeStarts.linked(sessions, root, path, key, provider, {
        permitted,
        recheck: () => account(source),
        name: target.name,
        text: '',
        accountId: target.accountId,
        parentLink: { kind: 'task', id: command(v), sessionId: source.snapshot.sessionId }
      })
      if ('reason' in reply) return reply
      v.sessionId = reply.value.snapshot.sessionId
      return sessions.find(root, v.sessionId)
    } finally {
      lease.value.dispose()
    }
  }
  async function resolve(delivery: Delivery) {
    const { source, part } = delivery
    if (!('messageId' in part)) return { value: source }
    if (part.sessionId) return sessions.find(source.entry.environment, part.sessionId)
    return open(delivery, part)
  }
  async function modelFor(item: NativeConversation, part: Part) {
    if ('target' in part && part.target.kind === 'new') return part.target.model
    const model = item.snapshot.lastRun?.config.model
    if (model) return model
    const provider = sessions.providerFor(item.snapshot.providerId)
    const result = await provider?.capabilities(item.snapshot.sessionId)
    if (result && 'value' in result) return result.value.models.find((m) => permits(item, false, m.id))?.id
  }
  async function send(delivery: Delivery): Promise<NativeReply<true>> {
    const { source, job, part, allowed, automatic } = delivery
    if (!allowed(job.sessionId) || !permits(source, automatic)) return refusalOf(sessions, source)
    if (!(await account(source))) return { reason: 'wrong-account' }
    const fresh = 'messageId' in part && !part.sessionId
    const reply = await resolve(delivery)
    if ('reason' in reply) return reply
    const item = reply.value
    const sendPart = () => deliver(item, delivery)
    return fresh
      ? nativeStarts.first(sessions, item, sendPart, () => {
          delete part.sessionId
        })
      : sendPart()
  }
  async function deliver(
    item: NativeConversation,
    { source, job, part, allowed, automatic }: Delivery
  ): Promise<NativeReply<true>> {
    const { sessionId } = item.snapshot
    if (!permits(item, automatic)) return refusalOf(sessions, item)
    if (localWork(item)) return { reason: 'busy' }
    const model = await modelFor(item, part)
    if (!model) return { reason: 'unsupported' }
    const current = () =>
      allowed(job.sessionId) && allowed(sessionId) && permits(source, automatic) && permits(item, automatic, model)
    if (!current()) return refusalOf(sessions, source, item)
    const prompt = 'messageId' in part ? question(job, part) : synthesis(job, part, summaryTexts())
    const result = await nativeStarts.submit(
      item,
      {
        sessionId,
        commandId: command(part),
        prompt,
        references: [],
        options: { model, profile: 'read-only', effort: null }
      },
      async () => (await account(source)) && current(),
      false,
      current
    )
    return 'reason' in result ? result : { value: true }
  }
  return { send, permits, account }
}
