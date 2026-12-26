import { randomUUID } from 'node:crypto'
import { parse } from 'valibot'
import type { NativeInterrupt, NativeSteer } from '../../shared/sessions/native-provider'
import { applyNativeEvent, type NativeEvent, type NativeSnapshot } from '../../shared/sessions/native-session'
import { runId } from '../../shared/sessions/native-values'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import type { NativeFolders } from '../ports/native-folders'
import { prepareContext, type ContextFiles, type GlanceSource } from './native-context'
import { nativeReads } from './native-reads'
import type { FramedDraft } from './native-commands'
import { acceptsPlan, recordPrompt, checkCommand, refusedStart, steerTurn, interruptRun } from './native-commands'
import { createReview } from './native-review'
import { nativeChanges } from './native-changes'
import type { NativeIndex } from '../ports/native-index'
import type { NativeEntry } from './native-store'
import type { SessionOwnership } from '../providers'
import { nativeWriter, claimConversationFolder } from './native-writer'
import { nativeEvents } from './native-events'
import { nativeFirstMessage } from './native-first-message'
import type { SessionEventSource } from './session-events'
import { startAllowed, bounded, recoverActive, reattached, resumeThread, sameThread } from './native-recovery'
import { heldEvents } from './native-held-events'
import { nativeAnswers } from './native-answers'
import { observeGitActions, type NativeObserver } from './native-observer'
import { acceptChangedLogin, conversationAccess, type NativeAccess } from './native-access'
import { nativeAllowances } from './native-allowance'
import { nativeCompactions } from './native-compactions'

type Conversation = NativeEntry['conversation']
type Save = (later?: boolean, entry?: NativeEntry) => NativeReply<true>

