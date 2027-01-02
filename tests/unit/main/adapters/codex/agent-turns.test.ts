/**
 * Der Agenten-Turn von Codex (agent-inbox/17): Anmeldung, Isolation, Rechte, Session, Abbruch und Fehler, über dem
 * simulierten App Server mit den gemessenen Antworten von `codex` 0.175.0.
 */
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath, sessionIdFrom } from '@src/shared/brands'
import { codexCalls } from '@tests/fakes/codex-calls'
import {
  CODEX_PROJECT_LAYER,
  decides,
  FAKE_HOME,
  FOLDER_SERVER,
  fakeCodexTurnServer,
  type FakeTurnServerOptions
} from '@tests/fakes/codex-turn-server'
import { programsOver } from '@tests/fakes/programs'
import { NEW, turnInput, collect } from './turn-fixture'

async function run(
  options: FakeTurnServerOptions,
  change: Partial<TurnInput> = {},
  signal = new AbortController().signal
) {
  const server = fakeCodexTurnServer(options)
  const events = await collect(server.turns().startTurn(turnInput(change), signal))
  return { server, events, last: events.at(-1) }
}

it('startet einen Thread, bindet seine ID und liest die Entscheidung', async () => {
  const { server, events } = await run({ model: decides({ kind: 'reply', body: 'Fertig „gut“\nEnde' }) })
  expect(events[0]).toEqual({ kind: 'started' })
  expect(events[1]).toEqual({ kind: 'session-bound', sessionId: [...server.threads][0] })
  const text = events.flatMap((event) => (event.kind === 'text-delta' ? event.text : [])).join('')
  expect(text).toBe('Fertig „gut“\nEnde')
  expect(events).toContainEqual({ kind: 'usage', inputTokens: 10, outputTokens: 2 })
  expect(events.at(-1)).toEqual({
    kind: 'result',
    decision: { kind: 'reply', body: 'Fertig „gut“\nEnde' },
    limit: { limited: false, at: expect.any(Number) }
  })
  expect(server.alive()).toBe(0)
  expect(server.paramsOf('turn/start')[0]).toMatchObject({
    sandboxPolicy: { type: 'readOnly', networkAccess: false },
    approvalPolicy: 'on-request',
    outputSchema: { required: ['kind', 'body', 'target', 'targets'], additionalProperties: false },
    input: [{ type: 'text', text: expect.stringContaining('Prüfe das.') }]
  })
})

it('läuft außerhalb des Projekts, nennt den Ordner nicht vertraut und schaltet fremde MCP-Server ab', async () => {
  const { server } = await run({ model: decides({ kind: 'no_reply' }), servers: { eigener: { command: 'x' } } })
  const [start] = server.starts
  // Ein eigener leerer Ordner: Was im Temp-Ordner liegt, beeinflusst den Prozess nicht.
  expect(start!.home).toBe(FAKE_HOME)
  expect(await readdir(FAKE_HOME)).toEqual([])
  expect(start!.plan.args.join(' ')).toContain('"c:\\\\repo\\\\projekt" = { trust_level = "untrusted" }')
  expect(server.paramsOf('thread/start')[0]).toMatchObject({
    cwd: 'C:/Repo/Projekt',
    sandbox: 'read-only',
    approvalsReviewer: 'user',
    config: { mcp_servers: { eigener: { enabled: false } } }
  })
})

it.each([
  [
    'delegate an einen',
    { kind: 'delegate', target: 'agent:b', body: 'x' },
    { kind: 'delegate', target: 'agent:b', body: 'x' }
  ],
  [
    'delegate mit einem in der Liste',
    { kind: 'delegate', targets: ['agent:b'], body: 'x' },
    { kind: 'delegate', target: 'agent:b', body: 'x' }
  ],
  [
    'delegate an mehrere',
    { kind: 'delegate', targets: ['agent:b', 'agent:c'], body: 'x' },
    { kind: 'delegate', targets: ['agent:b', 'agent:c'], body: 'x' }
  ],
  ['Frage an den Menschen', { kind: 'request_human', body: 'Darf ich?' }, { kind: 'request_human', body: 'Darf ich?' }]
])('liest %s', async (_name, sent, decision) => {
  expect((await run({ model: decides(sent) })).last).toMatchObject({ kind: 'result', decision })
})

