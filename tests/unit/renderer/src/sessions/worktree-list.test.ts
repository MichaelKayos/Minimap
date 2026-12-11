import { describe, expect, it } from 'vitest'
import {
  shellsIn,
  cleanable,
  folderRemovable,
  ownerParts,
  sessionPreview,
  sessionsIn,
  ticketDone,
  worktreeSections
} from '@src/renderer/src/sessions/worktree-list'
import type { WorktreeState, WorktreeView } from '@src/shared/git/worktrees'
import { session } from '../../../builders'

function view(path: string, since: number, state: WorktreeState | null = { kind: 'clean' }): WorktreeView {
  return { path, branch: `minimap/${path}`, base: 'main', owner: { kind: 'none' }, state, since }
}

describe('Reihenfolge im Reiter „Worktrees“ (Runde 3)', () => {
  it('neueste zuerst', () => {
    const { open } = worktreeSections([view('a', 1), view('b', 3), view('c', 2)])
    expect(open.map(({ path }) => path)).toEqual(['b', 'c', 'a'])
  })

  it('bei gleicher Zeit wie Git sie nennt', () => {
    const { open } = worktreeSections([view('b', 5), view('a', 5), view('c', 9)])
    expect(open.map(({ path }) => path)).toEqual(['c', 'b', 'a'])
  })

  it('springt nicht, wenn sich ein Zustand ändert', () => {
    const before = worktreeSections([view('a', 1, { kind: 'clean' }), view('b', 2, { kind: 'dirty' })])
    const after = worktreeSections([view('a', 1, { kind: 'ahead', commits: 3 }), view('b', 2, null)])
    expect(after.open.map(({ path }) => path)).toEqual(before.open.map(({ path }) => path))
  })

  it('zusammengeführte stehen gesammelt darunter, auch dort neueste zuerst', () => {
    const { open, merged } = worktreeSections([
      view('a', 1, { kind: 'merged' }),
      view('b', 2),
      view('c', 3, { kind: 'merged' }),
      view('d', 4, { kind: 'missing' })
    ])
    expect(open.map(({ path }) => path)).toEqual(['d', 'b'])
    expect(merged.map(({ path }) => path)).toEqual(['c', 'a'])
  })

  it('ohne Worktrees zwei leere Abschnitte', () => {
    expect(worktreeSections([])).toEqual({ open: [], merged: [] })
  })
})

describe('Sessions eines Worktrees', () => {
  const sessions = [
    session({ id: 'main', worktree: undefined }),
    session({ id: 'a1', worktree: '/wt/a' }),
    session({ id: 'a2', worktree: '/wt/a', archived: true }),
    session({ id: 'b1', worktree: '/wt/b' })
  ]

  it('im Worktree die, die darin arbeiten, ohne archivierte', () => {
    expect(sessionsIn(sessions, '/wt/a').map(({ id }) => id)).toEqual(['a1'])
  })

  it('im Hauptordner die ohne Worktree', () => {
    expect(sessionsIn(sessions, null).map(({ id }) => id)).toEqual(['main'])
  })

  it('im Hauptordner nicht die aus entfernten Worktrees (worktree-management/11)', () => {
    const removed = session({ id: 'weg', worktreeRemoved: true })
    expect(sessionsIn([...sessions, removed], null).map(({ id }) => id)).toEqual(['main'])
  })

  it('ohne bekannten Stand keine', () => {
    expect(sessionsIn(undefined, null)).toEqual([])
  })
})

describe('Höchstens zwei Sessions je Worktree, dringendste zuerst', () => {
  it('in der Folge des Rasters: braucht dich, frei, läuft, beendet', () => {
    const preview = sessionPreview([
      session({ id: 'ended', status: 'ended' }),
      session({ id: 'running', status: 'running' }),
      session({ id: 'free', status: 'free' }),
      session({ id: 'needs', status: 'needs-you' })
    ])
    expect(preview.shown.map(({ id }) => id)).toEqual(['needs', 'free'])
    expect(preview.more).toBe(2)
  })

  it('bei gleichem Status die zuletzt aktive zuerst', () => {
    const preview = sessionPreview([
      session({ id: 'old', status: 'running', lastActivity: 1 }),
      session({ id: 'new', status: 'running', lastActivity: 9 })
    ])
    expect(preview.shown.map(({ id }) => id)).toEqual(['new', 'old'])
    expect(preview.more).toBe(0)
  })

  it('ohne Sessions nichts und kein „+n“', () => {
    expect(sessionPreview([])).toEqual({ shown: [], more: 0 })
  })
})

describe('Besitzer im Reiter', () => {
  const titles: Record<string, string> = { board: 'Workflow Board' }
  const title = (id: string) => titles[id]

  it('Ticket: Titel des Features und Nummer', () => {
    expect(ownerParts({ kind: 'ticket', feature: 'board', number: '12' }, title)).toEqual({
      feature: 'Workflow Board',
      number: '#12'
    })
  })

  it('Feature ohne bekannten Titel: sein Ordnername', () => {
    expect(ownerParts({ kind: 'feature', feature: 'neu' }, title)).toEqual({ feature: 'neu' })
  })

  it('ohne Besitzer nichts', () => {
    expect(ownerParts({ kind: 'none' }, title)).toBeUndefined()
  })
})

