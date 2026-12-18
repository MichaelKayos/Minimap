import { describe, expect, it, vi } from 'vitest'
import { ticketWorktree } from '@src/main/git/ticket-worktree'
import type { WorktreeOwner } from '@src/shared/git/worktrees'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'

/** `git worktree list --porcelain` im Hauptordner: erst er, dann die Worktrees mit ihrem Branch. */
function listing(worktrees: [string, string][]) {
  const block = (path: string, branch: string) => `worktree ${path}\nHEAD abc\nbranch refs/heads/${branch}\n`
  return gitOutput([block('/repo', 'main'), ...worktrees.map(([path, branch]) => block(path, branch))].join('\n'))
}

/** Das Gedächtnis der Worktrees: `owners` je Pfad, sonst nichts gemerkt; `seen`: wann Minimap ihn zuerst sah, sonst jetzt. */
const memoryWith = (owners: Record<string, WorktreeOwner> = {}, seen: Record<string, number> = {}) => ({
  recall: vi.fn((_environment: string, path: string) => ({ owner: owners[path], hadCommits: false })),
  seenSince: vi.fn((_environment: string, paths: readonly string[], now: number) =>
    paths.map((path) => seen[path] ?? now)
  )
})

const TICKET = '.scratch/board/issues/12-karte.md'

describe('Der Worktree eines Tickets für den Start ohne Klick (always-on-agents/03)', () => {
  it('findet den Worktree des Tickets am Branch minimap/<feature>/<nn-slug>, auch ohne Gedächtnis (nach einem Neustart)', async () => {
    const cli = fakeGitCli({
      listWorktrees: listing([
        ['/repo.worktrees/board', 'minimap/board/feature'],
        ['/repo.worktrees/board-12', 'minimap/board/12-karte']
      ])
    })
    const found = await ticketWorktree(
      '/repo',
      TICKET,
      { cli, files: fakeWorktreeFiles('all'), platform: 'posix' },
      memoryWith()
    )
    expect(found).toBe('/repo.worktrees/board-12')
    // Frisch aus Git, im Hauptordner (ADR 0016).
    expect(cli.calls).toEqual([{ command: 'listWorktrees', args: ['/repo'] }])
  })

  it('der Besitzer aus dem Gedächtnis gilt vor dem Branch', async () => {
    const cli = fakeGitCli({ listWorktrees: listing([['/repo.worktrees/board-12-2', 'minimap/board-2/12-karte']]) })
    const memory = memoryWith({ '/repo.worktrees/board-12-2': { kind: 'ticket', feature: 'board', number: '12' } })
    const found = await ticketWorktree(
      '/repo',
      TICKET,
      { cli, files: fakeWorktreeFiles('all'), platform: 'posix' },
      memory
    )
    expect(found).toBe('/repo.worktrees/board-12-2')
  })

  it('der Worktree des Features zählt nicht, ein anderes Ticket ebenso wenig', async () => {
    const cli = fakeGitCli({
      listWorktrees: listing([
        ['/repo.worktrees/board', 'minimap/board/feature'],
        ['/repo.worktrees/board-13', 'minimap/board/13-liste']
      ])
    })
    expect(
      await ticketWorktree('/repo', TICKET, { cli, files: fakeWorktreeFiles('all'), platform: 'posix' }, memoryWith())
    ).toBeUndefined()
  })

  it('wählt bei zwei Worktrees des Tickets wie die Warteschlange und der Dialog: den neuesten (Q48)', async () => {
    const cli = fakeGitCli({
      listWorktrees: listing([
        ['/repo.worktrees/erst', 'minimap/board/12-karte'],
        ['/repo.worktrees/zweit', 'minimap/board/12-karte-2']
      ])
    })
    const sources = { cli, files: fakeWorktreeFiles('all'), platform: 'posix' as const, now: () => 50 }
    const memory = memoryWith({}, { '/repo.worktrees/erst': 1, '/repo.worktrees/zweit': 5 })
    expect(await ticketWorktree('/repo', TICKET, sources, memory)).toBe('/repo.worktrees/zweit')
    // Dieselbe Zeit wie im Reiter „Worktrees“: aus dem Gedächtnis, ein nie gesehener zählt ab jetzt.
    expect(memory.seenSince).toHaveBeenCalledWith('/repo', ['/repo.worktrees/erst', '/repo.worktrees/zweit'], 50)
  })

  it('wählt bei zwei gleich alten Worktrees des Tickets nach Name, nicht den zuletzt gelisteten', async () => {
    const cli = fakeGitCli({
      listWorktrees: listing([
        ['/repo.worktrees/zweit', 'minimap/board/12-karte-2'],
        ['/repo.worktrees/erst', 'minimap/board/12-karte']
      ])
    })
    const sources = { cli, files: fakeWorktreeFiles('all'), platform: 'posix' as const }
    expect(await ticketWorktree('/repo', TICKET, sources, memoryWith())).toBe('/repo.worktrees/erst')
  })

  it('wählt einen mit Ordner vor einem neueren, dessen Ordner fehlt', async () => {
    const cli = fakeGitCli({
      listWorktrees: listing([
        ['/repo.worktrees/erst', 'minimap/board/12-karte'],
        ['/repo.worktrees/zweit', 'minimap/board/12-karte-2']
      ])
    })
    const files = fakeWorktreeFiles(['/repo', '/repo.worktrees/erst'])
    const memory = memoryWith({}, { '/repo.worktrees/erst': 1, '/repo.worktrees/zweit': 5 })
    expect(await ticketWorktree('/repo', TICKET, { cli, files, platform: 'posix' }, memory)).toBe(
      '/repo.worktrees/erst'
    )
  })

  it('fehlt sein Ordner, meldet es das, statt keinen zu nennen (Q77: kein zweiter Worktree)', async () => {
    const cli = fakeGitCli({ listWorktrees: listing([['/repo.worktrees/board-12', 'minimap/board/12-karte']]) })
    const files = fakeWorktreeFiles(['/repo'])
    expect(await ticketWorktree('/repo', TICKET, { cli, files, platform: 'posix' }, memoryWith())).toEqual({
      reason: 'worktree-missing'
    })
  })

  it('Git nennt keinen, oder der Pfad ist kein Ticket: keiner, ohne Ausnahme', async () => {
    const cli = fakeGitCli({ listWorktrees: listing([['/repo.worktrees/a', 'minimap/a']]) })
    const sources = { cli, files: fakeWorktreeFiles('all'), platform: 'posix' as const }
    expect(await ticketWorktree('/repo', TICKET, sources, memoryWith())).toBeUndefined()
    expect(await ticketWorktree('/repo', 'docs/notiz.md', sources, memoryWith())).toBeUndefined()
  })

  it('scheitert Git, ist das nicht „keiner“, sondern git-unavailable (Q84: kein zweiter Worktree)', async () => {
    const sources = { cli: fakeGitCli(), files: fakeWorktreeFiles('all'), platform: 'posix' as const }
    expect(await ticketWorktree('/repo', TICKET, sources, memoryWith())).toEqual({ reason: 'git-unavailable' })
  })
})
