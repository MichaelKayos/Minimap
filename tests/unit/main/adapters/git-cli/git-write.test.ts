import { describe, expect, it, vi } from 'vitest'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import type { GitCli } from '@src/main/ports/git-cli'
import type { HostPlatform } from '@src/main/ports/host-platform'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'

const ok = { stdout: '', stderr: '', exitCode: 0 }

async function called(call: (cli: GitCli) => Promise<unknown>) {
  const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
  const run = await call(gitCliOn({ runGit }))
  return { run, calls: runGit.mock.calls }
}

describe('gitCliOn: schreibende Befehle der Git-Leiste (ADR 0022)', () => {
  it.each<[string, (cli: GitCli) => Promise<unknown>, string[]]>([
    ['stage', (cli) => cli.stage('/repo', ['a.ts']), ['--literal-pathspecs', 'add', '--', 'a.ts']],
    ['unstage', (cli) => cli.unstage('/repo', ['a.ts']), ['--literal-pathspecs', 'restore', '--staged', '--', 'a.ts']],
    ['switchBranch', (cli) => cli.switchBranch('/repo', 'side'), ['switch', '--no-guess', 'side']],
    ['createBranch', (cli) => cli.createBranch('/repo', 'neu'), ['switch', '--no-track', '-c', 'neu']],
    ['trackBranch', (cli) => cli.trackBranch('/repo', 'origin', 'x'), ['switch', '--track', 'origin/x']],
    ['deleteLocalBranch', (cli) => cli.deleteLocalBranch('/repo', 'x', true), ['branch', '-D', '--', 'x']],
    ['restoreFiles', (cli) => cli.restoreFiles('/repo', ['a']), ['--literal-pathspecs', 'restore', '--', 'a']],
    ['stashPush', (cli) => cli.stashPush('/repo', 'main'), ['stash', 'push', '-u', '-m', 'main']],
    [
      'stashApply',
      (cli) => cli.stashApply('/repo', 'a'.repeat(40)),
      ['--no-replace-objects', 'stash', 'apply', 'a'.repeat(40)]
    ],
    ['abortOperation', (cli) => cli.abortOperation('/repo', 'merge'), ['merge', '--abort']],
    [
      'continueOperation',
      (cli) => cli.continueOperation('/repo', 'rebase'),
      ['-c', 'core.editor=true', 'rebase', '--continue']
    ]
  ])('%s im Hauptordner', async (_name, call, args) => {
    const { calls } = await called(call)
    expect(calls).toEqual([[args, { cwd: '/repo', timeoutMs: expect.any(Number) }]])
  })

  it('ein unsicherer Name oder Pfad startet kein git und ergibt refused', async () => {
    const { run, calls } = await called(async (cli) => [
      await cli.switchBranch('/repo', '-f'),
      await cli.restoreFiles('/repo', ['.']),
      await cli.stage('/repo', [])
    ])
    expect(calls).toEqual([])
    expect(run).toEqual([{ reason: 'refused' }, { reason: 'refused' }, { reason: 'refused' }])
  })
})

describe('fakeGitCli: schreibende Befehle', () => {
  it('ohne Angabe fehlt git; mit Angabe antwortet er und merkt sich den Aufruf', async () => {
    expect(await fakeGitCli().stashPush('/r', 'm')).toEqual({ reason: 'missing' })
    const cli = fakeGitCli({ stashApply: gitOutput('', 1) })
    expect(await cli.stashApply('/r', 'a'.repeat(40))).toEqual(gitOutput('', 1))
    expect(cli.calls).toEqual([{ command: 'stashApply', args: ['/r', 'a'.repeat(40)] }])
  })
})
