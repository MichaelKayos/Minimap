/**
 * Der Startdienst mit dem Weg `antigravity.turn` (cli-aufrufe/05, Q9): ein Zusatzargument, das die Hilfe von `agy`
 * nicht nennt, ergibt `flag-unknown`, bevor ein Prozess startet; ohne lesbare Hilfe wird nicht geprüft.
 */
import { expect, it, vi } from 'vitest'
import { createCliCalls } from '@src/main/cli-calls'
import type { AgentCli } from '@src/main/ports/agent-cli'
import { programsOver } from '@tests/fakes/programs'

const HELP = 'Usage: agy [options]\n  --add-dir <path>\n  --model <id>\n'
const options = { cwd: '/projekt', deadline: Date.now() + 1000, signal: new AbortController().signal }
const request = (help?: string) => ({
  values: { mode: { value: 'plan' }, 'print-timeout': { value: '9s' } },
  input: { kind: 'argument', value: 'Prompt', schema: '{}' } as const,
  ...(help !== undefined && { help })
})

/** Der Startdienst mit gespeicherten Zusatzargumenten. */
const service = (spawn: AgentCli['spawn'], extra: string[]) =>
  createCliCalls({ spawn }, () => ({ extra }), undefined, programsOver({ find: async () => ({ file: '/bin/agy' }) }))

it('weist ein Zusatzargument, das --help nicht nennt, vor dem Start ab', async () => {
  const spawn = vi.fn<AgentCli['spawn']>(async () => ({ exitCode: 0, stderr: '' }))
  expect(await service(spawn, ['--unbekannt']).start('antigravity.turn', request(HELP), options, () => {})).toEqual({
    reason: 'flag-unknown'
  })
  expect(spawn).not.toHaveBeenCalled()
})

it('startet ein bekanntes Zusatzargument, und ohne lesbare Hilfe jedes', async () => {
  const spawn = vi.fn<AgentCli['spawn']>(async () => ({ exitCode: 0, stderr: '' }))
  await service(spawn, ['--add-dir', 'docs']).start('antigravity.turn', request(HELP), options, () => {})
  await service(spawn, ['--unbekannt']).start('antigravity.turn', request(), options, () => {})
  expect(spawn.mock.calls.map(([plan]) => plan.args.at(-2))).toEqual(['docs', '--unbekannt'])
})
