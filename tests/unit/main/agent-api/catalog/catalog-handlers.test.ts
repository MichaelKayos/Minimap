/**
 * `catalog.list` und `catalog.describe` durch das Tor (agenten-zugriff/39), mit dem echten Register der Zugriffe: Was
 * ein Aufrufer sieht, entscheidet `available`, und weder Liste noch Beschreibung legt eine Anfrage an.
 */
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  callerScope,
  createAccessRegister,
  createAgentApiGate,
  createContributedOperations,
  type AgentApiGate
} from '@src/main/agent-api'
import { catalogHandlers } from '@src/main/agent-api/catalog/handlers'
import type { GrantLevel } from '@src/shared/agent-api/access'
import { clientIdSchema, hasHolder, type Caller } from '@src/shared/agent-api/caller'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { cliOutput, cliWordsOf, parseCli } from '@src/shared/agent-api/cli-face'
import {
  AGENT_API_REASONS,
  AGENT_API_VERSION,
  defineOperation,
  type OperationCatalog
} from '@src/shared/agent-api/define-operation'
import { doorReplyOf, refusedReply } from '@src/shared/agent-api/door-frames'
import { agentApiReply, agentApiTools } from '@src/shared/agent-api/mcp-face'
import { catalogDescribe, catalogList } from '@src/shared/agent-api/operations/find-out-what-minimap-can-do'
import { coreStatus } from '@src/shared/agent-api/operations/see-how-the-core-is'
import { viewWindows } from '@src/shared/agent-api/operations/see-what-the-human-sees'
import { useLanguage } from '@src/shared/i18n/current'
import { recordingEvents } from '@tests/fakes/event-sink'
import { agentId, codex, echo, follow, owner, U } from '@tests/support/agent-api-example'
import { look } from '@tests/support/operation-probe'

const base = {
  useCase: 'test-the-gate',
  needsApp: true,
  input: v.object({}),
  output: v.object({}),
  reasons: {}
} as const
const forget = defineOperation({
  ...base,
  id: 'demo.forget',
  access: 'control',
  effect: 'write',
  callers: 'human',
  stability: 'stable',
  destructive: true,
  description: 'Forgets everything.'
})
const own = defineOperation({
  ...base,
  id: 'demo.own',
  access: 'view',
  effect: 'read',
  callers: 'own-runs',
  description: 'Only for runs of Minimap.'
})
const narrow = defineOperation({
  ...base,
  id: 'demo.narrow',
  access: 'see',
  effect: 'read',
  mcpTool: true,
  publishedInput: { type: 'object', title: 'eng' },
  description: 'Publishes its own input.'
})
const KERNEL = [catalogList, catalogDescribe] as const
const RUNNING = [coreStatus, echo, forget, own, narrow, follow]

const viewer: Caller = {
  kind: 'external',
  client: v.parse(clientIdSchema, 'viewer'),
  connection: 'cli',
  environment: U
}
const ownRun: Caller = {
  kind: 'minimap-agent',
  agentId,
  environment: U,
  run: { provider: 'claude', workdir: U, runId: 'r1' }
}

afterEach(() => useLanguage('de'))

const handlersFor = (operations: OperationCatalog) => {
  const handler = { scope: callerScope, run: async () => ({ reason: 'operation-failed' as const }) }
  return { handlers: Object.fromEntries(operations.map(({ id }) => [id, handler])) }
}

