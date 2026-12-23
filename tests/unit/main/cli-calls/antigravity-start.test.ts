/**
 * Der Startdienst mit dem Weg `antigravity.turn` (cli-aufrufe/05, Q9): ein Zusatzargument, das die Hilfe von `agy`
 * nicht nennt, ergibt `flag-unknown`, bevor ein Prozess startet; ohne lesbare Hilfe wird nicht geprüft.
 */
import { expect, it, vi } from 'vitest'
import { createCliCalls } from '@src/main/cli-calls'
import type { AgentCli } from '@src/main/ports/agent-cli'

const HELP = 'Usage: agy [options]\n  --add-dir <path>\n  --model <id>\n'
const options = { cwd: '/projekt', deadline: Date.now() + 1000, signal: new AbortController().signal }
const request = (extra: string[], help?: string) => ({
  values: { mode: { value: 'plan' }, 'print-timeout': { value: '9s' } },
  input: { kind: 'argument', value: 'Prompt', schema: '{}' } as const,
  overrides: { extra },
  ...(help !== undefined && { help })
})

it('weist ein Zusatzargument, das --help nicht nennt, vor dem Start ab', async () => {
  const spawn = vi.fn<AgentCli['spawn']>(async () => ({ exitCode: 0, stderr: '' }))
  const calls = createCliCalls({ spawn })
  expect(await calls.start('antigravity.turn', request(['--unbekannt'], HELP), options, () => {})).toEqual({
    reason: 'flag-unknown'
  })
  expect(spawn).not.toHaveBeenCalled()
})

it('startet ein bekanntes Zusatzargument, und ohne lesbare Hilfe jedes', async () => {
  const spawn = vi.fn<AgentCli['spawn']>(async () => ({ exitCode: 0, stderr: '' }))
  const calls = createCliCalls({ spawn })
  await calls.start('antigravity.turn', request(['--add-dir', 'docs'], HELP), options, () => {})
  await calls.start('antigravity.turn', request(['--unbekannt']), options, () => {})
  expect(spawn.mock.calls.map(([plan]) => plan.args.at(-2))).toEqual(['docs', '--unbekannt'])
})
