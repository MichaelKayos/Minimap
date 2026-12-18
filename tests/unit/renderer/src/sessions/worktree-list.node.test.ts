import { describe, expect, it } from 'vitest'
import {
  shellsIn,
  ownerParts,
  sessionPreview,
  sessionsIn,
  settledStep,
  stepChange,
  worktreeGroups,
  worktreeKeyAction,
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

describe('Gruppen und Tasten im Reiter „Worktrees“ (infrastructure/24)', () => {
  const words = (count: number) => `Zusammengeführt (${count})`

  it('offene ohne Überschrift direkt im Baum, Zusammengeführte als Gruppe mit Zahl darunter; leere Gruppen fehlen (worktree-management/33)', () => {
    const groups = worktreeGroups(
      [view('a', 1, { kind: 'merged' }), view('b', 2), view('c', 3, { kind: 'merged' })],
      words
    )
    expect(groups.map(({ id, heading, worktrees }) => [id, heading, worktrees.map(({ path }) => path)])).toEqual([
      ['worktrees-open', '', ['b']],
      ['worktrees-merged', 'Zusammengeführt (2)', ['c', 'a']]
    ])
    expect(groups.map(({ aria }) => aria)).toEqual([
      { role: 'none' },
      { role: 'group', 'aria-labelledby': 'worktrees-merged' }
    ])
    expect(worktreeGroups([view('b', 2)], words).map(({ id }) => id)).toEqual(['worktrees-open'])
  })

  it('Enter öffnet, Umschalt+F10 und die Kontextmenü-Taste zeigen das Menü, mit Umschalt sonst nichts', () => {
    expect(worktreeKeyAction('Enter', false)).toBe('open')
    expect(worktreeKeyAction('ArrowDown', false)).toBe('move')
    expect(worktreeKeyAction('F10', true)).toBe('menu')
    expect(worktreeKeyAction('ContextMenu', false)).toBe('menu')
    expect(worktreeKeyAction('Enter', true)).toBeUndefined()
  })
})

describe('Ansage des Schritts (worktree-management/33)', () => {
  const PATH = '/repo.worktrees/board-04'
  const merge = { id: 'worktree-merge', label: 'Zusammenführen …' }
  const cleanUp = { id: 'worktree-clean-up', label: 'Aufräumen' }
  /** Die Stände der Reihe nach; was jeder davon ansagt. */
  function announced(shown: { path: string | null | undefined; step: { id?: string; label?: string } | undefined }[]) {
    let last: Parameters<typeof stepChange>[0]
    return shown.map((now) => {
      const change = stepChange(last, now, false)
      last = change.last
      return change.announce?.label ?? (change.announce ? 'kein Schritt' : '')
    })
  }

  it('sagt den neuen Schritt an, auch „kein Schritt“; das erste Lesen und derselbe Schritt bleiben still', () => {
    expect(
      announced([
        { path: PATH, step: merge },
        { path: PATH, step: { ...merge, label: 'Zusammenführen … · 1 Session läuft' } },
        { path: PATH, step: {} },
        { path: PATH, step: cleanUp }
      ])
    ).toEqual(['', '', 'kein Schritt', 'Aufräumen'])
    expect(stepChange(undefined, { path: PATH, step: cleanUp }, false).announce).toBeUndefined()
  })

  it('ein kurz unbekannter Schritt ist kein Wechsel: der alte gilt weiter', () => {
    expect(
      announced([
        { path: PATH, step: cleanUp },
        { path: PATH, step: undefined },
        { path: PATH, step: cleanUp }
      ])
    ).toEqual(['', '', ''])
    expect(
      announced([
        { path: PATH, step: undefined },
        { path: PATH, step: cleanUp }
      ])
    ).toEqual(['', ''])
  })

  it('der Wechsel des Worktrees und die Rückkehr nach einer Änderung sagen nichts an', () => {
    expect(
      announced([
        { path: PATH, step: merge },
        { path: '/repo.worktrees/fertig', step: cleanUp },
        { path: null, step: undefined },
        { path: PATH, step: cleanUp },
        { path: undefined, step: undefined }
      ])
    ).toEqual(['', '', '', '', ''])
  })

  it('verborgen schweigt sie und holt nichts nach, merkt sich aber den Stand', () => {
    const first = stepChange(undefined, { path: PATH, step: merge }, false).last
    const hidden = stepChange(first, { path: PATH, step: cleanUp }, true)
    expect(hidden).toEqual({ last: { path: PATH, step: cleanUp } })
    expect(stepChange(hidden.last, { path: PATH, step: cleanUp }, false).announce).toBeUndefined()
    expect(stepChange(first, { path: PATH, step: cleanUp }, false).announce).toEqual({ path: PATH, label: 'Aufräumen' })
  })

  it('steht fest mit lesbarem Zustand, beim Ticket erst mit gelesenem Board', () => {
    const stepOf = () => cleanUp
    const ticket = { ...view(PATH, 1), owner: { kind: 'ticket' as const, feature: 'board', number: '04' } }
    expect(settledStep(undefined, true, stepOf)).toBeUndefined()
    expect(settledStep(view(PATH, 1, null), true, stepOf)).toBeUndefined()
    expect(settledStep(ticket, false, stepOf)).toBeUndefined()
    expect(settledStep(ticket, true, stepOf)).toEqual(cleanUp)
    expect(settledStep(view(PATH, 1), false, stepOf)).toEqual(cleanUp)
    expect(settledStep(view(PATH, 1), true, () => undefined)).toEqual({})
  })
})
