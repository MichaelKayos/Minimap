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

export function fakeNativeProvider(
  mode: 'question' | 'complete' | 'wait' = 'question',
  name = 'fake',
  respond?: (input: NativeStart, finish: (text: string) => void) => void
): NativeAgentProvider {
  const conversations = new Map<SessionId, Conversation>()
  const id = v.parse(providerId, name)
  const account = v.parse(accountId, 'local')
  const ready: NativeConnection = { state: 'ready', subscription: true, accountId: account }
  let connection: NativeConnection = ready

  function open(input: NativeOpen | NativeResume, emit: Emit): NativeReply<NativeSnapshot> {
    if (connection.state !== 'ready') return { reason: 'signed-out' }
    if (input.accountId !== account) return { reason: 'wrong-account' }
    if (conversations.has(input.sessionId)) return { reason: 'busy' }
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
  return {
    id,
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
            skills: 'unconfirmed'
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
      const { sessionId, runId, config } = input
      const conversation = conversations.get(sessionId)
      if (!conversation) return { reason: 'wrong-session' }
      if (connection.state !== 'ready') return { reason: 'signed-out' }
      if (conversation.state.phase !== 'free' || conversation.state.lastRun?.runId === runId) return { reason: 'busy' }
      send(conversation, { kind: 'started', runId, config })
      if (respond) {
        respond(input, (text) => {
          if (conversation.state.phase !== 'active' || conversation.state.runId !== runId) return
          send(conversation, { kind: 'text-delta', runId, text })
          send(conversation, { kind: 'completed', runId })
        })
        return { value: true }
      }
      send(conversation, { kind: 'text-delta', runId, text: 'Hallo' })
      if (mode === 'question')
        send(conversation, {
          kind: 'requested',
          runId,
          request: { kind: 'question', requestId: 'q', actionId: 'a', subject: 'Weiter?' }
        })
      if (mode === 'complete') send(conversation, { kind: 'completed', runId })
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
    async close(sessionId) {
      const conversation = conversations.get(sessionId)
      if (!conversation) return { reason: 'wrong-session' }
      conversations.delete(sessionId)
      send(conversation, { kind: 'closed' })
      return { value: true }
    }
  }
}