describe('Aufräumen anbieten (Q17)', () => {
  it('zusammengeführt und ohne laufende Session', () => {
    expect(cleanable({ state: { kind: 'merged' } }, [])).toBe(true)
  })

  it('nicht, solange eine Session darin läuft', () => {
    expect(cleanable({ state: { kind: 'merged' } }, [session({ status: 'running' })])).toBe(false)
  })

  it('nicht, solange ein Terminal darin offen ist (worktree-management/22)', () => {
    expect(cleanable({ state: { kind: 'merged' } }, [], 1)).toBe(false)
  })

  it('nicht, solange er nicht zusammengeführt ist', () => {
    expect(cleanable({ state: { kind: 'clean' } }, [])).toBe(false)
    expect(cleanable({ state: null }, [])).toBe(false)
  })
})

describe('„Worktree entfernen …“ anbieten (worktree-management/17, Q36)', () => {
  it('sauber oder voraus, ohne laufende Session', () => {
    expect(folderRemovable({ state: { kind: 'clean' } }, [])).toBe(true)
    expect(folderRemovable({ state: { kind: 'ahead', commits: 3 } }, [])).toBe(true)
  })

  it('nicht bei offenen Änderungen, zusammengeführt, laufender Session oder unbekanntem Zustand', () => {
    expect(folderRemovable({ state: { kind: 'dirty' } }, [])).toBe(false)
    expect(folderRemovable({ state: { kind: 'merged', squash: true } }, [])).toBe(false)
    expect(folderRemovable({ state: { kind: 'clean' } }, [session({ status: 'running' })])).toBe(false)
    expect(folderRemovable({ state: null }, [])).toBe(false)
    // Auch ein offenes Terminal darin (worktree-management/22).
    expect(folderRemovable({ state: { kind: 'clean' } }, [], 1)).toBe(false)
  })
})

describe('Terminals in der Ansicht eines Worktrees', () => {
  const roots = ['C:\\p\\app.worktrees\\a', 'C:\\p\\app\\.claude\\worktrees\\b']
  const shells = [
    { id: 'haupt', folder: 'C:\\p\\app' },
    { id: 'unterordner', folder: 'C:\\p\\app\\src' },
    { id: 'a', folder: 'C:\\p\\app.worktrees\\a\\src' },
    { id: 'b', folder: 'C:\\p\\app\\.claude\\worktrees\\b' },
    { id: 'unbekannt' }
  ]
  const ids = (path: string | null) => shellsIn(shells, path, roots, 'win32').map((one) => one.id)

  it('zeigt im Worktree nur die Terminals, die in ihm starten, auch in Unterordnern', () => {
    expect(ids(roots[0]!)).toEqual(['a'])
    expect(ids(roots[1]!)).toEqual(['b'])
  })

  it('zeigt im Hauptordner die übrigen, auch ohne bekannten Ordner, aber keins aus einem Worktree darin', () => {
    expect(ids(null)).toEqual(['haupt', 'unterordner', 'unbekannt'])
  })

  it('ein Terminal aus „Im Terminal öffnen“ steht schon vor seinem Ordner in seinem Worktree (worktree-management/22)', () => {
    const opening = [{ id: 'neu', worktree: roots[0]! }, ...shells]
    expect(shellsIn(opening, roots[0]!, roots, 'win32').map((one) => one.id)).toEqual(['neu', 'a'])
    expect(shellsIn(opening, null, roots, 'win32').map((one) => one.id)).not.toContain('neu')
  })
})

describe('Ticket des Worktrees erledigt (worktree-management/24, Q17)', () => {
  const tickets = [
    { feature: 'board', number: '04', status: 'resolved' },
    { feature: 'board', number: '05', status: 'ready-for-agent' },
    { feature: 'board', number: '06', status: 'archived' }
  ]

  it.each([
    ['geschlossen im Board', { kind: 'ticket', feature: 'board', number: '04' } as const, true],
    ['Nummer ohne führende Null', { kind: 'ticket', feature: 'board', number: '4' } as const, true],
    ['offen', { kind: 'ticket', feature: 'board', number: '05' } as const, false],
    ['archiviert zählt nicht als geschlossen', { kind: 'ticket', feature: 'board', number: '06' } as const, false],
    ['anderes Feature', { kind: 'ticket', feature: 'sessions', number: '04' } as const, false],
    ['unbekanntes Ticket', { kind: 'ticket', feature: 'board', number: '99' } as const, false],
    ['Worktree eines Features', { kind: 'feature', feature: 'board' } as const, false],
    ['ohne Besitzer', { kind: 'none' } as const, false]
  ])('%s', (_name, owner, done) => {
    expect(ticketDone(owner, tickets)).toBe(done)
  })
})
