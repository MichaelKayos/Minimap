import * as v from 'valibot'
import type { NativeAgentProvider, NativeReply } from '../../ports/native-agent-provider'
import type { Disposable } from '../../ports/disposable'
import type { SessionId } from '../../../shared/brands'
import { nativeEvent, type NativeEvent, type NativeSnapshot } from '../../../shared/sessions/native-session'
import type { NativeOpen, NativeResume, NativeStart } from '../../../shared/sessions/native-provider'
import { providerId } from '../../../shared/sessions/native-values'
import { listSkills } from './context'
import { createTurn } from './turn'
import { runtime, bind, status, available, type Backend } from './runtime'

const id = v.parse(providerId, 'codex')
type Emit = (event: NativeEvent) => void
type Conversation = ReturnType<typeof conversation>

function conversation(backend: Backend, input: NativeOpen | NativeResume, emit: Emit, remove: () => void) {
  const { sessionId, cwd, accountId } = input
  let sequence = 'sequence' in input ? input.sequence : 0
  let threadId = 'threadId' in input ? input.threadId : undefined
  let active: ReturnType<typeof createTurn> | undefined
  let known = new Map<string, string>()
  let current: Awaited<ReturnType<typeof server.start>> | undefined
  let busy = false
  let closed = false
  const server = runtime(backend, accountId, (message) => {
    if (!message) close('connection-lost')
    else return active?.receive(message)
  })

  function close(kind: 'closed' | 'connection-lost') {
    if (closed) return
    closed = true
    server.close()
    remove()
    if (threadId) emit({ kind, sessionId, sequence: ++sequence })
  }

  async function connect() {
    const next = await server.start()
    current = next
    if ('reason' in next || next.reused) return next
    const bound = await bind(next.rpc, cwd, threadId)
    if ('reason' in bound) {
      close('connection-lost')
      return bound
    }
    threadId = bound.value
    return next
  }

  async function open(): Promise<NativeReply<NativeSnapshot>> {
    const result = await connect()
    if ('reason' in result) return result
    if (!threadId || closed) return { reason: 'connection-lost' }
    return {
      value: {
        phase: 'free',
        sessionId,
        providerId: id,
        accountId,
        threadId,
        sequence,
        lastRun: 'lastRun' in input ? input.lastRun : null
      }
    }
  }

  async function send(input: NativeStart): Promise<NativeReply<true>> {
    const next = await connect()
    if ('reason' in next) return next
    if (!threadId || closed) return { reason: 'connection-lost' }
    const { profile, model, effort } = input.config
    const selected = next.capabilities.models.find((m) => m.id === model)
    if (!selected || !next.capabilities.profiles.includes(profile)) return { reason: 'unsupported' }
    if (effort && !selected.efforts.includes(effort)) return { reason: 'unsupported' }
    const turn = createTurn(
      input,
      next.rpc,
      threadId,
      known,
      (body) => {
        if (closed || turn !== active) return
        const event = v.safeParse(nativeEvent, { ...body, sessionId, sequence: sequence + 1, runId: input.runId })
        if (!event.success) {
          close('connection-lost')
          return
        }
        sequence++
        emit(event.output)
      },
      () => {
        active = undefined
      }
    )
    active = turn
    const result = await turn.start()
    if ('reason' in result) active = undefined
    return result
  }

  async function start(request: NativeStart): Promise<NativeReply<true>> {
    if (active || busy) return { reason: 'busy' }
    if (request.config.cwd !== cwd) return { reason: 'missing-folder' }

    busy = true
    try {
      return await send(request)
    } finally {
      busy = false
    }
  }
  async function skills(): Promise<NativeReply<string[]>> {
    if (!current || 'reason' in current || current.capabilities.features.skills !== 'confirmed')
      return { reason: 'unsupported' }
    const result = await listSkills(current.rpc, cwd)
    if ('reason' in result) return result
    known = result.value
    return { value: Array.from(known.keys()).sort() }
  }
  return { start, open, close, skills, turn: (runId: string) => (active?.runId === runId ? active : undefined) }
}

export function createCodex(backend: Backend): NativeAgentProvider & Disposable {
  const conversations = new Map<SessionId, Conversation>()
  let login = 0
  function cancel() {
    login++
    backend.access.cancel()
  }
  function disconnect() {
    cancel()
    for (const entry of conversations.values()) entry.close('closed')
  }
  async function open(input: NativeOpen | NativeResume, emit: Emit): Promise<NativeReply<NativeSnapshot>> {
    const key = input.sessionId
    if (conversations.has(key)) return { reason: 'busy' }
    const entry = conversation(backend, input, emit, () => conversations.delete(key))
    conversations.set(key, entry)
    const result = await entry.open()
    if ('reason' in result) entry.close('closed')
    return result
  }
  return {
    id,
    open,
    resume: open,
    dispose: disconnect,
    connection: () => status(backend),
    signIn: () => {
      const current = login
      return status(backend, () => current === login)
    },
    async cancelSignIn() {
      cancel()
      return { state: 'sign-in-required', subscription: false, reason: 'canceled' }
    },
    async signOut() {
      disconnect()
      const result = await backend.access.signOut()
      return {
        state: 'sign-in-required',
        subscription: false,
        reason: 'reason' in result ? result.reason : 'signed-out'
      }
    },
    capabilities: () => available(backend),
    async skills(key) {
      return conversations.get(key)?.skills() ?? { reason: 'wrong-session' }
    },
    async start(input) {
      return conversations.get(input.sessionId)?.start(input) ?? { reason: 'wrong-session' }
    },
    async interrupt(input) {
      return conversations.get(input.sessionId)?.turn(input.runId)?.interrupt() ?? { reason: 'wrong-run' }
    },
    async answer(input) {
      return conversations.get(input.sessionId)?.turn(input.runId)?.answer(input) ?? { reason: 'wrong-run' }
    },
    async close(key) {
      const entry = conversations.get(key)
      if (!entry) return { reason: 'wrong-session' }
      entry.close('closed')
      return { value: true }
    }
  }
}