export type NativeConversation = ReturnType<typeof createNativeConversation>
export function createNativeConversation(
  entry: NativeEntry,
  provider: NativeAgentProvider,
  save: Save,
  folders: NativeFolders,
  changed: (root: NativeEntry['environment']) => void,
  ownership: SessionOwnership,
  contextFiles?: ContextFiles,
  index?: NativeIndex,
  access?: NativeAccess,
  observe?: NativeObserver,
  sessions?: Pick<SessionEventSource, 'watchNative'>
) {
  const { allowed, denied } = conversationAccess(entry, access)
  const events = nativeEvents(entry, sessions)
  const { subscribe, replay, refresh } = events
  const inspection = createReview(entry.cwd, contextFiles)
  const changes = nativeChanges(entry, contextFiles, index, claim, () => binding || closing || running())
  for (const turn of entry.conversation.history) for (const event of turn.events) inspection.note(event)
  let starting = false
  let expected: NativeInterrupt['runId'] | undefined
  let attached = false
  let binding = false
  let lease: Disposable | undefined
  let writing = false
  let generation = 0
  let closing = false
  let detaching: Promise<unknown> | undefined
  let finished: (() => void) | undefined
  const current = () => entry.conversation.snapshot
  const writer = nativeWriter(ownership, current)
  const first = nativeFirstMessage({ entry, provider, writer, refresh, save }, () => attached, lost)
  const compactions = nativeCompactions(entry, provider, {
    current,
    attached: () => attached,
    resume,
    idle: () => idling(),
    refusal: () => (allowed() ? undefined : denied()),
    save: () => save()
  })
  /** Ein laufender Auftrag endet normal, auch wenn sein Konto inzwischen aus ist (mehrere-konten/19). */
  const approvalAllowed = (state: NativeSnapshot) =>
    state.phase === 'active' && allowed({ model: state.config.model, profile: state.config.profile, existing: true })
  const answers = nativeAnswers({
    current,
    refresh,
    listed: () => changed(entry.environment),
    provider,
    claimFolder: () => claim(false),
    before: (run, action, proposal) =>
      inspection.before(run, action, (item, text) => changes.points.before(item, text, proposal)),
    approvalAllowed,
    ...nativeAllowances(entry, () => save(), contextFiles)
  })

  function advance(confirmed: NativeEvent, next: NativeSnapshot) {
    const event = answers.settle(current(), confirmed)
    const compacted = compactions.note(event, current(), next)
    entry.conversation.snapshot = next
    const transient = events.record(event)
    inspection.note(event)
    changes.points.note(event)
    first.note(event)
    if (next.phase === 'ended') attached = false
    if (event.kind === 'connection-lost' && writing && lease) {
      detaching = bounded(writer.retire(provider, lease))
      lease = undefined
    }
    if (event.kind === 'closed') writer.closed()
    if (next.phase !== 'active') release()
    if (!transient) entry.lastActivity = Date.now()
    save(transient, entry)
    if (!transient) changed(entry.environment)
    events.publish(event)
    answers.follow(next)
    observe?.(entry, event)
    if (compacted) observe?.(entry, compacted)
  }

  function end(kind: 'closed' | 'connection-lost') {
    const state = current()
    const event = { kind, sessionId: state.sessionId, sequence: state.sequence + 1 }
    const next = applyNativeEvent(state, event)
    if ('reason' in next) return
    generation++
    advance(event, next)
    if (kind === 'connection-lost' && !writer.retiring()) {
      detaching = bounded(provider.close(state.sessionId)).then((result) => {
        if (result && 'value' in result) writer.closed()
      })
    }
  }
  function lost() {
    return end('connection-lost')
  }

  async function reconnect(before: Extract<NativeSnapshot, { phase: 'active' }>) {
    const version = ++generation
    refresh({ ...before, control: 'reconnecting', pending: [] })
    const events = heldEvents(version, () => generation, receive, lost)
    const restored = await recoverActive(provider, before, events.emit)
    if (version !== generation || !attached) return
    if (!restored) return lost()
    answers.reset()
    refresh(restored)
    events.release()
    changed(entry.environment)
  }

  function receive(raw: NativeEvent, source = 0): void {
    if (!attached || source !== generation) return
    const event = answers.arriving(raw)
    const state = current()
    if (event.kind === 'started' && event.runId !== expected) return
    if ('runId' in event && state.phase === 'active' && event.runId !== state.runId) return
    if (state.phase === 'active' && state.control === 'reconnecting') return
    const next = applyNativeEvent(state, event)
    if ('reason' in next) {
      if (next.reason === 'gap') lost()
      return
    }
    if (
      state.phase === 'active' &&
      event.kind === 'connection-lost' &&
      provider.recover &&
      !state.control &&
      !closing
    ) {
      void reconnect(state)
      return
    }
    if (state.phase === 'active' && state.control === 'interrupting' && event.kind === 'completed') {
      return lost()
    }
    advance(event, next)
  }
  function attach(snapshot: NativeSnapshot) {
    if (!writer.reserve()) return false
    attached = true
    entry.conversation.snapshot = snapshot
    events.reset()
    return true
  }

  function release() {
    writing = false
    finished?.()
    finished = undefined
    expected = undefined
    lease?.dispose()
    lease = undefined
    answers.reset()
  }
  function claim(writer: boolean, attended = false) {
    return claimConversationFolder(folders, entry, writer, attended, () => closing)
  }
  const reads = nativeReads({
    entry,
    provider,
    contextFiles,
    inspection,
    current,
    attached: () => attached,
    permitted: () => allowed({ existing: true }),
    claim: () => claim(false),
    resume
  })

  async function reconnectThread(): Promise<NativeReply<Conversation>> {
    const before = current()
    const empty = first.empty()
    const version = ++generation
    const reply = await resumeThread(provider, before, { cwd: entry.cwd, empty }, (event) => receive(event, version))
    if ('reason' in reply) return reply
    if (version !== generation || !sameThread(before, reply.value, empty) || reply.value.phase !== 'free') {
      await provider.close(before.sessionId)
      return { reason: 'wrong-session' }
    }
    const value = reattached(reply.value, before)
    attach(value)
    if (value.threadId !== before.threadId) writer.follow()
    refresh(value)
    changed(entry.environment)
    return persist()
  }
  async function resume(): Promise<NativeReply<Conversation>> {
    if (current().providerId !== provider.id) return { reason: 'unsupported' }
    if (!allowed()) return denied()
    if (binding || closing || changes.modifying) return { reason: 'busy' }
    binding = true
    try {
      await Promise.all([detaching, first.settled()])
      return await writer.bind(bindThread)
    } finally {
      binding = false
    }
  }
  const idling = () => !running() && !binding && !closing && !changes.modifying
  const login = { provider, current, attached: () => attached, idling, allowed, denied, close, resume, refresh }
  async function bindThread(): Promise<NativeReply<Conversation>> {
    const checked = await claim(false)
    try {
      if ('reason' in checked) return checked
      if (attached) return { value: entry.conversation }
      return await reconnectThread()
    } finally {
      if ('value' in checked) checked.value.dispose()
    }
  }
  function persist(): NativeReply<Conversation> {
    const result = save()
    return 'reason' in result ? result : { value: entry.conversation }
  }
  function running() {
    return starting || !!expected || current().phase === 'active'
  }

  async function start(
    draft: FramedDraft,
    guard?: () => Promise<boolean>,
    attended = false,
    currentPermission?: () => boolean,
    handover?: () => void,
    glance?: GlanceSource
  ): Promise<NativeReply<Conversation>> {
    const previous = checkCommand(entry, draft)
    if (previous) return previous
    if (running() || binding || closing || changes.modifying) return { reason: 'busy' }
    if (current().phase !== 'free' && !first.reconnects()) return { reason: 'connection-lost' }
    // Die Reservierung beginnt vor der ersten Prüfung der Laufzeit.
    starting = true
    try {
      if (!attached) {
        const result = await resume()
        if ('reason' in result) return result
      }
      if (!allowed(draft.options)) return denied()
      const result = await startAllowed(provider, current(), draft.options)
      if ('reason' in result) return result
      const checked = await claim(draft.options.profile !== 'read-only', attended)
      if ('reason' in checked) return checked
      lease = checked.value
      writing = draft.options.profile !== 'read-only'
      if (guard && !(await guard().catch(() => false))) {
        release()
        return allowed(draft.options) ? { reason: 'permission-required' } : denied()
      }
      return await send(draft, currentPermission, handover, glance)
    } finally {
      starting = false
    }
  }
  async function send(
    draft: FramedDraft,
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
    if (!attached || closing) {
      release()
      return { reason: 'connection-lost' } as const
    }
    const permitted = !currentPermission || currentPermission()
    if (!permitted || !acceptsPlan(entry, draft) || !allowed(options)) {
      release()
      return allowed(options) ? { reason: 'permission-required' } : denied()
    }
    expected = parse(runId, randomUUID())
    const sent = recordPrompt(history, draft)
    const saved = save()
    if ('reason' in saved) {
      history.pop()
      release()
      return saved
    }
    // Ab hier kann der Auftrag beim Anbieter ankommen: Ein Speicherfehler danach ist ungewiss (D22).
    handover?.()
    const result = await provider.start({
      sessionId,
      runId: expected,
      config: { ...options, cwd: entry.cwd },
      prompt: sent,
      references,
      ...(context.value.length ? { contents: context.value } : {})
    })
    if ('reason' in result) {
      const refusal = refusedStart(entry, result.reason)
      if (refusal.reason === 'unclear') lost()
      else {
        release()
        save()
      }
      return refusal
    }
    return persist()
  }
  const interrupt = (input: NativeInterrupt) => interruptRun(provider, current, refresh, lost, input)

  async function close(): Promise<NativeReply<true>> {
    if (running() || binding || changes.modifying) return { reason: 'busy' }
    if (current().phase === 'ended') return { reason: 'connection-lost' }
    binding = true
    try {
      const { sessionId } = entry.conversation.snapshot
      if (attached) {
        const result = await bounded(provider.close(sessionId))
        if (!result) return { reason: 'timeout' }
        if ('reason' in result) return result
      }
      if (current().phase !== 'ended') end('closed')
      return save()
    } finally {
      binding = false
    }
  }

  async function stop() {
    closing = true
    const state = current()
    if (state.phase === 'active') {
      const end = new Promise<void>((resolve) => {
        finished = resolve
      })
      if (!state.control) void interrupt({ sessionId: state.sessionId, runId: state.runId }).catch(() => lost())
      await bounded(end)
    }
    if (running()) {
      lost()
      await detaching
    }
    closing = false
  }
  const idle = () => !binding && !running() && !changes.modifying && !writer.retiring()
  function dispose() {
    generation++
    closing = true
    release()
    events.dispose()
    attached = false
  }
  return {
    entry,
    get snapshot() {
      return current()
    },
    attach,
    announce: events.announce,
    receive,
    subscribe,
    replay,
    changes: changes.changes,
    evidence: changes.evidence,
    changeFile: changes.changeFile,
    gitStatus: changes.gitStatus,
    gitAction: observeGitActions(changes.gitAction, entry, observe),
    ...reads,
    start,
    resume,
    acceptLogin: () => acceptChangedLogin(login),
    ...answers.actions,
    steer: async (input: NativeSteer): Promise<NativeReply<true>> =>
      allowed() ? steerTurn(provider, current(), input, attached && !closing && approvalAllowed(current())) : denied(),
    interrupt,
    compact: compactions.request,
    compactionDone: compactions.done,
    compactions: compactions.list,
    close,
    canDelete: () => idle() && !events.observed() && current().phase === 'ended',
    dispose,
    running,
    stop
  }
}
