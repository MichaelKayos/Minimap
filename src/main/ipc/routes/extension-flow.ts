import { randomUUID } from 'node:crypto'
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import type { ExtensionTarget, ExtensionRequest, ExtensionResponse } from '../../../shared/sessions/native-extensions'
import { extensionArguments } from '../../../shared/sessions/extension-arguments'
import type { Catalog, ExtensionServer, NativeExtensions, ToolInvocation } from '../../ports/native-extensions'

type Base = {
  sessionId: SessionId
  sequence: number
  target: ExtensionTarget
  server: ExtensionServer
  cwd: AbsolutePath
}
type Next = { action: 'list' } | { action: 'review'; catalog: Catalog } | { action: 'call'; call: ToolInvocation }
type Permit = Base & { next: Next; token: string; expires: number }
type Selection = {
  sessionId: SessionId
  sequence: number
  target: ExtensionTarget
  cwd: AbsolutePath
  allowed: () => boolean
}
const stale = { reason: 'changed' } as const
const invalid = { reason: 'invalid' } as const
const denied = { reason: 'denied' } as const
function metadata({ server, cwd }: Base) {
  return { command: server.command, transport: server.transport, folder: cwd }
}

export function extensionFlow() {
  let pending: Permit | undefined
  let active: { id: SessionId; controller: AbortController } | undefined
  function dispose() {
    pending = undefined
    active?.controller.abort()
  }
  function permit(base: Base, next: Next) {
    const token = randomUUID()
    pending = { ...base, next, token, expires: Date.now() + 120000 }
    return token
  }
  function take(input: Exclude<ExtensionRequest, { action: 'inspect' | 'cancel' }>) {
    const state = pending
    if (
      !state ||
      state.token !== input.token ||
      state.sessionId !== input.sessionId ||
      state.next.action !== input.action
    )
      return
    pending = undefined
    return state.expires > Date.now() ? state : undefined
  }
  function review(grant: Permit, input: Extract<ExtensionRequest, { action: 'review' }>): ExtensionResponse {
    const next = grant.next
    if (next.action !== 'review' || !next.catalog.tools.some((item) => item.name === input.tool)) return stale
    const json = extensionArguments(input.json)
    if (!json) return invalid
    const token = permit(grant, { action: 'call', call: { name: input.tool, json, digest: next.catalog.digest } })
    return { kind: 'confirmation', ...metadata(grant), token, json, tool: input.tool }
  }
  async function invoke(
    service: NativeExtensions,
    provider: string,
    grant: Permit,
    signal: AbortSignal,
    allowed: () => boolean
  ): Promise<ExtensionResponse> {
    const call = grant.next.action === 'call' ? grant.next.call : undefined
    const result = await service.execute({
      provider,
      cwd: grant.cwd,
      target: grant.target,
      fingerprint: grant.server.fingerprint,
      signal,
      allowed,
      call
    })
    if (!allowed()) return call ? { reason: 'unconfirmed' } : denied
    if ('reason' in result) return result
    if ('tools' in result && !call) {
      const token = permit(grant, { action: 'review', catalog: result })
      return { kind: 'catalog', ...metadata(grant), token, tools: result.tools, partial: result.partial }
    }
    if (!('tools' in result) && call) return { kind: 'output', tool: call.name, ...result }
    return { reason: 'invalid-result' }
  }
  type Execute = (
    selection: ExtensionTarget,
    signal: AbortSignal,
    act: (scope: Selection) => Promise<ExtensionResponse>
  ) => Promise<ExtensionResponse>
  async function handle(
    service: NativeExtensions,
    provider: string,
    input: ExtensionRequest,
    execute: Execute
  ): Promise<ExtensionResponse> {
    if (input.action === 'cancel') {
      if (pending?.sessionId === input.sessionId || active?.id === input.sessionId) dispose()
      return { reason: 'canceled' }
    }
    if (active) return { reason: 'busy' }
    const controller = new AbortController()
    active = { id: input.sessionId, controller }
    try {
      if (input.action === 'inspect') {
        pending = undefined
        return await execute(input.target, controller.signal, async (current) => {
          const server = await service.inspect(provider, current.cwd, input.target)
          if ('reason' in server) return server
          if (!current.allowed()) return denied
          const base = { ...current, server }
          return { kind: 'setup', ...metadata(base), token: permit(base, { action: 'list' }) }
        })
      }
      const grant = take(input)
      if (!grant) return stale
      return await execute(grant.target, controller.signal, async (current) => {
        if (current.cwd !== grant.cwd || current.sequence !== grant.sequence) return stale
        if (input.action === 'review') {
          const response = review(grant, input)
          if ('reason' in response && response.reason === 'invalid') pending = grant
          return response
        }
        return invoke(service, provider, grant, controller.signal, current.allowed)
      })
    } catch {
      return { reason: input.action === 'call' ? 'unconfirmed' : 'failed' }
    } finally {
      active = undefined
    }
  }
  return { dispose, handle }
}
