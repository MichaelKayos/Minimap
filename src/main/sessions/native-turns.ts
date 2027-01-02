import type { HarnessRuntime } from '../ports/harness-runtime'
import { randomUUID } from 'node:crypto'
import { parse } from 'valibot'
import type { NativeDraft } from '../../shared/contract/native'
import { isUnattended, runId } from '../../shared/sessions/native-values'
import type { NativeInterrupt } from '../../shared/sessions/native-provider'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import { prepareContext, type ContextFiles, type GlanceSource } from './native-context'
import { withdrawReceipt } from './native-command-receipts'
import {
  acceptsPlan,
  recordPrompt,
  withdrawPrompt,
  checkCommand,
  refusedStart,
  type FramedDraft
} from './native-commands'
import type { createReview } from './native-review'
import { ownerOptions, type NativeEntry } from './native-store'
import type { nativeWriter } from './native-writer'
import type { nativeFirstMessage } from './native-first-message'
import type { conversationAccess } from './native-access'
import { claimReason, startAllowed } from './native-recovery'

type Conversation = NativeEntry['conversation']
interface Turn {
  fence: number
  owner: NativeDraft['options']
}

/** Nur der Besitzer legt das Profil fest. Ohne bisherige Wahl bleiben Folgeaufträge im Lesemodus. */
function turnOptions(
  entry: NativeEntry,
  draft: FramedDraft,
  by: string | undefined,
  profileSource?: 'device' | 'preserve'
): NativeDraft['options'] {
  if (by === 'interactive' && !profileSource && !draft.after && !draft.planAction) return draft.options
  const owner = ownerOptions(entry)
  // Vor dem ersten Auftrag wählte noch niemand: Vom Gerät gilt „Erst fragen“, wie bei jedem neuen Chat.
  if (!owner && profileSource === 'device') return draft.options
  return owner ?? { model: draft.options.model, effort: null, profile: 'read-only' }
}

/** Ein Gerät darf das Profil des Besitzers nur einengen: Unbeaufsichtigtes und ein selbst gewählter Lesemodus lesen nur. */
function deliveryDraft(
  draft: FramedDraft,
  { model, effort, profile, shell }: NativeDraft['options'],
  source?: 'device' | 'preserve'
): FramedDraft {
  if (source !== 'device') return draft
  const reads = isUnattended(profile) || draft.options.profile === 'read-only'
  return {
    ...draft,
    options: { model, effort, profile: reads ? 'read-only' : profile, ...(shell && !reads && { shell }) }
  }
}

interface Parts extends ReturnType<typeof conversationAccess> {
  entry: NativeEntry
  harness: HarnessRuntime
  provider: NativeAgentProvider
  writer: ReturnType<typeof nativeWriter>
  first: ReturnType<typeof nativeFirstMessage>
  inspection: ReturnType<typeof createReview>
  contextFiles: ContextFiles | undefined
  running(): boolean
  idling(): boolean
  resume(): Promise<NativeReply<Conversation>>
  claim(write: boolean, attended: boolean): Promise<NativeReply<Disposable>>
  release(): void
  markFirst?: ((id: NativeDraft['sessionId'], revision?: string) => boolean) | undefined
  save(): NativeReply<true>
  lost(): void
  persist(): NativeReply<Conversation>
  blocked(): boolean
  attached(): boolean
  starting(value: boolean): void
  expectRun(id: NativeInterrupt['runId']): void
  hold(folder: Disposable): void
}

/** Nach der Annahme durch den Anbieter ist ein fehlerhafter Startbeleg ein Speicherfehler.
 * Der Versand bleibt ungewiss und der Anhang verbraucht (D22). */
function afterAcceptance(saved: NativeReply<Conversation>): NativeReply<Conversation> {
  if ('reason' in saved && (saved.reason === 'corrupt' || saved.reason === 'wrong-request')) {
    return { reason: 'storage' }
  }
  return saved
}

