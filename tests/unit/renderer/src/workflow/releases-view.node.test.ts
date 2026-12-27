/** Listen, Einträge und Wörter der Ansicht „Releases“ (releases/04). */
import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import type { TicketSessionState } from '@src/shared/workflow/board'
import type { Ticket } from '@src/shared/workflow/model'
import {
  countStates,
  emptyWord,
  problemText,
  progressText,
  releaseLists,
  scopeCards,
  ticketWord,
  versionProblem,
  type ReleaseSource
} from '@src/renderer/src/workflow/releases-view'
import { feature } from '../../../builders'
import { numbered, readFile, release, releaseFile } from '../../../release-builders'

function source(tickets: Ticket[], states: Record<string, TicketSessionState> = {}): ReleaseSource {
  return {
    features: [
      feature({ id: 'updates', title: 'Updates', epic: 'launch' }),
      feature({ id: 'farm', title: 'Farm', epic: 'launch' })
    ],
    tickets,
    epics: [{ id: 'launch', title: 'Launch', description: '', features: [] }],
    doneInMain: [],
    sessionState: (ticket) => states[ticket.path] ?? 'none'
  }
}

describe('releaseLists', () => {
  it('ordnet offene nach SemVer aufsteigend, abgeschlossene absteigend, und trennt ungültige ab', () => {
    const lists = releaseLists([
      releaseFile({ version: '0.10.0' }),
      releaseFile({ version: '0.2.0', status: 'in-progress' }),
      releaseFile({ version: '0.1.0', status: 'released' }),
      releaseFile({ version: '0.1.5', status: 'cancelled' }),
      readFile('0.3.0.md', 'schema_version: 1\nversion: "0.4.0"')
    ])
    expect(lists.open.map((one) => one.release.version)).toEqual(['0.2.0', '0.10.0'])
    expect(lists.closed.map((one) => one.release.version)).toEqual(['0.1.5', '0.1.0'])
    expect(lists.invalid.map(({ fileName, reason }) => [fileName, reason])).toEqual([['0.3.0.md', 'version-mismatch']])
  })
})

it.each([
  ['de', de],
  ['en', en]
])('%s: „ohne Feature“ heißt an der Karte wie in der Auswahl', (_language, { workflow }) => {
  expect(workflow.releases.common.withoutFeature.toLowerCase()).toBe(
    workflow.requirementsImport.withoutFeature.toLowerCase()
  )
})

describe('countStates', () => {
  it('zählt offene Tickets je Zustand; erledigte und verworfene zählen nicht, ein blockiertes mit Session in beidem', () => {
    const tickets = [
      numbered('updates/01', { blockedBy: ['02'] }),
      numbered('updates/02'),
      numbered('updates/03', { status: 'resolved' }),
      numbered('updates/04', { status: 'wontfix' }),
      numbered('updates/05')
    ]
    const running = Object.fromEntries(tickets.map(({ path }) => [path, 'running' as const]))
    const states = { ...running, [tickets[1]!.path]: 'needs-you' as const, [tickets[4]!.path]: 'none' as const }
    expect(countStates(tickets, source(tickets, states))).toEqual({ needsYou: 1, running: 1, blocked: 1 })
  })
})

describe('ticketWord', () => {
  const blocked = numbered('updates/02', { blockedBy: ['01'] })
  const cases: [string, Ticket, TicketSessionState, object][] = [
    ['erledigt', numbered('updates/03', { status: 'resolved' }), 'running', { word: 'erledigt', icon: 'check' }],
    ['archiviert', numbered('updates/03', { status: 'archived' }), 'none', { word: 'archiviert' }],
    ['braucht dich vor blockiert', blocked, 'needs-you', { word: 'braucht dich', session: 'needs-you' }],
    ['läuft', numbered('updates/03'), 'running', { word: 'läuft', session: 'running' }],
    ['blockiert', blocked, 'none', { word: 'blockiert', icon: 'lock' }],
    ['ohne Status', numbered('updates/03', { status: '' }), 'none', { word: 'ohne Status' }]
  ]
  it.each(cases)('%s', (_name, ticket, state, word) => {
    const tickets = [numbered('updates/01'), ticket]
    expect(ticketWord(ticket, source(tickets, { [ticket.path]: state }))).toEqual(word)
  })
})

