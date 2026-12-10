import { describe, expect, it, vi } from 'vitest'
import { worktreeOfCwd } from '../../../../src/main/sessions/actions'

const agent = (name: string) => ({ name, branch: `minimap/${name}`, base: 'main', portBase: 41020 })

function lookup(roots: string[], agentWorktreeOf = vi.fn(async (_env: string, path: string) => agent(path))) {
  return {
    find: worktreeOfCwd({ platform: { id: 'linux' }, worktrees: { rootsOf: () => roots, agentWorktreeOf } }),
    agentWorktreeOf
  }
}

describe('Fortsetzen: der Worktree des Arbeitsordners (worktree-management/07)', () => {
  it('findet ihn auch für einen Unterordner, im Hauptordner keinen', async () => {
    const { find, agentWorktreeOf } = lookup(['/repo.worktrees/a', '/repo.worktrees/b'])
    expect(await find('/repo', '/repo.worktrees/b/src')).toEqual(agent('/repo.worktrees/b'))
    expect(agentWorktreeOf).toHaveBeenLastCalledWith('/repo', '/repo.worktrees/b')
    expect(await find('/repo', '/repo/src')).toBeUndefined()
    expect(await find('/repo', '/anders')).toBeUndefined()
  })

  it('nimmt bei verschachtelten Worktrees den innersten', async () => {
    const { find } = lookup(['/repo/wt', '/repo/wt/innen'])
    expect(await find('/repo', '/repo/wt/innen/src')).toEqual(agent('/repo/wt/innen'))
  })

  it('scheitert die Auskunft, setzt es ohne die Variablen fort', async () => {
    const { find } = lookup(
      ['/repo.worktrees/a'],
      vi.fn(async () => {
        throw new Error('git fehlt')
      })
    )
    expect(await find('/repo', '/repo.worktrees/a')).toBeUndefined()
  })
})