it.each([
  ['Antwort ohne Text', decides({ kind: 'reply' })],
  ['Prosa statt JSON', (turn: Parameters<ReturnType<typeof decides>>[0]) => (turn.say('Hallo'), turn.complete())],
  ['gar keine Nachricht', (turn: Parameters<ReturnType<typeof decides>>[0]) => turn.complete()]
])('%s ergibt invalid-result', async (_name, model) => {
  expect((await run({ model })).last).toMatchObject({ kind: 'failure', reason: 'invalid-result' })
})

it.each([null, { type: 'apiKey' }, { type: 'amazonBedrock' }])('Konto %o gilt als abgemeldet', async (account) => {
  const { server, last } = await run({ account })
  expect(last).toEqual({ kind: 'failure', reason: 'signed-out' })
  expect(server.paramsOf('thread/start')).toEqual([])
})

it.each<[string, FakeTurnServerOptions]>([
  ['eine geltende Schicht des Projekts', { layers: [{ ...CODEX_PROJECT_LAYER, disabledReason: null }] }],
  [
    'eine Schicht ohne Entscheidung zum Vertrauen',
    {
      layers: [{ ...CODEX_PROJECT_LAYER, disabledReason: 'To load project-local config, add it as a trusted project.' }]
    }
  ],
  ['keine Auskunft über Schichten', { replies: { 'config/read': () => ({ config: {} }) } }]
])('%s hält vor dem Thread an', async (_name, options) => {
  const { server, last } = await run(options)
  expect(last).toEqual({ kind: 'failure', reason: 'program-incompatible' })
  expect(server.paramsOf('thread/start')).toEqual([])
})

const opened = {
  model: 'gpt-test',
  modelProvider: 'openai',
  approvalPolicy: 'on-request',
  approvalsReviewer: 'user',
  sandbox: { type: 'readOnly', networkAccess: false },
  thread: { id: 't' }
}
it.each([
  ['andere Sandbox', { sandbox: { type: 'dangerFullAccess' } }],
  ['mit Netz', { sandbox: { type: 'readOnly', networkAccess: true } }],
  ['andere Freigaben', { approvalPolicy: 'never' }],
  ['andere Prüfer', { approvalsReviewer: 'auto_review' }],
  ['anderer Modellanbieter', { modelProvider: 'eigener' }]
])('meldet Codex %s, beginnt kein Turn', async (_name, change) => {
  const { server, last } = await run({ replies: { 'thread/start': () => ({ ...opened, ...change }) } })
  expect(last).toEqual({ kind: 'failure', reason: 'program-incompatible' })
  expect(server.paramsOf('turn/start')).toEqual([])
})

it.each(['read-only', 'workspace', 'full'] as const)(
  '%s macht einen Ordner mit Umlaut nicht vertraut und läuft',
  async (capabilityProfile) => {
    const cwd = absolutePath('C:/Projekte/Übung')
    const { server, last } = await run({ model: decides({ kind: 'no_reply' }) }, { cwd, capabilityProfile })
    expect(last).toMatchObject({ kind: 'result' })
    expect([...server.trusted]).toEqual([])
  }
)

it('gilt die Schicht des Projekts nach dem Öffnen des Threads, beginnt kein Turn', async () => {
  let asked = 0
  const { server, last } = await run({
    replies: {
      'config/read': () => ({
        config: {},
        layers: [{ ...CODEX_PROJECT_LAYER, ...(++asked > 1 && { disabledReason: null }) }]
      })
    }
  })
  expect(last).toEqual({ kind: 'failure', reason: 'program-incompatible' })
  expect(server.paramsOf('thread/start')).toHaveLength(1)
  expect(server.paramsOf('turn/start')).toEqual([])
})

it('workspace schreibt mit Minimaps Werkzeugen; Codex selbst liest nur', async () => {
  const { server } = await run({ model: decides({ kind: 'no_reply' }) }, { capabilityProfile: 'workspace' })
  expect(server.paramsOf('turn/start')[0]).toMatchObject({ sandboxPolicy: { type: 'readOnly', networkAccess: false } })
  expect(server.paramsOf('thread/start')[0]).toMatchObject({
    config: { mcp_servers: { minimap_folder: { env: { MINIMAP_TURN_WRITES: '[]' } } } }
  })
  const reading = await run({ model: decides({ kind: 'no_reply' }) })
  expect(JSON.stringify(reading.server.paramsOf('thread/start')[0])).not.toContain('MINIMAP_TURN_WRITES')
})

