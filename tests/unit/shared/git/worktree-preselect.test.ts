import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/worktree-preselect.json'
import type { WorktreeOwner, WorktreeState } from '@src/shared/git/worktrees'
import {
  preselectWorktree,
  sessionInWorktree,
  ticketDone,
  type WorktreeSubject
} from '@src/shared/git/worktree-preselect'
import type { SessionLocation, SessionStatus } from '@src/shared/session'

/** Die Vorauswahl als Wort wie in der Tabelle. */
function word(found: ReturnType<typeof preselectWorktree>): string {
  return found.kind === 'existing' ? found.path : found.kind
}

describe('Vorauswahl beim Start (fixtures/git/worktree-preselect.json)', () => {
  it.each(table.preselect)('$name', ({ subject, worktrees, preferNew, available, expected }) => {
    const views = worktrees.map((one) => ({
      ...one,
      owner: one.owner as WorktreeOwner,
      state: one.state as WorktreeState | null
    }))
    expect(word(preselectWorktree(subject as WorktreeSubject, views, { preferNew, available }))).toBe(expected)
  })
})

describe('Rückfrage bei einer Session im gewählten Worktree (fixtures/git/worktree-preselect.json)', () => {
  it.each(table.busy)('$name', ({ path, sessions, expected }) => {
    const typed = sessions.map((one) => ({
      ...one,
      status: one.status as SessionStatus,
      location: one.location as SessionLocation
    }))
    expect(sessionInWorktree(path, typed)?.id ?? null).toBe(expected)
  })
})

describe('Ticket des Worktrees erledigt (worktree-management/24, Q17)', () => {
  const tickets = [
    { feature: 'board', number: '04', status: 'resolved' },
    { feature: 'board', number: '05', status: 'ready-for-agent' },
    { feature: 'board', number: '06', status: 'archived' },
    { feature: 'Neue Karte', number: '01', status: 'resolved' }
  ]

  it.each([
    ['geschlossen im Board', { kind: 'ticket', feature: 'board', number: '04' } as const, true],
    ['Nummer ohne führende Null', { kind: 'ticket', feature: 'board', number: '4' } as const, true],
    ['offen', { kind: 'ticket', feature: 'board', number: '05' } as const, false],
    ['archiviert zählt nicht als geschlossen', { kind: 'ticket', feature: 'board', number: '06' } as const, false],
    ['anderes Feature', { kind: 'ticket', feature: 'sessions', number: '04' } as const, false],
    [
      'Feature wie in der Vorauswahl verglichen: der Slug aus dem Branch, der Ordner im Board',
      { kind: 'ticket', feature: 'neue-karte', number: '01' } as const,
      true
    ],
    ['unbekanntes Ticket', { kind: 'ticket', feature: 'board', number: '99' } as const, false],
    ['Worktree eines Features', { kind: 'feature', feature: 'board' } as const, false],
    ['ohne Besitzer', { kind: 'none' } as const, false]
  ])('%s', (_name, owner, done) => {
    expect(ticketDone(owner, tickets)).toBe(done)
  })
})
