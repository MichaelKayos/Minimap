import { randomUUID } from 'node:crypto'
import { parse } from 'valibot'
import type { NativeDraft } from '../../shared/contract/native'
import type { NativeAnswer, NativeInterrupt } from '../../shared/sessions/native-provider'
import { applyNativeEvent, type NativeEvent, type NativeSnapshot } from '../../shared/sessions/native-session'
import { runId } from '../../shared/sessions/native-values'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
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

export class NativeConversation {
  private readonly listeners = new Set<Listener>()
  private readonly buffer: NativeEvent[] = []
  private readonly answering = new Set<string>()
  private starting = false
  private expected: NativeInterrupt['runId'] | undefined
  private attached = false
  private binding = false

  readonly entry: NativeEntry
  private readonly provider: NativeAgentProvider
  private readonly save: Save

  private readonly changed: (root: NativeEntry['environment']) => void
  constructor(
    entry: NativeEntry,
    provider: NativeAgentProvider,
    save: Save,
    changed: (root: NativeEntry['environment']) => void
  ) {
    this.changed = changed
    this.entry = entry
    this.provider = provider
    this.save = save
  }
  get snapshot() {
    return this.entry.conversation.snapshot
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener)
    return { dispose: () => void this.listeners.delete(listener) }
  }

  replay(after: number) {
    const events = this.buffer.filter((event) => event.sequence > after)
    if (this.snapshot.sequence - after !== events.length) return this.entry.conversation
    return { events }
  }

  private advance(event: NativeEvent, next: NativeSnapshot) {
    this.entry.conversation.snapshot = next
    const turn = this.entry.conversation.history.at(-1)
    turn?.events.push(display(event))
    this.buffer.push(event)
    if (this.buffer.length > bufferSize) this.buffer.shift()
    if (next.phase === 'ended') this.attached = false
    if (next.phase !== 'active') this.expected = undefined
    if (event.kind !== 'text-delta') this.entry.lastActivity = Date.now()
    this.save(event.kind === 'text-delta')
    if (event.kind !== 'text-delta') this.changed(this.entry.environment)
    for (const listener of this.listeners) listener(event)
  }

  receive = (event: NativeEvent): void => {
    if (!this.attached) return
    if (event.kind === 'started' && event.runId !== this.expected) return
    const next = applyNativeEvent(this.snapshot, event)
    if ('reason' in next) {
      if (next.reason === 'gap') this.lost()
      return
    }
    this.advance(event, next)
  }

  private lost() {
    const { sessionId, sequence } = this.snapshot
    this.receive({ kind: 'connection-lost', sessionId, sequence: sequence + 1 })
  }

  attach(snapshot: NativeSnapshot) {
    this.attached = true
    this.entry.conversation.snapshot = snapshot
    this.buffer.length = 0
  }

  async resume(): Promise<NativeReply<Conversation>> {
    if (this.attached) return { value: this.entry.conversation }
    if (this.binding) return { reason: 'busy' }
    this.binding = true
    try {
      const { providerId, accountId, threadId, sessionId, sequence, lastRun } = this.snapshot
      if (providerId !== this.provider.id) return { reason: 'unsupported' }
      const access = await this.provider.connection()
      if (access.state !== 'ready') return { reason: access.reason }
      if (accountId !== access.accountId) return { reason: 'wrong-account' }
      const reply = await this.provider.resume(
        { accountId, threadId, sessionId, sequence, lastRun, cwd: this.entry.cwd },
        this.receive
      )
      if ('reason' in reply) return reply
      const state = reply.value
      if (
        state.sessionId !== sessionId ||
        state.threadId !== threadId ||
        state.accountId !== accountId ||
        state.providerId !== providerId ||
        state.sequence < sequence
      )
        return { reason: 'wrong-session' }
      this.attach(state)
      this.changed(this.entry.environment)
      return this.saved()
    } finally {
      this.binding = false
    }
  }

  private saved(): NativeReply<Conversation> {
    const saved = this.save()
    return 'reason' in saved ? saved : { value: this.entry.conversation }
  }

  async start(draft: NativeDraft): Promise<NativeReply<Conversation>> {
    const { sessionId, commandId, prompt, options, references } = draft
    const { history } = this.entry.conversation
    if (history.some((turn) => turn.commandId === commandId)) return { value: this.entry.conversation }
    if (this.starting || this.expected || this.binding || this.snapshot.phase === 'active') return { reason: 'busy' }
    if (!this.attached || this.snapshot.phase !== 'free') return { reason: 'connection-lost' }
    if (options.profile !== 'read-only' || references.some((reference) => reference.kind !== 'quote'))
      return { reason: 'unsupported' }
    // Vor Anbieteraufruf und erstem await gehört der Platz bereits diesem Auftrag.
    this.starting = true
    this.expected = parse(runId, randomUUID())
    history.push({ commandId, prompt, references, events: [] })
    try {
      const saved = this.save()
      if ('reason' in saved) {
        history.pop()
        this.expected = undefined
        return saved
      }
      const result = await this.provider.start({
        sessionId,
        runId: this.expected,
        config: { ...options, cwd: this.entry.cwd },
        prompt,
        references
      })
      if ('reason' in result) {
        if (this.snapshot.phase === 'free') this.expected = undefined
        return result
      }
      return this.saved()
    } finally {
      this.starting = false
    }
  }

  interrupt(input: NativeInterrupt): Promise<NativeReply<true>> | NativeReply<true> {
    const state = this.snapshot
    if (state.phase !== 'active' || input.runId !== state.runId) return { reason: 'wrong-run' }
    return this.provider.interrupt(input)
  }

  async answer(input: NativeAnswer): Promise<NativeReply<true>> {
    const state = this.snapshot
    if (state.phase !== 'active' || input.runId !== state.runId) return { reason: 'wrong-run' }
    const pending = state.pending.find((item) => item.requestId === input.requestId)
    if (!pending || pending.actionId !== input.actionId || pending.subject !== input.subject)
      return { reason: 'wrong-request' }
    if (input.decision === 'approve' || (input.decision === 'reply' && pending.kind !== 'question'))
      return { reason: 'unsupported' }
    if (this.answering.has(input.requestId)) return { reason: 'busy' }
    this.answering.add(input.requestId)
    try {
      return await this.provider.answer(input)
    } finally {
      this.answering.delete(input.requestId)
    }
  }

  async close(): Promise<NativeReply<true>> {
    if (this.starting || this.expected || this.binding || this.snapshot.phase === 'active') return { reason: 'busy' }
    if (!this.attached) return { reason: 'connection-lost' }
    this.binding = true
    try {
      const { sessionId } = this.snapshot
      const result = await this.provider.close(sessionId)
      if ('value' in result && this.attached)
        this.receive({ kind: 'closed', sessionId, sequence: this.snapshot.sequence + 1 })
      return result
    } finally {
      this.binding = false
    }
  }

  dispose() {
    this.listeners.clear()
    this.attached = false
  }
}
