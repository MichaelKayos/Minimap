import * as v from 'valibot'
import type { NativeAgentProvider, NativeReply } from '../../src/main/ports/native-agent-provider'
import type { SessionId } from '../../src/shared/brands'
import type { NativeConnection, NativeOpen, NativeResume, NativeStart } from '../../src/shared/sessions/native-provider'
import {
  applyNativeEvent,
  nativeEvent,
  nativeSnapshot,
  type NativeEvent,
  type NativeSnapshot
} from '../../src/shared/sessions/native-session'
import { accountId, providerId } from '../../src/shared/sessions/native-values'

type Emit = (event: NativeEvent) => void
interface Conversation {
  state: NativeSnapshot
  emit: Emit
}

function send(conversation: Conversation, fields: object) {
  const { state } = conversation
  const event = v.parse(nativeEvent, { sessionId: state.sessionId, sequence: state.sequence + 1, ...fields })
  conversation.state = v.parse(nativeSnapshot, applyNativeEvent(state, event))
  conversation.emit(event)
}

/**
 * Wie der Fake einen Auftrag zur Verdichtung beantwortet (Ticket 71); ohne Angabe kann er keine.
 * `complete` und `twice` bestätigen ihn (einmal oder doppelt), `interrupt` meldet einen Abbruch,
 * `silent` nimmt ihn an und meldet nichts, `refuse` lehnt ab, `unclear` antwortet ungewiss.
 */
export type FakeCompaction = 'complete' | 'twice' | 'interrupt' | 'silent' | 'refuse' | 'unclear'

/** Antwortet selbst auf einen Turn; `finish` beendet ihn mit Text. */
type FakeResponder = (input: NativeStart, finish: (text: string) => void) => void

