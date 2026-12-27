/** Eine Session ohne Nutzer mit einem Auftrag wecken (workflows/84): dieselben Rechte, nie mehr und nie weniger. */
import { expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { sid } from '@tests/fakes/session-id'

function setup(overrides: PathOverrides = {}) {
  const runClaude = vi.fn(async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }))
  return { runClaude, cli: claudeCli(cliCallsOn({ runClaude }, () => overrides)) }
}

it('ruft nur `--bg --resume` mit dem Auftrag auf, ohne jedes Flag für Rechte', async () => {
  const { runClaude, cli } = setup()
  expect(await cli.resumeInBackground(sid('s1'), '/w', undefined, 'Mach weiter.')).toMatchObject({ ok: true })
  expect(runClaude).toHaveBeenCalledWith(['--bg', '--resume', 's1', '--', 'Mach weiter.'], { cwd: '/w', timing: 'bg' })
})

it.each([['--dangerously-skip-permissions'], ['--add-dir', '/andere']])(
  'startet mit dem eigenen Zusatzargument %s nichts: Es entstünde eine Kopie mit anderen Rechten',
  async (...extra) => {
    const { runClaude, cli } = setup({ extra })
    const result = await cli.resumeInBackground(sid('s1'), '/w', undefined, 'Mach weiter.')
    expect(result).toMatchObject({ ok: false, failure: { kind: 'flag-locked' } })
    expect(runClaude.mock.calls.flat(2)).not.toContain('--bg')
  }
)
