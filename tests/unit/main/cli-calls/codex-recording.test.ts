/**
 * Aufzeichnung der Aufrufe von Codex (cli-aufrufe/04): Programm, Argumente, Umgebung und Eingabe, wie sie an
 * `node:child_process` gehen, aufgezeichnet vor der Migration auf den Katalog unter
 * `fixtures/cli-aufrufe/codex-<weg>/<fall>.json` und seither damit verglichen. Pfade dieses Rechners stehen als
 * Platzhalter (`<home>`, `<codex>` …), die Umgebung nach Namen geordnet: Die Folge der Variablen wirkt nicht (Windows
 * ordnet den Block selbst), ihr Vorrang steht in eigenen Tests. Die neue Probe `--help` ist nicht Teil davon.
 * Neu geschrieben wird nur mit `UPDATE_GOLDEN=1`.
 */
import { EventEmitter } from 'node:events'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { PassThrough } from 'node:stream'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { agentPrograms } from '@src/main/adapters/agent-programs'
import { codexCalls } from '@tests/fakes/codex-calls'
import { FAKE_HOME, FOLDER_SERVER } from '@tests/fakes/codex-turn-server'
import { programsOver } from '@tests/fakes/programs'
import { localServer } from '@src/main/adapters/codex/process'
import { probeProtocol } from '@src/main/adapters/codex/protocol'
import { codexTurns } from '@src/main/adapters/codex/agent-turns'
import { codexTerminal } from '@src/main/adapters/codex/terminal'
import { codexQuota } from '@src/main/adapters/quota/codex'

const { access, mkdir, mkdtemp, stat, rm, readFile, execFile, spawn } = vi.hoisted(() => ({
  access: vi.fn(),
  mkdir: vi.fn(),
  mkdtemp: vi.fn(),
  stat: vi.fn(),
  rm: vi.fn(),
  readFile: vi.fn(),
  execFile: vi.fn(),
  spawn: vi.fn()
}))
vi.mock('node:fs/promises', () => ({
  access,
  mkdir,
  mkdtemp,
  stat,
  rm,
  readFile,
  realpath: async (path: string) => path
}))
vi.mock('node:child_process', () => ({ execFile, spawn }))

/** Vor dem Ersatz von `process` gelesen. */
const UPDATE = process.env['UPDATE_GOLDEN'] === '1'
const ROOT = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe')
const root = resolve('codex-profil')
const bin = resolve('bin')
const codex = join(bin, 'codex.exe')
const home = join(root, 'threads', 'konto')
const schema = join(root, 'protocol-abc')
/** Was der Prozess erbt: erlaubte Namen in beliebiger Schreibung, dazu Fremdes, das nicht weitergeht. */
const inherited = {
  PATH: bin,
  windir: 'C:\\Windows',
  SystemRoot: 'C:\\Windows',
  TEMP: 'C:\\Temp',
  LC_ALL: 'de_DE.UTF-8',
  OPENAI_API_KEY: 'fremd',
  ACCESS_TOKEN: 'fremd',
  CLAUDE_CODE_SESSION_ID: 'fremd',
  HOME: '/home/nutzer'
}
const endpoint = { MINIMAP_MCP_TOKEN: 'mcp-token', MINIMAP_MCP_PORT: '4711' }
const minimap = { command: 'C:\\Minimap\\Minimap.exe', args: ['--minimap-mcp-server=minimap'] }
const agentVariables = { MINIMAP_AGENT_TOKEN: 'mma_token', MINIMAP_AGENT_DOOR: 'tuer' }

function placeholders(text: string) {
  const known: [string, string][] = [
    [schema, '<schema>'],
    [home, '<home>'],
    [codex, '<codex>'],
    [bin, '<bin>'],
    [root, '<root>'],
    [FAKE_HOME, '<start>'],
    [tmpdir(), '<tmp>']
  ]
  return known.reduce((result, [value, name]) => result.split(JSON.stringify(value).slice(1, -1)).join(name), text)
}

function expectRecorded(name: string, value: unknown) {
  const file = join(ROOT, name + '.json')
  const bytes = placeholders(JSON.stringify(value, null, 2)) + '\n'
  if (UPDATE) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, bytes)
  }
  expect(bytes, 'Aufzeichnung ' + name).toBe(readFileSync(file, 'utf8'))
}

const sorted = (env: object | undefined) =>
  env && Object.fromEntries(Object.entries(env).sort(([a], [b]) => (a < b ? -1 : 1)))

/** Ein Aufruf, wie er an `spawn` oder `execFile` ging. */
function recorded(call: unknown[] | undefined) {
  const [file, args, options] = call as [string, string[], { cwd?: string; env?: object }]
  return { file, args, cwd: options.cwd, inheritsAll: options.env === undefined, env: sorted(options.env) }
}

function child() {
  return Object.assign(new EventEmitter(), {
    pid: 7,
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    kill: vi.fn(() => true)
  })
}

