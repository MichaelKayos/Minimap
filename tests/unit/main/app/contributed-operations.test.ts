/**
 * Operationen einer Kern-Erweiterung zur Laufzeit (agenten-zugriff/24), mit dem echten Schalter der Liste
 * (`switchMainPlugins`): was ein Aufrufer sieht und rufen kann, wenn die Erweiterung an ist, global aus oder nur für
 * seinen Ordner aus, über Tor, HTTP-Server, lokale Tür, stdio-Server und Hilfe der CLI.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { ToolListChangedNotificationSchema } from '@modelcontextprotocol/sdk/types.js'
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { agentApiStdioServer } from '@src/main/adapters/agent-api-stdio/serve'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import {
  callerScope,
  createAgentApiGate,
  createAgentDoor,
  createContributedOperations,
  minimapMcpServer,
  type AccessRegister
} from '@src/main/agent-api'
import { runMinimapCli } from '@src/main/app/minimap-cli'
import type { CoreContext } from '@src/main/ipc/plugins/core-context'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createSettings } from '@src/main/settings'
import { doorListRequest, LIST_WAIT_MS, offeredIn } from '@src/shared/agent-api/door-list'
import { doorReplyOfAsked } from '@src/shared/agent-api/door-frames'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { fakeAppData } from '@tests/fakes/app-data'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { codex, echo, ownAgent } from '@tests/support/agent-api-example'
import { look, operationProbe } from '@tests/support/operation-probe'
import { routeHarness } from '@tests/support/route-harness'

const OTHER = absolutePath('/anders')
const elsewhere = { ...ownAgent, environment: OTHER }
const ALL = ['demo.echo', 'probe.look']

/** Die Wahl je Ordner, wie sie später `interactions` hat: ein Teil des Kerns, den die Erweiterung liest. */
function folderChoice() {
  const off = new Set<AbsolutePath>()
  const listeners = new Set<() => void>()
  return {
    allows: (environment: AbsolutePath) => !off.has(environment),
    onChange(listener: () => void) {
      listeners.add(listener)
      return { dispose: () => void listeners.delete(listener) }
    },
    turnOff(environment: AbsolutePath) {
      off.add(environment)
      for (const listener of listeners) listener()
    }
  }
}
interface Core {
  folders: Pick<ReturnType<typeof folderChoice>, 'allows' | 'onChange'>
}

function app({ failing = false } = {}) {
  const started = vi.fn()
  const ran = vi.fn()
  const check = vi.fn<AccessRegister['check']>(() => ({ ok: true, level: 'see' }))
  const folders = folderChoice()
  const part = defineMainPlugin(operationProbe, {
    fields: { folders: true },
    provides(_context: CoreContext<Core>) {
      started()
      if (failing) throw new Error('kaputt')
      return { seen: 'Probe' }
    },
    routes: () => ({}),
    operations: ({ provided }) => ({
      'probe.look': {
        scope: callerScope,
        run: async ({ input }) => {
          ran()
          return input.gone ? { reason: 'probe-gone' } : { ok: true, value: { seen: provided.seen } }
        }
      }
    }),
    operationsOn: {
      enabled: (core, environment) => core.folders.allows(environment),
      onChange: (core, listener) => core.folders.onChange(listener)
    }
  })
  const log = { info: vi.fn(), error: vi.fn() }
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  settings.set('pluginSwitches', {})
  const contributed = createContributedOperations([look])
  routeHarness<Page>((router) => {
    switchMainPlugins([part], router, { folders }, log, { settings, operations: contributed })
  })
  const gate = createAgentApiGate({
    operations: [echo] as const,
    handlers: { 'demo.echo': { scope: callerScope, run: async () => ({ ok: true, value: { said: '' } }) } },
    access: { check },
    contributed
  })
  const turn = (state: 'on' | 'off') => settings.set('pluginSwitches', { probe: state })
  const ids = (caller: Parameters<typeof gate.available>[0]) => gate.available(caller).map(({ id }) => id)
  const ask = (caller: typeof ownAgent = ownAgent, input: object = {}) =>
    gate.answer({ operation: 'probe.look', caller, input })
  return { gate, folders, turn, ids, ask, started, ran, check }
}

const closing: (() => Promise<unknown>)[] = []
afterEach(async () => {
  vi.useRealTimers()
  for (const close of closing.splice(0).reverse()) await close()
})