it('nennt dem Server die Ordner, in denen Git seine Hooks sucht', async () => {
  const server = fakeCodexTurnServer({ model: decides({ kind: 'no_reply' }) })
  const turns = server.turns({ hooksFolders: async () => ['.githooks'] })
  await collect(turns.startTurn(turnInput({ capabilityProfile: 'workspace' }), new AbortController().signal))
  expect(server.paramsOf('thread/start')[0]).toMatchObject({
    config: { mcp_servers: { minimap_folder: { env: { MINIMAP_TURN_WRITES: '[".githooks"]' } } } }
  })
})

it('full schreibt nur im Ordner, ohne Netz', async () => {
  const { server } = await run({ model: decides({ kind: 'no_reply' }) }, { capabilityProfile: 'full' })
  // Der Thread liest nur; so trägt Codex den Ordner auch ohne Entscheidung nicht als vertraut ein.
  expect(server.paramsOf('thread/start')[0]).toMatchObject({ sandbox: 'read-only' })
  expect(server.paramsOf('turn/start')[0]).toMatchObject({
    sandboxPolicy: { type: 'workspaceWrite', writableRoots: ['C:/Repo/Projekt'], networkAccess: false }
  })
})

it.each(['read-only', 'workspace'] as const)(
  '%s bekommt die Ordnerwerkzeuge für genau diesen Ordner',
  async (profile) => {
    const { server } = await run(
      { model: decides({ kind: 'no_reply' }), servers: { minimap_folder: { command: 'fremd' } } },
      { capabilityProfile: profile }
    )
    expect(server.paramsOf('thread/start')[0]).toMatchObject({
      config: {
        mcp_servers: {
          minimap_folder: { enabled: false },
          minimap_folder_2: { ...FOLDER_SERVER, env: { MINIMAP_TURN_FOLDER: 'C:/Repo/Projekt' }, required: true }
        }
      }
    })
    expect(server.starts[0]!.plan.args).toContain('features.shell_tool=false')
  }
)

it('startet der Server der Ordnerwerkzeuge nicht, beginnt kein Turn ohne sie', async () => {
  const { server, last } = await run({ brokenServer: true })
  expect(last).toEqual({ kind: 'failure', reason: 'failed' })
  expect(server.paramsOf('turn/start')).toEqual([])
  expect(server.alive()).toBe(0)
})

it('full hat die Shell und die Regeln des Nutzers statt der Ordnerwerkzeuge', async () => {
  const { server } = await run({ model: decides({ kind: 'no_reply' }) }, { capabilityProfile: 'full' })
  expect(server.paramsOf('thread/start')[0]).toMatchObject({ config: { mcp_servers: {} } })
  expect(server.starts[0]!.plan.args).not.toContain('features.shell_tool=false')
})

it('ein Pfad außerhalb endet wie bei Claude als fehlende Berechtigung; ein fremder Server zählt nicht', async () => {
  const model = (server?: string) => (turn: Parameters<ReturnType<typeof decides>>[0]) => {
    turn.reachOutside(server)
    decides({ kind: 'reply', body: 'ohne' })(turn)
  }
  const { last, events } = await run({ model: model() })
  expect(events).toContainEqual({ kind: 'permission-required' })
  expect(last).toEqual({ kind: 'failure', reason: 'permission-required' })
  expect((await run({ model: model('anderer') })).last).toMatchObject({ kind: 'result' })
})

it('lehnt die Rückfrage eines MCP-Servers ab und verlangt die Berechtigung', async () => {
  const { last } = await run({
    async model(turn) {
      expect(await turn.ask('mcpServer/elicitation/request')).toEqual({ action: 'decline', content: null, _meta: null })
      decides({ kind: 'no_reply' })(turn)
    }
  })
  expect(last).toEqual({ kind: 'failure', reason: 'permission-required' })
})

