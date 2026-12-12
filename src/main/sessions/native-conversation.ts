import { randomUUID } from 'node:crypto'
import { parse } from 'valibot'
import type { NativeDraft } from '../../shared/contract/native'
import type { NativeAnswer, NativeInterrupt } from '../../shared/sessions/native-provider'
import { applyNativeEvent, type NativeEvent, type NativeSnapshot } from '../../shared/sessions/native-session'
import { runId } from '../../shared/sessions/native-values'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import type { NativeFolders } from '../ports/native-folders'
import { workspaceFiles, prepareContext, type ContextFiles } from './native-context'
import { previousCommand, refusedStart } from './native-commands'
import { createReview } from './native-review'
import type { NativeEntry } from './native-store'

type Conversation = NativeEntry['conversation']
type Listener = (event: NativeEvent) => void
type Save = (later?: boolean) => NativeReply<true>
const bufferSize = 128

/** Der Puffer hält die unveränderten Ereignisse, der Anzeigeverlauf nur kompakte Werkzeugdaten. */
function display(event: NativeEvent): NativeEvent {
  if (event.kind !== 'tool') return event
  const { diff: _diff, output, ...tool } = event.tool
  if (!output) return { ...event, tool }
  const text = output.text.slice(0, 2000)
  return { ...event, tool: { ...tool, output: { text, truncated: output.truncated || text !== output.text } } }
}

import { approvalAllowed, bounded, checkedAnswer, recoverActive, sameThread } from './native-recovery'

