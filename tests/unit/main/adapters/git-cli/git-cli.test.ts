import { describe, expect, it, vi } from 'vitest'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import type { HostPlatform } from '@src/main/ports/host-platform'

describe('gitCliOn', () => {
  const ok = { stdout: '', stderr: '', exitCode: 0 }

  it('status liest nur, ohne den Index zu sperren (ADR 0017)', async () => {
    const runGit = vi.fn(async () => ok)
    await gitCliOn({ runGit }).status('/repo')
    expect(runGit).toHaveBeenCalledWith(
      ['--no-optional-locks', '--no-replace-objects', 'status', '--porcelain=v2', '--branch', '-z'],
      {
        cwd: '/repo',
        timeoutMs: expect.any(Number)
      }
    )
  })

  it('liest nur einen wörtlichen Pfad und ein vollständiges Objekt ohne Netz', async () => {
    const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
    const cli = gitCliOn({ runGit })
    const hash = '1'.repeat(40)
    await cli.headEntry('/projekt', 'docs/-Plan.md')
    await cli.readBlob('/projekt', hash)
    expect(runGit.mock.calls.map(([args]) => args)).toEqual([
      [
        '--no-lazy-fetch',
        '--no-replace-objects',
        '--literal-pathspecs',
        'ls-tree',
        '-zl',
        'HEAD',
        '--',
        'docs/-Plan.md'
      ],
      ['--no-lazy-fetch', '--no-replace-objects', 'cat-file', 'blob', hash]
    ])
    expect(await cli.headEntry('/projekt', '../fremd.md')).toEqual({ reason: 'refused' })
    expect(await cli.readBlob('/projekt', '--help')).toEqual({ reason: 'refused' })
    expect(runGit).toHaveBeenCalledTimes(2)
  })

  it('prüft beide Pfade und die Refs vor dem wörtlichen Vergleich (ADR 0023)', async () => {
    const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
    const cli = gitCliOn({ runGit })
    for (const paths of [[], ['-p'], ['f', '../alt'], ['f', '-alt'], ['/a'], ['a/'], ['a', 'b', 'c']]) {
      expect(await cli.branchPatch('/repo', 'main', 'topic', paths)).toEqual({ reason: 'refused' })
      expect(await cli.openPatch('/wt', paths)).toEqual({ reason: 'refused' })
    }
    await cli.branchPatch('/repo', '--help', 'topic', ['f'])
    await cli.branchPatch('/repo', 'main', 'topic..other', ['f'])
    expect(runGit).not.toHaveBeenCalled()
    const files = ['a[1]', 'alt']
    await cli.branchPatch('/repo', 'main', 'topic', files)
    await cli.openPatch('/wt', files)
    const start = ['--literal-pathspecs', 'diff', '--no-color', '--no-ext-diff', '--no-textconv']
    expect(runGit.mock.calls.map(([args, options]) => [options.cwd, ...args])).toEqual([
      ['/repo', ...start, '-M', 'main...topic', '--', ...files],
      ['/wt', ...start, 'HEAD', '--', ...files]
    ])
  })

  it('version ohne Ordner', async () => {
    const runGit = vi.fn(async () => ok)
    await gitCliOn({ runGit }).version()
    expect(runGit).toHaveBeenCalledWith(['--version'], { timeoutMs: expect.any(Number) })
  })
})