beforeEach(() => {
  // Kein Signal an eine Prozessgruppe erreicht einen echten Prozess: Die Kinder hier sind erfunden.
  const own = { arch: { value: 'x64' }, env: { value: { ...inherited } }, kill: { value: () => true } }
  vi.stubGlobal('process', Object.create(process, own))
  access.mockImplementation(async (file: string) => {
    if (file !== codex) throw new Error('fehlt')
  })
  stat.mockResolvedValue({ ino: 1, size: 100, mtimeMs: 1, ctimeMs: 1, isFile: () => true })
  execFile.mockImplementation((_file, _args, _options, done) => done(null, { stdout: 'codex-cli 0.175.0\r\n' }))
  mkdir.mockResolvedValue(undefined)
  spawn.mockImplementation(() => child())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

/** Der Startdienst über dem Programm dieser Aufzeichnung; geerbt wird die Umgebung des Prozesses. */
const calls = (parts: Parameters<typeof codexCalls>[0] = {}) =>
  codexCalls({ file: codex, environment: () => process.env, ...parts })

/** Prüft die Installation wie heute; die Protokollprobe liefert ohne Schemadateien „blocked“, also ein Ersatz. */
async function server(release = '0.175.0', session = false) {
  execFile.mockImplementation((_file, args: string[], _options, done) => {
    if (args[0] === '--version') return done(null, { stdout: 'codex-cli ' + release + '\r\n' })
    done(null, { stdout: '' })
  })
  mkdtemp.mockResolvedValue(schema)
  readFile.mockImplementation(async (path: string) => JSON.stringify(protocolDocument(path)))
  const agentApi = { issue: () => ({ server: minimap, variables: agentVariables, end: vi.fn() }) }
  const platform = {
    id: 'win32' as const,
    shellVariables: async () => ({}),
    locateClaude: async () => undefined,
    agentEnvironment: async () => ({ ...process.env })
  }
  const { version, help } = agentPrograms(platform, undefined, root)
  const checked = await localServer(
    'win32',
    root,
    calls({ programs: programsOver({ find: async () => ({ file: codex }), version, help }) }),
    { environment: () => endpoint, ...(session && { agentApi }) }
  )()
  if ('reason' in checked) throw new Error(checked.reason)
  return checked
}

/** Die kleinste Schemaausgabe, die die Protokollprobe als „approval“ liest. */
function protocolDocument(path: string): object {
  const method = (name: string, definition: string) => ({
    properties: { method: { enum: [name] }, params: { $ref: '#/definitions/' + definition } }
  })
  const field = (type: string) => ({ anyOf: [{ $ref: '#/definitions/' + type }] })
  const context = { cwd: {}, approvalPolicy: field('AskForApproval'), modelProvider: {}, sandbox: field('SandboxMode') }
  const readOnly = {
    properties: { type: { enum: ['readOnly'] }, networkAccess: { type: 'boolean', default: false } }
  }
  const definitions = {
    SandboxMode: { enum: ['read-only'] },
    AskForApproval: { oneOf: [{ enum: ['never'] }] },
    SandboxPolicy: { oneOf: [readOnly] },
    InitializeParams: { properties: { clientInfo: {} } },
    ThreadStartParams: { properties: context },
    ThreadResumeParams: { properties: { ...context, threadId: {} } },
    ModelListParams: { properties: { limit: {} } },
    TurnStartParams: {
      properties: {
        threadId: {},
        input: {},
        model: {},
        cwd: {},
        approvalPolicy: field('AskForApproval'),
        sandboxPolicy: field('SandboxPolicy')
      }
    },
    TurnInterruptParams: { properties: { threadId: {}, turnId: {} } },
    TurnCompletedNotification: { properties: { threadId: {}, turn: {} } },
    AgentMessageDeltaNotification: { properties: { threadId: {}, turnId: {}, delta: {} } },
    CommandExecutionRequestApprovalParams: { properties: { threadId: {}, turnId: {}, itemId: {} } },
    FileChangeRequestApprovalParams: { properties: { threadId: {}, turnId: {}, itemId: {} } }
  }
  if (path.endsWith('ClientRequest.json'))
    return {
      definitions,
      oneOf: [
        method('initialize', 'InitializeParams'),
        method('thread/start', 'ThreadStartParams'),
        method('thread/resume', 'ThreadResumeParams'),
        method('model/list', 'ModelListParams'),
        method('turn/start', 'TurnStartParams'),
        method('turn/interrupt', 'TurnInterruptParams')
      ]
    }
  if (path.endsWith('ServerNotification.json'))
    return {
      definitions,
      oneOf: [
        method('turn/completed', 'TurnCompletedNotification'),
        method('item/agentMessage/delta', 'AgentMessageDeltaNotification')
      ]
    }
  return {
    definitions,
    oneOf: [
      method('item/commandExecution/requestApproval', 'CommandExecutionRequestApprovalParams'),
      method('item/fileChange/requestApproval', 'FileChangeRequestApprovalParams')
    ]
  }
}

it('Probe der Version und des Protokolls wie aufgezeichnet', async () => {
  const checked = await server()
  expect(checked).toMatchObject({ version: '0.175.0', approval: true })
  const [version, protocol] = execFile.mock.calls
  expectRecorded('codex-probe/version', recorded(version))
  expectRecorded('codex-probe/protokoll', recorded(protocol))
  expect(await probeProtocol(calls({ environment: () => ({ Path: bin }) }), codex, root)).toBe('approval')
  expect(execFile.mock.calls.at(-1)?.[2].env).toEqual({ Path: bin, CODEX_HOME: schema, ACCESS_TOKEN: '' })
})

it.each([
  ['freigabe', '0.175.0', false],
  ['nur-lesen', '0.176.0', false],
  ['freigabe-server', '0.175.0', true]
])('App Server des Chats %s wie aufgezeichnet', async (name, version, session) => {
  const checked = await server(version, session)
  const pipe = await checked.connect(
    'konto',
    'zugang',
    session ? { cwd: 'C:\\repo', sessionId: 's1' as never } : undefined
  )
  expect(pipe).toBeDefined()
  expect(spawn).toHaveBeenCalledOnce()
  expectRecorded('codex-chat/' + name, recorded(spawn.mock.calls[0]))
})

it.each(['read-only', 'workspace', 'full'] as const)(
  'App Server eines Agenten-Turns mit %s wie aufgezeichnet',
  async (capabilityProfile) => {
    const programs = programsOver({ find: async () => ({ file: codex }), version: async () => 'codex-cli 0.175.0' })
    const turns = codexTurns({
      calls: calls({ programs }),
      platform: 'win32',
      home: FAKE_HOME,
      folderServer: FOLDER_SERVER,
      inboxProgram: async () => 'C:\\Minimap\\minimap-inbox.exe'
    })
    const abort = new AbortController()
    const id = '00000000-0000-4000-8000-000000000001' as never
    const events = turns.startTurn(
      {
        ...{ cwd: 'C:\\Repo\\Projekt' as never, threadId: 't', agentId: 'a', deliveryId: 'd', runId: 'r' },
        ...{ session: { kind: 'new', id }, prompt: 'Prüfe', capabilityProfile, deadline: Date.now() + 60_000 },
        managedMcp: { handle: 'a'.repeat(64) }
      },
      abort.signal
    )
    const ended = (async () => {
      for await (const _event of events);
    })()
    await vi.waitFor(() => expect(spawn).toHaveBeenCalledOnce())
    expectRecorded('codex-turn/' + capabilityProfile, recorded(spawn.mock.calls[0]))
    abort.abort()
    spawn.mock.results[0]?.value.emit('exit')
    await ended
  }
)

it.each([
  ['ohne-prompt', '', false],
  ['mit-prompt', ' Bitte ändere -c x=y 🛠️ ', false],
  ['server', 'Los jetzt', true]
])('Terminal %s wie aufgezeichnet', async (name, prompt, withServer) => {
  const terminal = codexTerminal(
    () => ({ enabled: true }),
    calls({ environment: () => ({ ...inherited, CODEX_HOME: 'C:\\Nutzer\\.codex' }) }),
    'win32',
    () => (withServer ? { server: minimap, door: 'TUER' } : undefined)
  )
  const folder = resolve('projekt')
  const launched = await terminal.launch(folder as never, {}, prompt)
  if ('reason' in launched) throw new Error(launched.reason)
  const { file, env } = launched.value
  // Der Ordner der Session hängt vom Rechner ab.
  const args = launched.value.args.map((arg) => arg.replace(JSON.stringify(folder), '"PROJEKT"'))
  expectRecorded('codex-terminal/' + name, { file, args, env: sorted(env) })
})

it('Kontingent wie aufgezeichnet: erbt die Umgebung ohne fremde Kennungen, Anfragen auf stdin', async () => {
  const quota = child()
  spawn.mockReturnValueOnce(quota)
  const signal = new AbortController()
  const answer = codexQuota(calls(), signal.signal)
  await vi.waitFor(() => expect(spawn).toHaveBeenCalledOnce())
  const stdin = String(quota.stdin.read())
  signal.abort()
  expect(await answer).toEqual([])
  // Der Start nennt die geerbte Umgebung jetzt ausdrücklich (cli-aufrufe/52); aufgezeichnet ist sie als „erbt alles“;
  // die Kennung einer fremden Session fehlt (security/12).
  const { env, ...rest } = recorded(spawn.mock.calls[0])
  const { CLAUDE_CODE_SESSION_ID: _foreign, ...own } = inherited
  expect(env).toEqual(sorted(own))
  expectRecorded('codex-quota/konto', { ...rest, inheritsAll: true, stdin })
})
