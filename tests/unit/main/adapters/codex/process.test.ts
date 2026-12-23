import { join, resolve } from 'node:path'
import { PassThrough } from 'node:stream'
import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { localServer } from '@src/main/adapters/codex/process'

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
const server = localServer('win32', root, find)

function host(arch = 'x64', env: NodeJS.ProcessEnv = { PATH: bin }) {
  vi.stubGlobal('process', Object.create(process, { arch: { value: arch }, env: { value: env } }))
}

beforeEach(() => {
  host()
  stat.mockResolvedValue({ ino: 1, size: 100, mtimeMs: 1, ctimeMs: 1 })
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
  expect(await localServer('linux', root, find)()).toEqual({ reason: 'incompatible' })
  expect(await localServer('darwin', root, find)()).toEqual({ reason: 'incompatible' })
  host('arm64')
  expect(await server()).toEqual({ reason: 'incompatible' })
  expect(find).not.toHaveBeenCalled()
})

it('prüft die Version des Programms aus der Programmsuche ohne Anmeldedaten', async () => {
  host('x64', { APPDATA: appData, PATH: bin, OPENAI_API_KEY: 'fremd', ACCESS_TOKEN: 'fremd' })
  expect(await server()).toMatchObject({ version: '0.175.0', approval: true, workspace: false })
  expect(find).toHaveBeenCalledOnce()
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
  expect(await localServer('win32', root, find, 'workspace')()).toMatchObject({
    version: '0.176.0',
    verified: true,
    approval: false,
    workspace: false
  })
})

it('bietet minimap-interactions auch bei qualifizierter Version und Freigabeprotokoll nicht an (Ticket 25: Modellzug ohne Nachweis)', async () => {
  const checked = await localServer('win32', root, find, 'workspace')()
  expect(checked).toMatchObject({ version: '0.175.0', verified: true, approval: true })
  expect(checked).not.toHaveProperty('interactions')
})

it('übernimmt bei Änderungen der Datei keinen alten Protokollnachweis', async () => {
  const inspect = localServer('win32', root, find)
  expect(await inspect()).toMatchObject({ verified: true })
  expect(await inspect()).toMatchObject({ verified: true })
  expect(probeProtocol).toHaveBeenCalledOnce()
  stat.mockResolvedValue({ ino: 2, mtimeMs: 2, size: 10, ctimeMs: 2 })
  probeProtocol.mockResolvedValue('blocked')
  expect(await inspect()).toEqual({ reason: 'incompatible', version: '0.175.0' })
  expect(probeProtocol).toHaveBeenCalledTimes(2)
})

it('startet bei einer Änderung zwischen Anmeldung und Start keinen ungeprüften Server', async () => {
  const checked = await localServer('win32', root, find)()
  if ('reason' in checked) throw Error()
  stat.mockResolvedValue({ ino: 2, mtimeMs: 2, size: 10, ctimeMs: 2 })
  expect(await checked.connect('account', 'test')).toBeUndefined()
  expect(spawn).not.toHaveBeenCalled()
})
it('meldet eine fehlgeschlagene Versionsprüfung getrennt von einer fehlenden Installation', async () => {
  execFile.mockImplementationOnce((_file, _args, _options, done) => done(new Error('Start verweigert')))
  expect(await server()).toEqual({ reason: 'failed' })
})

it('wertet Rohrende, Fehler und Stoppsignal nicht als bestätigtes Prozessende', async () => {
  const child = Object.assign(new EventEmitter(), {
    pid: 123,
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    kill: vi.fn(() => false)
  })
  spawn.mockReturnValueOnce(child)
  const checked = await server()
  if ('reason' in checked) throw Error()
  const pipe = await checked.connect('account', 'test')
  if (!pipe) throw Error()
  const lost = vi.fn()
  const exited = vi.fn()
  pipe.listen(vi.fn(), lost)
  const done = pipe.exited.then(exited)
  child.stdin.emit('error', new Error('Rohr geschlossen'))
  expect(lost).toHaveBeenCalledOnce()
  pipe.close()
  child.emit('error', new Error('Abbruch verweigert'))
  await Promise.resolve()
  expect(child.kill).toHaveBeenCalledOnce()
  expect(exited).not.toHaveBeenCalled()
  child.emit('exit', 1)
  await done
  child.emit('close', 1)
  expect(exited).toHaveBeenCalledOnce()
})

it('gibt dem App Server einer Session den Server minimap: Token nur in der Umgebung, Ende mit dem Prozess', async () => {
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
  const checked = await localServer('win32', root, find, 'approval', undefined, () => ({}), agentApi)()
  if ('reason' in checked) throw Error()
  await checked.connect('account', 'test')
  const plain = spawn.mock.calls.at(-1)
  expect(plain?.[1].join(' ')).not.toContain('mcp_servers')
  expect(agentApi).not.toHaveBeenCalled()
  const session = { cwd: 'C:\\repo', sessionId: 's1' }
  await checked.connect('account', 'test', session as never)
  const [, args, options] = spawn.mock.calls.at(-1)!
  expect(sessions).toEqual([session])
  expect(args).toEqual(
    expect.arrayContaining([
      '-c',
      'mcp_servers.minimap.command="C:\\\\Minimap\\\\Minimap.exe"',
      'mcp_servers.minimap.args=["--minimap-mcp-server=minimap"]',
      'mcp_servers.minimap.env_vars=["MINIMAP_AGENT_TOKEN","MINIMAP_AGENT_DOOR"]'
    ])
  )
  expect(args.join(' ')).not.toContain('mma_geheim')
  expect(options.env).toMatchObject({ MINIMAP_AGENT_TOKEN: 'mma_geheim', MINIMAP_AGENT_DOOR: 'tuer' })
  expect(end).not.toHaveBeenCalled()
  child.emit('exit', 0)
  await Promise.resolve()
  await Promise.resolve()
  expect(end).toHaveBeenCalledOnce()
})
