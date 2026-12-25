/**
 * Zusatzargumente von Codex gegen die Hilfe aus der Programmsuche (cli-aufrufe/04, 49, Q9, Q14): je Weg die Hilfe seines
 * Unterbefehls, je Programm und Stand einmal; ein Zusatzargument, das dort fehlt, ergibt `flag-unknown` vor dem Start;
 * ohne lesbare Hilfe gilt „nicht prüfbar“. Ohne Zusatzargumente fragt Codex gar nicht erst.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { agentPrograms } from '@src/main/adapters/agent-programs'
import { codexCalls } from '@tests/fakes/codex-calls'
import { programsOver } from '@tests/fakes/programs'

const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }))
vi.mock('node:child_process', () => ({ execFile }))

const help = 'Usage: codex app-server [OPTIONS]\n  -c, --config <key=value>\n      --enable <FEATURE>\n'
const rpcItems = { kind: 'rpc-items', value: '' } as const
const platform = {
  id: 'win32' as const,
  shellVariables: async () => ({}),
  locateClaude: async () => undefined,
  agentEnvironment: async () => ({ ...process.env })
}
const search = () =>
  programsOver({
    find: async () => ({ file: 'C:/codex.exe' }),
    help: agentPrograms(platform).help
  })
let programs = search()

beforeEach(() => {
  programs = search()
  execFile.mockImplementation((_file, _args, _options, done) => done(null, { stdout: help }))
})

afterEach(() => {
  vi.resetAllMocks()
})

const calls = (path: string, extra: string[]) =>
  codexCalls({ programs, stored: (id) => (id === path ? { extra } : {}) })
const quota = (extra: string[]) => calls('codex.quota', extra).prepare('codex.quota', { values: {}, input: rpcItems })

it('fragt ohne Zusatzargumente keine Hilfe', async () => {
  expect(await quota([])).toMatchObject({ args: ['app-server', '--listen', 'stdio://'] })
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
  const plan = await calls('codex.terminal', ['-c', 'a=1']).prepare('codex.terminal', { values: {}, input })
  expect(plan).toMatchObject({ args: ['-c', 'a=1', '--', 'Hallo'] })
  expect(execFile.mock.calls[0]?.[1]).toEqual(['--help'])
})

it.each([
  ['Start scheitert', () => execFile.mockImplementation((_f, _a, _o, done) => done(new Error('verweigert')))],
  ['leere Ausgabe', () => execFile.mockImplementation((_f, _a, _o, done) => done(null, { stdout: '' }))]
])('gilt ohne lesbare Hilfe als nicht prüfbar, ohne flag-unknown: %s', async (_name, broken) => {
  broken()
  expect(await quota(['--unbekannt'])).toMatchObject({ args: expect.arrayContaining(['--unbekannt']) })
})

it('ohne Programm heißt es program-missing, auch mit unbekanntem Zusatzargument', async () => {
  programs = programsOver({})
  expect(await quota(['--unbekannt'])).toEqual({ reason: 'program-missing' })
})
