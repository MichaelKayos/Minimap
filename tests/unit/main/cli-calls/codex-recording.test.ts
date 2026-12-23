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
import { localServer } from '@src/main/adapters/codex/process'
import { probeProtocol } from '@src/main/adapters/codex/protocol'
import { codexTerminal } from '@src/main/adapters/codex/terminal'
import { codexQuota } from '@src/main/adapters/quota/codex'
import type { PlatformId } from '@src/main/ports/host-platform'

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
vi.mock('node:fs/promises', () => ({ access, mkdir, mkdtemp, stat, rm, readFile }))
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
  vi.stubGlobal('process', Object.create(process, { arch: { value: 'x64' }, env: { value: { ...inherited } } }))
  access.mockImplementation(async (file: string) => {
    if (file !== codex) throw new Error('fehlt')
  })
  stat.mockResolvedValue({ ino: 1, size: 100, mtimeMs: 1, ctimeMs: 1, isFile: () => true })
  execFile.mockImplementation((_file, _args, _options, done) => done(null, { stdout: 'codex-cli 0.175.0\r\n' }))
  spawn.mockImplementation(() => child())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

/** Prüft die Installation wie heute; die Protokollprobe liefert ohne Schemadateien „blocked“, also ein Ersatz. */
async function server(version = '0.175.0', session = false) {
  execFile.mockImplementation((_file, args: string[], _options, done) => {
    if (args[0] === '--version') return done(null, { stdout: 'codex-cli ' + version + '\r\n' })
    done(null, { stdout: '' })
  })
  mkdtemp.mockResolvedValue(schema)
  readFile.mockImplementation(async (path: string) => JSON.stringify(protocolDocument(path)))
  const agentApi = () => ({ server: minimap, variables: agentVariables, end: vi.fn() })
  const checked = await localServer(
    'win32',
    root,
    async () => codex,
    'approval',
    undefined,
    () => endpoint,
    session ? agentApi : undefined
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
  expect(await probeProtocol(codex, root, { Path: bin })).toBe('approval')
  expect(execFile.mock.calls.at(-1)?.[2].env).toEqual({ Path: bin, CODEX_HOME: schema })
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

it.each([
  ['ohne-prompt', ''],
  ['mit-prompt', ' Bitte ändere -c x=y 🛠️ ']
])('Terminal %s wie aufgezeichnet', async (name, prompt) => {
  const terminal = codexTerminal(
    () => ({ enabled: true }),
    async () => ({ value: codex }),
    () => ({ ...inherited, CODEX_HOME: 'C:\\Nutzer\\.codex' })
  )
  const launched = await terminal.launch(resolve('projekt') as never, {}, prompt)
  if ('reason' in launched) throw new Error(launched.reason)
  const { file, args, env } = launched.value
  expectRecorded('codex-terminal/' + name, { file, args, env: sorted(env) })
})

it('Kontingent wie aufgezeichnet: erbt die ganze Umgebung, Anfragen auf stdin', async () => {
  const quota = child()
  spawn.mockReturnValueOnce(quota)
  const signal = new AbortController()
  const answer = codexQuota(codex, signal.signal, process.platform as PlatformId)
  const stdin = String(quota.stdin.read())
  signal.abort()
  expect(await answer).toEqual([])
  expectRecorded('codex-quota/konto', { ...recorded(spawn.mock.calls[0]), stdin })
})
