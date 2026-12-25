import { describe, expect, it, vi } from 'vitest'
import { createWorktree, worktreeForm, type NewWorktreeSources } from '@src/main/git/new-worktree'
import type { GitCli } from '@src/main/ports/git-cli'
import type { FileCopy } from '@src/main/ports/git-files'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'

const HEAD = 'd7d5b1d2bdd3804e9bdae2c103695137a670671a'
const ticket = '.scratch/board/issues/12-karte.md'

/** `git status --porcelain=v2 --branch -z` im Hauptordner. */
const status = (...records: string[]) =>
  gitOutput([`# branch.oid ${HEAD}`, '# branch.head main', ...records, ''].join('\0'))

const list = (...linked: [path: string, branch: string][]) =>
  gitOutput(
    [`worktree /repo\nHEAD ${HEAD}\nbranch refs/heads/main\n`]
      .concat(linked.map(([path, branch]) => `worktree ${path}\nHEAD ${HEAD}\nbranch refs/heads/${branch}\nlocked\n`))
      .join('\n') + '\n'
  )

/** Ein Repo mit Commit, `main` ausgecheckt; einzelne Antworten lassen sich ersetzen. */
function repo(answers: Partial<Parameters<typeof fakeGitCli>[0]> = {}) {
  return fakeGitCli({
    version: gitOutput('git version 2.48.1\n'),
    head: gitOutput(`${HEAD}\n`),
    currentBranch: gitOutput('main\n'),
    listBranches: gitOutput('refs/heads/main\nrefs/heads/develop\n'),
    listWorktrees: list(),
    status: status(),
    addWorktree: gitOutput(''),
    ...answers
  })
}

function sources(cli: GitCli, copy: FileCopy = 'copied') {
  const log = { error: vi.fn() }
  const files = fakeWorktreeFiles('all', { copy })
  const parts: NewWorktreeSources = { cli, files, platform: 'posix', log, shortId: () => '7f3a' }
  return { parts, copies: files.copies, log }
}

describe('Was der Dialog zur Wahl eines Worktrees bekommt', () => {
  it('Basis ist der ausgecheckte Branch, Name, Branch und Ort nach dem Ticket', async () => {
    const { parts } = sources(repo())
    expect(await worktreeForm('/repo', { ticket }, parts)).toEqual({
      base: 'main',
      bases: ['main', 'develop'],
      dirty: false,
      short: '7f3a',
      names: { name: 'board-12', branch: 'minimap/board/12-karte', path: '/repo.worktrees/board-12' }
    })
  })

  it('ohne Ticket eine freie Session, mit Änderungen im Hauptordner `dirty`', async () => {
    const changed = `1 .M N... 100644 100644 100644 ${HEAD} ${HEAD} src/a.ts`
    const { parts } = sources(repo({ status: status(changed) }))
    const form = await worktreeForm('/repo', {}, parts)
    expect(form.dirty).toBe(true)
    expect(form.names).toEqual({
      name: 'session-7f3a',
      branch: 'minimap/session-7f3a',
      path: '/repo.worktrees/session-7f3a'
    })
  })

  it('ohne Branch (detached) ist der Commit die Basis', async () => {
    const { parts } = sources(repo({ currentBranch: gitOutput('', 1) }))
    expect((await worktreeForm('/repo', {}, parts)).base).toBe(HEAD)
  })

  it.each([
    ['ohne Git', { version: { reason: 'missing' as const } }, 'no-git'],
    ['ohne Repo', { head: gitOutput('', 128) }, 'no-repo'],
    ['ohne Commit', { head: gitOutput('', 1) }, 'no-commits']
  ])('%s: aus, mit dem Grund', async (_name, answers, unavailable) => {
    const { parts } = sources(repo(answers))
    expect(await worktreeForm('/repo', { ticket }, parts)).toEqual({
      unavailable,
      bases: [],
      dirty: false,
      short: '7f3a'
    })
  })

  it('im Unterordner des Repos: aus, kein Hauptordner', async () => {
    const { parts } = sources(repo())
    expect((await worktreeForm('/repo/packages/web', { ticket }, parts)).unavailable).toBe('not-main')
  })

  it('ohne Ticket im Feature: Name und Branch des Features (worktree-management/05, Q33)', async () => {
    const { parts } = sources(repo())
    expect((await worktreeForm('/repo', { feature: 'board' }, parts)).names).toEqual({
      name: 'board',
      branch: 'minimap/board/feature',
      path: '/repo.worktrees/board'
    })
  })

  it('der eingestellte Ort gilt; scheitert das Lesen, der ab Werk', async () => {
    const { parts, log } = sources(repo())
    parts.locationOf = async () => '../trees'
    expect((await worktreeForm('/repo', { ticket }, parts)).names?.path).toBe('/trees/board-12')
    parts.locationOf = async () => {
      throw new Error('kaputt')
    }
    expect((await worktreeForm('/repo', { ticket }, parts)).names?.path).toBe('/repo.worktrees/board-12')
    expect(log.error).toHaveBeenCalledWith('worktrees.location', expect.any(Error))
  })

  it('ein Ticketpfad außerhalb der Umgebung gilt nicht', async () => {
    const { parts } = sources(repo())
    expect(
      (await worktreeForm('/repo', { ticket: '../other/.scratch/board/issues/12-karte.md' }, parts)).names?.name
    ).toBe('session-7f3a')
  })
})

