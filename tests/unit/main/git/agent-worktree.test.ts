import { describe, expect, it, vi } from 'vitest'
import { agentWorktree } from '../../../../src/main/git/agent-worktree'
import type { GitRun } from '../../../../src/main/ports/git-cli'

const branchRun = (stdout: string, exitCode = 0): GitRun => ({ stdout, stderr: '', exitCode })

/** Git mit dem Branch je Ordner; fehlt einer, ist er detached (Exit-Code 1 wie `symbolic-ref --quiet`). */
function cliWith(branches: Record<string, string>) {
  return {
    currentBranch: vi.fn(async (repo: string) =>
      repo in branches ? branchRun(`${branches[repo]}\n`) : branchRun('', 1)
    )
  }
}

function memoryWith(base: string | undefined, portBase: number | null = 41020) {
  return {
    recall: vi.fn(() => ({ ...(base !== undefined && { base }), hadCommits: false })),
    portBaseOf: vi.fn(() => portBase ?? undefined)
  }
}

describe('Was der Agent über seinen Worktree erfährt (worktree-management/07)', () => {
  it('Name aus dem Ordner, Branch aus Git, Basis und Port-Block aus dem Gedächtnis', async () => {
    const cli = cliWith({ '/repo.worktrees/07-x': 'minimap/wm/07-x', '/repo': 'main' })
    const memory = memoryWith('develop')
    expect(await agentWorktree('/repo', '/repo.worktrees/07-x', cli, memory)).toEqual({
      name: '07-x',
      branch: 'minimap/wm/07-x',
      base: 'develop',
      portBase: 41020
    })
    expect(memory.portBaseOf).toHaveBeenCalledWith('/repo', '/repo.worktrees/07-x')
    // Die Basis ist gemerkt: Den Hauptordner fragt es nicht.
    expect(cli.currentBranch).toHaveBeenCalledExactlyOnceWith('/repo.worktrees/07-x')
  })

  it('ein fremder Worktree ohne gemerkte Basis: der Branch des Hauptordners', async () => {
    const cli = cliWith({ 'C:\\repo.worktrees\\fremd': 'feature/x', 'C:\\repo': 'main' })
    expect(await agentWorktree('C:\\repo', 'C:\\repo.worktrees\\fremd', cli, memoryWith(undefined))).toMatchObject({
      name: 'fremd',
      branch: 'feature/x',
      base: 'main'
    })
  })

  it('detached und ohne Branch im Hauptordner: leer statt einer Ausnahme', async () => {
    expect(await agentWorktree('/repo', '/repo.worktrees/a', cliWith({}), memoryWith(undefined))).toEqual({
      name: 'a',
      branch: '',
      base: '',
      portBase: 41020
    })
  })

  it('ohne freien Port-Block fehlt er', async () => {
    const found = await agentWorktree('/repo', '/w/a', cliWith({}), memoryWith('main', null))
    expect(found).not.toHaveProperty('portBase')
  })
})