describe('gitCliOn: Befehle für Worktrees (ADR 0016)', () => {
  const ok = { stdout: '', stderr: '', exitCode: 0 }
  const called = async (call: (cli: ReturnType<typeof gitCliOn>) => Promise<unknown>) => {
    const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
    await call(gitCliOn({ runGit }))
    return runGit.mock.calls[0]
  }
  const longPaths = ['-c', 'core.longpaths=true', 'worktree']
  const fileDiff = ['--literal-pathspecs', 'diff', '--no-color', '--no-ext-diff', '--no-textconv']

  it.each([
    ['head', (cli) => cli.head('/repo'), ['rev-parse', '--verify', '--quiet', 'HEAD']],
    ['currentBranch', (cli) => cli.currentBranch('/repo'), ['symbolic-ref', '--quiet', '--short', 'HEAD']],
    ['listBranches', (cli) => cli.listBranches('/repo'), ['for-each-ref', '--format=%(refname)', 'refs/heads']],
    ['listWorktrees', (cli) => cli.listWorktrees('/repo'), [...longPaths, 'list', '--porcelain']],
    [
      'listIgnored',
      (cli) => cli.listIgnored('/repo'),
      ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory', '--no-empty-directory', '-z']
    ],
    [
      'countCommits',
      (cli) => cli.countCommits('/repo', 'main', 'minimap/feat/01-a'),
      ['rev-list', '--count', 'main..minimap/feat/01-a', '--']
    ],
    [
      'committedPaths: drei Punkte, Pfad wörtlich',
      (cli) => cli.committedPaths('/repo', 'main', 'minimap/feat/feature', '.scratch/feat/issues/'),
      [
        '--literal-pathspecs',
        'diff',
        '--name-only',
        '-z',
        '--no-renames',
        'main...minimap/feat/feature',
        '--',
        '.scratch/feat/issues/'
      ]
    ],
    [
      'commitLog: zwei Punkte, ohne Signaturen, gekappt',
      (cli) => cli.commitLog('/repo', 'main', 'minimap/feat/01-a'),
      [
        'log',
        '--no-color',
        '--no-show-signature',
        '-z',
        '--max-count=100',
        '--format=%H%x00%an%x00%at%x00%s',
        'main..minimap/feat/01-a',
        '--'
      ]
    ],
    [
      'changedFiles: drei Punkte, Art und Zeilen, mit Umbenennungen',
      (cli) => cli.changedFiles('/repo', 'main', 'minimap/feat/01-a'),
      [
        'diff',
        '--no-color',
        '--no-ext-diff',
        '--no-textconv',
        '-z',
        '--raw',
        '--numstat',
        '-M',
        'main...minimap/feat/01-a',
        '--'
      ]
    ],
    [
      'fileDiff committet: drei Punkte, bei Umbenennung beide Pfade, wörtlich',
      (cli) => cli.fileDiff('/repo', { base: 'main', branch: 'minimap/feat/01-a' }, ['-neu[1].md', 'alt.md']),
      [...fileDiff, '-M', 'main...minimap/feat/01-a', '--', '-neu[1].md', 'alt.md']
    ],
    [
      'fileDiff offen: gegen HEAD im Ordner, bei Umbenennung beide Pfade',
      (cli) => cli.fileDiff('/repo', 'HEAD', ['src/a b.ts', 'alt.ts']),
      [...fileDiff, '-M', 'HEAD', '--', 'src/a b.ts', 'alt.ts']
    ],
    [
      'isMerged',
      (cli) => cli.isMerged('/repo', 'minimap/feat/01-a', 'main'),
      ['merge-base', '--is-ancestor', '--', 'minimap/feat/01-a', 'main']
    ],
    ['unlockWorktree', (cli) => cli.unlockWorktree('/repo', '/wt a'), [...longPaths, 'unlock', '--', '/wt a']],
    ['lockWorktree', (cli) => cli.lockWorktree('/repo', '/wt a'), [...longPaths, 'lock', '--', '/wt a']],
    [
      'deleteBranch nur zusammengeführt (-d)',
      (cli) => cli.deleteBranch('/repo', 'minimap/x'),
      ['branch', '-d', '--', 'minimap/x']
    ],
    [
      'forceDeleteBranch mit -D, nur nach bestätigtem Squash-Merge (Q37)',
      (cli) => cli.forceDeleteBranch('/repo', 'minimap/x'),
      ['branch', '-D', '--', 'minimap/x']
    ],
    [
      'deleteBranchAt: nur, wenn der Branch noch auf dem geprüften Commit steht (Q37)',
      (cli) => cli.deleteBranchAt('/repo', 'minimap/x', 'd7d5b1d2bdd3804e9bdae2c103695137a670671a'),
      ['update-ref', '--no-deref', '-d', '--', 'refs/heads/minimap/x', 'd7d5b1d2bdd3804e9bdae2c103695137a670671a']
    ],
    [
      'sameContent: nur lesend, ohne Programme aus der Konfiguration, Pfade wörtlich',
      (cli) => cli.sameContent('/repo', 'main', 'minimap/x', ['a.txt', ':(glob)*.md']),
      [
        '--literal-pathspecs',
        'diff',
        '--quiet',
        '--no-ext-diff',
        '--no-textconv',
        'main',
        'minimap/x',
        '--',
        'a.txt',
        ':(glob)*.md'
      ]
    ],
    ['pruneWorktrees', (cli) => cli.pruneWorktrees('/repo'), [...longPaths, 'prune']]
  ] satisfies [string, (cli: ReturnType<typeof gitCliOn>) => Promise<unknown>, string[]][])(
    '%s im Hauptordner mit festen Argumenten',
    async (_name, call, args) => {
      expect(await called(call)).toEqual([args, { cwd: '/repo', timeoutMs: 10_000 }])
    }
  )

  it('addWorktree sperrt den neuen Worktree und trennt Pfad und Basis mit --', async () => {
    const [args, options] = (await called((cli) =>
      cli.addWorktree('/repo', { path: '/wt a', branch: 'minimap/feat/01-a', base: 'main' })
    ))!
    expect(args).toEqual([
      ...longPaths,
      'add',
      '--no-track',
      '--lock',
      '-b',
      'minimap/feat/01-a',
      '--',
      '/wt a',
      'main'
    ])
    expect(options).toEqual({ cwd: '/repo', timeoutMs: expect.any(Number) })
    expect(options.timeoutMs).toBeGreaterThan(10_000)
  })

  it('addWorktree gibt das Signal zum Abbrechen weiter (worktree-management/19)', async () => {
    const stop = new AbortController()
    const [, options] = (await called((cli) =>
      cli.addWorktree('/repo', { path: '/w', branch: 'b', base: 'main' }, stop.signal)
    ))!
    expect(options.signal).toBe(stop.signal)
  })

  it('removeWorktree ohne --force', async () => {
    const [args, options] = (await called((cli) => cli.removeWorktree('/repo', '/wt a')))!
    expect(args).toEqual(['-c', 'status.showUntrackedFiles=all', ...longPaths, 'remove', '--', '/wt a'])
    expect(options.timeoutMs).toBeGreaterThan(10_000)
  })

  it('--force nur in forceRemoveWorktree, für den halb angelegten Worktree (Q42)', async () => {
    const [args, options] = (await called((cli) => cli.forceRemoveWorktree('/repo', '/wt a')))!
    expect(args).toEqual([...longPaths, 'remove', '--force', '--', '/wt a'])
    expect(options.timeoutMs).toBeGreaterThan(10_000)
  })

  it('sameContent ohne Pfad startet kein git: es verglich sonst ganze Bäume', async () => {
    const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
    expect(await gitCliOn({ runGit }).sameContent('/r', 'main', 'b', [])).toEqual({ reason: 'refused' })
    expect(runGit).not.toHaveBeenCalled()
  })

  it.each([
    '',
    'HEAD',
    'main',
    '-D',
    'abc',
    'd7d5b1d2bdd3804e9bdae2c103695137a670671',
    'D7D5B1D2BDD3804E9BDAE2C103695137A670671A'
  ])('deleteBranchAt nimmt als Commit nur einen vollen Hash, nicht „%s“', async (tip) => {
    const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
    expect(await gitCliOn({ runGit }).deleteBranchAt('/r', 'b', tip)).toEqual({ reason: 'refused' })
    expect(runGit).not.toHaveBeenCalled()
  })

  it('-D steht nur in forceDeleteBranch', async () => {
    const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
    await gitCliOn({ runGit }).deleteBranch('/r', 'b')
    expect(runGit.mock.calls.flatMap(([args]) => args)).not.toContain('-D')
  })

  it('kein Befehl erzwingt etwas oder schreibt die Konfiguration', async () => {
    const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
    const cli = gitCliOn({ runGit })
    await Promise.all([
      cli.head('/r'),
      cli.currentBranch('/r'),
      cli.listBranches('/r'),
      cli.addWorktree('/r', { path: '/w', branch: 'b', base: 'main' }),
      cli.listWorktrees('/r'),
      cli.countCommits('/r', 'main', 'b'),
      cli.committedPaths('/r', 'main', 'b', '.scratch/f/issues/'),
      cli.commitLog('/r', 'main', 'b'),
      cli.changedFiles('/r', 'main', 'b'),
      cli.fileDiff('/r', { base: 'main', branch: 'b' }, ['a.txt']),
      cli.fileDiff('/r', 'HEAD', ['a.txt']),
      cli.isMerged('/r', 'b', 'main'),
      cli.sameContent('/r', 'main', 'b', ['a.txt']),
      cli.unlockWorktree('/r', '/w'),
      cli.lockWorktree('/r', '/w'),
      cli.removeWorktree('/r', '/w'),
      cli.deleteBranch('/r', 'b'),
      cli.pruneWorktrees('/r'),
      cli.listIgnored('/r')
    ])
    const all = runGit.mock.calls.flatMap(([args]) => args)
    expect(all).not.toContain('--force')
    expect(all).not.toContain('-f')
    expect(all).not.toContain('-D')
    expect(all).not.toContain('config')
  })
})

