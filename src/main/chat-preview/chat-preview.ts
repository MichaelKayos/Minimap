import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { DevScript, PreviewRequest, PreviewState } from '../../shared/sessions/native-preview'
import { devOriginOf } from '../../shared/browser-policy'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeFolders } from '../ports/native-folders'
import type { WindowConnection } from '../ports/connection'
import type { Disposable } from '../ports/disposable'
import type { ConnectionScope } from '../page/connection-scope'
import { previewAgent } from './preview-agent'
import { previewGuests, type GuestParts } from './preview-guests'
import { devServer, devScripts, type DevHost } from './dev-server'

type Parts = GuestParts & DevHost & { folders: NativeFolders }
type Owner = { environment: AbsolutePath; cwd: AbsolutePath; folder?: string | undefined }
type Binding = Owner & {
  sessionId: SessionId
  scope: ConnectionScope
  page: WindowConnection
  allowed: (write: boolean) => boolean
}
type Runtime = ReturnType<typeof devServer>
type Server = { scope: ConnectionScope; runtime: Runtime; allowed: () => boolean; stop: () => void }
type Output = Pick<PreviewState, 'server' | 'output'>
const denied = { reason: 'permission-required' } as const
const missing = { reason: 'missing' } as const
const busy = { reason: 'busy' } as const
const failed = { reason: 'failed' } as const
const invalid = { reason: 'invalid-input' } as const
const idle: Output = { server: 'stopped', output: '' }

function processes(parts: Parts) {
  const servers = new Map<SessionId, Server>()
  // Nach Ablauf behält nur dieses Fenster die letzten Ausgaben. Es blockiert
  // weder die Session noch einen Start in einem anderen Fenster.
  const logs = new WeakMap<ConnectionScope, Map<SessionId, Output>>()
  function remember({ scope, sessionId }: Binding, runtime: Runtime) {
    if (!scope.alive) return
    const past = logs.get(scope) ?? new Map<SessionId, Output>()
    past.delete(sessionId)
    if (past.size >= 8) past.delete(past.keys().next().value!)
    past.set(sessionId, { server: runtime.state, output: runtime.output })
    logs.set(scope, past)
  }
  function output({ scope, sessionId }: Binding): Output {
    const server = servers.get(sessionId)
    if (server?.scope !== scope) return logs.get(scope)?.get(sessionId) ?? idle
    const runtime = server.runtime
    return { server: runtime.running ? runtime.state : 'starting', output: runtime.output }
  }
  // Die Reservierung beginnt vor dem ersten await. Stoppen während des
  // Dateizugriffs oder des PTY-Starts darf keinen späten Start hinterlassen.
  function reserve(binding: Binding) {
    const { scope, sessionId, allowed } = binding
    let canceled = false
    const runtime = devServer(parts, end)
    function end() {
      scope.disown(cleanup)
      if (servers.get(sessionId) !== item) return
      servers.delete(sessionId)
      remember(binding, runtime)
    }
    function stop() {
      canceled = true
      if (runtime.running) runtime.stop()
      else end()
    }
    const item: Server = { scope, runtime, allowed: () => !canceled && scope.alive && allowed(true), stop }
    const cleanup: Disposable = { dispose: stop }
    servers.set(sessionId, item)
    scope.own(cleanup)
    return { ...item, end }
  }
  async function start(binding: Binding, script: DevScript): Promise<NativeReply<DevScript[]>> {
    if (servers.has(binding.sessionId)) return busy
    const task = reserve(binding)
    let pending: Disposable | undefined
    try {
      const lease = await parts.folders.claim(binding.environment, binding.folder, false)
      if ('reason' in lease) return lease
      pending = lease.value
      if (binding.cwd !== lease.value.path) return { reason: 'missing-folder' }
      if (!task.allowed()) return denied
      const scripts = await devScripts(parts, binding.cwd)
      if (!task.allowed()) return denied
      const actual = scripts.find(
        (row) => row.id === script.id && row.version === script.version && row.command === script.command
      )
      if (!actual) return invalid
      pending = undefined
      const started = await task.runtime.start(binding.cwd, actual, lease.value)
      if (!task.allowed()) {
        task.stop()
        return denied
      }
      return started ? { value: scripts } : failed
    } finally {
      pending?.dispose()
      if (!task.runtime.running) task.end()
    }
  }
  function reconcile({ scope, sessionId }: Binding, action: PreviewRequest['action']) {
    const current = servers.get(sessionId)
    if (!current) return
    if (!current.allowed()) current.stop()
    if (scope !== current.scope) return
    if (action.kind === 'stop' || (action.kind === 'release' && current.runtime.state !== 'running')) current.stop()
  }
  function dispose() {
    for (const item of servers.values()) item.stop()
    servers.clear()
  }
  return { output, start, dispose, reconcile }
}

