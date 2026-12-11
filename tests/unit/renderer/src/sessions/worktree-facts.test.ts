import { describe, expect, it } from 'vitest'
import { sessionWorktree, tileWorktree, worktreeStateWord } from '@src/renderer/src/sessions/worktree-facts'
import type { WorktreeView } from '@src/shared/git/worktrees'

describe('Zustand eines Worktrees als Wort (Q11)', () => {
  it.each([
    [{ kind: 'clean' } as const, 'sauber'],
    [{ kind: 'dirty' } as const, 'ungespeicherte Änderungen'],
    [{ kind: 'ahead', commits: 1 } as const, '1 Commit voraus'],
    [{ kind: 'ahead', commits: 4 } as const, '4 Commits voraus'],
    [{ kind: 'merged' } as const, 'zusammengeführt'],
    [{ kind: 'merged', squash: true } as const, 'zusammengeführt (Squash)'],
    [{ kind: 'missing' } as const, 'fehlt'],
    [null, '']
  ])('%j heißt „%s“', (state, word) => {
    expect(worktreeStateWord(state)).toBe(word)
  })
})

describe('Worktree einer Session', () => {
  const view: WorktreeView = {
    path: '/repo.worktrees/a',
    branch: 'minimap/a',
    base: 'main',
    owner: { kind: 'feature', feature: 'a' },
    state: { kind: 'dirty' },
    since: 0
  }

  it('im Hauptordner nichts', () => {
    expect(sessionWorktree({}, [view])).toBeUndefined()
    expect(sessionWorktree(undefined, [view])).toBeUndefined()
  })

  it('Name, Zustand und Branch', () => {
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [view])).toEqual({
      name: 'a',
      state: 'ungespeicherte Änderungen',
      branch: 'minimap/a'
    })
  })

  it('ist er entfernt, nur „Worktree entfernt“, auf Kachel und Kopfzeile (worktree-management/11)', () => {
    expect(sessionWorktree({ worktreeRemoved: true }, [view])).toEqual({
      name: 'Worktree entfernt',
      state: '',
      branch: ''
    })
    expect(tileWorktree({ worktreeRemoved: true })).toBe('Worktree entfernt')
    expect(tileWorktree({ worktree: '/repo.worktrees/a' })).toBe('a')
    expect(tileWorktree({})).toBe('')
  })

  it('noch ohne Stand der Worktrees nur der Name', () => {
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [])).toEqual({ name: 'a', state: '', branch: '' })
  })
})
