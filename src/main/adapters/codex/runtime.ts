import * as v from 'valibot'
import { accountId, threadId, type NativeReason } from '../../../shared/sessions/native-values'
import type { NativeConnection, NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { CodexAccess } from './access'
import type { Pipe } from './process'
import { createRpc, type Message, type Rpc } from './rpc'
import { capabilities } from './catalogue'

type Server = { version: string; connect(account: string, token: string): Promise<Pipe> }
export interface Backend {
  server(): Promise<{ reason: NativeReason } | Server>
  access: CodexAccess
  models(token: string): Promise<NativeReply<string[]>>
  version: string
  approval: boolean
}

function disconnected(reason: NativeReason): NativeConnection {
  if (reason === 'not-installed') return { subscription: false, reason, state: 'missing' }
  if (reason === 'incompatible') return { subscription: false, reason, state: 'incompatible' }
  if (reason === 'busy') return { subscription: false, reason, state: 'signing-in' }
  const login = ['expired', 'revoked', 'signed-out', 'canceled', 'not-entitled', 'wrong-account'].includes(reason)
  return { subscription: false, reason, state: login ? 'sign-in-required' : 'unavailable' }
}
async function check(backend: Backend, login?: () => boolean): Promise<State | Refusal> {
  const server = await backend.server()
  if (login && !login()) return { reason: 'canceled' } as const
  if ('reason' in server) return server
  if (backend.access.signingIn()) return { reason: 'busy' } as const
  const auth = login ? await backend.access.signIn() : await backend.access.current()
  if ('reason' in auth) return auth
  const models = await backend.models(auth.token)
  if ('reason' in models) return models
  return { server, ...auth, models: models.value }
}

export async function status(backend: Backend, login?: () => boolean): Promise<NativeConnection> {
  const state = await check(backend, login)
  if ('reason' in state) return disconnected(state.reason)
  return { state: 'ready', subscription: true, accountId: v.parse(accountId, state.account) }
}

type State = { server: Server; token: string; account: string; models: string[] }
type Refusal = { reason: NativeReason }
type Instance = { rpc: Rpc; token: string; capabilities: NativeCapabilities }
async function launch(
  state: State,
  backend: Backend,
  observe: (message: Message | null) => void
): Promise<Instance | Refusal> {
  const { server, account, token, models } = state
  const pipe = await server.connect(account, token).catch(() => undefined)
  if (!pipe) return { reason: 'failed' } as const
  const rpc = createRpc(pipe, observe)
  const init = await rpc.call('initialize', {
    clientInfo: { name: 'Minimap', title: 'Minimap', version: backend.version }
  })
  if ('reason' in init) {
    rpc.close()
    return init
  }
  rpc.send({ method: 'initialized' })
  const data = await capabilities(rpc, server.version, models)
  if ('reason' in data) {
    rpc.close()
    return data
  }
  if (backend.approval) {
    data.value.profiles.push('approval')
    data.value.features['file-approval'] = 'confirmed'
    data.value.features['command-approval'] = 'confirmed'
  }
  return { rpc, token, capabilities: data.value }
}

export async function available(backend: Backend) {
  const state = await check(backend)
  if ('reason' in state) return state
  const runtime = await launch(state, backend, () => undefined)
  if ('reason' in runtime) return runtime
  runtime.rpc.close()
  return { value: runtime.capabilities }
}

const thread = v.object({ thread: v.object({ id: threadId, modelProvider: v.literal('openai_chatgpt_plan') }) })
export async function bind(rpc: Rpc, cwd: string, id?: string): Promise<NativeReply<v.InferOutput<typeof threadId>>> {
  const params = { sandbox: 'read-only', approvalPolicy: 'never', cwd, modelProvider: 'openai_chatgpt_plan' }
  const result = id
    ? await rpc.call('thread/resume', { ...params, threadId: id })
    : await rpc.call('thread/start', params)
  if ('reason' in result) return result
  const parsed = v.safeParse(thread, result.value)
  if (!parsed.success) return { reason: 'invalid-result' } as const
  if (id && parsed.output.thread.id !== id) return { reason: 'wrong-session' } as const
  return { value: parsed.output.thread.id }
}

export function runtime(backend: Backend, account: string, observe: (message: Message | null) => void) {
  let current: Instance | undefined
  let closed = false
  function close() {
    closed = true
    const previous = current
    current = undefined
    previous?.rpc.close()
  }
  async function start(): Promise<(Instance & { reused: boolean }) | Refusal> {
    const state = await check(backend)
    if ('reason' in state) return state
    if (account !== state.account) return { reason: 'wrong-account' } as const
    if (closed) return { reason: 'connection-lost' } as const
    if (current?.token === state.token) return { ...current, reused: true }
    const previous = current
    current = undefined
    previous?.rpc.close()
    const next = await launch(state, backend, (message) => {
      if (current && message && JSON.stringify(message).includes(state.token)) {
        current.rpc.close()
        return
      }
      if (current) observe(message)
    })
    if ('reason' in next) return next
    if (closed) {
      next.rpc.close()
      return { reason: 'connection-lost' } as const
    }
    current = next
    return { ...next, reused: false }
  }
  return { start, close }
}
