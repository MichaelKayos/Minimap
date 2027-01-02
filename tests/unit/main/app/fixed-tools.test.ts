/**
 * Die zwei festen Werkzeuge an beiden Zugängen des Servers `minimap` (agenten-zugriff/41), mit dem Client des MCP-SDK:
 * am echten HTTP-Host und über stdio durch die lokale Tür. `call-operation` antwortet wie das eigene Werkzeug und die
 * CLI, denn alle gehen durch dasselbe Tor.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { agentApiStdioServer } from '@src/main/adapters/agent-api-stdio/serve'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import { callerScope, createAgentApiGate, createAgentDoor, minimapMcpServer } from '@src/main/agent-api'
import { runMinimapCli } from '@src/main/app/minimap-cli'
import type { AccessVerdict } from '@src/shared/agent-api/access'
import type { HeldCaller } from '@src/shared/agent-api/caller'
import { answerOfDoorReply, doorReplyOfAsked, doorRequest } from '@src/shared/agent-api/door-frames'
import { doorListRequest, offeredIn } from '@src/shared/agent-api/door-list'
import { MCP_REPLY_MAX_BYTES } from '@src/shared/mcp/tool-content'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { counterStream } from '@tests/fakes/agent-stream'
import { agentId, codex, echo, FIXED_TOOLS, follow, peek, U } from '@tests/support/agent-api-example'
import { deferred } from '@tests/support/deferred'

const { mcpTool: _, ...untooled } = echo
/** Ohne eigenes Werkzeug: mit Bild und Dokumentation, wartend, nur für eigene Läufe. */
const whisper = { ...untooled, id: 'demo.whisper', image: true, docsFor: () => 'the-echo', effect: 'write' } as const
const patient = { ...untooled, id: 'demo.wait', longestWaitMs: 45_000, description: 'Waits.' } as const
const mine = { ...untooled, id: 'demo.mine', callers: 'own-runs', description: 'For own runs.' } as const
const OPERATIONS = [echo, peek, whisper, patient, mine, follow] as const
const image = { mimeType: 'image/png', data: 'iVBO' } as const

const ownRun: HeldCaller = {
  kind: 'minimap-agent',
  agentId,
  environment: U,
  run: { provider: 'claude', workdir: U, runId: 'r1' }
}

const check = vi.fn((): AccessVerdict => ({ ok: true, level: 'control' }))
const waiting = vi.fn((_signal: AbortSignal): Promise<{ ok: true; value: { said: string } }> => new Promise(() => {}))
const opening = vi.fn(async () => counterStream())
const said = async ({ input }: { input: { text: string } }) => ({ ok: true as const, value: { said: input.text } })

const gate = createAgentApiGate({
  operations: OPERATIONS,
  handlers: {
    'demo.echo': {
      scope: callerScope,
      run: async ({ input }) => ({ ok: true, value: { said: input.text.repeat(input.times ?? 1) } })
    },
    'demo.peek': { scope: callerScope, run: async () => ({ reason: 'no-window' }) },
    'demo.whisper': { scope: callerScope, run: async (request) => ({ ...(await said(request)), images: [image] }) },
    'demo.wait': { scope: callerScope, run: ({ signal }) => waiting(signal) },
    'demo.mine': { scope: callerScope, run: said },
    'demo.follow': { scope: callerScope, open: opening }
  },
  access: { check, peek: check, onChange: () => ({ dispose: () => undefined }) }
})

const ending: (() => unknown)[] = []
beforeEach(() => check.mockReset().mockReturnValue({ ok: true, level: 'control' }))
afterEach(async () => {
  for (const end of ending.splice(0).reverse()) await end()
  vi.clearAllMocks()
})

/** Der längste Wert, mit dem der stdio-Server die Tür fragte. */
const waits: (number | undefined)[] = []

async function doorOf(caller: HeldCaller) {
  const door = memoryAgentDoor()
  await door.host.open(createAgentDoor({ gate, callerOf: () => caller }))
  return door.client
}

const client = async (transport: Parameters<Client['connect']>[0]) => {
  const made = new Client({ name: 'test', version: '1' })
  await made.connect(transport)
  ending.push(() => made.close())
  return made
}