describe('Tor mit Operationen einer Erweiterung', () => {
  it('an: genannt ohne Start und ohne Anfrage auf Zugriff; der erste Aufruf startet sie', async () => {
    const { ids, ask, started, check } = app()
    expect(ids(ownAgent)).toEqual(ALL)
    expect(started).not.toHaveBeenCalled()
    expect(check).not.toHaveBeenCalled()
    await expect(ask()).resolves.toEqual({ ok: true, value: { seen: 'Probe' } })
    await expect(ask(ownAgent, { gone: true })).resolves.toEqual({ reason: 'probe-gone' })
    expect(started).toHaveBeenCalledTimes(1)
  })

  it('global aus: nicht genannt, extension-off, kein Handler, keine Anfrage; wieder an wirkt beim nächsten Aufruf', async () => {
    const { ids, ask, turn, ran, check } = app()
    turn('off')
    expect(ids(ownAgent)).toEqual(['demo.echo'])
    await expect(ask()).resolves.toEqual({ reason: 'extension-off' })
    expect(ran).not.toHaveBeenCalled()
    expect(check).not.toHaveBeenCalled()
    turn('on')
    await expect(ask()).resolves.toMatchObject({ ok: true })
  })

  it('aus nur für einen Ordner: dort nicht genannt und extension-off, im anderen unverändert', async () => {
    const { ids, ask, folders, ran } = app()
    folders.turnOff(OTHER)
    expect(ids(elsewhere)).toEqual(['demo.echo'])
    await expect(ask(elsewhere)).resolves.toEqual({ reason: 'extension-off' })
    expect(ran).not.toHaveBeenCalled()
    expect(ids(ownAgent)).toEqual(ALL)
    await expect(ask()).resolves.toMatchObject({ ok: true })
  })

  it('endet sie, während der Zugriff geprüft wird, läuft der Handler nicht mehr', async () => {
    const { ask, turn, check, ran } = app()
    check.mockImplementation(() => {
      turn('off')
      return { ok: true, level: 'see' }
    })
    await expect(ask()).resolves.toEqual({ reason: 'extension-off' })
    expect(ran).not.toHaveBeenCalled()
  })

  it('ohne Zugriff startet der Aufruf die Erweiterung nicht: Der Zugriff zählt vor ihrem Ziel', async () => {
    const { ask, started, check } = app()
    check.mockReturnValue({ reason: 'access-pending', askable: false })
    await expect(ask()).resolves.toEqual({ reason: 'access-pending' })
    expect(started).not.toHaveBeenCalled()
  })

  it('startet sie nicht, antwortet der Aufruf extension-off, und sie fällt aus der Liste', async () => {
    const { ask, ids } = app({ failing: true })
    await expect(ask()).resolves.toEqual({ reason: 'extension-off' })
    expect(ids(ownAgent)).toEqual(['demo.echo'])
  })

  it('Typen: Nennen die Daten eine Operation, ist ihr Handler Pflicht', () => {
    // @ts-expect-error `operations` fehlt
    defineMainPlugin(operationProbe, { routes: () => ({}) })
    // @ts-expect-error Der Handler von `probe.look` fehlt
    defineMainPlugin(operationProbe, { routes: () => ({}), operations: () => ({}) })
  })
})

describe('tools/list am HTTP-Server', () => {
  it('nennt je Aufrufer seine Werkzeuge und meldet eine Änderung mitten in der Sitzung', async () => {
    const { gate, turn, folders } = app()
    const handler = minimapMcpServer({
      gate,
      callerOf: ({ clientToken }) => (clientToken === 'anders' ? { ...codex, environment: OTHER } : codex)
    })
    const bound = await nodeMcpHttpHost().listen(0, { admit: () => ({ server: 'minimap', handler }) })
    if ('reason' in bound) throw new Error(bound.reason)
    closing.push(() => bound.close())
    const connect = async (token: string) => {
      const client = new Client({ name: token, version: '1' })
      const changed = vi.fn()
      client.setNotificationHandler(ToolListChangedNotificationSchema, changed)
      const url = new URL(`http://127.0.0.1:${bound.port}/mcp/minimap`)
      const requestInit = { headers: { 'x-minimap-client': token } }
      await client.connect(new StreamableHTTPClientTransport(url, { requestInit }))
      closing.push(() => client.close())
      return { client, changed, names: async () => (await client.listTools()).tools.map(({ name }) => name) }
    }
    const here = await connect('hier')
    const there = await connect('anders')
    expect(here.client.getServerCapabilities()?.tools).toEqual({ listChanged: true })
    expect(await here.names()).toEqual(['demo_echo', 'probe_look'])
    expect(await there.names()).toEqual(['demo_echo', 'probe_look'])
    // Der Strom für Meldungen öffnet nach dem Anmelden; bis er steht, verfällt eine Meldung.
    await vi.waitFor(() => {
      turn('off')
      turn('on')
      expect(here.changed).toHaveBeenCalled()
      expect(there.changed).toHaveBeenCalled()
    })
    here.changed.mockClear()
    there.changed.mockClear()
    folders.turnOff(OTHER)
    await vi.waitFor(() => expect(there.changed).toHaveBeenCalled())
    expect(await there.names()).toEqual(['demo_echo'])
    expect(await here.names()).toEqual(['demo_echo', 'probe_look'])
  })
})

