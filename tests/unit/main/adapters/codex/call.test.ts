/**
 * Die Probe `--help` von Codex (cli-aufrufe/04, Q9, Q14): je Weg die Hilfe seines Unterbefehls, je Programm und Stand
 * im Speicher; ein Zusatzargument, das dort fehlt, ergibt `flag-unknown` vor dem Start; ohne lesbare Hilfe gilt „nicht
 * prüfbar“. Ohne Zusatzargumente fragt Codex gar nicht erst.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { codexCall } from '@src/main/adapters/codex/call'

const { stat, execFile } = vi.hoisted(() => ({ stat: vi.fn(), execFile: vi.fn() }))
vi.mock('node:fs/promises', () => ({ stat }))
vi.mock('node:child_process', () => ({ execFile }))

const help = 'Usage: codex app-server [OPTIONS]\n  -c, --config <key=value>\n      --enable <FEATURE>\n'
const rpcItems = { kind: 'rpc-items', value: '' } as const
let version = 1

beforeEach(() => {
  // Ein neuer Stand der Datei je Test: Der Speicher der Hilfe gilt je Programm und Stand.
  version += 1
  stat.mockResolvedValue({ ino: 1, size: version, mtimeMs: 1, ctimeMs: 1 })
  execFile.mockImplementation((_file, _args, _options, done) => done(null, { stdout: help }))
})

afterEach(() => {
  vi.resetAllMocks()
})

const quota = (extra: string[]) =>
  codexCall('codex.quota', 'C:/codex.exe', { values: {}, input: rpcItems, overrides: { extra } }, 'win32')

it('fragt ohne Zusatzargumente keine Hilfe und setzt sofort zusammen', () => {
  const plan = codexCall('codex.quota', 'C:/codex.exe', { values: {}, input: rpcItems }, 'linux')
  expect(plan).toMatchObject({ args: ['app-server', '--listen', 'stdio://'] })
  expect(execFile).not.toHaveBeenCalled()
})

it('nimmt ein Flag, das die Hilfe nennt, und fragt je Programm und Stand nur einmal', async () => {
  expect(await quota(['--enable', 'x'])).toMatchObject({
    args: ['app-server', '--listen', 'stdio://', '--enable', 'x']
  })
  expect(await quota(['--enable', 'y'])).toMatchObject({ path: 'codex.quota' })
  expect(execFile).toHaveBeenCalledOnce()
  expect(execFile.mock.calls[0]?.slice(0, 2)).toEqual(['C:/codex.exe', ['app-server', '--help']])
})

it('weist ein Flag, das die Hilfe nicht nennt, vor dem Start ab', async () => {
  expect(await quota(['--unbekannt'])).toEqual({ reason: 'flag-unknown' })
})

it('fragt für das Terminal die Hilfe von codex selbst', async () => {
  const input = { kind: 'argument', value: 'Hallo' } as const
  const plan = await codexCall(
    'codex.terminal',
    'C:/codex.exe',
    { values: {}, input, overrides: { extra: ['-c', 'a=1'] } },
    'win32'
  )
  expect(plan).toMatchObject({ args: ['-c', 'a=1', '--', 'Hallo'] })
  expect(execFile.mock.calls[0]?.[1]).toEqual(['--help'])
})

it.each([
  ['Start scheitert', () => execFile.mockImplementation((_f, _a, _o, done) => done(new Error('verweigert')))],
  ['leere Ausgabe', () => execFile.mockImplementation((_f, _a, _o, done) => done(null, { stdout: '' }))],
  ['Datei fehlt', () => stat.mockRejectedValue(new Error('fehlt'))]
])('gilt ohne lesbare Hilfe als nicht prüfbar, ohne flag-unknown: %s', async (_name, broken) => {
  broken()
  expect(await quota(['--unbekannt'])).toMatchObject({ args: expect.arrayContaining(['--unbekannt']) })
})