describe('Einen Worktree anlegen', () => {
  const memory = () => ({ remember: vi.fn() })

  it('merkt den tatsächlichen Branch beim automatischen Anlegen', async () => {
    const remembered = memory()
    const { parts } = sources(repo())
    await createWorktree(
      '/repo',
      { kind: 'new', base: 'main', ticket, short: 'x' },
      parts,
      remembered,
      undefined,
      'autopilot'
    )
    expect(remembered.remember).toHaveBeenCalledWith(
      '/repo',
      '/repo.worktrees/board-12',
      expect.objectContaining({ automaticBranch: 'minimap/board/12-karte' })
    )
  })

  it('legt gesperrt an, merkt Besitzer und Basis, kopiert nichts ohne Änderung am Ticket', async () => {
    const cli = repo()
    const { parts, copies } = sources(cli)
    const remembered = memory()
    const created = await createWorktree(
      '/repo',
      { kind: 'new', base: 'develop', ticket, short: 'x' },
      parts,
      remembered
    )
    expect(created).toEqual({ path: '/repo.worktrees/board-12', branch: 'minimap/board/12-karte', base: 'develop' })
    expect(cli.calls.find(({ command }) => command === 'addWorktree')?.args).toEqual([
      '/repo',
      { path: '/repo.worktrees/board-12', branch: 'minimap/board/12-karte', base: 'develop' }
    ])
    expect(remembered.remember).toHaveBeenCalledWith('/repo', '/repo.worktrees/board-12', {
      owner: { kind: 'ticket', feature: 'board', number: '12' },
      base: 'develop'
    })
    expect(copies).toEqual([])
  })

  it('für ein Feature: Branch `minimap/<feature>/feature`, das Feature als Besitzer, am eingestellten Ort', async () => {
    const cli = repo({ listBranches: gitOutput('refs/heads/main\nrefs/heads/minimap/board/12-karte\n') })
    const { parts } = sources(cli)
    parts.locationOf = async () => '/trees'
    const remembered = memory()
    const created = await createWorktree(
      '/repo',
      { kind: 'new', base: 'main', feature: 'board', short: 'x' },
      parts,
      remembered
    )
    expect(created).toEqual({ path: '/trees/board', branch: 'minimap/board/feature', base: 'main' })
    expect(cli.calls.find(({ command }) => command === 'addWorktree')?.args).toEqual([
      '/repo',
      { path: '/trees/board', branch: 'minimap/board/feature', base: 'main' }
    ])
    expect(remembered.remember).toHaveBeenCalledWith('/repo', '/trees/board', {
      owner: { kind: 'feature', feature: 'board' },
      base: 'main'
    })
  })

  it('kopiert genau die Datei des Tickets, wenn sie nicht committet ist', async () => {
    const { parts, copies } = sources(repo({ status: status(`? ${ticket}`) }))
    const created = await createWorktree('/repo', { kind: 'new', base: 'main', ticket, short: 'x' }, parts, memory())
    // Der Start weiß, dass etwas kopiert wurde (worktree-management/25).
    expect(created).toMatchObject({ ticket: { path: ticket, copied: true } })
    expect(copies).toEqual([
      {
        from: expect.stringMatching(/repo[\\/]\.scratch[\\/]board[\\/]issues[\\/]12-karte\.md$/),
        to: expect.stringMatching(/repo\.worktrees[\\/]board-12[\\/]\.scratch[\\/]board[\\/]issues[\\/]12-karte\.md$/),
        // Das Ziel muss in diesem Worktree bleiben, auch hinter Verknüpfungen.
        root: '/repo.worktrees/board-12'
      }
    ])
  })

  it('scheitert die Kopie, steht der Worktree trotzdem', async () => {
    const { parts, log } = sources(repo({ status: status(`? ${ticket}`) }), 'outside')
    expect(
      await createWorktree('/repo', { kind: 'new', base: 'main', ticket, short: 'x' }, parts, memory())
    ).toMatchObject({
      path: '/repo.worktrees/board-12',
      // Der Aufbau zeigt den Schritt als gescheitert (worktree-management/25).
      ticket: { path: ticket, copied: false }
    })
    expect(log.error).toHaveBeenCalledWith('worktrees.copy-ticket', expect.any(Error))
  })

  it('gibt es Branch oder Ordner schon, mit Zusatz', async () => {
    const cli = repo({
      listBranches: gitOutput('refs/heads/main\nrefs/heads/minimap/session-7f3a\n'),
      listWorktrees: list(['/repo.worktrees/session-7f3a-2', 'other'])
    })
    const { parts } = sources(cli)
    expect(await createWorktree('/repo', { kind: 'new', base: 'main', short: '7f3a' }, parts, memory())).toEqual({
      path: '/repo.worktrees/session-7f3a-3',
      branch: 'minimap/session-7f3a-3',
      base: 'main'
    })
  })

  it.each([
    ['Git taugt nicht mehr', { version: { reason: 'missing' as const } }, { reason: 'unavailable' }],
    ['Zeitlimit', { addWorktree: { reason: 'timeout' as const } }, { reason: 'timeout' }],
    ['Name abgelehnt', { addWorktree: { reason: 'refused' as const } }, { reason: 'refused' }],
    [
      'Git lehnt ab',
      { addWorktree: { stdout: '', stderr: 'fatal: invalid reference: nope\n', exitCode: 128 } },
      { reason: 'exit', gitMessage: 'fatal: invalid reference: nope' }
    ],
    ['kein freier Name', { listBranches: gitOutput('refs/heads/minimap\n') }, { reason: 'exists' }]
  ])('%s: ein Grund, nichts gemerkt', async (_name, answers, expected) => {
    const { parts } = sources(repo(answers))
    const remembered = memory()
    expect(await createWorktree('/repo', { kind: 'new', base: 'nope', short: 'x' }, parts, remembered)).toEqual(
      expected
    )
    expect(remembered.remember).not.toHaveBeenCalled()
  })

  it('die Meldung von Git ganz ins Protokoll, ins Ergebnis nur ihre erste Zeile (worktree-management/17)', async () => {
    const { parts, log } = sources(
      repo({ addWorktree: { stdout: '', stderr: 'fatal: invalid reference: nope\nhint: mehr\n', exitCode: 128 } })
    )
    expect(await createWorktree('/repo', { kind: 'new', base: 'nope', short: 'x' }, parts, memory())).toEqual({
      reason: 'exit',
      gitMessage: 'fatal: invalid reference: nope'
    })
    expect(log.error).toHaveBeenCalledWith(
      'worktrees.add',
      new Error('128\nfatal: invalid reference: nope\nhint: mehr')
    )
  })
})

