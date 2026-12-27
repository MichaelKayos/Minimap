/** Das gewählte Programm von Claude auf jedem Weg (cli-aufrufe/48): nur dieses startet, oder nichts mit seinem Grund. */
import { beforeEach, expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { checkAccess } from '@src/main/adapters/claude-native/access'
import { accountQuotas } from '@src/main/adapters/quota'
import { noPrograms } from '@src/main/cli-calls'
import type { CallPrograms, ProgramReason } from '@src/main/ports/agent-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { cliCallsOn, terminalCommand } from '@tests/fakes/cli-calls'

const CHOSEN = '/opt/claude/claude'
const options = () => ({ deadline: Date.now() + 1000, signal: new AbortController().signal })
const input = { kind: 'argument', value: '' } as const

const process = {
  runClaude: vi.fn<ClaudeProcess['runClaude']>(async () => ({ stdout: '[]', stderr: '', exitCode: 0 })),
  printClaude: vi.fn<NonNullable<ClaudeProcess['printClaude']>>(async () => ({ exitCode: 0, stderr: '' })),
  claudeTerminal: vi.fn<ClaudeProcess['claudeTerminal']>((args, program) => ({
    file: program ?? '/usr/bin/claude',
    args: [...args],
    env: {},
    startMarker: null
  }))
}
beforeEach(() => vi.clearAllMocks())

const search = (reason?: ProgramReason): CallPrograms => ({
  ...noPrograms,
  chosen: () => CHOSEN,
  locate: vi.fn(async () => (reason ? { reason } : { file: CHOSEN }))
})
const service = (reason?: ProgramReason) => cliCallsOn(process, undefined, search(reason))
const startedNothing = () => {
  for (const start of Object.values(process)) expect(start).not.toHaveBeenCalled()
}

it('jeder Weg startet das gewählte Programm: Chat, Befehl der Sessions und Terminal', async () => {
  const calls = service()
  await calls.start('claude.chat', { values: {}, input: { kind: 'stream-json', value: '' } }, options(), () => {})
  expect(process.printClaude.mock.lastCall?.[1]).toMatchObject({ program: CHOSEN })
  await calls.run('claude.sessions', { values: { agents: 'present' } }, { cwd: '/repo' })
  expect(process.runClaude).toHaveBeenLastCalledWith(['agents'], { cwd: '/repo', program: CHOSEN })
  expect(await terminalCommand(calls, { values: {}, input })).toMatchObject({ file: CHOSEN })
})

it.each(['program-missing', 'program-incompatible'] as const)(
  'besteht das gewählte Programm die Prüfung nicht (%s), startet auf keinem Weg ein anderes',
  async (reason) => {
    const calls = service(reason)
    const chat = { values: {}, input: { kind: 'stream-json', value: '' } } as const
    expect(await calls.start('claude.chat', chat, options(), () => {})).toEqual({ reason })
    const turn = { values: {}, input: { kind: 'stdin-text', value: 'x' } } as const
    expect(await calls.start('claude.turn', turn, options(), () => {})).toEqual({ reason })
    expect(await calls.start('claude.quota', chat, options(), () => {})).toEqual({ reason })
    expect(await calls.run('claude.sessions', { values: { agents: 'present' } })).toEqual({ reason })
    expect(await terminalCommand(calls, { values: {}, input })).toEqual({ reason })
    startedNothing()
  }
)

it('die Anbieter zeigen dafür kein Kontingent, keine Anmeldung und keine Sessions eines anderen Programms', async () => {
  const calls = service('program-missing')
  const quota = accountQuotas(calls)
  for (const { read } of quota) expect(await read(new AbortController().signal)).toEqual([])
  expect(await checkAccess(calls, async () => true, new AbortController().signal)).toMatchObject({
    subscription: false
  })
  await expect(claudeCli(calls).listAgents()).rejects.toMatchObject({ failure: { kind: 'not-started' } })
  startedNothing()
})

it('ohne Wahl nennt der Dienst der Plattform kein Programm und fragt die Suche nicht', async () => {
  const programs = { ...search(), chosen: () => undefined }
  const calls = cliCallsOn(process, undefined, programs)
  await calls.run('claude.sessions', { values: { agents: 'present' } })
  expect(process.runClaude).toHaveBeenLastCalledWith(['agents'])
  expect(await terminalCommand(calls, { values: {}, input })).toMatchObject({ file: '/usr/bin/claude' })
  expect(programs.locate).not.toHaveBeenCalled()
})
