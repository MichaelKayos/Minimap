/**
 * Der Kontext des Starts reicht bis in den Aufruf (cli-aufrufe/35): Gespeicherte Zusatzargumente und Zusatzvariablen
 * von `claude --bg` bekommen Umgebung und Projekt gefüllt; Variablen aus Ticket oder Feature bleiben Text.
 */
import { expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { startNewSession } from '@src/main/sessions/new-session'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import { worktreeNameOf } from '@src/shared/git/branches'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { fakePage } from '@tests/fakes/connection'
import { dependencies, folder, pageId, releaseNewSessionsOf } from './new-session-fakes'

it('füllt gespeicherte Zusatzargumente und Zusatzvariablen von claude --bg mit dem Kontext des Starts', async () => {
  const runClaude = vi.fn<ClaudeProcess['runClaude']>(async () => ({ stdout: '', stderr: '', exitCode: 1 }))
  const stored: PathOverrides = {
    extra: ['--add-dir', '{{umgebung}}', '--notiz={{ticket-titel}}'],
    env: [{ name: 'PROJEKT', value: '{{projekt}}' }]
  }
  const calls = cliCallsOn({ runClaude }, (path) => (path === 'claude.background' ? stored : {}))
  const owner = fakePage(pageId())
  await startNewSession({ ...dependencies(runClaude), cli: claudeCli(calls) }, folder, { folder: '' }, owner)
  const [args, options] = runClaude.mock.calls.at(-1)!
  expect(args).toEqual(expect.arrayContaining(['--add-dir', folder, '--notiz={{ticket-titel}}']))
  expect(options).toMatchObject({ env: { PROJEKT: worktreeNameOf(folder) } })
  releaseNewSessionsOf(owner)
})
