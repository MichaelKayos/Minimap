import { join, resolve } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { localServer } from '@src/main/adapters/codex/process'

const { access, mkdir, execFile, spawn } = vi.hoisted(() => ({
  access: vi.fn(),
  mkdir: vi.fn(),
  execFile: vi.fn(),
  spawn: vi.fn()
}))
vi.mock('node:fs/promises', () => ({ access, mkdir }))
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
  access.mockResolvedValue(undefined)
  execFile.mockImplementation((_file, _args, _options, done) => done(null, { stdout: 'codex-cli 0.175.0\r\n' }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('sucht auf nicht unterstützten Systemen gar nicht erst nach Codex', async () => {
  expect(await localServer('linux', root)()).toEqual({ reason: 'incompatible' })
  host('arm64')
  expect(await server()).toEqual({ reason: 'incompatible' })
  expect(access).not.toHaveBeenCalled()
})

it('bevorzugt die npm-Installation und prüft die Version ohne Anmeldedaten', async () => {
  host('x64', { APPDATA: appData, PATH: bin, OPENAI_API_KEY: 'fremd', ACCESS_TOKEN: 'fremd' })
  const file = join(
    appData,
    'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe'
  )
  expect(await server()).toMatchObject({ version: '0.175.0' })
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

it('lehnt auch eine neuere Version ab', async () => {
  execFile.mockImplementationOnce((_file, _args, _options, done) => done(null, { stdout: 'codex-cli 0.176.0' }))
  expect(await server()).toEqual({ reason: 'incompatible' })
})

it('meldet eine fehlgeschlagene Versionsprüfung getrennt von einer fehlenden Installation', async () => {
  execFile.mockImplementationOnce((_file, _args, _options, done) => done(new Error('Start verweigert')))
  expect(await server()).toEqual({ reason: 'failed' })
})
