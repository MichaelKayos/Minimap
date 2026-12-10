import { describe, expect, it, vi } from 'vitest'
import { createWorktree, worktreeForm, type NewWorktreeSources } from '../../../../src/main/git/new-worktree'
import type { GitCli } from '../../../../src/main/ports/git-cli'
import type { FileCopy } from '../../../../src/main/ports/git-files'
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
    await createWorktree('/repo', { kind: 'new', base: 'main', ticket, short: 'x' }, parts, memory())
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
      path: '/repo.worktrees/board-12'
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
      { reason: 'exit' }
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

  it('die Meldung von Git geht nur ins Protokoll, nicht ins Ergebnis', async () => {
    const { parts, log } = sources(
      repo({ addWorktree: { stdout: '', stderr: 'fatal: invalid reference: nope\n', exitCode: 128 } })
    )
    expect(await createWorktree('/repo', { kind: 'new', base: 'nope', short: 'x' }, parts, memory())).toEqual({
      reason: 'exit'
    })
    expect(log.error).toHaveBeenCalledWith('worktrees.add', new Error('128\nfatal: invalid reference: nope'))
  })
})
