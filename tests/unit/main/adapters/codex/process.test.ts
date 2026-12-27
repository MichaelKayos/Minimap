import { join, resolve } from 'node:path'
import { PassThrough } from 'node:stream'
import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { agentPrograms } from '@src/main/adapters/agent-programs'
import { CLI_CALL_STOPS } from '@src/shared/cli-calls/types'
import { noPrograms } from '@tests/fakes/programs'
import { codexCalls } from '@tests/fakes/codex-calls'
import { programsOver } from '@tests/fakes/programs'
import { connect, localServer } from '@src/main/adapters/codex/process'

const { access, mkdir, stat, execFile, spawn, probeProtocol } = vi.hoisted(() => ({
  access: vi.fn(),
  mkdir: vi.fn(),
  stat: vi.fn(),
  execFile: vi.fn(),
  spawn: vi.fn(),
  probeProtocol: vi.fn()
}))
vi.mock('@src/main/adapters/codex/protocol', () => ({ qualified: '0.175.0', probeProtocol }))
vi.mock('node:fs/promises', () => ({ access, mkdir, stat }))
vi.mock('node:child_process', () => ({ execFile, spawn }))

const root = resolve('server')
const bin = resolve('bin')
const appData = resolve('appdata')
/** Das Programm aus der Programmsuche (cli-aufrufe/07); `undefined`: nicht gefunden. */
const find = vi.fn<() => Promise<string | undefined>>()
const codex = join(bin, 'codex.exe')
/** Der echte Startdienst über der echten Programmsuche mit den echten Proben von Codex (cli-aufrufe/49, 52), je Test neu. */
function search() {
  const { version, help, identity } = agentPrograms(
    {
      id: 'win32',
      shellVariables: async () => ({}),
      locateClaude: async () => undefined,
      agentEnvironment: async () => ({ ...process.env })
    },
    undefined,
    root
  )
  const found = async () => {
    const file = await find()
    return file === undefined ? undefined : { file }
  }
  const programs = programsOver({ find: found, version, help, identity })
  return codexCalls({ programs, environment: () => process.env })
}
const server = () => localServer('win32', root, search())()

const kill = vi.fn(() => true)
const real = process
/** Der Prozess von Minimap; ein Signal an eine Gruppe erreicht nie einen echten Prozess. */
function host(arch = 'x64', env: NodeJS.ProcessEnv = { PATH: bin }) {
  const own = { arch: { value: arch }, env: { value: env }, kill: { value: kill } }
  vi.stubGlobal('process', Object.create(real, own))
}

