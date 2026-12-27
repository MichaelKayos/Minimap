import { describe, expect, it, vi } from 'vitest'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import type { GitBarCli } from '@src/main/ports/git-cli'
import type { HostPlatform } from '@src/main/ports/host-platform'

const ok = { stdout: '', stderr: '', exitCode: 0 }
const A = 'a'.repeat(40)
const B = 'b'.repeat(40)
const FORMAT = '--format=%H%x00%P%x00%an%x00%at%x00%s%x00%D'

function cli() {
  const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
  return { runGit, cli: gitCliOn({ runGit }) }
}

async function argsOf(call: (cli: GitBarCli) => Promise<unknown>) {
  const { runGit, cli: git } = cli()
  await call(git)
  expect(runGit).toHaveBeenCalledWith(expect.any(Array), { cwd: '/repo', timeoutMs: expect.any(Number) })
  return runGit.mock.calls[0]?.[0]
}

describe('gitCliOn: Lesebefehle der Git-Leiste (git/06, ADR 0022)', () => {
  it.each([
    [
      'history',
      (git: GitBarCli) => git.history('/repo', 101),
      [
        '--no-optional-locks',
        '--no-replace-objects',
        'log',
        '--no-color',
        '--no-show-signature',
        '-z',
        '--first-parent',
        '--max-count=101',
        FORMAT,
        'HEAD',
        '--'
      ]
    ],
    [
      'mergedCommits',
      (git: GitBarCli) => git.mergedCommits('/repo', A, B),
      [
        '--no-optional-locks',
        '--no-replace-objects',
        'log',
        '--no-color',
        '--no-show-signature',
        '-z',
        '--max-count=30',
        FORMAT,
        `${A}..${B}`,
        '--'
      ]
    ],
    [
      'commitMessage',
      (git: GitBarCli) => git.commitMessage('/repo', A),
      [
        '--no-optional-locks',
        '--no-replace-objects',
        'show',
        '-s',
        '--no-color',
        '--no-show-signature',
        '-z',
        '--format=%H%x00%P%x00%an%x00%at%x00%B',
        A,
        '--'
      ]
    ],
    [
      'commitFiles',
      (git: GitBarCli) => git.commitFiles('/repo', A),
      [
        '--no-optional-locks',
        '--no-replace-objects',
        '-c',
        'log.diffMerges=separate',
        'show',
        '--no-color',
        '--no-ext-diff',
        '--no-textconv',
        '--no-show-signature',
        '--root',
        '-m',
        '--first-parent',
        '-z',
        '--raw',
        '--numstat',
        '-M',
        '--format=',
        A,
        '--'
      ]
    ],
    [
      'commitPatch',
      (git: GitBarCli) => git.commitPatch('/repo', A, ['-neu.md', 'alt.md']),
      [
        '--no-optional-locks',
        '--no-replace-objects',
        '-c',
        'log.diffMerges=separate',
        '--literal-pathspecs',
        'show',
        '--no-color',
        '--no-ext-diff',
        '--no-textconv',
        '--no-show-signature',
        '--root',
        '-m',
        '--first-parent',
        '-M',
        '--format=',
        A,
        '--',
        '-neu.md',
        'alt.md'
      ]
    ],
    [
      'workingFiles (vorgemerkt)',
      (git: GitBarCli) => git.workingFiles('/repo', true),
      [
        '--no-optional-locks',
        '--no-replace-objects',
        'diff',
        '--cached',
        '--no-color',
        '--no-ext-diff',
        '--no-textconv',
        '-z',
        '--raw',
        '--numstat',
        '-M',
        '--'
      ]
    ],
    [
      'workingPatch (geändert)',
      (git: GitBarCli) => git.workingPatch('/repo', false, ['a b.txt']),
      [
        '--no-optional-locks',
        '--no-replace-objects',
        '--literal-pathspecs',
        'diff',
        '--no-color',
        '--no-ext-diff',
        '--no-textconv',
        '-M',
        '--',
        'a b.txt'
      ]
    ],
    [
      'stagedDiff',
      (git: GitBarCli) => git.stagedDiff('/repo'),
      [
        '--no-optional-locks',
        '--no-replace-objects',
        'diff',
        '--cached',
        '--no-color',
        '--no-ext-diff',
        '--no-textconv',
        '-M',
        '--'
      ]
    ]
  ])('%s', async (_name, call, expected) => {
    expect(await argsOf(call)).toEqual(expected)
  })

  it('history liest nie mehr als die Obergrenze und mindestens einen Commit', async () => {
    expect(await argsOf((git) => git.history('/repo', 100_000))).toContain('--max-count=2001')
    expect(await argsOf((git) => git.history('/repo', 0))).toContain('--max-count=1')
  })

  it.each(['HEAD', 'main', 'd'.repeat(8), 'D'.repeat(40), `${'d'.repeat(40)}^`, `-${'d'.repeat(40)}`, ''])(
    'ein einzelner Commit nur mit vollem Hash, nicht %j',
    async (name) => {
      const { runGit, cli: git } = cli()
      expect(await git.commitMessage('/r', name)).toEqual({ reason: 'refused' })
      expect(await git.commitFiles('/r', name)).toEqual({ reason: 'refused' })
      expect(await git.commitPatch('/r', name, ['a.txt'])).toEqual({ reason: 'refused' })
      expect(runGit).not.toHaveBeenCalled()
    }
  )

  it.each([
    ['ein Name statt Hash', (git: GitBarCli) => git.commitMessage('/r', 'main')],
    ['eine Option als Hash', (git: GitBarCli) => git.commitFiles('/r', '--output=/tmp/x')],
    ['ein Elter kein Hash', (git: GitBarCli) => git.mergedCommits('/r', A, 'HEAD')],
    ['kein Pfad', (git: GitBarCli) => git.commitPatch('/r', A, [])],
    ['ein leerer Pfad im Commit', (git: GitBarCli) => git.commitPatch('/r', A, ['a.txt', ''])],
    ['ein leerer Pfad', (git: GitBarCli) => git.workingPatch('/r', true, [''])]
  ])('%s startet kein git', async (_name, call) => {
    const { runGit, cli: git } = cli()
    expect(await call(git)).toEqual({ reason: 'refused' })
    expect(runGit).not.toHaveBeenCalled()
  })

  it('kein Befehl schreibt, holt oder startet ein Programm aus der Konfiguration', async () => {
    const { runGit, cli: git } = cli()
    await Promise.all([
      git.history('/r', 10),
      git.mergedCommits('/r', A, B),
      git.commitMessage('/r', A),
      git.commitFiles('/r', A),
      git.commitPatch('/r', A, ['x']),
      git.workingFiles('/r', false),
      git.workingPatch('/r', true, ['x']),
      git.stagedDiff('/r')
    ])
    for (const [args] of runGit.mock.calls) {
      expect(args[0]).toBe('--no-optional-locks')
      // Die eine Einstellung je Aufruf: ein Merge gegen seinen ersten Elter.
      const at = args.indexOf('-c')
      const own = at < 0 ? args : args.toSpliced(at, 2)
      if (at >= 0) expect(args[at + 1]).toBe('log.diffMerges=separate')
      expect(own).not.toContain('-c')
      expect(['log', 'show', 'diff']).toContain(own.find((arg) => !arg.startsWith('-')))
      if (args.includes('diff') || args.includes('--raw') || args.includes('-M'))
        expect(args).toEqual(expect.arrayContaining(['--no-ext-diff', '--no-textconv']))
    }
    const all = runGit.mock.calls.flatMap(([args]) => args)
    for (const word of ['fetch', 'config', 'commit', 'checkout', 'reset', '--force']) expect(all).not.toContain(word)
  })
})
