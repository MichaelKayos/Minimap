import { describe, expect, it } from 'vitest'
import {
  choiceKind,
  dirtyWarning,
  entryChoice,
  switchKey,
  worktreeField,
  worktreeRequest,
  worktreeSubject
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
    base: 'main',
    owner: { kind: 'none' },
    state: { kind: 'ahead', commits: 2 },
    since: 0
  },
  {
    path: '/repo.worktrees/idle',
    branch: 'minimap/session-1',
    base: 'main',
    owner: { kind: 'none' },
    state: null,
    since: 0
  },
  {
    path: '/repo.worktrees/gone',
    branch: 'minimap/gone',
    base: 'main',
    owner: { kind: 'none' },
    state: { kind: 'missing' },
    since: 0
  }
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
    expect(worktreeRequest('none', form, 'main', {})).toBeUndefined()
    expect(worktreeRequest('new', form, 'develop', { ticket: '.scratch/b/issues/12-k.md' })).toEqual({
      kind: 'new',
      base: 'develop',
      short: '7f3a',
      ticket: '.scratch/b/issues/12-k.md'
    })
    expect(worktreeRequest('new', form, 'main', {})).toEqual({ kind: 'new', base: 'main', short: '7f3a' })
    expect(worktreeRequest('/repo.worktrees/idle', form, 'main', {})).toEqual({
      kind: 'existing',
      path: '/repo.worktrees/idle'
    })
    expect(worktreeRequest('new', undefined, 'main', {})).toBeUndefined()
  })

  it('für ein Feature mit dem Feature als Besitzer (worktree-management/05)', () => {
    expect(worktreeRequest('new', form, 'main', { feature: 'board' })).toEqual({
      kind: 'new',
      base: 'main',
      short: '7f3a',
      feature: 'board'
    })
  })
})

describe('Schalter an den Einstiegen (worktree-management/05)', () => {
  it('ein Schalter je Ticket, je Feature und einer für die freie Session', () => {
    expect(switchKey({ ticket: '.scratch/b/issues/12-k.md', feature: 'b' })).toBe('ticket:.scratch/b/issues/12-k.md')
    expect(switchKey({ feature: 'b' })).toBe('feature:b')
    expect(switchKey({})).toBe('session')
  })

  it('Feature und Nummer aus dem Pfad des Tickets', () => {
    expect(worktreeSubject({ ticket: '.scratch/board/issues/7-karte.md' })).toEqual({
      ticket: { feature: 'board', number: '07' },
      feature: 'board'
    })
    expect(worktreeSubject({ feature: 'board' })).toEqual({ feature: 'board' })
    expect(worktreeSubject({})).toEqual({ feature: undefined })
  })

  it.each([
    ['ohne Umschalten die Vorauswahl', { kind: 'existing', path: '/w/a' }, undefined, '/w/a'],
    ['ohne Umschalten neu', { kind: 'new' }, undefined, 'new'],
    ['ausgeschaltet keiner', { kind: 'existing', path: '/w/a' }, false, 'none'],
    ['eingeschaltet der vorausgewählte', { kind: 'existing', path: '/w/a' }, true, '/w/a'],
    ['eingeschaltet ohne Vorauswahl ein neuer', { kind: 'none' }, true, 'new']
  ] as const)('%s', (_name, preselected, toggled, expected) => {
    expect(entryChoice(preselected, toggled)).toBe(expected)
  })
})
