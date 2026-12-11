import { describe, expect, it } from 'vitest'
import {
  sessionWorktree,
  tileWorktree,
  worktreeStateText,
  worktreeStateWord
} from '@src/renderer/src/sessions/worktree-facts'
import type { WorktreeView } from '@src/shared/git/worktrees'

describe('Zustand eines Worktrees als Wort (Q11)', () => {
  it.each([
    [{ kind: 'clean' } as const, 'sauber'],
    [{ kind: 'dirty' } as const, 'offene Änderungen'],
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

describe('Zustand mit Ticket, Basis und Sperre (worktree-management/24)', () => {
  const ahead = { kind: 'ahead', commits: 3 } as const

  it.each([
    ['Ticket erledigt und Commits voraus', { state: ahead }, true, 'Ticket erledigt · 3 Commits voraus'],
    [
      'Ticket erledigt, ein Commit',
      { state: { kind: 'ahead', commits: 1 } as const },
      true,
      'Ticket erledigt · 1 Commit voraus'
    ],
    ['Ticket offen', { state: ahead }, false, '3 Commits voraus'],
    ['Ticket erledigt, aber nichts voraus', { state: { kind: 'clean' } as const }, true, 'sauber'],
    ['Ticket erledigt, offene Änderungen gehen vor', { state: { kind: 'dirty' } as const }, true, 'offene Änderungen'],
    [
      'Basis weitergelaufen neben Commits voraus',
      { state: ahead, behind: 4 },
      false,
      '3 Commits voraus · Basis 4 neuer'
    ],
    [
      'Ticket erledigt und Basis weitergelaufen',
      { state: ahead, behind: 1 },
      true,
      'Ticket erledigt · 3 Commits voraus · Basis 1 neuer'
    ],
    ['Basis weitergelaufen, sauber', { state: { kind: 'clean' } as const, behind: 2 }, false, 'sauber · Basis 2 neuer'],
    [
      'Basis weitergelaufen, offene Änderungen',
      { state: { kind: 'dirty' } as const, behind: 2 },
      false,
      'offene Änderungen · Basis 2 neuer'
    ],
    [
      'zusammengeführt: die Basis ist immer neuer, kein Zusatz',
      { state: { kind: 'merged' } as const, behind: 2 },
      false,
      'zusammengeführt'
    ],
    ['fehlt: kein Zusatz', { state: { kind: 'missing' } as const, behind: 2 }, false, 'fehlt'],
    [
      'fehlt mit fremder Sperre',
      { state: { kind: 'missing' } as const, lockedByOther: true as const },
      false,
      'fehlt · fremd gesperrt'
    ],
    ['nicht festgestellt', { state: null, behind: 2 }, true, '']
  ])('%s', (_name, view, ticketDone, text) => {
    expect(worktreeStateText(view, ticketDone)).toBe(text)
  })

  it('ohne Angabe zum Ticket wie offen', () => {
    expect(worktreeStateText({ state: ahead })).toBe('3 Commits voraus')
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
      state: 'offene Änderungen',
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

  it('Zustand wie im Reiter: mit erledigtem Ticket und Basis (worktree-management/24)', () => {
    const ahead: WorktreeView = {
      ...view,
      owner: { kind: 'ticket', feature: 'a', number: '02' },
      state: { kind: 'ahead', commits: 2 },
      behind: 3
    }
    const tickets = [{ feature: 'a', number: '02', status: 'resolved' }]
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [ahead], tickets)?.state).toBe(
      'Ticket erledigt · 2 Commits voraus · Basis 3 neuer'
    )
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [ahead])?.state).toBe('2 Commits voraus · Basis 3 neuer')
  })

  it('noch ohne Stand der Worktrees nur der Name', () => {
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [])).toEqual({ name: 'a', state: '', branch: '' })
  })
})

describe('„zusammengeführt in <basis> · Hauptordner auf <branch>“ im selben Zustandstext (worktree-management/18, Q39)', () => {
  const offBase = (mainBranch: string | null) => ({ offBase: { mainBranch } })

  it('nur bei „zusammengeführt“ neben der Basis, auch nach Squash', () => {
    expect(worktreeStateText({ state: { kind: 'merged' }, base: 'main', ...offBase('feature-x') })).toBe(
      'zusammengeführt in main · Hauptordner auf feature-x'
    )
    expect(worktreeStateText({ state: { kind: 'merged', squash: true }, base: 'main', ...offBase('feature-x') })).toBe(
      'zusammengeführt in main · Hauptordner auf feature-x'
    )
    expect(worktreeStateText({ state: { kind: 'merged' }, base: 'main', ...offBase(null) })).toBe(
      'zusammengeführt in main · Hauptordner ohne Branch'
    )
  })

  it('auf der Basis, ohne Basis oder nicht zusammengeführt: das gewohnte Wort', () => {
    expect(worktreeStateText({ state: { kind: 'merged' }, base: 'main' })).toBe('zusammengeführt')
    expect(worktreeStateText({ state: { kind: 'merged' }, base: null, ...offBase('feature-x') })).toBe(
      'zusammengeführt'
    )
    expect(worktreeStateText({ state: { kind: 'clean' }, base: 'main', ...offBase('feature-x') })).toBe('sauber')
  })
})

describe('„nicht vorbereitet“ im selben Zustandstext: Reiter, Kopf der Ansicht, Kopfzeile (worktree-management/20)', () => {
  it('steht hinter dem Zustand und hinter „Basis n neuer“', () => {
    expect(worktreeStateText({ state: { kind: 'clean' }, unprepared: true })).toBe('sauber · nicht vorbereitet')
    expect(worktreeStateText({ state: { kind: 'ahead', commits: 2 }, behind: 3, unprepared: true })).toBe(
      '2 Commits voraus · Basis 3 neuer · nicht vorbereitet'
    )
    expect(
      worktreeStateText({ state: { kind: 'merged' }, base: 'main', offBase: { mainBranch: 'x' }, unprepared: true })
    ).toBe('zusammengeführt in main · Hauptordner auf x · nicht vorbereitet')
  })

  it('nicht bei „fehlt“ und nicht, solange der Zustand nicht feststeht', () => {
    expect(worktreeStateText({ state: { kind: 'missing' }, unprepared: true })).toBe('fehlt')
    expect(worktreeStateText({ state: null, unprepared: true })).toBe('')
  })

  it('auch in der Kopfzeile der Session', () => {
    const view: WorktreeView = {
      path: '/repo.worktrees/a',
      branch: 'minimap/a',
      base: 'main',
      owner: { kind: 'none' },
      state: { kind: 'dirty' },
      since: 0,
      unprepared: true
    }
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [view])?.state).toBe(
      'offene Änderungen · nicht vorbereitet'
    )
  })
})
