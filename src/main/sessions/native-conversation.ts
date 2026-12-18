import { randomUUID } from 'node:crypto'
import { parse } from 'valibot'
import type { NativeDraft } from '../../shared/contract/native'
import type { NativeInterrupt, NativeSteer } from '../../shared/sessions/native-provider'
import { applyNativeEvent, type NativeEvent, type NativeSnapshot } from '../../shared/sessions/native-session'
import { runId } from '../../shared/sessions/native-values'
import type { NativeAgentProvider, NativeReply, SkillCatalog } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import type { NativeFolders } from '../ports/native-folders'
import { workspaceFiles, prepareContext, type ContextFiles } from './native-context'
import { acceptsPlan, providerPrompt, checkCommand, refusedStart, steerTurn } from './native-commands'
import { createReview } from './native-review'
import { nativeChanges } from './native-changes'
import type { NativeIndex } from '../ports/native-index'
import type { NativeEntry } from './native-store'
import type { SessionOwnership } from '../providers'
import { nativeWriter, claimConversationFolder } from './native-writer'
import { nativeEvents } from './native-events'
import { startAllowed, bounded, recoverActive, sameThread } from './native-recovery'
import { nativeAnswers } from './native-answers'

type Conversation = NativeEntry['conversation']
type Save = (later?: boolean, entry?: NativeEntry) => NativeReply<true>

