import { describe, expect, it, vi } from 'vitest'
import { agentWorktree } from '../../../../src/main/git/agent-worktree'
import type { WorktreeFiles } from '../../../../src/main/ports/git-files'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'

/** `git worktree list --porcelain` im Hauptordner: erst er, dann die Worktrees; `null` heißt detached. */
function listing(main: string, worktrees: [string, string | null][], mainBranch: string | null = 'main') {
  const block = (path: string, branch: string | null) =>
    `worktree ${path}\nHEAD abc\n${branch ? `branch refs/heads/${branch}` : 'detached'}\n`
  return gitOutput([block(main, mainBranch), ...worktrees.map(([path, branch]) => block(path, branch))].join('\n'))
}

const files: WorktreeFiles = {
  kind: async () => 'directory',
  realPath: async (path) => path,
  copyFile: async () => true
}

function memoryWith(base: string | undefined, portBase: number | null = 41020) {
  return {
    recall: vi.fn(() => ({ ...(base !== undefined && { base }), hadCommits: false })),
    portBaseOf: vi.fn(() => portBase ?? undefined)
  }
}

const sourcesOf = (cli: ReturnType<typeof fakeGitCli>, platform: 'posix' | 'win32' = 'posix') => ({
  cli,
  files,
  platform
})

describe('Was der Agent über seinen Worktree erfährt (worktree-management/07)', () => {
  it('Name aus dem Ordner, Branch aus der Liste des Hauptordners, Basis und Port-Block aus dem Gedächtnis', async () => {
    const cli = fakeGitCli({ listWorktrees: listing('/repo', [['/repo.worktrees/07-x', 'minimap/wm/07-x']]) })
    const memory = memoryWith('develop')
    expect(await agentWorktree('/repo', '/repo.worktrees/07-x', sourcesOf(cli), memory)).toEqual({
      name: '07-x',
      branch: 'minimap/wm/07-x',
      base: 'develop',
      portBase: 41020
    })
    expect(memory.portBaseOf).toHaveBeenCalledWith('/repo', '/repo.worktrees/07-x')
    // `git` startet im Hauptordner, nie im Worktree (ADR 0016).
    expect(cli.calls).toEqual([{ command: 'listWorktrees', args: ['/repo'] }])
  })

  it('ein fremder Worktree ohne gemerkte Basis: der Branch des Hauptordners; Pfade wie Git sie schreibt', async () => {
    const cli = fakeGitCli({ listWorktrees: listing('C:/repo', [['C:/repo.worktrees/fremd', 'feature/x']]) })
    expect(
      await agentWorktree('C:\\repo', 'C:\\repo.worktrees\\fremd', sourcesOf(cli, 'win32'), memoryWith(undefined))
    ).toMatchObject({ name: 'fremd', branch: 'feature/x', base: 'main' })
  })

  it('detached und ohne Branch im Hauptordner: leer statt einer Ausnahme', async () => {
    const cli = fakeGitCli({ listWorktrees: listing('/repo', [['/repo.worktrees/a', null]], null) })
    expect(await agentWorktree('/repo', '/repo.worktrees/a', sourcesOf(cli), memoryWith(undefined))).toEqual({
      name: 'a',
      branch: '',
      base: '',
      portBase: 41020
    })
  })

  it('sagt Git nichts Lesbares, bleibt es leer', async () => {
    const cli = fakeGitCli({ listWorktrees: { reason: 'timeout' } })
    expect(await agentWorktree('/repo', '/repo.worktrees/a', sourcesOf(cli), memoryWith(undefined))).toMatchObject({
      branch: '',
      base: ''
    })
  })

  it('ohne freien Port-Block fehlt er', async () => {
    const found = await agentWorktree('/repo', '/w/a', sourcesOf(fakeGitCli()), memoryWith('main', null))
    expect(found).not.toHaveProperty('portBase')
  })
})