it.each([
  ['read-only', { kind: 'result' }],
  ['workspace', { kind: 'result' }],
  ['full', { kind: 'failure', reason: 'permission-required' }]
] as const)('eine abgelehnte Dateiänderung in %s ergibt %o', async (capabilityProfile, end) => {
  // Ohne Shell gibt es das Werkzeug wie bei Claude nicht: abgelehnt, und der Turn antwortet weiter.
  const model: FakeTurnServerOptions['model'] = async (turn) => {
    expect(await turn.ask('item/fileChange/requestApproval')).toEqual({ decision: 'decline' })
    decides({ kind: 'reply', body: 'nicht geändert' })(turn)
  }
  expect((await run({ model }, { capabilityProfile })).last).toMatchObject(end)
})

it('nennt nach einem Versuch mit apply_patch einmal die richtigen Werkzeuge; nur lesend nichts', async () => {
  const model: FakeTurnServerOptions['model'] = async (turn) => {
    await turn.ask('item/fileChange/requestApproval')
    await turn.ask('item/fileChange/requestApproval')
    decides({ kind: 'no_reply' })(turn)
  }
  const { server } = await run({ model }, { capabilityProfile: 'workspace' })
  const steered = server.paramsOf('turn/steer')
  expect(steered).toHaveLength(1)
  expect(steered[0]).toMatchObject({ threadId: [...server.threads][0], expectedTurnId: expect.any(String) })
  for (const word of ['minimap_folder', 'edit_file', 'write_file', 'apply_patch'])
    expect(JSON.stringify(steered[0])).toContain(word)
  expect((await run({ model })).server.paramsOf('turn/steer')).toEqual([])
})

it.each(['read-only', 'workspace'] as const)(
  '%s hält an, wenn Codex trotz abgeschalteter Shell einen Befehl nimmt',
  async (capabilityProfile) => {
    const ran = await run(
      { model: (turn) => turn.notify('item/started', { item: { type: 'commandExecution', id: 'b' } }) },
      { capabilityProfile }
    )
    expect(ran.last).toEqual({ kind: 'failure', reason: 'program-incompatible' })
    expect(ran.server.paramsOf('turn/interrupt')).toHaveLength(1)
    const asked = await run(
      { model: async (turn) => void (await turn.ask('item/commandExecution/requestApproval')) },
      { capabilityProfile }
    )
    expect(asked.last).toEqual({ kind: 'failure', reason: 'program-incompatible' })
  }
)

it('baut eine Session neu auf, wenn Codex das Fortsetzen mit unbekanntem Wortlaut ablehnt', async () => {
  const replies = {
    'thread/resume': () => {
      throw { code: -32600, message: 'conversation unavailable' }
    }
  }
  const { last } = await run({ replies }, { session: { kind: 'resume', id: NEW } })
  expect(last).toEqual({ kind: 'failure', reason: 'session-not-found' })
})

it('ein eigenes Programm in environments.toml startet nicht', async () => {
  const codexHome = await mkdtemp(join(tmpdir(), 'minimap-codex-home-'))
  await writeFile(join(codexHome, 'environments.toml'), '')
  const { server, last } = await run({ codexHome })
  await rm(codexHome, { recursive: true })
  expect(last).toEqual({ kind: 'failure', reason: 'program-incompatible' })
  expect(server.paramsOf('thread/start')).toEqual([])
})

it('lehnt jede Freigabe ab, lässt den Turn auslaufen und verlangt dann die Berechtigung', async () => {
  const replies: unknown[] = []
  const { last, events } = await run(
    {
      async model(turn) {
        replies.push(await turn.ask('item/commandExecution/requestApproval'))
        replies.push(await turn.ask('item/fileChange/requestApproval'))
        replies.push(await turn.ask('item/permissions/requestApproval'))
        decides({ kind: 'reply', body: 'ohne' })(turn)
      }
    },
    { capabilityProfile: 'full' }
  )
  expect(replies).toEqual([{ decision: 'decline' }, { decision: 'decline' }, { error: expect.anything() }])
  expect(events.filter(({ kind }) => kind === 'permission-required')).toHaveLength(1)
  expect(last).toEqual({ kind: 'failure', reason: 'permission-required' })
})

it('weist eine Frage des Modells zurück, statt bis zur Frist zu warten', async () => {
  const { last } = await run({
    async model(turn) {
      expect(await turn.ask('item/tool/requestUserInput')).toHaveProperty('error')
      decides({ kind: 'no_reply' })(turn)
    }
  })
  expect(last).toMatchObject({ kind: 'result', decision: { kind: 'no_reply' } })
})