/** Ein Tor mit `catalog.*`, den Beispielen und der Probe als eigener Erweiterung, die ausgehen kann. */
function setup(running: OperationCatalog = RUNNING) {
  const clock = { now: 1_000 }
  const access = createAccessRegister({
    now: () => clock.now,
    timer: () => ({ dispose: () => {} }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => ({})
  })
  const contributed = createContributedOperations([...running, look])
  contributed.add(handlersFor(running))
  const probe = contributed.add(handlersFor([look]))
  const gate: AgentApiGate = createAgentApiGate({
    operations: KERNEL,
    handlers: catalogHandlers({ catalog: { available: (caller) => gate.available(caller) } }),
    access,
    contributed
  })
  const grant = (caller: Caller, level: GrantLevel) => {
    if (caller.kind !== 'external') throw new Error('nur für Clients')
    access.grant({ kind: 'client', clientId: caller.client }, U, level)
  }
  const ask = (caller: Caller, operation: string, input: object = {}) =>
    caller.kind === 'owner'
      ? gate.forWindow.answer({ operation, caller, input })
      : hasHolder(caller)
        ? gate.answer({ operation, caller, input })
        : gate.forExtension(caller.id).call(operation, input, { environment: caller.environment ?? null })
  const list = async (caller: Caller = codex) => {
    const answer = await ask(caller, 'catalog.list')
    if ('reason' in answer) throw new Error(answer.reason)
    return v.parse(catalogList.output, answer.value).operations
  }
  const describeOne = (operation: string, caller: Caller = codex) =>
    ask(caller, 'catalog.describe', { operation, output: true })
  const describeShort = (operation: string) => ask(codex, 'catalog.describe', { operation })
  return { access, ask, clock, gate, grant, list, describeOne, describeShort, probeOff: () => probe.dispose() }
}

describe('catalog.list (agenten-zugriff/39)', () => {
  it('zwei Aufrufer mit „Ansicht“ und „Steuern“ sehen dieselbe Liste, je Operation die verlangte Stufe', async () => {
    const { grant, list } = setup()
    grant(viewer, 'view')
    grant(codex, 'control')
    const operations = await list(viewer)
    expect(await list(codex)).toEqual(operations)
    expect(operations.map(({ id, access }) => [id, access])).toEqual([
      ['catalog.list', 'view'],
      ['catalog.describe', 'view'],
      ['core.status', 'see'],
      ['demo.echo', 'view'],
      ['demo.narrow', 'see'],
      ['demo.follow', 'see'],
      ['probe.look', 'view']
    ])
  })

  it('nennt Beschreibung, Art, Wirkung und die vier Merkmale', async () => {
    const { grant, list } = setup()
    grant(codex, 'view')
    const of = Object.fromEntries((await list()).map((entry) => [entry.id, entry]))
    const plain = { humanOnly: false, mcpTool: false, stability: 'experimental', destructive: false }
    expect(of['demo.forget']).toBeUndefined()
    const human = Object.fromEntries((await list(owner)).map((entry) => [entry.id, entry]))
    expect(human['demo.forget']).toEqual({
      id: 'demo.forget',
      description: 'Forgets everything.',
      kind: 'call',
      effect: 'write',
      access: 'control',
      humanOnly: true,
      mcpTool: false,
      stability: 'stable',
      destructive: true
    })
    expect(of['demo.echo']).toMatchObject({ ...plain, kind: 'call', effect: 'read', mcpTool: true })
    expect(of['demo.follow']).toMatchObject({ ...plain, kind: 'stream' })
    expect(of['catalog.list']).toMatchObject(plain)
  })

  it('weder Liste noch Beschreibung legt eine Anfrage an oder ändert das Register', async () => {
    const { access, grant, list, describeOne } = setup()
    grant(viewer, 'view')
    grant(codex, 'control')
    const before = access.current()
    for (const caller of [viewer, codex]) {
      await list(caller)
      await describeOne('demo.forget', caller)
      await describeOne('demo.nichts', caller)
    }
    expect(access.current()).toEqual(before)
    expect(access.overview(U).requests).toEqual([])
  })

  it('ohne Stufe und nach Ablauf eine Absage, aber keine Anfrage an den Nutzer (E184, KATALOG-1)', async () => {
    const { access, clock, gate, grant, describeOne } = setup()
    const asked = async () => [
      await gate.answer({ operation: 'catalog.list', caller: codex, input: {} }),
      await describeOne('demo.echo')
    ]
    expect(await asked()).toEqual([{ reason: 'no-access' }, { reason: 'no-access' }])
    grant(codex, 'view')
    expect(await asked()).toMatchObject([{ ok: true }, { ok: true }])
    clock.now += 16 * 60_000
    for (const answer of await asked()) expect(answer).toHaveProperty('reason')
    expect(access.overview(U).requests).toEqual([])
    // Zum Vergleich: Jede andere Operation fragt den Nutzer.
    expect(await gate.answer({ operation: 'demo.echo', caller: viewer, input: { text: 'hi' } })).toEqual({
      reason: 'access-pending'
    })
    expect(access.overview(U).requests).toHaveLength(1)
  })

  it('ohne die Prüfung ohne Wirkung antwortet das Tor nicht, statt doch zu fragen (KATALOG-1)', async () => {
    const check = vi.fn(() => ({ ok: true, level: 'control' }) as const)
    const gate = createAgentApiGate({
      operations: KERNEL,
      handlers: catalogHandlers({ catalog: { available: () => KERNEL } }),
      access: { check }
    })
    expect(await gate.answer({ operation: 'catalog.list', caller: codex, input: {} })).toEqual({
      reason: 'operation-failed'
    })
    expect(check).not.toHaveBeenCalled()
  })

  it('nennt in Beschreibungen die Kennung statt des MCP-Werkzeugs (KATALOG-3)', async () => {
    const { grant, list, describeOne } = setup([viewWindows, ...RUNNING])
    grant(codex, 'view')
    const texts = [
      ...(await list()).map(({ description }) => description),
      ((await describeOne('view.windows')) as { value: { description: string } }).value.description
    ]
    expect(viewWindows.description).toContain('view_show')
    for (const text of texts) expect(text).not.toMatch(/\bview_[a-z]+/)
    expect(texts.at(-1)).toContain('view.show')
  })

  it('ohne eine Operation nur für eigene Läufe, außer für einen eigenen Lauf', async () => {
    const { grant, list } = setup()
    grant(codex, 'control')
    const ids = async (caller: Caller) => (await list(caller)).map(({ id }) => id)
    expect(await ids(codex)).not.toContain('demo.own')
    expect(await ids(ownRun)).toContain('demo.own')
  })

  it('geht die Erweiterung aus, fehlt ihre Operation', async () => {
    const { grant, list, probeOff } = setup()
    grant(codex, 'view')
    expect((await list()).map(({ id }) => id)).toContain('probe.look')
    probeOff()
    expect((await list()).map(({ id }) => id)).not.toContain('probe.look')
  })
})

describe('catalog.describe (agenten-zugriff/39)', () => {
  it('nennt zu einer Operation des Kerns und einer beigetragenen Schemas und Gründe je mit Klasse', async () => {
    const { grant, describeOne } = setup()
    grant(codex, 'view')
    const status = await describeOne('core.status')
    expect(status).toMatchObject({
      ok: true,
      value: {
        id: 'core.status',
        access: 'see',
        input: { type: 'object', properties: {} },
        output: { type: 'object', required: ['appVersion', 'apiVersion', 'window', 'access'] },
        reasons: {
          'no-caller': 'access',
          'invalid-input': 'input',
          'extension-off': 'app',
          'operation-failed': 'other'
        }
      }
    })
    const probe = v.parse(catalogDescribe.output, ((await describeOne('probe.look')) as { value: unknown }).value)
    expect(probe).toMatchObject({ input: { properties: { gone: { type: 'boolean' } } } })
    expect(probe.output).toMatchObject({ properties: { seen: { type: 'string' } } })
    expect(probe.reasons['probe-gone']).toBe('absent')
    expect(Object.keys(probe.reasons).sort()).toEqual(['probe-gone', ...AGENT_API_REASONS].sort())
  })

  it('das Schema der Antwort kommt nur auf Verlangen, und die Antwort sagt das (agent-experience/03)', async () => {
    const { grant, describeOne, describeShort } = setup()
    grant(codex, 'view')
    for (const id of ['core.status', 'demo.follow']) {
      const { value: full } = (await describeOne(id)) as { value: Record<string, unknown> }
      const { output: _output, snapshot: _snapshot, change: _change, ...rest } = full
      const short = await describeShort(id)
      expect(short, id).toMatchObject({ value: { ...rest, next: expect.stringContaining('"output": true') } })
      expect((short as { text: string }).text, id).toContain('"output": true')
      for (const field of ['output', 'snapshot', 'change'])
        expect((short as { value: object }).value, id).not.toHaveProperty(field)
      expect(full, id).not.toHaveProperty('next')
    }
  })

  it('die Eingabe ist die aus tools/list, auch mit publishedInput', async () => {
    const { grant, describeOne } = setup()
    grant(codex, 'view')
    for (const tool of agentApiTools([echo, narrow])) {
      const id = tool.name.replace('_', '.')
      expect(await describeOne(id), id).toMatchObject({ value: { input: tool.inputSchema } })
    }
    expect(await describeOne('demo.narrow')).toMatchObject({ value: { input: { type: 'object', title: 'eng' } } })
  })

  it('ein Strom nennt Stand und Änderung statt einer Ausgabe', async () => {
    const { grant, describeOne } = setup()
    grant(codex, 'view')
    const { value } = (await describeOne('demo.follow')) as { value: object }
    expect(value).toMatchObject({
      kind: 'stream',
      snapshot: { properties: { count: { type: 'number' } } },
      change: { required: ['added'] }
    })
    expect(value).not.toHaveProperty('output')
  })

  it('unbekannt, nur für eigene Läufe und Erweiterung aus sind dieselbe Antwort, ohne Einzelheit', async () => {
    const { grant, describeOne, probeOff } = setup()
    grant(codex, 'control')
    probeOff()
    for (const id of ['demo.nichts', 'demo.own', 'probe.look', 'constructor'])
      expect(await describeOne(id), id).toStrictEqual({ reason: 'not-found' })
    expect(await describeOne('demo.own', ownRun)).toMatchObject({ value: { id: 'demo.own' } })
  })

  it('jede Operation des ausgelieferten Katalogs lässt sich beschreiben und passt in eine Antwort', async () => {
    const running = AGENT_OPERATIONS.filter(({ id }) => !id.startsWith('catalog.'))
    const { gate, list, describeOne } = setup(running)
    // Einem Lauf fehlt, was nur der Mensch auslöst (agenten-zugriff/44); das nennt der Katalog dem Fenster.
    const forRuns = (await list(ownRun)).map(({ id }) => [id, ownRun] as const)
    const forHumans = (await list(owner)).flatMap(({ id, humanOnly }) =>
      humanOnly || running.some((op) => op.id === id && op.callers === 'device') ? [[id, owner] as const] : []
    )
    const operations = [...forRuns, ...forHumans]
    expect(operations).toHaveLength(AGENT_OPERATIONS.length + 1)
    for (const [id, caller] of operations) {
      const reply = agentApiReply(await describeOne(id, caller))
      expect(reply.structured, id).toMatchObject({ ok: true, result: { id } })
    }
    const answer = await gate.answer({ operation: 'catalog.list', caller: ownRun, input: {} })
    expect(agentApiReply(answer).isError).toBe(false)
  })
})

describe('minimap catalog (agenten-zugriff/39)', () => {
  /** Die Kommandozeile durch das CLI-Gesicht und das Tor; das ganze Programm prüft `app/face-parity.test.ts`. */
  function program(caller: Caller = codex) {
    const { ask, grant } = setup([forget, follow])
    grant(codex, 'view')
    const words = cliWordsOf('de')
    return async (...args: string[]) => {
      const request = parseCli(KERNEL, ['catalog', ...args])
      if (request.kind === 'help') throw new Error('Hilfe statt Aufruf')
      if (request.kind === 'refused') return cliOutput(refusedReply(request.reason), request.json, words)
      const { command, input, json } = request
      const answer = await ask(caller, command.operation.id, input)
      return cliOutput(doorReplyOf(answer), json, words)
    }
  }

  it('list nennt je Operation eine Zeile und ihre Beschreibung, in der Sprache der App', async () => {
    // Als das Fenster gefragt: Nur ihm nennt der Katalog, was nur der Mensch auslöst (agenten-zugriff/44).
    const cli = program(owner)
    expect((await program()('list')).stdout).not.toContain('demo.forget')
    const german = String((await cli('list')).stdout)
    expect(german).toContain(
      'demo.forget · Aufruf · ändert · Steuern · nur der Mensch · stabil · löscht endgültig\n  Forgets everything.\n'
    )
    expect(german).toContain('probe.look · Aufruf · liest · Ansicht · MCP-Werkzeug\n')
    useLanguage('en')
    expect((await cli('list')).stdout).toContain(
      'demo.forget · Call · changes · Control · human only · stable · deletes for good\n  Forgets everything.\n'
    )
  })

  it('describe nennt Schemas und Gründe als Wort, in der Sprache der App', async () => {
    const cli = program()
    const german = String((await cli('describe', '--operation', 'demo.follow', '--output')).stdout)
    const short = String((await cli('describe', '--operation', 'demo.follow')).stdout)
    expect(short).not.toMatch(/Stand:|Änderung:/)
    expect(short).toContain('Das Schema der Antwort kommt mit "output": true, an der CLI mit --output.')
    expect(german).toContain('demo.follow · Strom · liest · Sehen\n  Follows a counter.\nEingabe: {"type":"object"')
    expect(german).toMatch(/\nStand: \{.*\nÄnderung: \{.*\nGründe: kein Fenster \(no-window\), Operation unbekannt/)
    useLanguage('en')
    const english = String((await cli('describe', '--operation', 'demo.follow', '--output')).stdout)
    expect(english).toContain('demo.follow · Stream · reads · See\n  Follows a counter.\nInput: {"type":"object"')
    expect(english).toMatch(/\nSnapshot: \{.*\nChange: \{.*\nReasons: no window \(no-window\)/)
  })

  it('mit --json die Hülle; eine unbekannte Kennung ist not-found mit Exitcode 4, ohne Kennung ist es 2', async () => {
    const cli = program()
    const listed = await cli('list', '--json')
    expect(JSON.parse(String(listed.stdout))).toMatchObject({ apiVersion: AGENT_API_VERSION, ok: true })
    expect(await cli('describe', '--operation', 'demo.nichts', '--json')).toEqual({
      stdout: `${JSON.stringify({ apiVersion: AGENT_API_VERSION, ok: false, reason: 'not-found' })}\n`,
      stderr: '',
      exitCode: 4
    })
    expect(await cli('describe')).toMatchObject({ stdout: '', exitCode: 2 })
    expect((await cli('describe', '--operation', 'demo.nichts')).stderr).toBe('nicht gefunden (not-found)\n')
  })
})
