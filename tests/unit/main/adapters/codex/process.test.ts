import { join, resolve } from 'node:path'
import { PassThrough } from 'node:stream'
import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { localServer } from '@src/main/adapters/codex/process'
import { resolveCodex } from '@src/main/adapters/codex/terminal'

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
const server = localServer('win32', root)

function host(arch = 'x64', env: NodeJS.ProcessEnv = { PATH: bin }) {
  vi.stubGlobal('process', Object.create(process, { arch: { value: arch }, env: { value: env } }))
}

beforeEach(() => {
  host()
  stat.mockResolvedValue({ ino: 1, size: 100, mtimeMs: 1, ctimeMs: 1 })
  probeProtocol.mockResolvedValue('approval')
  access.mockResolvedValue(undefined)
  execFile.mockImplementation((_file, _args, _options, done) => done(null, { stdout: 'codex-cli 0.175.0\r\n' }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('sucht auf nicht unterstützten Systemen gar nicht erst nach Codex', async () => {
  expect(await localServer('linux', root)()).toEqual({ reason: 'incompatible' })
  expect(await localServer('darwin', root)()).toEqual({ reason: 'incompatible' })
  host('arm64')
  expect(await resolveCodex('win32')).toEqual({ reason: 'incompatible' })
  expect(await server()).toEqual({ reason: 'incompatible' })
  expect(access).not.toHaveBeenCalled()
})

it('prüft den Terminalpfad ohne Prozessstart und akzeptiert nur eine reguläre codex.exe', async () => {
  const file = 'C:/Programme mit Leerzeichen/codex.exe'
  host('x64', {})
  expect(await resolveCodex('win32')).toEqual({ reason: 'not-installed' })
  expect(await resolveCodex('win32', 'codex.exe')).toEqual({ reason: 'incompatible' })
  expect(await resolveCodex('win32', 'C:/bin/codex.cmd')).toEqual({ reason: 'incompatible' })
  expect(stat).not.toHaveBeenCalled()
  stat.mockRejectedValueOnce(new Error('fehlt'))
  expect(await resolveCodex('win32', file)).toEqual({ reason: 'not-installed' })
  stat.mockResolvedValueOnce({ isFile: () => false })
  expect(await resolveCodex('win32', file)).toEqual({ reason: 'not-installed' })
  stat.mockResolvedValueOnce({ isFile: () => true })
  expect(await resolveCodex('win32', file)).toEqual({ value: file })
  expect(stat).toHaveBeenLastCalledWith(file)
  expect(execFile).not.toHaveBeenCalled()
  expect(spawn).not.toHaveBeenCalled()
})

it('bevorzugt die npm-Installation und prüft die Version ohne Anmeldedaten', async () => {
  host('x64', { APPDATA: appData, PATH: bin, OPENAI_API_KEY: 'fremd', ACCESS_TOKEN: 'fremd' })
  const file = join(
    appData,
    'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe'
  )
  expect(await server()).toMatchObject({ version: '0.175.0', approval: true, workspace: false })
  expect(access).toHaveBeenCalledOnce()
  expect(execFile).toHaveBeenCalledWith(
    file,
    ['--version'],
    expect.objectContaining({
      cwd: root,
      env: { APPDATA: appData, PATH: bin, CODEX_HOME: root, ACCESS_TOKEN: '' }
    }),
    expect.any(Function)
  )
  expect(spawn).not.toHaveBeenCalled()
})

it('überspringt relative Pfade und sucht nach einem Fehltreffer im nächsten absoluten Ordner', async () => {
  const first = resolve('leer')
  host('x64', { PATH: ['.', first, 'relativ', bin].join(';') })
  access.mockRejectedValueOnce(new Error('fehlt'))
  expect(await server()).toMatchObject({ version: '0.175.0' })
  expect(access.mock.calls).toEqual([[join(first, 'codex.exe')], [join(bin, 'codex.exe')]])
})

it('meldet ohne Suchpfad eine fehlende Installation und legt kein Profil an', async () => {
  host('x64', {})
  expect(await server()).toEqual({ reason: 'not-installed' })
  expect(mkdir).not.toHaveBeenCalled()
  expect(execFile).not.toHaveBeenCalled()
})

it('lässt eine neuere Version nach Prüfung ausschließlich lesend zu', async () => {
  execFile.mockImplementationOnce((_file, _args, _options, done) => done(null, { stdout: 'codex-cli 0.176.0' }))
  expect(await localServer('win32', root, 'workspace')()).toMatchObject({
    version: '0.176.0',
    verified: true,
    approval: false,
    workspace: false
  })
})

it('übernimmt bei Änderungen der Datei keinen alten Protokollnachweis', async () => {
  const inspect = localServer('win32', root)
  expect(await inspect()).toMatchObject({ verified: true })
  expect(await inspect()).toMatchObject({ verified: true })
  expect(probeProtocol).toHaveBeenCalledOnce()
  stat.mockResolvedValue({ ino: 2, mtimeMs: 2, size: 10, ctimeMs: 2 })
  probeProtocol.mockResolvedValue('blocked')
  expect(await inspect()).toEqual({ reason: 'incompatible', version: '0.175.0' })
  expect(probeProtocol).toHaveBeenCalledTimes(2)
})

it('startet bei einer Änderung zwischen Anmeldung und Start keinen ungeprüften Server', async () => {
  const checked = await localServer('win32', root)()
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