const FACES = {
  async Endpunkt(caller: HeldCaller) {
    const handler = minimapMcpServer({ gate, callerOf: () => caller })
    const bound = await nodeMcpHttpHost().listen(0, { admit: () => ({ server: 'minimap', handler }) })
    if ('reason' in bound) throw new Error(bound.reason)
    ending.push(() => bound.close())
    return client(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${bound.port}/mcp/minimap`)))
  },
  async stdio(caller: HeldCaller) {
    const door = await doorOf(caller)
    const ended = new AbortController()
    ending.push(() => ended.abort())
    const server = agentApiStdioServer({
      operations: OPERATIONS,
      list: {
        ended: ended.signal,
        ask: async (known, signal) =>
          offeredIn(doorReplyOfAsked(await door.ask(doorListRequest({}, known), { signal })))
      },
      async answer(operation, input, options) {
        waits.push(options.longestWaitMs)
        const frame = doorRequest({ operation, input, tokens: {} })
        return answerOfDoorReply(doorReplyOfAsked(await door.ask(frame, options)))
      }
    })
    const [here, there] = InMemoryTransport.createLinkedPair()
    await server.connect(there)
    return client(here)
  }
}

/** Die Hülle, die die CLI mit `--json` ausgibt. */
async function overCli(caller: HeldCaller, words: string[]) {
  const done = await runMinimapCli({
    argv: [...words, '--json'],
    env: {},
    cwd: '/u',
    locale: 'en',
    door: await doorOf(caller),
    operations: OPERATIONS
  })
  return JSON.parse(String(done.stdout)) as unknown
}

const calling = (operation: string, input?: object) => ({
  name: 'call-operation',
  arguments: { operation, ...(input && { input }) }
})

describe.each(Object.entries(FACES))('Feste Werkzeuge: %s', (_name, connect) => {
  it.each([
    ['ein eigener Lauf', ownRun, true],
    ['ein fremder Client', codex, false]
  ])('%s bekommt die Werkzeuge mit dem Merkmal und die zwei festen; das Tor nennt mehr', async (_who, caller, own) => {
    const mcp = await connect(caller)
    expect((await mcp.listTools()).tools.map(({ name }) => name)).toEqual(['demo_echo', 'demo_peek', ...FIXED_TOOLS])
    const seen = gate.available(caller).map(({ id }) => id)
    expect(seen).toEqual(OPERATIONS.map(({ id }) => id).filter((id) => own || id !== 'demo.mine'))
  })

  it('durchsucht, was der Aufrufer sieht, und fragt nie nach dem Zugriff', async () => {
    check.mockReturnValue({ reason: 'access-pending', askable: false })
    const find = async (caller: HeldCaller, query: string) => {
      const reply = await (await connect(caller)).callTool({ name: 'search-catalog', arguments: { query } })
      return (reply.structuredContent as { result: { operations: { id: string }[] } }).result.operations
    }
    const [hit] = await find(codex, 'whisper')
    expect(hit).toEqual({
      id: 'demo.whisper',
      description: 'Echoes the text.',
      access: whisper.access
    })
    expect(hit).not.toHaveProperty('input')
    expect((await find(ownRun, 'mine')).map(({ id }) => id)).toEqual(['demo.mine'])
    expect(await find(codex, 'mine')).toEqual([])
    expect(check).not.toHaveBeenCalled()
  })

  it('call-operation antwortet wie das eigene Werkzeug und die CLI: Wert, ungültige Eingabe, eigener Grund, ohne Stufe', async () => {
    const mcp = await connect(codex)
    const same = async (words: string[], id: string, tool: string, input: Record<string, unknown>) => {
      const fixed = await mcp.callTool(calling(id, input))
      expect(fixed).toEqual(await mcp.callTool({ name: tool, arguments: input }))
      // Ein ungültiges Flag weist schon die CLI ab, mit demselben Grund, aber ohne Einzelheit.
      expect(fixed.structuredContent).toMatchObject((await overCli(codex, words)) as object)
      return fixed.structuredContent
    }
    expect(await same(['demo', 'echo', '--text=a'], 'demo.echo', 'demo_echo', { text: 'a' })).toMatchObject({
      result: { said: 'a' }
    })
    expect(
      await same(['demo', 'echo', '--text=a', '--times=0'], 'demo.echo', 'demo_echo', { text: 'a', times: 0 })
    ).toMatchObject({ reason: 'invalid-input', detail: { path: '/times', rule: 'out_of_range' } })
    expect(await same(['demo', 'peek'], 'demo.peek', 'demo_peek', {})).toMatchObject({ reason: 'no-window' })
    check.mockReturnValue({ reason: 'access-pending', askable: false })
    expect(await same(['demo', 'peek'], 'demo.peek', 'demo_peek', {})).toMatchObject({ reason: 'access-pending' })
  })

  it('eine Operation ohne eigenes Werkzeug läuft; Bild und Einzelheit kommen an', async () => {
    const mcp = await connect(codex)
    expect(await mcp.callTool(calling('demo.whisper', { text: 'a' }))).toMatchObject({
      structuredContent: { ok: true, result: { said: 'a' } },
      content: [{ type: 'text' }, { type: 'image', ...image }]
    })
    expect((await mcp.callTool(calling('demo.whisper'))).structuredContent).toMatchObject({
      reason: 'invalid-input',
      detail: { path: '/text', rule: 'required', docs: 'the-echo' }
    })
  })

  it('own-runs: ein fremder Aufrufer bekommt no-access ohne Anfrage, ein eigener Lauf den Wert', async () => {
    const other = await (await connect(codex)).callTool(calling('demo.mine', { text: 'a' }))
    expect(other.structuredContent).toMatchObject({ ok: false, reason: 'no-access' })
    expect(check).not.toHaveBeenCalled()
    const own = await (await connect(ownRun)).callTool(calling('demo.mine', { text: 'a' }))
    expect(own.structuredContent).toMatchObject({ ok: true, result: { said: 'a' } })
  })

  it('weist einen Strom, eine unbekannte Kennung und sich selbst mit unknown-operation ab', async () => {
    const mcp = await connect(codex)
    for (const id of ['demo.follow', 'demo.nichts', 'call-operation', 'demo_echo'])
      expect((await mcp.callTool(calling(id))).structuredContent).toMatchObject({ reason: 'unknown-operation' })
    expect(opening).not.toHaveBeenCalled()
  })

  it.each([
    [{}, { path: '/operation', rule: 'required' }],
    [
      { operation: 'demo.echo', input: 'text' },
      { path: '/input', rule: 'wrong_type' }
    ],
    // Eine Eingabe neben statt in `input` fiele sonst still weg.
    [
      { operation: 'demo.echo', text: 'a' },
      { path: '/text', rule: 'unknown_field' }
    ]
  ])('die eigenen Felder %j: invalid-input', async (input, detail) => {
    const reply = await (await connect(codex)).callTool({ name: 'call-operation', arguments: input })
    expect(reply.structuredContent).toMatchObject({ reason: 'invalid-input', detail })
  })

  it('über der Obergrenze reply-too-large', async () => {
    const big = { text: 'x', times: MCP_REPLY_MAX_BYTES }
    const reply = await (await connect(codex)).callTool(calling('demo.echo', big))
    expect(reply.structuredContent).toMatchObject({ ok: false, reason: 'reply-too-large' })
  })

  it('bricht der Client ab, bricht das Signal des Handlers ab', async () => {
    const began = deferred<AbortSignal>()
    waiting.mockImplementationOnce((signal) => (began.resolve(signal), new Promise(() => {})))
    const leaving = new AbortController()
    const mcp = await connect(codex)
    const call = mcp.callTool(calling('demo.wait', { text: 'a' }), undefined, { signal: leaving.signal })
    const signal = await began.promise
    expect(signal.aborted).toBe(false)
    leaving.abort()
    await expect(call).rejects.toThrow()
    await expect.poll(() => signal.aborted).toBe(true)
  })
})

it('über stdio wartet call-operation so lange, wie die gerufene Operation es nennt', async () => {
  waiting.mockResolvedValueOnce({ ok: true, value: { said: 'spät' } })
  const mcp = await FACES.stdio(codex)
  waits.length = 0
  expect((await mcp.callTool(calling('demo.wait', { text: 'a' }))).structuredContent).toMatchObject({
    result: { said: 'spät' }
  })
  await mcp.callTool(calling('demo.echo', { text: 'a' }))
  expect(waits).toEqual([45_000, undefined])
})

it('der Rahmen list der Tür und die Hilfe der CLI nennen weiter jede sichtbare Operation, die festen Werkzeuge nie', async () => {
  const door = await doorOf(codex)
  const listed = offeredIn(doorReplyOfAsked(await door.ask(doorListRequest({}))))
  expect(listed).toEqual(['demo.echo', 'demo.peek', 'demo.whisper', 'demo.wait', 'demo.follow'])
  const help = await runMinimapCli({
    argv: ['--help'],
    env: {},
    cwd: '/u',
    locale: 'en',
    door,
    operations: OPERATIONS
  })
  for (const verb of ['echo', 'peek', 'whisper', 'wait', 'follow']) expect(help.stdout).toContain(`demo ${verb}`)
  for (const name of FIXED_TOOLS) expect(help.stdout).not.toContain(name)
})

it('eine Suche über stdio zählt nicht als gelesene Liste: Die Meldung über eine Änderung kommt trotzdem', async () => {
  const change = deferred<readonly string[]>()
  const ask = vi
    .fn<(known: readonly string[] | undefined) => Promise<readonly string[]>>()
    .mockImplementation(() => new Promise(() => {}))
    .mockResolvedValueOnce(['demo.echo'])
    // Die offene Frage nach einer Änderung, dann die Suche.
    .mockReturnValueOnce(change.promise)
    .mockResolvedValueOnce(['demo.echo', 'demo.peek'])
  const ended = new AbortController()
  ending.push(() => ended.abort())
  const server = agentApiStdioServer({
    operations: OPERATIONS,
    answer: async () => ({ reason: 'operation-failed' }),
    list: { ended: ended.signal, ask }
  })
  const changed = vi.spyOn(server, 'sendToolListChanged')
  const [here, there] = InMemoryTransport.createLinkedPair()
  await server.connect(there)
  const mcp = await client(here)
  await mcp.listTools()
  const reply = await mcp.callTool({ name: 'search-catalog', arguments: { query: 'peek' } })
  expect(JSON.stringify(reply.structuredContent)).toContain('demo.peek')
  expect(changed).not.toHaveBeenCalled()
  change.resolve(['demo.echo', 'demo.peek'])
  await vi.waitFor(() => expect(changed).toHaveBeenCalled())
})