describe('gitCliOn: Namen, die git als Option lesen könnte, starten kein git', () => {
  const ok = { stdout: '', stderr: '', exitCode: 0 }
  type Call = (cli: ReturnType<typeof gitCliOn>, name: string) => Promise<unknown>
  const calls: [string, Call][] = [
    ['addWorktree (Branch)', (cli, name) => cli.addWorktree('/r', { path: '/w', branch: name, base: 'main' })],
    ['addWorktree (Basis)', (cli, name) => cli.addWorktree('/r', { path: '/w', branch: 'b', base: name })],
    ['countCommits (Basis)', (cli, name) => cli.countCommits('/r', name, 'b')],
    ['countCommits (Branch)', (cli, name) => cli.countCommits('/r', 'main', name)],
    ['committedPaths (Basis)', (cli, name) => cli.committedPaths('/r', name, 'b', '.scratch/f/issues/')],
    ['committedPaths (Branch)', (cli, name) => cli.committedPaths('/r', 'main', name, '.scratch/f/issues/')],
    ['commitLog (Basis)', (cli, name) => cli.commitLog('/r', name, 'b')],
    ['commitLog (Branch)', (cli, name) => cli.commitLog('/r', 'main', name)],
    ['changedFiles (Basis)', (cli, name) => cli.changedFiles('/r', name, 'b')],
    ['changedFiles (Branch)', (cli, name) => cli.changedFiles('/r', 'main', name)],
    ['fileDiff (Basis)', (cli, name) => cli.fileDiff('/r', { base: name, branch: 'b' }, ['a'])],
    ['fileDiff (Branch)', (cli, name) => cli.fileDiff('/r', { base: 'main', branch: name }, ['a'])],
    ['isMerged (Branch)', (cli, name) => cli.isMerged('/r', name, 'main')],
    ['isMerged (Basis)', (cli, name) => cli.isMerged('/r', 'b', name)],
    ['deleteBranch', (cli, name) => cli.deleteBranch('/r', name)],
    ['forceDeleteBranch', (cli, name) => cli.forceDeleteBranch('/r', name)],
    ['deleteBranchAt', (cli, name) => cli.deleteBranchAt('/r', name, 'd7d5b1d2bdd3804e9bdae2c103695137a670671a')],
    ['sameContent (Basis)', (cli, name) => cli.sameContent('/r', name, 'b', ['a.txt'])],
    ['sameContent (Branch)', (cli, name) => cli.sameContent('/r', 'main', name, ['a.txt'])]
  ]
  const hostile = ['-D', '-m', '--output=/tmp/x', '-n1', 'a..b']

  it.each(calls.flatMap(([command, call]) => hostile.map((name) => [command, name, call] as const)))(
    '%s verweigert %s',
    async (_command, name, call) => {
      const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
      expect(await call(gitCliOn({ runGit }), name)).toEqual({ reason: 'refused' })
      expect(runGit).not.toHaveBeenCalled()
    }
  )

  it.each(calls)('%s lässt einen gewöhnlichen Namen durch', async (_command, call) => {
    const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
    expect(await call(gitCliOn({ runGit }), 'minimap/feat/01-a')).toEqual(ok)
    expect(runGit).toHaveBeenCalledOnce()
  })

  it.each([[[]], [['']], [['a.txt', '']]])('fileDiff ohne Pfad (%j) zeigt nicht den ganzen Branch', async (paths) => {
    const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
    const cli = gitCliOn({ runGit })
    expect(await cli.fileDiff('/r', 'HEAD', paths)).toEqual({ reason: 'refused' })
    expect(await cli.fileDiff('/r', { base: 'main', branch: 'b' }, paths)).toEqual({ reason: 'refused' })
    expect(runGit).not.toHaveBeenCalled()
  })

  it('ein Pfad mit führendem - steht hinter -- und bleibt Pfad (mit git 2.48 geprüft)', async () => {
    const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
    const cli = gitCliOn({ runGit })
    await cli.addWorktree('/r', { path: '-w', branch: 'b', base: 'main' })
    await cli.unlockWorktree('/r', '-w')
    await cli.removeWorktree('/r', '-w')
    for (const [args] of runGit.mock.calls) expect(args.slice(-3).join(' ')).toMatch(/-- -w( main)?$/)
  })
})