it('setzt die Session fort; eine fehlende und eine belegte nennt sie beim Namen', async () => {
  const server = fakeCodexTurnServer({ model: decides({ kind: 'no_reply' }) })
  const turns = server.turns()
  const signal = new AbortController().signal
  await collect(turns.startTurn(turnInput(), signal))
  const session = { kind: 'resume', id: sessionIdFrom([...server.threads][0])! } as const
  const again = await collect(turns.startTurn(turnInput({ session }), signal))
  expect(again).toContainEqual({ kind: 'session-bound', sessionId: session.id })
  expect(again.at(-1)).toMatchObject({ kind: 'result' })
  server.writers.add(session.id)
  expect((await collect(turns.startTurn(turnInput({ session }), signal))).at(-1)).toEqual({
    kind: 'failure',
    reason: 'session-busy'
  })
  server.writers.clear()
  // Ein archivierter Verlauf wird wie ein fehlender neu aufgebaut, statt das Gespräch für immer zu blockieren.
  server.archived.add(session.id)
  expect((await collect(turns.startTurn(turnInput({ session }), signal))).at(-1)).toEqual({
    kind: 'failure',
    reason: 'session-not-found'
  })
  const lost = turnInput({ session: { kind: 'resume', id: NEW } })
  expect((await collect(turns.startTurn(lost, signal))).at(-1)).toEqual({
    kind: 'failure',
    reason: 'session-not-found'
  })
})

it('unterbricht beim Abbruch erst den Turn und meldet nach dem Prozessende canceled', async () => {
  const abort = new AbortController()
  const { server, last } = await run({ model: () => abort.abort() }, {}, abort.signal)
  expect(last).toEqual({ kind: 'failure', reason: 'canceled' })
  expect(server.paramsOf('turn/interrupt')).toHaveLength(1)
  expect(server.alive()).toBe(0)
})

it('ein Prozess, der nicht endet, ergibt unclear', async () => {
  const abort = new AbortController()
  const { last } = await run({ hangs: true, model: () => abort.abort() }, {}, abort.signal)
  expect(last).toEqual({ kind: 'failure', reason: 'unclear' })
})

it('eine Antwort gilt nicht, solange der Prozess weiterläuft', async () => {
  const { last } = await run({ hangs: true, model: decides({ kind: 'reply', body: 'Fertig' }) })
  expect(last).toEqual({ kind: 'failure', reason: 'unclear' })
})

it('hält die Frist ein, auch vor dem Turn', async () => {
  expect((await run({}, { deadline: Date.now() + 60 })).last).toEqual({ kind: 'failure', reason: 'timeout' })
  expect((await run({}, { deadline: Date.now() - 1 })).events).toEqual([{ kind: 'failure', reason: 'timeout' }])
})

it.each([
  ['usageLimitExceeded', 'rate-limited', true],
  ['rateLimitExceeded', 'rate-limited', false],
  ['unauthorized', 'signed-out', false],
  [{ httpConnectionFailed: { httpStatusCode: null } }, 'offline', false],
  [{ responseStreamConnectionFailed: { httpStatusCode: 500 } }, 'failed', false],
  [{ responseStreamConnectionFailed: { httpStatusCode: 429 } }, 'rate-limited', false],
  [{ responseStreamDisconnected: { httpStatusCode: 401 } }, 'signed-out', false],
  [{ responseTooManyFailedAttempts: { httpStatusCode: 429 } }, 'rate-limited', false],
  [{ responseTooManyFailedAttempts: { httpStatusCode: null } }, 'offline', false],
  ['other', 'failed', false]
])('Fehler %o heißt %s', async (codexErrorInfo, reason, limited) => {
  const resetsAt = Math.floor(Date.now() / 1000) + 3600
  const { last } = await run({
    model(turn) {
      const primary = { usedPercent: 100, windowDurationMins: 300, resetsAt }
      turn.notify('account/rateLimits/updated', { rateLimits: { primary, secondary: null } })
      turn.complete({ message: 'x', codexErrorInfo })
    }
  })
  expect(last).toMatchObject({ kind: 'failure', reason })
  const limit = last?.kind === 'failure' ? last.limit : undefined
  expect(limit).toEqual(limited ? { limited: true, until: resetsAt * 1000, at: expect.any(Number) } : undefined)
})

