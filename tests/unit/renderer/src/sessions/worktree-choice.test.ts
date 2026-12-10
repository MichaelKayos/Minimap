import { describe, expect, it } from 'vitest'
import {
  choiceKind,
  dirtyWarning,
  worktreeField,
  worktreeRequest
} from '../../../../../src/renderer/src/sessions/worktree-choice'
import type { WorktreeView } from '../../../../../src/shared/git/worktrees'
import type { WorktreeForm } from '../../../../../src/shared/new-session'

const form: WorktreeForm = {
  base: 'main',
  bases: ['main', 'develop'],
  dirty: false,
  short: '7f3a',
  names: { name: 'session-7f3a', branch: 'minimap/session-7f3a', path: '/repo.worktrees/session-7f3a' }
}

const worktrees: WorktreeView[] = [
  {
    path: '/repo.worktrees/board-12',
    branch: 'minimap/board/12-karte',
    owner: { kind: 'none' },
    state: { kind: 'ahead', commits: 2 }
  },
  { path: '/repo.worktrees/idle', branch: 'minimap/session-1', owner: { kind: 'none' }, state: null },
  { path: '/repo.worktrees/gone', branch: 'minimap/gone', owner: { kind: 'none' }, state: { kind: 'missing' } }
]

describe('Das Feld „Worktree“ (worktree-management/04)', () => {
  it('vorhandene Worktrees mit Zustand als Wort, ohne die fehlenden', () => {
    expect(worktreeField(form, worktrees)).toEqual({
      canCreate: true,
      existing: [
        { value: '/repo.worktrees/board-12', label: 'board-12 · 2 Commits voraus' },
        { value: '/repo.worktrees/idle', label: 'idle' }
      ]
    })
  })

  it.each([
    ['no-git', 'Kein Git'],
    ['git-too-old', 'Git zu alt'],
    ['no-repo', 'Kein Repo'],
    ['no-commits', 'Keine Commits'],
    ['not-main', 'Kein Hauptordner']
  ] as const)('aus, mit dem Grund als Wort: %s', (unavailable, word) => {
    expect(worktreeField({ unavailable, bases: [], dirty: false, short: 'x' }, worktrees)).toEqual({
      unavailable: word,
      canCreate: false,
      existing: []
    })
  })

  it('ohne Antwort aus, ohne Wort; ohne Basis kein neuer', () => {
    expect(worktreeField(undefined, worktrees)).toEqual({ canCreate: false, existing: [] })
    expect(worktreeField({ ...form, base: undefined }, []).canCreate).toBe(false)
  })

  it('warnt nur mit Worktree und Änderungen im Hauptordner', () => {
    const dirty = { ...form, dirty: true }
    expect(dirtyWarning('new', dirty)).toBe(true)
    expect(dirtyWarning('/repo.worktrees/idle', dirty)).toBe(true)
    expect(dirtyWarning('none', dirty)).toBe(false)
    expect(dirtyWarning('new', form)).toBe(false)
    expect(dirtyWarning('new', { ...dirty, unavailable: 'no-git' })).toBe(false)
  })

  it('was der Start bekommt', () => {
    expect(choiceKind('none')).toBe('none')
    expect(worktreeRequest('none', form, 'main', undefined)).toBeUndefined()
    expect(worktreeRequest('new', form, 'develop', '.scratch/b/issues/12-k.md')).toEqual({
      kind: 'new',
      base: 'develop',
      short: '7f3a',
      ticket: '.scratch/b/issues/12-k.md'
    })
    expect(worktreeRequest('new', form, 'main', undefined)).toEqual({ kind: 'new', base: 'main', short: '7f3a' })
    // Gibt es Befehle der Vorbereitung, zeigt der Aufbau ihren Schritt (worktree-management/06).
    expect(worktreeRequest('new', { ...form, prepares: true }, 'main', undefined)).toEqual({
      kind: 'new',
      base: 'main',
      short: '7f3a',
      prepares: true
    })
    expect(worktreeRequest('/repo.worktrees/idle', form, 'main', undefined)).toEqual({
      kind: 'existing',
      path: '/repo.worktrees/idle'
    })
    expect(worktreeRequest('new', undefined, 'main', undefined)).toBeUndefined()
  })
})