/** Vor und nach dem Warten prüfen: Ein anderer Turn kann den Auftrag bereits erledigt haben. */
export function nativeTurns({
  entry,
  harness,
  provider,
  writer,
  first,
  inspection,
  contextFiles,
  allowed,
  denied,
  running,
  idling,
  resume,
  claim,
  release,
  save,
  markFirst,
  lost,
  persist,
  blocked,
  attached,
  starting,
  expectRun,
  hold
}: Parts) {
  const current = () => entry.conversation.snapshot
  function reconnect() {
    if (current().phase !== 'free' && !first.reconnects()) return { reason: 'connection-lost' } as const
    return resume()
  }
  function ready() {
    return idling() && attached() && current().phase === 'free'
  }
  function finishIdle(fence: number) {
    if (!running() && writer.accepts(fence)) writer.finish()
  }
  async function start(
    draft: FramedDraft,
    guard?: () => Promise<boolean>,
    attended = false,
    currentPermission?: () => boolean,
    handover?: () => void,
    glance?: GlanceSource,
    by?: string,
    profileSource?: 'device' | 'preserve'
  ): Promise<NativeReply<Conversation>> {
    const previous = checkCommand(entry, draft)
    if (previous) return previous
    if (blocked() || (!by && running())) return { reason: 'busy' }
    if (!attached()) {
      const result = await reconnect()
      if ('reason' in result) return result
    }
    const requested = writer.begin(by ?? 'automation')
    if ('reason' in requested && requested.reason) return { reason: requested.reason }
    const turn = 'waiting' in requested ? await requested.waiting : requested.lease
    if (!turn || !writer.accepts(turn.fence)) return { reason: 'session-busy' }
    try {
      const repeated = checkCommand(entry, draft)
      if (repeated) return repeated
      if (!ready()) return { reason: 'busy' }
      const owner = turnOptions(entry, draft, by, profileSource)
      const delivery = deliveryDraft(draft, owner, profileSource)
      return await dispatch(
        delivery,
        { fence: turn.fence, owner },
        guard,
        attended,
        currentPermission,
        handover,
        glance
      )
    } finally {
      finishIdle(turn.fence)
    }
  }

  async function dispatch(
    draft: FramedDraft,
    turn: Turn,
    guard: (() => Promise<boolean>) | undefined,
    attended: boolean,
    currentPermission?: () => boolean,
    handover?: () => void,
    glance?: GlanceSource
  ): Promise<NativeReply<Conversation>> {
    starting(true)
    try {
      if (!allowed(draft.options)) return denied()
      const result = await startAllowed(harness, current(), draft.options)
      if ('reason' in result) return result
      const checked = await claim(draft.options.profile !== 'read-only', attended)
      if ('reason' in checked) return { reason: claimReason(checked.reason) }
      hold(checked.value)
      if (guard && !(await guard().catch(() => false))) {
        release()
        return allowed(draft.options) ? { reason: 'permission-required' } : denied()
      }
      return await send(draft, turn, currentPermission, handover, glance)
    } finally {
      starting(false)
    }
  }
  function saveBeforeStart(sessionId: NativeDraft['sessionId']): NativeReply<true> {
    const saved = save()
    if ('reason' in saved) return saved
    if (entry.conversation.history.length === 1 && markFirst && !markFirst(sessionId, entry.draft?.revision))
      return { reason: 'storage' }
    return saved
  }
  async function send(
    draft: FramedDraft,
    { fence, owner }: Turn,
    currentPermission?: () => boolean,
    handover?: () => void,
    glance?: GlanceSource
  ): Promise<NativeReply<Conversation>> {
    const { sessionId, options, references } = draft
    const { history } = entry.conversation
    const prepared = await prepareContext(provider, entry.cwd, contextFiles, draft, inspection.valid, glance)
    const context = await first.prepare(prepared)
    if ('reason' in context) {
      release()
      return context
    }
    if (!attached()) {
      release()
      return { reason: 'connection-lost' } as const
    }
    if (!writer.accepts(fence)) {
      release()
      return { reason: 'session-busy' }
    }
    const permitted = !currentPermission || currentPermission()
    if (!permitted || !acceptsPlan(entry, draft) || !allowed(options)) {
      release()
      return allowed(options) ? { reason: 'permission-required' } : denied()
    }
    const expected = parse(runId, randomUUID())
    expectRun(expected)
    const sent = recordPrompt(entry, draft)
    const previous = entry.ownerOptions
    entry.ownerOptions = owner
    // `save` ist synchron: Zwischen der Prüfung oben und dem Start kommt nichts dazwischen, auch kein Beenden. Wer es
    // je warten lässt, muss danach Schreibrecht, Verbindung und Beenden noch einmal prüfen.
    const saved = saveBeforeStart(sessionId)
    if ('reason' in saved) {
      entry.ownerOptions = previous
      withdrawPrompt(history, draft.commandId)
      withdrawReceipt(entry, draft.commandId)
      release()
      return saved
    }
    // Ab hier kann der Auftrag beim Anbieter ankommen: Ein Speicherfehler danach ist ungewiss (D22).
    handover?.()
    const result = await harness.start({
      sessionId,
      runId: expected,
      config: { ...options, cwd: entry.cwd },
      prompt: sent,
      references,
      ...(context.value.length ? { contents: context.value } : {})
    })
    if ('reason' in result) {
      const refusal = refusedStart(entry, draft.commandId, result.reason)
      if (refusal.reason === 'unclear') lost()
      else {
        entry.ownerOptions = previous
        release()
        save()
      }
      return refusal
    }
    return afterAcceptance(persist())
  }
  return start
}