describe('Anlegen scheitert, der Worktree steht aber halb (worktree-management/17)', () => {
  const memory = () => ({ remember: vi.fn() })
  /** Vor `worktree add` fehlt der Worktree in der Liste, danach steht er darin. */
  const listedAfterAdd = (cli: { calls: { command: string }[] }) => () =>
    cli.calls.some(({ command }) => command === 'addWorktree')
      ? list(['/repo.worktrees/session-x', 'minimap/session-x'])
      : list()

  it.each([
    ['nach dem Zeitlimit', { reason: 'timeout' as const }, {}],
    [
      'nach einem Nein von Git',
      { stdout: '', stderr: 'error: unable to create file a.txt\n', exitCode: 128 },
      { gitMessage: 'error: unable to create file a.txt' }
    ]
  ])('%s: `incomplete` mit dem Ordner, als eigener gemerkt', async (_name, added, extra) => {
    const cli = repo({ addWorktree: added })
    const answered = cli.listWorktrees.bind(cli)
    const next = listedAfterAdd(cli)
    cli.listWorktrees = async (folder) => (await answered(folder), next())
    const { parts } = sources(cli)
    const remembered = memory()
    expect(await createWorktree('/repo', { kind: 'new', base: 'main', short: 'x' }, parts, remembered)).toEqual({
      reason: 'incomplete',
      worktree: '/repo.worktrees/session-x',
      ...extra
    })
    expect(remembered.remember).toHaveBeenCalledWith('/repo', '/repo.worktrees/session-x', {
      owner: { kind: 'none' },
      base: 'main'
    })
  })

  it('sagt Git danach zur Liste nichts Lesbares, bleibt es beim Grund', async () => {
    const cli = repo({ addWorktree: { reason: 'timeout' } })
    const answered = cli.listWorktrees.bind(cli)
    cli.listWorktrees = async (folder) =>
      cli.calls.some(({ command }) => command === 'addWorktree') ? { reason: 'timeout' } : answered(folder)
    const { parts } = sources(cli)
    const remembered = memory()
    expect(await createWorktree('/repo', { kind: 'new', base: 'main', short: 'x' }, parts, remembered)).toEqual({
      reason: 'timeout'
    })
    expect(remembered.remember).not.toHaveBeenCalled()
  })
})