export type NativeConversation = ReturnType<typeof createNativeConversation>
export function createNativeConversation(
  entry: NativeEntry,
  provider: NativeAgentProvider,
  save: Save,
  folders: NativeFolders,
  changed: (root: NativeEntry['environment']) => void,
  contextFiles?: ContextFiles
) {
  const listeners = new Set<Listener>()
  const resets = new Set<(state: NativeSnapshot) => void>()
  const buffer: NativeEvent[] = []
  const answering = new Set<string>()
  const inspection = createReview(entry.cwd, contextFiles)
  for (const turn of entry.conversation.history) for (const event of turn.events) inspection.note(event)
  let starting = false
  let expected: NativeInterrupt['runId'] | undefined
  let attached = false
  let binding = false
  let lease: Disposable | undefined
  let generation = 0
  let closing = false
  let detaching: Promise<unknown> | undefined
  let finished: (() => void) | undefined
  const current = () => entry.conversation.snapshot
  function subscribe(listener: Listener, reset?: (state: NativeSnapshot) => void) {
    listeners.add(listener)
    if (reset) resets.add(reset)
    return {
      dispose() {
        listeners.delete(listener)
        if (reset) resets.delete(reset)
      }
    }
  }
  function refresh(snapshot: NativeSnapshot) {
    entry.conversation.snapshot = snapshot
    for (const listener of resets) listener(snapshot)
  }
  function replay(after: number) {
    const events = buffer.filter((event) => event.sequence > after)
    if (entry.conversation.snapshot.sequence - after !== events.length) return entry.conversation
    return { events }
  }

  function advance(event: NativeEvent, next: NativeSnapshot) {
    entry.conversation.snapshot = next
    const turn = entry.conversation.history.at(-1)
    turn?.events.push(display(event))
    inspection.note(event)
    buffer.push(event)
    if (buffer.length > bufferSize) buffer.shift()
    if (next.phase === 'ended') attached = false
    if (next.phase !== 'active') release()
    if (event.kind !== 'text-delta') entry.lastActivity = Date.now()
    save(event.kind === 'text-delta')
    if (event.kind !== 'text-delta') changed(entry.environment)
    for (const listener of listeners) listener(event)
  }

  function lost() {
    const state = current()
    const event = { kind: 'connection-lost' as const, sessionId: state.sessionId, sequence: state.sequence + 1 }
    const next = applyNativeEvent(state, event)
    if ('reason' in next) return
    generation++
    advance(event, next)
    detaching = bounded(provider.close(state.sessionId))
  }

  async function reconnect(before: Extract<NativeSnapshot, { phase: 'active' }>) {
    const version = ++generation
    refresh({ ...before, control: 'reconnecting', pending: [] })
    // Der Anbieter kann schon vor dem Nachweis das Ende des Laufs melden.
    const queued: NativeEvent[] = []
    let confirmed = false
    const restored = await recoverActive(provider, before, (event) => {
      if (version !== generation) return
      if (confirmed) receive(event, version)
      else if (queued.length < bufferSize) queued.push(event)
      else lost()
    })
    if (version !== generation || !attached) return
    if (!restored) {
      lost()
      return
    }
    answering.clear()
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
    attached = true
    entry.conversation.snapshot = snapshot
    buffer.length = 0
  }

  function release() {
    finished?.()
    finished = undefined
    expected = undefined
    lease?.dispose()
    lease = undefined
    answering.clear()
  }
  async function claim(writer: boolean): Promise<NativeReply<Disposable>> {
    const { environment, folder, cwd } = entry
    const claim = await folders.claim(environment, folder, writer)
    if ('reason' in claim) return claim
    if (claim.value.path === cwd) return claim
    claim.value.dispose()
    return { reason: 'missing-folder' }
  }
  async function files() {
    const lease = await claim(false)
    if ('reason' in lease) return lease
    try {
      return await workspaceFiles(entry.cwd, contextFiles)
    } finally {
      lease.value.dispose()
    }
  }
  async function skills(): Promise<NativeReply<string[]>> {
    if (!provider.skills) return { reason: 'unsupported' }
    if (!attached) {
      if (current().phase !== 'free') return { reason: 'connection-lost' }
      const restored = await resume()
      if ('reason' in restored) return restored
    }
    const lease = await claim(false)
    if ('reason' in lease) return lease
    try {
      return await provider.skills(entry.conversation.snapshot.sessionId)
    } finally {
      lease.value.dispose()
    }
  }
  async function review(sequence: number) {
    const event = entry.conversation.history.flatMap((turn) => turn.events).find((item) => item.sequence === sequence)
    if (!event) return { reason: 'missing' } as const
    const lease = await claim(false)
    if ('reason' in lease) return lease
    try {
      return await inspection.read(event)
    } finally {
      lease.value.dispose()
    }
  }

  async function reconnectThread(): Promise<NativeReply<Conversation>> {
    if (detaching) await detaching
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
    attach(reply.value)
    refresh(reply.value)
    changed(entry.environment)
    return persist()
  }
  async function resume(): Promise<NativeReply<Conversation>> {
    if (binding || closing) return { reason: 'busy' }
    binding = true
    const checked = await claim(false)
    try {
      if ('reason' in checked) return checked
      if (attached) return { value: entry.conversation }
      return await reconnectThread()
    } finally {
      if ('value' in checked) checked.value.dispose()
      binding = false
    }
  }
  function persist(): NativeReply<Conversation> {
    const result = save()
    return 'reason' in result ? result : { value: entry.conversation }
  }
  function running() {
    return starting || !!expected || current().phase === 'active'
  }

  async function start(draft: NativeDraft): Promise<NativeReply<Conversation>> {
    const previous = previousCommand(entry, draft.commandId)
    if (previous) return previous
    if (running() || binding || closing) return { reason: 'busy' }
    if (current().phase !== 'free') return { reason: 'connection-lost' }
    // Die Reservierung beginnt vor der ersten Prüfung der Laufzeit.
    starting = true
    try {
      if (!attached) {
        const result = await resume()
        if ('reason' in result) return result
      }
      if (draft.options.profile === 'approval') {
        const result = await approvalAllowed(provider)
        if ('reason' in result) return result
      }
      const checked = await claim(draft.options.profile === 'approval')
      if ('reason' in checked) return checked
      lease = checked.value
      return await send(draft)
    } finally {
      starting = false
    }
  }
  async function send(draft: NativeDraft): Promise<NativeReply<Conversation>> {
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
      prompt,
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

  async function answer(input: NativeAnswer): Promise<NativeReply<true>> {
    const checked = checkedAnswer(current(), input)
    if ('reason' in checked) return checked
    const pending = checked.value
    if (answering.has(input.requestId)) return { reason: 'busy' }
    answering.add(input.requestId)
    // Auch nach der RPC-Antwort bis zum bestätigten Ende nicht wiederholen.
    if (input.decision === 'approve') {
      const checkedFolder = await claim(false)
      if ('reason' in checkedFolder) {
        answering.delete(input.requestId)
        return checkedFolder
      }
      try {
        if (pending.kind === 'file') await inspection.before(input.runId, input.actionId)
      } finally {
        checkedFolder.value.dispose()
      }
      const latest = checkedAnswer(current(), input)
      if ('reason' in latest || latest.value !== pending) {
        answering.delete(input.requestId)
        return { reason: 'reason' in latest && latest.reason === 'expired' ? 'expired' : 'wrong-request' }
      }
    }
    return provider.answer(input)
  }

  async function close(): Promise<NativeReply<true>> {
    if (starting || expected || binding || entry.conversation.snapshot.phase === 'active') return { reason: 'busy' }
    if (!attached) return { reason: 'connection-lost' }
    binding = true
    try {
      const { sessionId } = entry.conversation.snapshot
      const result = await provider.close(sessionId)
      if ('value' in result && attached)
        receive({ kind: 'closed', sessionId, sequence: current().sequence + 1 }, generation)
      return result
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
  function dispose() {
    generation++
    closing = true
    release()
    listeners.clear()
    resets.clear()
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
    review,
    skills,
    files,
    start,
    resume,
    answer,
    interrupt,
    close,
    dispose,
    running,
    stop
  }
}