it('bricht die Verbindung nach dem Start des Turns, ist der Ausgang unklar', async () => {
  const server = fakeCodexTurnServer({})
  const open = vi.fn((start: Parameters<typeof server.open>[0]) => {
    const pipe = server.open(start)
    return {
      ...pipe,
      send(line: string) {
        pipe.send(line)
        if (line.includes('"turn/start"')) setTimeout(() => pipe.close(), 20)
      }
    }
  })
  const events = await collect(server.turns({ open }).startTurn(turnInput(), new AbortController().signal))
  expect(events.at(-1)).toEqual({ kind: 'failure', reason: 'unclear' })
})

it('prüft den Aufwand am Modell', async () => {
  const { server } = await run({ model: decides({ kind: 'no_reply' }) }, { effort: 'high', model: 'gpt-test' })
  expect(server.paramsOf('turn/start')[0]).toMatchObject({ effort: 'high', model: 'gpt-test' })
  expect((await run({}, { effort: 'max' })).last).toEqual({ kind: 'failure', reason: 'value-invalid' })
})

it('gibt einem Turn in V2 nur die Werkzeuge der Inbox, den Beleg nur in der Umgebung', async () => {
  const handle = 'a'.repeat(64)
  const server = fakeCodexTurnServer({ model: decides({ kind: 'no_reply' }), servers: { eigener: {} } })
  const turns = server.turns({ inboxProgram: async () => 'C:/Minimap/minimap-inbox.exe' })
  const signal = new AbortController().signal
  await collect(turns.startTurn(turnInput({ managedMcp: { handle } }), signal))
  expect(server.starts[0]!.plan.environment).toMatchObject({ MINIMAP_INBOX_TURN: handle })
  const [thread] = server.paramsOf('thread/start')
  expect(thread).toMatchObject({
    config: { mcp_servers: { eigener: { enabled: false }, minimap_inbox: { command: 'C:/Minimap/minimap-inbox.exe' } } }
  })
  expect(JSON.stringify(thread)).not.toContain(handle)
  const resumed = turnInput({ managedMcp: { handle }, session: { kind: 'resume', id: NEW } })
  expect(await collect(turns.startTurn(resumed, signal))).toEqual([{ kind: 'failure', reason: 'invalid-input' }])
  expect(await collect(server.turns().startTurn(turnInput({ managedMcp: { handle } }), signal))).toEqual([
    { kind: 'failure', reason: 'invalid-input' }
  ])
})

it('ohne Programm oder mit zu altem beginnt nichts', async () => {
  const signal = new AbortController().signal
  const first = async (calls: ReturnType<typeof codexCalls>) =>
    collect(fakeCodexTurnServer().turns({ calls }).startTurn(turnInput(), signal))
  expect(await first(codexCalls({ file: null }))).toEqual([{ kind: 'failure', reason: 'not-installed' }])
  const old = programsOver({ find: async () => ({ file: 'codex' }), version: async () => 'codex-cli 0.10.0' })
  expect(await first(codexCalls({ programs: old }))).toEqual([{ kind: 'failure', reason: 'program-incompatible' }])
})

it('öffnet nach einem Widerruf in der Vorbereitung keinen App Server', async () => {
  const server = fakeCodexTurnServer({ model: decides({ kind: 'no_reply' }) })
  let allowed = true
  const turns = server.turns({
    async hooksFolders() {
      allowed = false
      return []
    }
  })
  const input = turnInput({ capabilityProfile: 'workspace' })
  const events = await collect(turns.startTurn(input, new AbortController().signal, async () => allowed))
  expect(events).toEqual([{ kind: 'failure', reason: 'permission-required' }])
  expect(server.starts).toHaveLength(0)
})

it('prüft nach dem Öffnen des Threads erneut und sendet nach Widerruf kein turn/start', async () => {
  const server = fakeCodexTurnServer({ model: decides({ kind: 'no_reply' }) })
  const allowed = async () => !server.paramsOf('thread/start').length
  const events = await collect(server.turns().startTurn(turnInput(), new AbortController().signal, allowed))
  expect(server.paramsOf('thread/start')).toHaveLength(1)
  expect(server.paramsOf('turn/start')).toHaveLength(0)
  expect(events.at(-1)).toEqual({ kind: 'failure', reason: 'permission-required' })
  expect(server.alive()).toBe(0)
})
