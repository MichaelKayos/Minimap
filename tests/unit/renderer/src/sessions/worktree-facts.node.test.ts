import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import {
  knownWorktreePath,
  mainFolderWords,
  sessionWorktree,
  tileWorktree,
  worktreeFactWords,
  worktreeStateText
} from '@src/renderer/src/sessions/worktree-facts'
import type { TicketProgress } from '@src/shared/git/worktree-preselect'
import type { WorktreeView } from '@src/shared/git/worktrees'

/** Das Board kennt kein Ticket zum Besitzer. */
const noTicket = () => undefined

describe('Faktenwörter in fester Reihenfolge (worktree-management/28, Q46, Q52)', () => {
  const ahead = { kind: 'ahead', commits: 3 } as const
  type View = Parameters<typeof worktreeStateText>[0]

  it.each<[string, View, TicketProgress | undefined, string]>([
    ['Ticket erledigt', { state: ahead }, 'done', '3 Commits voraus · Ticket erledigt'],
    ['Ticket in Prüfung', { state: { kind: 'ahead', commits: 1 } }, 'review', '1 Commit voraus · Ticket in Prüfung'],
    ['Ticket offen', { state: ahead }, 'open', '3 Commits voraus · Ticket offen'],
    ['ohne Ticket', { state: ahead }, undefined, '3 Commits voraus'],
    ['sauber', { state: { kind: 'clean' } }, 'done', 'sauber · Ticket erledigt'],
    [
      'nur offene Änderungen',
      { state: { kind: 'dirty' }, behind: 2 },
      undefined,
      'offene Änderungen · 2 Commits zurück'
    ],
    [
      'alles zugleich',
      { state: { kind: 'dirty', commits: 5 }, behind: 1, unprepared: true },
      'open',
      '5 Commits voraus · offene Änderungen · Ticket offen · 1 Commit zurück · nicht vorbereitet'
    ],
    ['zusammengeführt: kein Ticket, kein Abstand', { state: { kind: 'merged' }, behind: 2 }, 'done', 'zusammengeführt'],
    ['Squash', { state: { kind: 'merged', squash: true } }, undefined, 'zusammengeführt (Squash)'],
    ['fehlt: kein Zusatz', { state: { kind: 'missing' }, behind: 2 }, 'done', 'fehlt'],
    ['fremde Sperre', { state: { kind: 'missing' }, lockedByOther: true }, undefined, 'fehlt · fremd gesperrt'],
    ['nicht festgestellt', { state: null, behind: 2 }, 'done', 'Zustand unbekannt']
  ])('%s', (_name, view, ticket, text) => {
    expect(worktreeStateText(view, ticket)).toBe(text)
  })

  it('einzeln, damit eine Zeile zwischen ihnen umbricht; vor dem ersten Lesen „Zustand unbekannt“', () => {
    expect(worktreeFactWords({ state: ahead, behind: 2 }, 'done')).toEqual([
      { kind: 'ahead', text: '3 Commits voraus' },
      { kind: 'ticket', text: 'Ticket erledigt' },
      { kind: 'behind', text: '2 Commits zurück' }
    ])
    expect(worktreeFactWords(undefined)).toEqual([{ kind: 'unknown', text: 'Zustand unbekannt' }])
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
    expect(sessionWorktree({}, [view], noTicket)).toBeUndefined()
    expect(sessionWorktree(undefined, [view], noTicket)).toBeUndefined()
  })

  it('Name, Zustand und Branch', () => {
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [view], noTicket)).toEqual({
      name: 'a',
      state: 'offene Änderungen',
      branch: 'minimap/a'
    })
  })

  it('ist er entfernt, nur „Worktree entfernt“, auf Kachel und in der Fußzeile als Zustand, der bleibt (worktree-management/11, sessions/65)', () => {
    expect(sessionWorktree({ worktreeRemoved: true }, [view], noTicket)).toEqual({
      name: '',
      state: 'Worktree entfernt',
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
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [ahead], () => 'done')?.state).toBe(
      '2 Commits voraus · Ticket erledigt · 3 Commits zurück'
    )
    // Ein offenes Ticket nennt die Kopfzeile nicht: Ihr Ticket-Chip steht daneben.
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [ahead], () => 'open')?.state).toBe(
      '2 Commits voraus · 3 Commits zurück'
    )
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [ahead], noTicket)?.state).toBe(
      '2 Commits voraus · 3 Commits zurück'
    )
  })

  it('noch ohne Stand der Worktrees nur der Name', () => {
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [{ ...view, state: null }], noTicket)?.state).toBe('')
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [], noTicket)).toEqual({
      name: 'a',
      state: '',
      branch: ''
    })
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
  it('steht hinter dem Zustand und hinter „n Commits zurück“', () => {
    expect(worktreeStateText({ state: { kind: 'clean' }, unprepared: true })).toBe('sauber · nicht vorbereitet')
    expect(worktreeStateText({ state: { kind: 'ahead', commits: 2 }, behind: 3, unprepared: true })).toBe(
      '2 Commits voraus · 3 Commits zurück · nicht vorbereitet'
    )
    expect(
      worktreeStateText({ state: { kind: 'merged' }, base: 'main', offBase: { mainBranch: 'x' }, unprepared: true })
    ).toBe('zusammengeführt in main · Hauptordner auf x · nicht vorbereitet')
  })

  it('nicht bei „fehlt“ und nicht, solange der Zustand nicht feststeht', () => {
    expect(worktreeStateText({ state: { kind: 'missing' }, unprepared: true })).toBe('fehlt')
    expect(worktreeStateText({ state: null, unprepared: true })).toBe('Zustand unbekannt')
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
    expect(sessionWorktree({ worktree: '/repo.worktrees/a' }, [view], noTicket)?.state).toBe(
      'offene Änderungen · nicht vorbereitet'
    )
  })
})

describe('Wörter des Hauptordners (worktree-management/31, Q52)', () => {
  afterEach(() => setLanguage('de'))
  const on = (...bases: (string | null)[]) => bases.map((base) => ({ base }))

  it('zählen die Worktrees seines Branches, in der Einzahl und auf Englisch', () => {
    expect(mainFolderWords('main', on('main', 'main', 'dev'), 3)).toEqual([
      'Basis von 2 Worktrees',
      'offene Änderungen'
    ])
    expect(mainFolderWords('main', on('main'), 0)).toEqual(['Basis von 1 Worktree', 'sauber'])
    setLanguage('en')
    expect(mainFolderWords('main', on('main', 'main'), undefined)).toEqual(['Base of 2 worktrees'])
    expect(mainFolderWords('main', on('main'), undefined)).toEqual(['Base of 1 worktree'])
  })

  it('ohne Branch keine Basis, auch wenn bei Worktrees keine bekannt ist; ungelesen nie „sauber“', () => {
    expect(mainFolderWords(null, on(null, 'main'), undefined)).toEqual([])
  })
})

describe('knownWorktreePath (worktree-management/22)', () => {
  const worktrees = [{ path: 'C:/repos/app.worktrees/board-12' }] as WorktreeView[]

  it('nennt den Pfad nur, wenn Git den Worktree noch kennt', () => {
    expect(knownWorktreePath('C:/repos/app.worktrees/board-12', worktrees)).toBe('C:/repos/app.worktrees/board-12')
    expect(knownWorktreePath('C:/repos/app.worktrees/weg', worktrees)).toBeUndefined()
    expect(knownWorktreePath(undefined, worktrees)).toBeUndefined()
  })
})