describe('Liste über die lokale Tür', () => {
  async function doorOf(running: ReturnType<typeof app>) {
    const pair = memoryAgentDoor()
    const callerOf = ({ agentToken }: { agentToken?: string | undefined }) =>
      agentToken === 'hier' ? ownAgent : ({ reason: 'no-caller' } as const)
    await pair.host.open(createAgentDoor({ gate: running.gate, callerOf }))
    return pair.client
  }
  const tokens = { agent: 'hier' }

  it('mit known antwortet sie erst bei einer Änderung, spätestens nach der Wartezeit', async () => {
    vi.useFakeTimers()
    const running = app()
    const door = await doorOf(running)
    const ask = async (known?: readonly string[]) =>
      offeredIn(doorReplyOfAsked(await door.ask(doorListRequest(tokens, known), { longestWaitMs: LIST_WAIT_MS })))
    await expect(ask()).resolves.toEqual(ALL)
    await expect(ask(['demo.echo'])).resolves.toEqual(ALL)
    const quiet = ask(ALL)
    await vi.advanceTimersByTimeAsync(LIST_WAIT_MS)
    await expect(quiet).resolves.toEqual(ALL)
    const waiting = ask(ALL)
    await vi.advanceTimersByTimeAsync(1_000)
    running.turn('off')
    await expect(waiting).resolves.toEqual(['demo.echo'])
  })

  it('der stdio-Server filtert seine Werkzeuge und meldet eine Änderung', async () => {
    const running = app()
    const door = await doorOf(running)
    const ended = new AbortController()
    const server = agentApiStdioServer({
      operations: [echo, look],
      answer: async () => ({ reason: 'operation-failed' }),
      list: {
        ended: ended.signal,
        ask: async (known, signal) =>
          offeredIn(doorReplyOfAsked(await door.ask(doorListRequest(tokens, known), { signal })))
      }
    })
    closing.push(async () => ended.abort())
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
    await server.connect(serverSide)
    const client = new Client({ name: 'test', version: '1' })
    const changed = vi.fn()
    client.setNotificationHandler(ToolListChangedNotificationSchema, changed)
    await client.connect(clientSide)
    closing.push(() => client.close())
    const names = async () => (await client.listTools()).tools.map(({ name }) => name)
    expect(await names()).toEqual(['demo_echo', 'probe_look'])
    running.turn('off')
    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(1))
    expect(await names()).toEqual(['demo_echo'])
    running.turn('on')
    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(2))
  })

  it('die Hilfe der CLI nennt, was der Aufrufer sieht; ohne App und gegen eine ältere App alles', async () => {
    const running = app()
    const help = async (door: Awaited<ReturnType<typeof doorOf>>) =>
      String(
        (
          await runMinimapCli({
            argv: ['--help'],
            env: { MINIMAP_AGENT_TOKEN: 'hier', MINIMAP_LANGUAGE: 'en' },
            cwd: '/u',
            locale: 'en',
            door,
            operations: [echo, look]
          })
        ).stdout
      )
    const door = await doorOf(running)
    expect(await help(door)).toContain('probe look')
    running.turn('off')
    expect(await help(door)).not.toContain('probe look')
    expect(await help(memoryAgentDoor().client)).toContain('probe look')
    const older = { ask: async () => ({ reply: { apiVersion: '1.1', ok: false, reason: 'invalid-input' } }) }
    expect(await help(older)).toContain('probe look')
  })
})