export function createChatPreview(parts: Parts, shared?: ReturnType<typeof previewGuests>) {
  const guests = shared ?? previewGuests(parts)
  const agent = previewAgent(guests)
  const servers = processes(parts)
  const pending = new Map<ConnectionScope, Binding>()
  let disposed = false
  function read(
    binding: Binding,
    scripts: DevScript[] = [],
    image?: Uint8Array,
    step?: PreviewState['step']
  ): NativeReply<PreviewState> {
    const { scope, page, sessionId, cwd, allowed } = binding
    if (disposed || !scope.alive || !allowed(false)) return denied
    const grant = guests.current(page, sessionId)
    return {
      value: {
        agent: agent.state(binding),
        step,
        scripts,
        cwd,
        ...servers.output(binding),
        console: grant?.console ?? '',
        ...(image ? { image } : {}),
        ...(grant ? { origin: grant.origin } : {})
      }
    }
  }
  async function controlled(binding: Binding, action: PreviewRequest['action']) {
    if (action.kind === 'grant') {
      if (pending.get(binding.scope) !== binding || !agent.authorize(binding, action)) return denied
      return read(binding)
    }
    if (action.kind === 'step') {
      const { step, image } = await agent.run(binding, action)
      return read(binding, [], image, step)
    }
  }
  async function checked(binding: Binding, action: PreviewRequest['action']): Promise<NativeReply<PreviewState>> {
    const { environment, folder, cwd, page, sessionId, scope, allowed } = binding
    const lease = await parts.folders.claim(environment, folder, false)
    if ('reason' in lease) return lease
    try {
      if (lease.value.path !== cwd) return { reason: 'missing-folder' }
      if (disposed || !scope.alive || !allowed(false)) return denied
      const result = await controlled(binding, action)
      if (result) return result
      if (action.kind === 'status') return read(binding, await devScripts(parts, cwd))
      if (action.kind === 'allow') {
        if (pending.get(scope) !== binding || typeof devOriginOf(action.origin) !== 'string') return denied
        guests.allow(page, sessionId, environment, action.origin, () => scope.alive && allowed(false))
      }
      if (action.kind === 'capture') {
        const grant = guests.current(page, sessionId)
        const png = grant && guests.take(grant, action)
        return png ? read(binding, [], png) : missing
      }
      return read(binding)
    } finally {
      lease.value.dispose()
    }
  }
  function release(binding: Binding, kind: 'release' | 'revoke') {
    const { scope, sessionId, page } = binding
    agent.revoke(binding)
    if (pending.get(scope)?.sessionId === sessionId) pending.delete(scope)
    if (kind === 'release') guests.release(page, sessionId)
    return read(binding)
  }
  async function serve(binding: Binding, action: PreviewRequest['action']): Promise<NativeReply<PreviewState>> {
    const { page, sessionId, scope, allowed } = binding
    servers.reconcile(binding, action)
    if (action.kind === 'release' || action.kind === 'revoke') return release(binding, action.kind)
    if (!allowed(false)) {
      guests.release(page, sessionId)
      return denied
    }
    if (action.kind === 'poll' || action.kind === 'stop') return read(binding)
    if (action.kind === 'start') {
      if (!action.confirmed || !allowed(true)) return denied
      const result = await servers.start(binding, action.script)
      return 'reason' in result ? result : read(binding, result.value)
    }
    if (action.kind === 'allow' || action.kind === 'grant') pending.set(scope, binding)
    try {
      return await checked(binding, action)
    } finally {
      if (pending.get(scope) === binding) pending.delete(scope)
    }
  }
  async function request(
    page: WindowConnection,
    owner: Owner,
    { sessionId, action }: PreviewRequest,
    allowed: (write: boolean) => boolean
  ): Promise<NativeReply<PreviewState>> {
    if (disposed) return missing
    const scope = parts.scopeOf(page)
    if (!scope.alive) return missing
    const { environment, cwd, folder } = owner
    try {
      return await serve({ environment, cwd, folder, sessionId, scope, page, allowed }, action)
    } catch {
      return failed
    }
  }
  function dispose() {
    if (disposed) return
    disposed = true
    pending.clear()
    servers.dispose()
    agent.dispose()
    if (!shared) guests.dispose()
  }
  return { studio: guests.studio, request, dispose, browserGrant: agent.browserGrant }
}
export type ChatPreview = ReturnType<typeof createChatPreview>