/** Ereignisse bis zur Bestätigung der Wiederanbindung, unabhängig vom Puffer für die Ansicht. */
const recoveryBufferSize = 128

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
  allowed?: (root: string, cwd: string, options?: NativeDraft['options']) => boolean
) {
  const events = nativeEvents(entry)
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
  const writer = nativeWriter(ownership, current())
  const approvalAllowed = (state: NativeSnapshot) =>
    state.phase === 'active' && (!allowed || allowed(entry.environment, entry.cwd, state.config))
  const answers = nativeAnswers({
    current,
    provider,
    claimFolder: () => claim(false),
    before: (run, action, proposal) =>
      inspection.before(run, action, (item, text) => changes.points.before(item, text, proposal)),
    approvalAllowed
  })

  function advance(event: NativeEvent, next: NativeSnapshot) {
    entry.conversation.snapshot = next
    const transient = events.record(event)
    inspection.note(event)
    changes.points.note(event)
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
  const lost = () => end('connection-lost')

  async function reconnect(before: Extract<NativeSnapshot, { phase: 'active' }>) {
    const version = ++generation
    refresh({ ...before, control: 'reconnecting', pending: [] })
    // Der Anbieter kann schon vor dem Nachweis das Ende des Laufs melden.
    const queued: NativeEvent[] = []
    let confirmed = false
    const restored = await recoverActive(provider, before, (event) => {
      if (version !== generation) return
      if (confirmed) receive(event, version)
      else if (queued.length < recoveryBufferSize) queued.push(event)
      else lost()
    })
    if (version !== generation || !attached) return
    if (!restored) {
      lost()
      return
    }
    answers.reset()
    confirmed = true
    refresh(restored)
    for (const event of queued.splice(0)) receive(event, version)
    changed(entry.environment)
  }

  function receive(event: NativeEvent, source = 0): void {
    if (!attached || source !== generation) return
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
      lost()
      return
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
  const permitted = () => !allowed || allowed(entry.environment, entry.cwd)
  async function readBound<T extends NativeReply<unknown>>(read: () => Promise<T>) {
    if (!permitted()) return { reason: 'permission-required' } as const
    const lease = await claim(false)
    if ('reason' in lease) return lease
    try {
      const data = await read()
      return permitted() ? data : ({ reason: 'permission-required' } as const)
    } finally {
      lease.value.dispose()
    }
  }
  async function skills(): Promise<SkillCatalog> {
    if (!provider.skills) return { reason: 'unsupported' }
    if (!attached) {
      if (current().phase !== 'free') return { reason: 'connection-lost' }
      const restored = await resume()
      if ('reason' in restored) return restored
    }
    return readBound(() => provider.skills!(current().sessionId))
  }
  async function review(sequence: number) {
    const event = entry.conversation.history.flatMap((turn) => turn.events).find((item) => item.sequence === sequence)
    return event ? readBound(() => inspection.read(event)) : ({ reason: 'missing' } as const)
  }

  async function reconnectThread(): Promise<NativeReply<Conversation>> {
    const before = current()
    const { providerId, accountId, threadId, sessionId, sequence, lastRun } = before
    if (providerId !== provider.id) return { reason: 'unsupported' }
    const access = await provider.connection()
    if (access.state !== 'ready') return { reason: access.reason }
    if (accountId !== access.accountId) return { reason: 'wrong-account' }
    const version = ++generation
    const reply = await provider.resume(
      { accountId, threadId, sessionId, sequence, lastRun, cwd: entry.cwd },
      (event) => receive(event, version)
    )
    if ('reason' in reply) return reply
    if (version !== generation || !sameThread(before, reply.value) || reply.value.phase !== 'free') {
      await provider.close(sessionId)
      return { reason: 'wrong-session' }
    }
    reply.value.contextUsage = before.contextUsage
    attach(reply.value)
    refresh(reply.value)
    changed(entry.environment)
    return persist()
  }
  async function resume(): Promise<NativeReply<Conversation>> {
    if (current().providerId !== provider.id) return { reason: 'unsupported' }
    if (allowed && !allowed(entry.environment, entry.cwd)) return { reason: 'permission-required' }
    if (binding || closing || changes.modifying) return { reason: 'busy' }
    binding = true
    try {
      if (detaching) await detaching
      return await writer.bind(bindThread)
    } finally {
      binding = false
    }
  }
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
    draft: NativeDraft,
    guard?: () => Promise<boolean>,
    attended = false,
    currentPermission?: () => boolean
  ): Promise<NativeReply<Conversation>> {
    const previous = checkCommand(entry, draft)
    if (previous) return previous
    if (running() || binding || closing || changes.modifying) return { reason: 'busy' }
    if (current().phase !== 'free') return { reason: 'connection-lost' }
    // Die Reservierung beginnt vor der ersten Prüfung der Laufzeit.
    starting = true
    try {
      if (!attached) {
        const result = await resume()
        if ('reason' in result) return result
      }
      if (allowed && !allowed(entry.environment, entry.cwd, draft.options)) return { reason: 'permission-required' }
      const result = await startAllowed(provider, current(), draft.options)
      if ('reason' in result) return result
      const checked = await claim(draft.options.profile !== 'read-only', attended)
      if ('reason' in checked) return checked
      lease = checked.value
      writing = draft.options.profile !== 'read-only'
      if (guard && !(await guard().catch(() => false))) {
        release()
        return { reason: 'permission-required' }
      }
      return await send(draft, currentPermission)
    } finally {
      starting = false
    }
  }
  async function send(draft: NativeDraft, currentPermission?: () => boolean): Promise<NativeReply<Conversation>> {
    const { commandId, sessionId, options, references, prompt } = draft
    const { history } = entry.conversation
    const context = await prepareContext(provider, entry.cwd, contextFiles, draft, inspection.valid)
    if ('reason' in context) {
      release()
      return context
    }
    if (!attached || closing) {
      release()
      return { reason: 'connection-lost' }
    }
    if (currentPermission && !currentPermission()) {
      release()
      return { reason: 'permission-required' }
    }
    if (!acceptsPlan(entry, draft) || (allowed && !allowed(entry.environment, entry.cwd, options))) {
      release()
      return { reason: 'permission-required' }
    }
    expected = parse(runId, randomUUID())
    history.push({ commandId, prompt, references, events: [] })
    const saved = save()
    if ('reason' in saved) {
      history.pop()
      release()
      return saved
    }
    const result = await provider.start({
      sessionId,
      runId: expected,
      config: { ...options, cwd: entry.cwd },
      prompt: providerPrompt(draft),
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
  async function interrupt(input: NativeInterrupt): Promise<NativeReply<true>> {
    const state = current()
    if (state.phase !== 'active' || input.runId !== state.runId) return { reason: 'wrong-run' }
    if (state.control) return { reason: 'busy' }
    refresh({ ...state, control: 'interrupting' })
    const result = await provider.interrupt(input)
    const latest = current()
    if ('reason' in result && latest.phase === 'active' && latest.runId === state.runId) {
      if (result.reason === 'connection-lost') lost()
      else refresh({ ...latest, control: undefined })
    }
    return result
  }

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
    receive,
    subscribe,
    replay,
    changes: changes.changes,
    changeFile: changes.changeFile,
    gitStatus: changes.gitStatus,
    gitAction: changes.gitAction,
    review,
    skills,
    files: () => readBound(() => workspaceFiles(entry.cwd, contextFiles)),
    start,
    resume,
    answer: answers.answer,
    steer: (input: NativeSteer) =>
      steerTurn(provider, current(), input, attached && !closing && approvalAllowed(current())),
    interrupt,
    close,
    canDelete: () => idle() && !events.observed() && current().phase === 'ended',
    dispose,
    running,
    stop
  }
}