beforeEach(() => {
  host()
  stat.mockResolvedValue({ ino: 1, size: 100, mtimeMs: 1, ctimeMs: 1, isFile: () => true })
  probeProtocol.mockResolvedValue('approval')
  access.mockResolvedValue(undefined)
  find.mockResolvedValue(codex)
  execFile.mockImplementation((_file, _args, _options, done) => done(null, { stdout: 'codex-cli 0.175.0\r\n' }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('sucht auf nicht unterstützten Systemen gar nicht erst nach Codex', async () => {
  expect(await localServer('linux', root, search())()).toEqual({ reason: 'incompatible' })
  expect(await localServer('darwin', root, search())()).toEqual({ reason: 'incompatible' })
  host('arm64')
  expect(await server()).toEqual({ reason: 'incompatible' })
  expect(find).not.toHaveBeenCalled()
})

it('prüft die Version des Programms aus der Programmsuche ohne Anmeldedaten', async () => {
  host('x64', { APPDATA: appData, PATH: bin, OPENAI_API_KEY: 'fremd', ACCESS_TOKEN: 'fremd' })
  expect(await server()).toMatchObject({ version: '0.175.0', approval: true, workspace: false })
  expect(execFile).toHaveBeenCalledWith(
    codex,
    ['--version'],
    expect.objectContaining({
      cwd: root,
      env: { APPDATA: appData, PATH: bin, CODEX_HOME: root, ACCESS_TOKEN: '' }
    }),
    expect.any(Function)
  )
  expect(spawn).not.toHaveBeenCalled()
})

it('meldet ohne gefundenes Programm eine fehlende Installation und legt kein Profil an', async () => {
  find.mockResolvedValue(undefined)
  expect(await server()).toEqual({ reason: 'not-installed' })
  expect(mkdir).not.toHaveBeenCalled()
  expect(execFile).not.toHaveBeenCalled()
})

it('lässt eine neuere Version nach Prüfung ausschließlich lesend zu', async () => {
  execFile.mockImplementationOnce((_file, _args, _options, done) => done(null, { stdout: 'codex-cli 0.176.0' }))
  expect(await localServer('win32', root, search(), { tools: 'workspace' })()).toMatchObject({
    version: '0.176.0',
    verified: true,
    approval: false,
    workspace: false
  })
})

it('bietet die Fähigkeit „Interaktionen“ auch bei qualifizierter Version und Freigabeprotokoll nicht an (Ticket 25: Modellzug ohne Nachweis)', async () => {
  const checked = await localServer('win32', root, search(), { tools: 'workspace' })()
  expect(checked).toMatchObject({ version: '0.175.0', verified: true, approval: true })
  expect(checked).not.toHaveProperty('interactions')
})

it('übernimmt bei Änderungen der Datei keinen alten Protokollnachweis', async () => {
  const inspect = localServer('win32', root, search())
  expect(await inspect()).toMatchObject({ verified: true })
  expect(await inspect()).toMatchObject({ verified: true })
  expect(probeProtocol).toHaveBeenCalledOnce()
  stat.mockResolvedValue({ ino: 2, mtimeMs: 2, size: 10, ctimeMs: 2, isFile: () => true })
  probeProtocol.mockResolvedValue('blocked')
  expect(await inspect()).toEqual({ reason: 'incompatible', version: '0.175.0' })
  expect(probeProtocol).toHaveBeenCalledTimes(2)
})

it('startet bei einer Änderung zwischen Anmeldung und Start keinen ungeprüften Server', async () => {
  const checked = await localServer('win32', root, search())()
  if ('reason' in checked) throw Error()
  stat.mockResolvedValue({ ino: 2, mtimeMs: 2, size: 10, ctimeMs: 2, isFile: () => true })
  expect(await checked.connect('account', 'test')).toEqual({ reason: 'failed' })
  expect(spawn).not.toHaveBeenCalled()
})
it.each([['program-missing', 'not-installed'], ...CLI_CALL_STOPS.map((reason) => [reason, reason] as const)] as const)(
  'gibt den Grund %s des Startdiensts beim Verbinden als %s weiter',
  async (refused, reason) => {
    const calls = search()
    const checked = await localServer('win32', root, { ...calls, prepare: async () => ({ reason: refused }) })()
    if ('reason' in checked) throw Error()
    expect(await checked.connect('account', 'test')).toEqual({ reason })
    expect(spawn).not.toHaveBeenCalled()
  }
)
it('nennt ein unpassendes Programm beim Prüfen mit demselben Wort', async () => {
  const programs = { ...noPrograms, version: async () => ({ reason: 'program-incompatible' }) as const }
  expect(await localServer('win32', root, codexCalls({ programs }))()).toEqual({ reason: 'program-incompatible' })
})
it('meldet eine fehlgeschlagene Versionsprüfung getrennt von einer fehlenden Installation', async () => {
  execFile.mockImplementationOnce((_file, _args, _options, done) => done(new Error('Start verweigert')))
  expect(await server()).toEqual({ reason: 'failed' })
})

it.each(['win32', 'linux'] as const)('beendet unter %s auch, was der App Server startete', async (platform) => {
  host('x64', { PATH: bin, SystemRoot: 'C:\\Windows' })
  const child = Object.assign(new EventEmitter(), {
    ...{ pid: 123, exitCode: null, signalCode: null, kill: vi.fn(() => true) },
    stdin: new PassThrough(),
    stdout: new PassThrough()
  })
  spawn.mockReturnValueOnce(child).mockReturnValueOnce(Object.assign(new EventEmitter(), { unref: vi.fn() }))
  const plan = { args: ['app-server'], environment: {} } as never
  const pipe = connect({ plan, file: codex, home: root, platform }, 'codex', undefined)
  pipe.close()
  pipe.close()
  expect(spawn.mock.calls[0]![2]).toMatchObject({ detached: platform === 'linux' })
  if (platform === 'linux') expect(kill).toHaveBeenCalledExactlyOnceWith(-123, 'SIGKILL')
  else expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([['/pid', '123', '/T', '/F']])
})

it('wertet Rohrende, Fehler und Stoppsignal nicht als bestätigtes Prozessende', async () => {
  const child = Object.assign(new EventEmitter(), {
    exitCode: null,
    signalCode: null,
    pid: 123,
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    kill: vi.fn(() => false)
  })
  const stopping = Object.assign(new EventEmitter(), { unref: vi.fn() })
  spawn.mockReturnValueOnce(child).mockReturnValueOnce(stopping)
  const checked = await server()
  if ('reason' in checked) throw Error()
  const pipe = await checked.connect('account', 'test')
  if ('reason' in pipe) throw Error()
  const lost = vi.fn()
  const exited = vi.fn()
  pipe.listen(vi.fn(), lost)
  const done = pipe.exited.then(exited)
  child.stdin.emit('error', new Error('Rohr geschlossen'))
  expect(lost).toHaveBeenCalledOnce()
  pipe.close()
  child.emit('error', new Error('Abbruch verweigert'))
  stopping.emit('exit', 1)
  await Promise.resolve()
  expect(child.kill).toHaveBeenCalledOnce()
  expect(exited).not.toHaveBeenCalled()
  child.emit('exit', 1)
  await done
  child.emit('close', 1)
  expect(exited).toHaveBeenCalledOnce()
})

it('gibt dem App Server einer Session den Server minimap: für den Thread, nie in den Argumenten; das Token endet mit dem Prozess', async () => {
  const child = Object.assign(new EventEmitter(), {
    pid: 7,
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    kill: vi.fn(() => true)
  })
  spawn.mockReturnValue(child)
  const end = vi.fn()
  const sessions: unknown[] = []
  const minimap = { command: 'C:\\Minimap\\Minimap.exe', args: ['--minimap-mcp-server=minimap'] }
  const agentApi = vi.fn((session: unknown) => {
    sessions.push(session)
    return { server: minimap, variables: { MINIMAP_AGENT_TOKEN: 'mma_geheim', MINIMAP_AGENT_DOOR: 'tuer' }, end }
  })
  const checked = await localServer('win32', root, search(), { agentApi: { issue: agentApi } })()
  if ('reason' in checked) throw Error()
  const without = await checked.connect('account', 'test')
  expect(without).not.toHaveProperty('minimap')
  const plain = spawn.mock.calls.at(-1)
  expect(plain?.[1].join(' ')).not.toContain('mcp_servers')
  expect(agentApi).not.toHaveBeenCalled()
  const session = { cwd: 'C:\\repo', sessionId: 's1' }
  const pipe = await checked.connect('account', 'test', session as never)
  const variables = { MINIMAP_AGENT_TOKEN: 'mma_geheim', MINIMAP_AGENT_DOOR: 'tuer' }
  expect(pipe).toMatchObject({ minimap: { server: minimap, variables } })
  const [, args, options] = spawn.mock.calls.at(-1)!
  expect(sessions).toEqual([session])
  expect(args.join(' ')).not.toContain('mcp_servers')
  expect(args.join(' ')).not.toContain('mma_geheim')
  expect(options.env).toMatchObject(variables)
  expect(end).not.toHaveBeenCalled()
  child.emit('exit', 0)
  await Promise.resolve()
  await Promise.resolve()
  expect(end).toHaveBeenCalledOnce()
})

it.each([
  [
    'die Vorbereitung bricht ab',
    async () => {
      throw new Error('kaputt')
    }
  ],
  [
    'das Programm fehlt nach der Vorbereitung',
    async (prepare: () => unknown) => {
      const plan = await prepare()
      stat.mockRejectedValue(new Error('ENOENT'))
      return plan
    }
  ],
  ['der Startdienst hält an', async () => ({ reason: 'flag-locked' })]
])('ohne Prozess endet das Token der Session: %s', async (_name, prepare) => {
  const end = vi.fn()
  const calls = search()
  const failing = {
    ...calls,
    prepare: (...args: Parameters<typeof calls.prepare>) => prepare(() => calls.prepare(...args)) as never
  }
  const agentApi = { issue: () => ({ server: { command: 'minimap', args: [] }, variables: {}, end }) }
  const checked = await localServer('win32', root, failing, { agentApi })()
  if ('reason' in checked) throw Error()
  await checked.connect('account', 'test', { cwd: 'C:\\repo', sessionId: 's1' } as never).catch(() => undefined)
  expect(end).toHaveBeenCalledOnce()
  expect(spawn).not.toHaveBeenCalled()
})
