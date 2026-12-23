import { sid } from '@tests/fakes/session-id'
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { workContexts } from '@src/shared/contract/work-contexts'
import { workContextMcp } from '@src/shared/contract/work-context-mcp'
import { MCP_TOKEN_VARIABLE } from '@src/shared/work-contexts/mcp-access'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeWorkContexts } from '@src/main/ipc/routes/work-contexts'
import { routeWorkContextMcp } from '@src/main/ipc/routes/work-context-mcp'
import { createMcpAccess, createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import { routeHarness } from '@tests/support/route-harness'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'

const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const page = fakePage(1)
const env = absolutePath('/projekt/a')

function harness(environment: typeof env | null = env, host = fakeLocalToolHost()) {
  const sent: { channel: string; value: unknown }[] = []
  const registry = {
    environmentOf: () => (environment ? { name: 'a', path: environment } : undefined),
    environmentPages: () => [
      {
        page: {
          ...fakePage(1),
          send: (channel: string, value: unknown) => sent.push({ channel, value })
        }
      }
    ]
  } as unknown as Parameters<typeof routeWorkContextMcp>[2]
  const contexts = createWorkContexts(memoryWorkContextStore(), files)
  const access = createMcpAccess({
    contexts,
    host,
    now: Date.now,
    token: () => crypto.randomUUID(),
    id: () => crypto.randomUUID(),
    platform: 'posix',
    terminalOf: async (_environment, session) => (session === 't1' ? { instance: 'claude', cwd: env } : undefined),
    verify: async (_session, ppid) => ppid === 41
  })
  const route = routeHarness<Page>((router) => {
    const one = routeWorkContexts(router, contexts, registry, { find: () => ({ reason: 'missing' }) })
    const two = routeWorkContextMcp(router, access, registry)
    return { dispose: () => (one.dispose(), two.dispose()) }
  })
  /** Ein MCP-Prozess der Session löst das Token aus der Datei ein. */
  const redeem = () => {
    const config = JSON.parse([...host.configs.values()].at(-1)!) as {
      mcpServers: Record<string, { env: Record<string, string> }>
    }
    const token = config.mcpServers['minimap-work-contexts']!.env[MCP_TOKEN_VARIABLE]!
    return host.connect().send({ op: 'redeem', id: 1, token, pid: 2, ppid: 41, cwd: env })
  }
  return Object.assign(route, { sent, redeem, access })
}

describe('Route des lokalen MCP-Zugangs (Ticket 69)', () => {
  it('meldet den Zugang nur als verfügbar, wenn der Build einen MCP-Prozess starten kann', async () => {
    expect(await harness().call(workContextMcp.available, undefined, page)).toBe(true)
    const packaged = harness(env, { ...fakeLocalToolHost(), server: undefined })
    expect(await packaged.call(workContextMcp.available, undefined, page)).toBe(false)
    expect(await packaged.access.start(env, env)).toBeUndefined()
  })

  it('aktiviert für eine Terminal-Session, erteilt nach dem Einlösen eine Freigabe und widerruft', async () => {
    const route = harness()
    expect(await route.call(workContextMcp.bindings, undefined, page)).toEqual([])
    expect(await route.call(workContextMcp.activate, { session: 'n1' }, page)).toEqual({ reason: 'not-terminal' })
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'S', entries: [] },
      page
    )
    if (!('value' in made)) throw new Error('kein Stand')
    const id = made.value.id
    // Eine laufende Session ohne Start mit Zugang: erst mit neuem Start.
    expect(await route.call(workContextMcp.activate, { session: 't1' }, page)).toEqual({ reason: 'needs-start' })
    const launch = await route.access.start(env, env)
    launch!.bind(sid('t1'))
    const [listed] = await route.call(workContextMcp.bindings, undefined, page)
    const binding = listed!.id
    // Vor dem Einlösen ist die Identität ungeklärt: keine Freigabe.
    expect(await route.call(workContextMcp.grant, { id, binding, use: 'target' }, page)).toEqual({
      reason: 'denied',
      cause: 'unclear-identity'
    })
    expect(await route.redeem()).toMatchObject({ reply: { bound: true } })
    expect(await route.call(workContextMcp.grant, { id, binding, use: 'target' }, page)).toMatchObject({ value: {} })
    expect(route.sent).toContainEqual({
      channel: workContexts.accessChanged.channel,
      value: { id, at: expect.any(Number) }
    })
    expect(await route.call(workContextMcp.revoke, { binding }, page)).toMatchObject({ value: { state: 'revoked' } })
    const access = await route.call(workContexts.access, { id }, page)
    expect(access).toMatchObject({ value: { grants: [{ revoked: expect.any(Number) }] } })
    expect(await route.call(workContextMcp.revoke, { binding: crypto.randomUUID() }, page)).toEqual({
      reason: 'not-found'
    })
  })

  it('tut ohne Ordner des Fensters nichts', async () => {
    const route = harness(null)
    expect(await route.call(workContextMcp.bindings, undefined, page)).toEqual([])
    expect(await route.call(workContextMcp.activate, { session: 't1' }, page)).toEqual({ reason: 'no-environment' })
  })
})