export function fakeNativeProvider(
  /** `thinking`: nur eine Überlegung, dann wartet der Lauf (native-agent-sessions/56). */
  mode: 'question' | 'complete' | 'wait' | 'thinking' = 'question',
  name = 'fake',
  /** Eine Art des Verdichtens (M15) oder eine eigene Antwort auf jeden Turn (Mail). */
  option?: FakeCompaction | FakeResponder
): NativeAgentProvider & { report(sessionId: SessionId, fields: object): void } {
  const compaction = typeof option === 'string' ? option : undefined
  const respond = typeof option === 'function' ? option : undefined
  const conversations = new Map<SessionId, Conversation>()
  const id = v.parse(providerId, name)
  const account = v.parse(accountId, 'local')
  const ready: NativeConnection = { state: 'ready', subscription: true, accountId: account }
  let connection: NativeConnection = ready

  function open(input: NativeOpen | NativeResume, emit: Emit): NativeReply<NativeSnapshot> {
    if (connection.state !== 'ready') return { reason: 'signed-out' }
    if (input.accountId !== account) return { reason: 'wrong-account' }
    // Nach einem Abriss ist das Gespräch frei wie beim Claude-Adapter (remote-control/55).
    const known = conversations.get(input.sessionId)
    if (known && known.state.phase !== 'ended') return { reason: 'busy' }
    const binding = 'threadId' in input ? input : { threadId: 'thread-' + input.sessionId, sequence: 0, lastRun: null }
    const { threadId, sequence, lastRun } = binding
    const state = v.parse(nativeSnapshot, {
      sessionId: input.sessionId,
      providerId: id,
      accountId: account,
      threadId,
      sequence,
      lastRun,
      phase: 'free'
    })
    conversations.set(input.sessionId, { state, emit })
    return { value: state }
  }
  function startableOf(
    input: NativeStart
  ): { reason: 'wrong-session' | 'signed-out' | 'busy' } | { conversation: Conversation } {
    const conversation = conversations.get(input.sessionId)
    if (!conversation) return { reason: 'wrong-session' }
    if (connection.state !== 'ready') return { reason: 'signed-out' }
    if (conversation.state.phase !== 'free' || conversation.state.lastRun?.runId === input.runId)
      return { reason: 'busy' }
    return { conversation }
  }

  /** Der Lauf nach `mode`: nur eine Überlegung, sonst Text, dann Frage oder Abschluss. */
  function play(conversation: Conversation, runId: NativeStart['runId']): void {
    if (mode === 'thinking') {
      for (const [text, observedAt] of [
        ['', 1000],
        ['Plan', 1400],
        ['', 2000]
      ] as const)
        send(conversation, { kind: 'reasoning', runId, text, observedAt })
      return
    }
    send(conversation, { kind: 'text-delta', runId, text: 'Hallo' })
    if (mode === 'question')
      send(conversation, {
        kind: 'requested',
        runId,
        request: { kind: 'question', requestId: 'q', actionId: 'a', subject: 'Weiter?' }
      })
    if (mode === 'complete') send(conversation, { kind: 'completed', runId })
  }

  return {
    id,
    /** Meldet ein Ereignis wie der Anbieter, mit fortlaufender Nummer (nur für Tests). */
    report(sessionId: SessionId, fields: object) {
      const conversation = conversations.get(sessionId)
      if (conversation) send(conversation, fields)
    },
    async connection() {
      return connection
    },
    async signIn() {
      connection = ready
      return connection
    },
    async cancelSignIn() {
      return connection
    },
    async signOut() {
      connection = { state: 'sign-in-required', subscription: false, reason: 'signed-out' }
      return connection
    },
    async capabilities() {
      return {
        value: {
          version: '1',
          models: [{ id: 'm', efforts: ['low'], defaultEffort: 'low' }],
          profiles: ['read-only'],
          features: {
            stream: 'confirmed',
            sandbox: 'confirmed',
            interrupt: 'confirmed',
            resume: 'confirmed',
            history: 'confirmed',
            skills: 'unconfirmed',
            ...(compaction && {
              'compaction-observe': 'confirmed',
              'compaction-request': 'confirmed',
              'compaction-completion': 'confirmed'
            })
          }
        }
      }
    },
    async open(input, emit) {
      return open(input, emit)
    },
    async resume(input, emit) {
      return open(input, emit)
    },
    async start(input) {
      const startable = startableOf(input)
      if ('reason' in startable) return startable
      const { conversation } = startable
      send(conversation, { kind: 'started', runId: input.runId, config: input.config })
      if (respond) {
        respond(input, (text) => {
          if (conversation.state.phase !== 'active' || conversation.state.runId !== input.runId) return
          send(conversation, { kind: 'text-delta', runId: input.runId, text })
          send(conversation, { kind: 'completed', runId: input.runId })
        })
        return { value: true }
      }
      play(conversation, input.runId)
      return { value: true }
    },
    async interrupt({ sessionId, runId }) {
      const conversation = conversations.get(sessionId)
      if (conversation?.state.phase !== 'active' || conversation.state.runId !== runId) return { reason: 'wrong-run' }
      send(conversation, { kind: 'interrupted', runId })
      return { value: true }
    },
    async answer({ sessionId, runId, actionId, requestId, subject, decision }) {
      const conversation = conversations.get(sessionId)
      if (conversation?.state.phase !== 'active' || conversation.state.runId !== runId) return { reason: 'wrong-run' }
      const pending = conversation.state.pending[0]
      if (
        !pending ||
        pending.requestId !== requestId ||
        pending.actionId !== actionId ||
        pending.subject !== subject ||
        decision === 'approve'
      )
        return { reason: 'wrong-request' }
      send(conversation, { kind: 'resolved', runId, actionId, requestId, decision })
      send(conversation, { kind: 'completed', runId })
      return { value: true }
    },
    ...(compaction && {
      async compact({ sessionId, requestId }: { sessionId: SessionId; requestId: string }) {
        const conversation = conversations.get(sessionId)
        if (!conversation) return { reason: 'wrong-session' as const }
        if (compaction === 'refuse') return { reason: 'unsupported' as const }
        if (compaction === 'unclear') return { reason: 'unclear' as const }
        const report = (outcome: string) => send(conversation, { kind: 'compacted', requestId, outcome })
        if (compaction === 'interrupt') report('interrupted')
        if (compaction === 'complete' || compaction === 'twice') report('completed')
        if (compaction === 'twice') report('completed')
        return { value: true as const }
      }
    }),
    async close(sessionId) {
      const conversation = conversations.get(sessionId)
      if (!conversation) return { reason: 'wrong-session' }
      conversations.delete(sessionId)
      if (conversation.state.phase !== 'ended') send(conversation, { kind: 'closed' })
      return { value: true }
    }
  }
}
