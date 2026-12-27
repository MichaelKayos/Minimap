/** Was beim unbeaufsichtigten Start eines Workflowschritts wirklich an `claude` geht (workflows/74), bis zum letzten Argument. */
import { expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { UNATTENDED_DENIED } from '@src/shared/cli-calls/claude-runs'
import type { StartInput } from '@src/shared/sessions/provider-io'
import { cliCallsOn } from '@tests/fakes/cli-calls'

async function argsOf(input: Partial<StartInput>) {
  const runClaude = vi.fn(async (_args: readonly string[]) => ({ stdout: '', stderr: '', exitCode: 0 }))
  await claudeCli(cliCallsOn({ runClaude })).startInBackground(
    { folder: '/work', prompt: 'Setze PR 2 um', profile: 'workspace', ...input } as StartInput,
    '/work'
  )
  return runClaude.mock.calls.map(([args]) => args)
}

it('nennt die Verweigerung vor `--`, damit der Auftrag nicht als Werkzeug gilt', async () => {
  const start = ['--bg', '--permission-mode=auto', '--disallowedTools', ...UNATTENDED_DENIED, '--', 'Setze PR 2 um']
  expect(await argsOf({ unattended: { autoHidden: false, denied: UNATTENDED_DENIED } })).toEqual([start])
})

it('lässt den Start eines Tickets und den von Hand, wie sie waren', async () => {
  expect(await argsOf({ unattended: { autoHidden: true } })).toEqual([
    ['--bg', '--permission-mode=acceptEdits', '--', 'Setze PR 2 um']
  ])
  expect((await argsOf({})).flat()).not.toContain('--disallowedTools')
})
