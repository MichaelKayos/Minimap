/**
 * Die eine Vorbereitung eines Aufrufs (cli-aufrufe/52): für jeden Anbieter dieselbe Grundumgebung der Plattform und
 * derselbe Vorrang (Plattform, Worktree, Zusatzvariablen des Nutzers, Protokoll), das Programm aus der Programmsuche
 * und die Prüfung gegen die Hilfe.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { claudeAgentCli } from '@src/main/adapters/platform/agent-cli'
import { callPreparation, createCliCalls, noPrograms } from '@src/main/cli-calls'
import type { CallPrograms, PreparedCall } from '@src/main/ports/agent-cli'
import type { PerCall, StoredOverrides } from '@src/shared/cli-calls/types'

// `codex.chat` gibt es nur auf Windows x64; der Lauf der Tests darf auf jedem Rechner stattfinden.
beforeEach(() => void vi.stubGlobal('process', Object.create(process, { arch: { value: 'x64' } })))
afterEach(() => void vi.unstubAllGlobals())

const LOGIN = { PATH: '/login/bin', HOME: '/home/nutzer', ORT: 'plattform', LANG: 'de_DE.UTF-8' }
type CallPlatform = NonNullable<Parameters<typeof createCliCalls>[4]>

const agentEnvironment = vi.fn<CallPlatform['agentEnvironment']>(async (terminal) => ({
  ...LOGIN,
  ...(terminal && { COLORTERM: 'truecolor' })
}))
const platform: CallPlatform = { id: 'win32', agentEnvironment }
const programs: CallPrograms = { ...noPrograms, locate: async (provider) => ({ file: '/opt/' + provider }) }
const service = (stored?: StoredOverrides, search: Partial<CallPrograms> = {}, on: CallPlatform = platform) =>
  callPreparation({ stored, programs: { ...programs, ...search }, platform: on })

const prompt = { kind: 'argument', value: 'Text' } as const
const calls: Readonly<Record<string, PerCall>> = {
  'codex.terminal': { values: {}, input: prompt },
  'codex.quota': { values: {}, input: { kind: 'rpc-items', value: '' } },
  'antigravity.terminal': { values: {}, input: prompt },
  'antigravity.quota': { values: {} }
}
async function ready(path: string, request: PerCall, own = service()): Promise<PreparedCall> {
  const prepared = await own.prepare(path, request, '/projekt')
  if ('reason' in prepared) throw new Error(prepared.reason)
  return prepared
}

describe('Grundumgebung', () => {
  it.each(Object.entries(calls))('%s erbt die der Plattform und startet das gefundene Programm', async (path, call) => {
    const prepared = await ready(path, call)
    expect(prepared.environment).toMatchObject(LOGIN)
    expect(prepared.environment['COLORTERM']).toBe(path.endsWith('.terminal') ? 'truecolor' : undefined)
    expect(prepared.program).toBe('/opt/' + path.split('.')[0])
  })

  it('der App Server von Codex erbt daraus nur seine Liste', async () => {
    const values = { ...calls['codex.quota'], env: { CODEX_HOME: '/profil', ACCESS_TOKEN: 't' } } as PerCall
    const { environment } = await ready('codex.chat', values)
    expect(environment).toMatchObject({ PATH: '/login/bin', CODEX_HOME: '/profil', ACCESS_TOKEN: 't' })
    expect(environment).not.toHaveProperty('ORT')
  })

  it('bei Claude legt die Plattform sie selbst darunter; das Programm steht nur nach einer Wahl im Aufruf', async () => {
    agentEnvironment.mockClear()
    const chat = { values: {}, input: { kind: 'stream-json', value: '' } } as const
    expect(await ready('claude.chat', chat)).toMatchObject({ environment: {} })
    expect(await ready('claude.chat', chat)).not.toHaveProperty('program')
    expect(agentEnvironment).not.toHaveBeenCalled()
    const chosen = service(undefined, { chosen: () => '/opt/claude' })
    expect(await ready('claude.chat', chat, chosen)).toMatchObject({ program: '/opt/claude' })
  })
})

describe('Vorrang der Umgebung im Terminal', () => {
  const worktree = { ORT: 'worktree', NUR_WORKTREE: '1' }
  const own = [{ name: 'ORT', value: 'nutzer' }]

  it('agy: Plattform, Worktree, Zusatzvariablen des Nutzers', async () => {
    const call = { ...calls['antigravity.terminal'], worktree } as PerCall
    expect((await ready('antigravity.terminal', call)).environment).toMatchObject({ ORT: 'worktree', HOME: LOGIN.HOME })
    const prepared = await ready(
      'antigravity.terminal',
      call,
      service(() => ({ env: own }))
    )
    expect(prepared.environment).toMatchObject({ ORT: 'nutzer', NUR_WORKTREE: '1' })
  })

  it('Claude: derselbe Vorrang, die Umgebung der Plattform kommt mit dem Befehl', async () => {
    const claudeTerminal = () => ({ file: 'claude', args: [], env: LOGIN, startMarker: null })
    const command = async (stored?: StoredOverrides) => {
      const own = createCliCalls(claudeAgentCli({ claudeTerminal }), stored)
      return own.terminal(await ready('claude.terminal', { values: {}, input: prompt, worktree }, own))
    }
    expect(await command()).toMatchObject({ env: { ORT: 'worktree', HOME: LOGIN.HOME } })
    expect(await command(() => ({ env: own }))).toMatchObject({ env: { ORT: 'nutzer', NUR_WORKTREE: '1' } })
  })

  it('keine der beiden verdeckt eine Protokollvariable', async () => {
    const call = { ...calls['codex.quota'], env: { CODEX_HOME: '/p', ACCESS_TOKEN: 't' } } as PerCall
    const { environment } = await ready('codex.chat', { ...call, worktree: { CODEX_HOME: '/fremd' } })
    expect(environment).toMatchObject({ CODEX_HOME: '/p' })
    const locked = service(() => ({ env: [{ name: 'CODEX_HOME', value: '/fremd' }] }))
    expect(await locked.prepare('codex.chat', call)).toEqual({ reason: 'flag-locked' })
  })
})

describe('Gründe', () => {
  it.each(['program-missing', 'program-incompatible'] as const)(
    '%s nennt jeder Weg mit Programmsuche',
    async (reason) => {
      const failing = service(undefined, { locate: async () => ({ reason }) })
      for (const [path, call] of Object.entries(calls)) expect(await failing.prepare(path, call)).toEqual({ reason })
    }
  )

  it('ein Zusatzargument, das die Hilfe nicht nennt, ist bei jedem Anbieter flag-unknown', async () => {
    const help = vi.fn(async () => 'Usage\n  --add-dir <dir>\n')
    const unknown = service(() => ({ extra: ['--erfunden'] }), { help })
    for (const [path, call] of Object.entries(calls))
      expect(await unknown.prepare(path, call)).toEqual({ reason: 'flag-unknown' })
    expect(help.mock.calls).toEqual(Object.keys(calls).map((path) => [path]))
  })

  it('ein Weg, den es auf diesem System nicht gibt, ist path-unsupported', async () => {
    const elsewhere = service(undefined, {}, { ...platform, id: 'linux' })
    expect(await elsewhere.prepare('codex.chat', calls['codex.quota']!)).toEqual({ reason: 'path-unsupported' })
    expect(await service().prepare('gibt.es-nicht', { values: {} })).toEqual({ reason: 'path-unsupported' })
  })
})
