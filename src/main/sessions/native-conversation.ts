import type { NativeInterrupt, NativeSteer } from '../../shared/sessions/native-provider'
import { applyNativeEvent, type NativeEvent, type NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import type { NativeFolders } from '../ports/native-folders'
import { harnessRuntime } from './harness-runtime'
import { nativeTurns } from './native-turns'
import type { ContextFiles } from './native-context'
import { nativeReads } from './native-reads'
import { commandStartGuard, steerTurn, interruptRun } from './native-commands'
import { createReview } from './native-review'
import { nativeChanges } from './native-changes'
import type { NativeIndex } from '../ports/native-index'
import { expiredRequests, type NativeEntry } from './native-store'
import type { SessionOwnership } from '../providers'
import { nativeWriter, claimConversationFolder } from './native-writer'
import { nativeEvents, strays } from './native-events'
import { nativeFirstMessage } from './native-first-message'
import type { SessionEventSource } from './session-events'
import { bounded, recoverActive, reattached, resumeThread, sameThread } from './native-recovery'
import { heldEvents } from './native-held-events'
import { nativeAnswers } from './native-answers'
import { observeGitActions, type NativeObserver } from './native-observer'
import { acceptChangedLogin, conversationAccess, resumeRefusal, type NativeAccess } from './native-access'
import { nativeAllowances } from './native-allowance'
import { nativeCompactions } from './native-compactions'
import type { SaveEntry } from './native-persistence'

type Conversation = NativeEntry['conversation']

export type NativeConversation = ReturnType<typeof createNativeConversation>
export function createNativeConversation(
  entry: NativeEntry,
  provider: NativeAgentProvider,
  store: SaveEntry,
  folders: NativeFolders,
  changed: (root: NativeEntry['environment']) => void,
  ownership: SessionOwnership,
  contextFiles?: ContextFiles,
  index?: NativeIndex,
  access?: NativeAccess,
  observe?: NativeObserver,
  sessions?: Pick<SessionEventSource, 'watchNative'>,
  service?: import('./session-service').SessionService
) {
  const { allowed, denied } = conversationAccess(entry, access)
  const save = () => store(entry)
  const events = nativeEvents(entry, sessions)
  const { subscribe, replay, refresh } = events
  const inspection = createReview(entry.cwd, contextFiles)
  const running = () => starting || !!expected || current().phase === 'active'
  const changes = nativeChanges(entry, contextFiles, index, claim, () => binding || closing || running())
  for (const turn of entry.conversation.history) for (const event of turn.events) inspection.note(event)
  let starting = false
  let expected: NativeInterrupt['runId'] | undefined
  let attached = false
  let binding = false
  let lease: Disposable | undefined
  let generation = 0
  let interrupting: { runId: string; by: string } | undefined
  let closing = false
  let detaching: Promise<unknown> | undefined
  let finished: (() => void) | undefined
  const current = () => entry.conversation.snapshot
  const harness = harnessRuntime(provider, () => lost())
  const writer = nativeWriter(ownership, current)
  const first = nativeFirstMessage({ entry, provider, writer, refresh, save }, () => attached, lost)
  const compactions = nativeCompactions(entry, provider, {
    current,
    attached: () => attached,
    resume,
    idle: () => idling(),
    refusal: () => (allowed() ? undefined : denied()),
    save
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
    ...nativeAllowances(entry, save, contextFiles)
  })

  function advance(confirmed: NativeEvent, next: NativeSnapshot) {
    const event = answers.settle(current(), confirmed)
    const compacted = compactions.note(event, current(), next)
    harness.changed(next)
    entry.conversation.snapshot = next
    const transient = events.record(event)
    inspection.note(event)
    changes.points.note(event)
    first.note(event)
    if (next.phase === 'ended') attached = false
    if (event.kind === 'connection-lost' && lease) {
      detaching = bounded(writer.retire(provider, lease))
      lease = undefined
    }
    if (event.kind === 'closed') writer.closed()
    if (next.phase === 'ended') writer.cancel()
    // Der Anbieter darf die Unterbrechung noch im Aufruf bestätigen, vor der Antwort.
    if (event.kind === 'interrupted' && interrupting?.runId === event.runId) writer.takeover(interrupting.by)
    if (next.phase === 'free' && !starting) writer.finish()
    if (next.phase !== 'active') release()
    if (!transient) entry.lastActivity = Date.now()
    store(entry, { later: transient, event: true })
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

  function recoveryFailed(before: Extract<NativeSnapshot, { phase: 'active' }>, restart: boolean, version: number) {
    if (restart) {
      refresh(before)
      for (const event of expiredRequests(before)) receive(event, version)
    }
    lost()
  }

  async function reconnect(before: Extract<NativeSnapshot, { phase: 'active' }>, restart = false) {
    const version = ++generation
    refresh({ ...before, control: 'reconnecting', pending: [] })
    const events = heldEvents(version, () => generation, receive, lost)
    const restored = await recoverActive(provider, before, events.emit)
    if (version !== generation || !attached) return
    if (!restored) return recoveryFailed(before, restart, version)
    if (restart) {
      const folder = await claim(before.config.profile !== 'read-only')
      if ('reason' in folder) return lost()
      if (version !== generation || !attached) {
        folder.value.dispose()
        return
      }
      service?.reports.recovered(before.sessionId)
      if (!writer.reserve()) {
        folder.value.dispose()
        return lost()
      }
      lease = folder.value
      writer.begin('interactive')
      harness.resume(before)
    }
    answers.recovered(restored)
    events.release()
    changed(entry.environment)
  }

  // Nur eine Bestätigung desselben laufenden Threads darf die gespeicherte Freigabe wieder öffnen.
  const interrupted = current()
  if (interrupted.phase === 'active' && interrupted.pending.length && provider.recover) {
    attached = true
    void reconnect(interrupted, true)
  }
  function receive(raw: NativeEvent, source = 0): void {
    if (!attached || source !== generation) return
    const event = answers.arriving(raw)
    const state = current()
    if (strays(event, state, expected)) return
    if (event.kind === 'completed') answers.withdraw()
    const next = applyNativeEvent(current(), event)
    if ('reason' in next) {
      if (next.reason === 'gap') lost()
      return
    }
    if (state.phase === 'active') {
      if (event.kind === 'connection-lost' && provider.recover && !state.control && !closing)
        return void reconnect(state)
      if (event.kind === 'completed' && state.control === 'interrupting') return lost()
    }
    advance(event, next)
  }
  function attach(snapshot: NativeSnapshot, pending?: import('../providers').WriterLease) {
    if (!writer.reserve(pending)) return false
    attached = true
    entry.conversation.snapshot = snapshot
    compactions.attached()
    events.reset()
    return true
  }

  function release() {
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
  async function resume(decision?: import('./session-service').SessionDecision): Promise<NativeReply<Conversation>> {
    if (current().providerId !== provider.id) return { reason: 'unsupported' }
    if (!allowed()) return denied()
    if (binding || closing || changes.modifying) return { reason: 'busy' }
    binding = true
    try {
      const id = current().sessionId
      await Promise.all([detaching, first.settled()])
      if (!allowed()) return denied()
      const refusal = service && (await resumeRefusal(service, id, decision))
      if (refusal) return refusal
      if (!allowed() || (decision && !decision.current())) return denied()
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

  const start = nativeTurns({
    harness,
    entry,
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
    lost,
    persist,
    markFirst: service?.commands.markFirst,
    blocked: () => closing || changes.modifying,
    attached: () => attached && !closing,
    starting: (value) => {
      starting = value
      // Eine synchrone Unterbrechung kann den Zaun bereits vor der Rückkehr von start wechseln.
      if (!value && !running() && current().phase === 'free') writer.finish()
    },
    expectRun: (id) => {
      expected = id
    },
    hold: (folder) => {
      lease = folder
    }
  })
  async function interrupt(input: NativeInterrupt, by?: string) {
    const previous = current()
    const claim =
      by && previous.phase === 'active' && !previous.control && previous.runId === input.runId
        ? { by, runId: input.runId }
        : undefined
    if (claim) interrupting = claim
    try {
      const reply = await interruptRun(harness, current, refresh, lost, input)
      const state = current()
      if (by && 'value' in reply && state.phase === 'active' && state.runId === input.runId) writer.takeover(by)
      return reply
    } finally {
      if (claim && interrupting === claim) interrupting = undefined
    }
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
    writer.cancel()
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
    writer.cancel()
    // Ein ruhender Chat hat keinen laufenden Prozessauftrag. Unklare Abbrüche bleiben gesperrt.
    if (idle() && current().phase === 'free') writer.closed()
    generation++
    closing = true
    release()
    harness.dispose()
    events.dispose()
    attached = false
  }
  return {
    entry,
    userWritten: () => service?.commands.userWritten(current().sessionId),
    registerBlocked: () => service?.read.registerBlocked(current().sessionId) === true,
    unconfirmed: () => writer.retiring() || service?.read.get(current().sessionId)?.lifecycle === 'unclear',
    writer: writer.holder,
    permits: allowed,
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
    prepareStart: commandStartGuard(),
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
