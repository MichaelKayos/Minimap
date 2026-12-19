import * as v from 'valibot'
import { sameFolder } from '../../../shared/path-containment'
import { blockedRuntime, type RuntimeReport } from '../../../shared/sessions/native-runtime'
import { qualified } from './protocol'
import { accountId, threadId, type NativeReason } from '../../../shared/sessions/native-values'
import type { NativeConnection, NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { CodexAccess } from './access'
import type { Pipe } from './process'
import { createRpc, type Observer, type Rpc } from './rpc'
import { codexCapabilities } from './catalogue'
import { mailTools } from './mail-tools'

type Server = {
  verified?: boolean
  identity?: string
  version: string
  approval?: boolean
  workspace?: boolean
  connect(account: string, token: string): Promise<Pipe | undefined>
}
export interface Backend {
  isolatedProfile?(account: string, token: string): Promise<boolean>
  server(): Promise<{ reason: NativeReason; version?: string } | Server>
  access: CodexAccess
  models(token: string): Promise<NativeReply<string[]>>
  version: string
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
  if ('reason' in server) return { reason: server.reason }
  if (!server.verified) return { reason: 'incompatible' }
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

function accessKey(server: Server) {
  return JSON.stringify([server.identity, server.version, server.approval, server.workspace])
}
export async function inspectRuntime(backend: Backend): Promise<RuntimeReport> {
  const server = await backend.server()
  if ('reason' in server) return blockedRuntime(server.reason, server.version)
  if (!server.verified) return blockedRuntime('incompatible', server.version)
  return {
    version: server.version,
    protocol: server.approval && server.version === qualified ? 'approval' : 'read-only',
    reason: null
  }
}

const initialized = v.object({
  userAgent: v.pipe(v.string(), v.nonEmpty()),
  platformOs: v.literal('windows'),
  platformFamily: v.literal('windows')
})
type State = { server: Server; token: string; account: string; models: string[] }
type Refusal = { reason: NativeReason }
type Instance = { key: string; rpc: Rpc; token: string; capabilities: NativeCapabilities }
async function launch(state: State, backend: Backend, observe: Observer, mail = false): Promise<Instance | Refusal> {
  const { server, account, token, models } = state
  const pipe = await server.connect(account, token).catch(() => undefined)
  if (!pipe) return { reason: 'failed' } as const
  const rpc = createRpc(pipe, observe)
  const init = await rpc.call('initialize', {
    ...(mail && server.version === qualified && { capabilities: { experimentalApi: true } }),
    clientInfo: { name: 'Minimap', title: 'Minimap', version: backend.version }
  })
  if ('reason' in init) {
    rpc.close()
    return init
  }
  if (!v.is(initialized, init.value)) {
    rpc.close()
    return { reason: 'invalid-result' } as const
  }
  rpc.send({ method: 'initialized' })
  const data = await codexCapabilities(rpc, server.version, models)
  if ('reason' in data) {
    rpc.close()
    return data
  }
  // Nur ein separat qualifizierter Server darf das Schreibprofil anbieten.
  if (server.workspace && server.version === qualified) {
    data.value.profiles.push('workspace')
    data.value.features['workspace-write'] = 'confirmed'
  }
  if (server.approval && server.version === qualified) {
    data.value.profiles.push('approval')
    data.value.features['file-approval'] = 'confirmed'
    data.value.features['command-approval'] = 'confirmed'
  }
  return { key: accessKey(server), rpc, token, capabilities: data.value }
}

export async function available(backend: Backend) {
  const state = await check(backend)
  if ('reason' in state) return state
  const runtime = await launch(state, backend, () => undefined)
  if ('reason' in runtime) return runtime
  runtime.rpc.close()
  return { value: runtime.capabilities }
}

const thread = v.object({
  cwd: v.string(),
  approvalPolicy: v.literal('never'),
  sandbox: v.object({ type: v.literal('readOnly'), networkAccess: v.literal(false) }),
  thread: v.object({ id: threadId, modelProvider: v.literal('openai_chatgpt_plan') })
})
// Eine ID allein belegt weder das Ende eines alten Laufs noch einen freien
// Thread. Nur die bestätigte Antwort auf das Fortsetzen zählt.
const idle = v.object({
  thread: v.object({
    status: v.object({ type: v.literal('idle') }),
    turns: v.array(v.object({ status: v.picklist(['completed', 'failed', 'interrupted']) }))
  })
})
export async function bind(
  rpc: Rpc,
  cwd: string,
  id?: string,
  mail = false
): Promise<NativeReply<v.InferOutput<typeof threadId>>> {
  if (id && !(await rpc.claim(id))) return { reason: 'busy' }
  const params = { sandbox: 'read-only', approvalPolicy: 'never', cwd, modelProvider: 'openai_chatgpt_plan' }
  const result = id
    ? await rpc.call('thread/resume', { ...params, threadId: id })
    : await rpc.call('thread/start', { ...params, ...(mail && { dynamicTools: mailTools }) })
  if ('reason' in result) return result
  const parsed = v.safeParse(thread, result.value)
  if (!parsed.success) return { reason: 'invalid-result' } as const
  if (!sameFolder(cwd, parsed.output.cwd, 'win32')) return { reason: 'missing-folder' } as const
  if (id && parsed.output.thread.id !== id) return { reason: 'wrong-session' } as const
  if (id && !v.is(idle, result.value)) return { reason: 'unclear' }
  if (!id && !(await rpc.claim(parsed.output.thread.id))) return { reason: 'busy' }
  return { value: parsed.output.thread.id }
}

/** Ein Zeitlimit beendet das Warten des Aufrufers. Die Sperre gilt weiter. */
async function exited(pending: Promise<void>) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      pending.then(() => true),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), 2000)
      })
    ])
  } finally {
    clearTimeout(timer)
  }
}

export function runtime(backend: Backend, account: string, observe: Observer, mail = false) {
  let current: Instance | undefined
  let closed = false
  let retiring = Promise.resolve()
  function retire() {
    const previous = current
    current = undefined
    if (previous) {
      retiring = previous.rpc.exited
      previous.rpc.close()
    }
    return retiring
  }
  function close() {
    closed = true
    return retire()
  }
  async function start(): Promise<(Instance & { reused: boolean }) | Refusal> {
    const state = await check(backend)
    if ('reason' in state) return state
    if (account !== state.account) return { reason: 'wrong-account' } as const
    if (closed) return { reason: 'connection-lost' } as const
    if (current?.token === state.token && current.key === accessKey(state.server)) {
      // Das Konto kann bei unverändertem Token Modelle verlieren.
      const models = current.capabilities.models.filter((item) => state.models.includes(item.id))
      return { ...current, capabilities: { ...current.capabilities, models }, reused: true }
    }
    if (!(await exited(retire())) || closed) return { reason: 'connection-lost' }
    const next = await launch(
      state,
      backend,
      (message) => {
        if (current && message && JSON.stringify(message).includes(state.token)) {
          current.rpc.close()
          return
        }
        return current && observe(message)
      },
      mail
    )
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
