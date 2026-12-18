import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/worktree-preselect.json'
import type { WorktreeOwner, WorktreeState } from '@src/shared/git/worktrees'
import {
  preselectWorktree,
  ticketWorktreeAmong,
  ticketProgressLookup,
  type WorktreeSubject
} from '@src/shared/git/worktree-preselect'
import { defaultConfig } from '@src/shared/workflow/config'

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

describe('Der Worktree eines Tickets für Autopilot und Warteschlange, nach derselben Regel (Q48)', () => {
  it.each(table.among)('$name', ({ ticket, worktrees, expected }) => {
    const views = worktrees.map((one) => ({
      ...one,
      owner: one.owner as WorktreeOwner,
      state: one.state as WorktreeState | null
    }))
    expect(ticketWorktreeAmong(views, ticket)?.path ?? null).toBe(expected)
  })
})

describe('Wie weit das Ticket des Worktrees ist (worktree-management/24, 28, Q17, Q46)', () => {
  const tickets = [
    { feature: 'board', number: '04', status: 'resolved', stage: '' },
    { feature: 'board', number: '05', status: 'ready-for-agent', stage: '' },
    { feature: 'board', number: '06', status: 'archived', stage: '' },
    { feature: 'board', number: '07', status: 'claimed', stage: 'verify' },
    { feature: 'board', number: '08', status: 'wontfix', stage: 'verify' },
    { feature: 'board', number: '09', status: 'needs-info', stage: 'verify' },
    { feature: 'board', number: '10', status: 'ready-for-human', stage: '' },
    { feature: 'Neue Karte', number: '01', status: 'resolved', stage: '' }
  ]
  const config = defaultConfig(
    {
      inbox: 'Eingang',
      clarify: 'Klären',
      ready: 'Bereit',
      build: 'Bauen',
      verify: 'Nachprüfen',
      closed: 'Geschlossen'
    },
    'P',
    'F',
    'B'
  )

  it.each([
    ['geschlossen im Board', { kind: 'ticket', feature: 'board', number: '04' } as const, 'done'],
    ['Nummer ohne führende Null', { kind: 'ticket', feature: 'board', number: '4' } as const, 'done'],
    ['offen', { kind: 'ticket', feature: 'board', number: '05' } as const, 'open'],
    ['in der Prüfspalte', { kind: 'ticket', feature: 'board', number: '07' } as const, 'review'],
    ['über seinen Status in der Prüfspalte', { kind: 'ticket', feature: 'board', number: '10' } as const, 'review'],
    ['wontfix ist weder offen noch erledigt', { kind: 'ticket', feature: 'board', number: '08' } as const, undefined],
    [
      'in der Triage zählt der Status, nicht `stage`',
      { kind: 'ticket', feature: 'board', number: '09' } as const,
      'open'
    ],
    ['archiviert zählt nicht als geschlossen', { kind: 'ticket', feature: 'board', number: '06' } as const, undefined],
    ['anderes Feature', { kind: 'ticket', feature: 'sessions', number: '04' } as const, undefined],
    [
      'Feature wie in der Vorauswahl verglichen: der Slug aus dem Branch, der Ordner im Board',
      { kind: 'ticket', feature: 'neue-karte', number: '01' } as const,
      'done'
    ],
    ['unbekanntes Ticket', { kind: 'ticket', feature: 'board', number: '99' } as const, undefined],
    ['Worktree eines Features', { kind: 'feature', feature: 'board' } as const, undefined],
    ['ohne Besitzer', { kind: 'none' } as const, undefined]
  ])('%s', (_name, owner, progress) => {
    expect(ticketProgressLookup(tickets, config)(owner)).toBe(progress)
  })

  it('ohne Konfiguration ist keine Spalte eine Prüfspalte', () => {
    expect(ticketProgressLookup(tickets, undefined)({ kind: 'ticket', feature: 'board', number: '07' })).toBe('open')
  })

  it('unter gleichen Schlüsseln zählt das erste Ticket, auch ein archiviertes', () => {
    const owner = { kind: 'ticket', feature: 'board', number: '4' } as const
    const [done, , archived] = tickets
    const same = { ...archived!, feature: 'Board', number: '004' }
    expect(ticketProgressLookup([done!, same], config)(owner)).toBe('done')
    expect(ticketProgressLookup([same, done!], config)(owner)).toBeUndefined()
  })

  it('ohne lesbare Nummer gehört ein Ticket niemandem', () => {
    const odd = { ...tickets[0]!, number: 'x' }
    expect(ticketProgressLookup([odd], config)({ kind: 'ticket', feature: 'board', number: 'x' })).toBeUndefined()
  })
})