describe('Anlegen abbrechen (worktree-management/19)', () => {
  const memory = () => ({ remember: vi.fn() })
  const request = { kind: 'new', base: 'main', short: 'x' } as const

  it('gibt das Signal an `worktree add` weiter', async () => {
    const cli = repo()
    const stop = new AbortController()
    await createWorktree('/repo', request, sources(cli).parts, memory(), stop.signal)
    expect(cli.calls.find(({ command }) => command === 'addWorktree')?.args[2]).toBe(stop.signal)
  })

  it('abgebrochen, bevor Git ihn führt: `cancelled`, der eben angelegte Branch ohne Commits geht mit -D', async () => {
    const stop = new AbortController()
    const cli = repo({
      addWorktree: () => (stop.abort(), { reason: 'failed' }),
      countCommits: gitOutput('0\n'),
      forceDeleteBranch: gitOutput('')
    })
    const { parts, log } = sources(cli)
    const remembered = memory()
    expect(await createWorktree('/repo', request, parts, remembered, stop.signal)).toEqual({ reason: 'cancelled' })
    expect(cli.calls.find(({ command }) => command === 'countCommits')?.args).toEqual([
      '/repo',
      'main',
      'minimap/session-x'
    ])
    expect(cli.calls.find(({ command }) => command === 'forceDeleteBranch')?.args).toEqual([
      '/repo',
      'minimap/session-x'
    ])
    expect(remembered.remember).not.toHaveBeenCalled()
    // Kein Fehler: Der Nutzer wollte es so.
    expect(log.error).not.toHaveBeenCalled()
  })

  it('gibt es den Branch nicht (mehr) oder hat er Commits, bleibt er', async () => {
    for (const counted of [gitOutput('', 128), gitOutput('2\n')]) {
      const stop = new AbortController()
      const cli = repo({ addWorktree: () => (stop.abort(), { reason: 'failed' }), countCommits: counted })
      expect(await createWorktree('/repo', request, sources(cli).parts, memory(), stop.signal)).toEqual({
        reason: 'cancelled'
      })
      expect(cli.calls.some(({ command }) => command === 'forceDeleteBranch')).toBe(false)
    }
  })

  it('führt Git ihn schon, ist er halb angelegt und als eigener gemerkt: Der Aufrufer verwirft ihn', async () => {
    const stop = new AbortController()
    const cli = repo({ addWorktree: () => (stop.abort(), { reason: 'failed' }) })
    const answered = cli.listWorktrees.bind(cli)
    cli.listWorktrees = async (folder) => {
      await answered(folder)
      return cli.calls.some(({ command }) => command === 'addWorktree')
        ? list(['/repo.worktrees/session-x', 'minimap/session-x'])
        : list()
    }
    const remembered = memory()
    expect(await createWorktree('/repo', request, sources(cli).parts, remembered, stop.signal)).toEqual({
      reason: 'incomplete',
      worktree: '/repo.worktrees/session-x'
    })
    expect(remembered.remember).toHaveBeenCalled()
  })
})

it('checkt den Branch eines Pull Requests aus, wie er ist, und löscht ihn beim Abbruch nicht (workflows/74)', async () => {
  const request = { kind: 'new', base: HEAD, short: 'x', pullRequestBranch: 'feature/2', existingBranch: true } as const
  const cli = repo({ listBranches: gitOutput('refs/heads/main\nrefs/heads/feature/2\n') })
  const memory = { remember: vi.fn() }
  expect(await createWorktree('/repo', request, sources(cli).parts, memory)).toMatchObject({ branch: 'feature/2' })
  expect(cli.calls.find(({ command }) => command === 'addWorktree')?.args[1]).toMatchObject({
    branch: 'feature/2',
    existing: true
  })
  const aborted = repo({ addWorktree: gitOutput('', 1) })
  expect(await createWorktree('/repo', request, sources(aborted).parts, memory, AbortSignal.abort())).toEqual({
    reason: 'cancelled'
  })
  expect(aborted.calls.map(({ command }) => command)).not.toContain('deleteBranch')
})

it('verweigert einen anderen Zweig als in der Chat-Vorschau', async () => {
  const cli = repo()
  const { parts } = sources(cli)
  const add = vi.spyOn(cli, 'addWorktree')
  const result = await createWorktree(
    '/repo',
    { kind: 'new', short: '7f3a', base: 'main', expected: { path: '/other', branch: 'other' } },
    parts,
    { remember: vi.fn() }
  )
  expect(result).toEqual({ reason: 'exists' })
  expect(add).not.toHaveBeenCalled()
})