describe('scopeCards', () => {
  const tickets = [
    numbered('updates/01', { title: 'Prüfen', status: 'resolved' }),
    numbered('updates/02', { status: 'wontfix' }),
    numbered('farm/01')
  ]

  it('löst Epic, Feature und Ticket mit Titel und Fortschritt auf, ein fehlendes Ziel mit seiner Kennung', () => {
    const cards = scopeCards(
      release({
        scope: [
          { kind: 'epic', id: 'launch' },
          { kind: 'feature', id: 'updates' },
          { kind: 'ticket', id: 'updates/01' },
          { kind: 'feature', id: 'weg' }
        ]
      }),
      source(tickets)
    )
    expect(cards.map(({ title, found, progress }) => [title, found, progress])).toEqual([
      ['Launch', true, { done: 1, total: 2, discarded: 1 }],
      ['Updates', true, { done: 1, total: 1, discarded: 1 }],
      ['Prüfen', true, { done: 1, total: 1, discarded: 0 }],
      ['weg', false, { done: 0, total: 0, discarded: 0 }]
    ])
    expect(cards[0]?.members.map(({ title, progress }) => [title, progress.done, progress.total])).toEqual([
      ['Updates', 1, 1],
      ['Farm', 0, 1]
    ])
    expect(cards[2]?.tickets[0]).toMatchObject({ reference: 'updates #01', state: { word: 'erledigt' } })
  })

  it('zeigt veröffentlicht die ausgelieferten Tickets statt des Umfangs', () => {
    const cards = scopeCards(
      release({ status: 'released', scope: [{ kind: 'epic', id: 'launch' }], shipped: ['farm/01'] }),
      source(tickets)
    )
    expect(cards.map(({ kind, tickets: found }) => [kind, found[0]?.reference])).toEqual([['ticket', 'farm #01']])
  })

  it('nennt den Stand eines Tickets, solange das Release nicht veröffentlicht ist (D30)', () => {
    const stateIn = (status: 'planned' | 'cancelled' | 'released') =>
      scopeCards(
        release({ status, scope: [{ kind: 'ticket', id: 'farm/01' }], shipped: ['farm/01'] }),
        source(tickets)
      )[0]?.tickets[0]?.state?.word
    expect([stateIn('planned'), stateIn('cancelled'), stateIn('released')]).toEqual([
      'bereit für Agent',
      'bereit für Agent',
      undefined
    ])
  })
})

describe('Wörter', () => {
  it('nennt den Fortschritt mit den verworfenen und ohne Tickets, was fehlt', () => {
    expect(progressText({ done: 12, total: 30, discarded: 2 }, 'x')).toBe('12 von 30 Tickets erledigt · 2 verworfen')
    expect(progressText({ done: 0, total: 1, discarded: 0 }, 'x')).toBe('0 von 1 Ticket erledigt')
    expect(progressText({ done: 0, total: 0, discarded: 1 }, 'x')).toBe('1 verworfen')
    expect(progressText({ done: 0, total: 0, discarded: 0 }, emptyWord(release()))).toBe('Kein Umfang')
  })

  it('nennt veröffentlicht nur, wie viele Tickets ausgeliefert sind, ohne Tickets, was fehlt (D30)', () => {
    expect(progressText({ shipped: 4 }, 'x')).toBe('4 Tickets ausgeliefert')
    expect(progressText({ shipped: 1 }, 'x')).toBe('1 Ticket ausgeliefert')
    expect(progressText({ shipped: 0 }, emptyWord(release({ status: 'released' })))).toBe('Keine Tickets')
    const { progress } = en.workflow.releases
    expect([progress.shipped(1), progress.shipped(4)]).toEqual(['1 ticket shipped', '4 tickets shipped'])
  })

  it('nennt die Felder einer teilweise ungültigen Datei', () => {
    const file = readFile(
      '0.1.0.md',
      [
        'schema_version: 1',
        'version: "0.1.0"',
        'planned_release_date: "2026-02-30"',
        'status: released',
        'scope:',
        '  - epic: launch',
        '  - unbekannt: x'
      ].join('\n')
    )
    const problems = file.read.state === 'partly-invalid' ? file.read.problems : []
    const text = problemText(problems)
    expect(text).toMatch(/^Ungültig: /)
    for (const part of ['Zieldatum', 'Veröffentlicht am (fehlt)', 'Umfang (Eintrag 2)']) expect(text).toContain(part)
    expect(problemText([])).toBe('')
  })

  it('lehnt eine Version ab, die kein SemVer ist oder deren Datei es schon gibt', () => {
    const files = [{ fileName: '0.1.0-Beta.1.md' }]
    expect(versionProblem('', files)).toBeUndefined()
    expect(versionProblem('v0.2.0', files)).toBe('invalid-version')
    expect(versionProblem('0.1.0-beta.1', files)).toBe('exists')
    expect(versionProblem('0.1.0', files)).toBeUndefined()
  })
})
