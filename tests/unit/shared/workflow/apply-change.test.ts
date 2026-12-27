import { describe, expect, it } from 'vitest'
import type { Language } from '@src/shared/i18n'
import {
  applyTicketChange,
  factsNeeded,
  newTicketText,
  type Change,
  type ChangeFacts
} from '@src/shared/workflow/apply-change'
import config from '@fixtures/workflow-changes/config.json'
import { readTicket } from '@src/shared/workflow/markdown'
import type { Ticket, WorkflowConfig } from '@src/shared/workflow/model'
import { entryPath } from '@src/shared/brands'

/**
 * Ein Fall: Ticket-Text, Änderung und Fakten, dazu das erwartete Ergebnis.
 * `board`: die Tickets des Boards als Pfad und Text, für `boardTickets`.
 */
interface ChangeCase {
  note: string
  path: string
  text: string
  change: Change
  facts?: { reference?: string | null; featureSunset?: boolean }
  board?: { path: string; text: string }[]
  language?: Language
  expected: { text: string } | { refused: string }
}

// Die Konfiguration des Boards steht als Daten neben den Fällen (`config.json`), nicht im Test.
const fixtures = import.meta.glob<{ kind: Change['kind']; cases: ChangeCase[] }>(
  ['../../../../fixtures/workflow-changes/*.json', '!**/config.json'],
  { import: 'default', eager: true }
)

const parse = (path: string, text: string): Ticket => readTicket(entryPath(path), text, 'hash')!

/** Die Fakten eines Falls, wie der Hauptprozess sie übergibt. */
function factsOf(one: ChangeCase): ChangeFacts {
  return {
    ...one.facts,
    ...(one.board && { boardTickets: one.board.map(({ path, text }) => parse(path, text)) })
  }
}

const applyCase = (one: ChangeCase): ReturnType<typeof applyTicketChange> =>
  applyTicketChange(
    parse(one.path, one.text),
    one.text,
    one.change,
    factsOf(one),
    config as WorkflowConfig,
    one.language ?? 'de'
  )

describe('applyTicketChange', () => {
  it('hat Fixtures für alle Arten von Änderungen', () => {
    const kinds = Object.values(fixtures)
      .map(({ kind }) => kind)
      .sort()
    expect(kinds).toEqual([
      'addCriterion',
      'addReference',
      'archive',
      'criterion',
      'criterionPlan',
      'linkSession',
      'removeCriterion',
      'removeReference',
      'reopen',
      'resolve',
      'restore',
      'review',
      'revive',
      'stage',
      'status',
      'unlinkSession',
      'wontfix'
    ])
  })

  for (const [file, { kind, cases }] of Object.entries(fixtures)) {
    describe(kind, () => {
      it.each(cases)('$note', (one) => {
        expect(one.change.kind, file).toBe(kind)
        expect(applyCase(one)).toEqual(one.expected)
      })
    })
  }

  it('ohne Fakten: Referenz draußen, Board leer, Feature aktiv', () => {
    const text = '# 01: A\n\n**Status:** ready-for-agent\n\n## Abnahmekriterien\n\n- [x] fertig\n'
    const ticket = parse('.scratch/a/issues/01-a.md', text)
    const apply = (change: Change): ReturnType<typeof applyTicketChange> =>
      applyTicketChange(ticket, text, change, {}, config as WorkflowConfig, 'de')
    expect(apply({ kind: 'addReference', path: entryPath('src/a.ts') })).toEqual({ refused: 'outside' })
    expect(apply({ kind: 'resolve' })).toHaveProperty('text')
    expect(apply({ kind: 'status', status: 'needs-info' })).toHaveProperty('text')
  })

  it('schließt nur, wenn der Blocker im Hauptordner erledigt ist, nicht nur in seinem Worktree (Q58)', () => {
    const text = '# 01: A\n\n**Status:** ready-for-agent\n\n**Blocked by:** 02\n\n## Abnahmekriterien\n\n- [x] fertig\n'
    const ticket = parse('.scratch/a/issues/01-a.md', text)
    const blockerText = '# 02: B\n\n**Status:** resolved\n'
    const blocker = { ...parse('.scratch/a/issues/02-b.md', blockerText), worktree: '/wt/a-02' }
    const resolve = (facts: ChangeFacts): ReturnType<typeof applyTicketChange> =>
      applyTicketChange(ticket, text, { kind: 'resolve' }, facts, config as WorkflowConfig, 'de')
    expect(resolve({ boardTickets: [ticket, blocker] })).toEqual({ refused: 'blocked' })
    const open = { ...blocker, status: 'ready-for-agent' }
    expect(resolve({ boardTickets: [ticket, open], boardDoneInMain: [open.path] })).toHaveProperty('text')
  })
})

describe('factsNeeded', () => {
  it('fragt nur, was die Änderung braucht', () => {
    expect(factsNeeded({ kind: 'addReference', path: entryPath('src/a.ts') })).toEqual({ reference: 'src/a.ts' })
    expect(factsNeeded({ kind: 'addReference', path: entryPath('../a.ts') })).toEqual({})
    expect(factsNeeded({ kind: 'resolve' })).toEqual({ board: true })
    expect(factsNeeded({ kind: 'status', status: 'needs-info' })).toEqual({ sunset: true })
    expect(factsNeeded({ kind: 'archive' })).toEqual({})
    expect(factsNeeded({ kind: 'revive', date: '2026-12-08' })).toEqual({})
  })
})

describe('newTicketText', () => {
  it('ein Bug bekommt seine Abschnitte und die Bilder unter „Was passiert“', () => {
    const text = newTicketText(
      {
        feature: 'a',
        title: 'Absturz',
        type: 'bug',
        description: 'Stürzt ab',
        bug: { actual: 'Weg', expected: 'Da', steps: '' }
      },
      '04',
      ['04-absturz-1.png'],
      'de'
    )
    expect(text).toContain('![Screenshot 1](assets/04-absturz-1.png)')
    expect(readTicket(entryPath('.scratch/a/issues/04-absturz.md'), text, '')!.criteria).toHaveLength(1)
  })
})
