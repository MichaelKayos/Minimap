import { describe, expect, it, vi } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { SearchHit } from '@src/renderer/src/search/app-search'
import { ticketSource, type TicketSearchData } from '@src/renderer/src/search/sources/tickets'
import { feature, ticket } from '@tests/unit/builders'

const de = messagesFor('de')
const signal = new AbortController().signal

function source(fields: Partial<TicketSearchData> = {}) {
  const open = { ticket: vi.fn(), feature: vi.fn(), epic: vi.fn() }
  const data: TicketSearchData = {
    messages: de,
    epics: [{ id: 'suche-epic', title: 'Suche überall' }],
    features: [feature({ id: 'suche', title: 'Suche' }), feature({ id: 'board', title: 'Board' })],
    tickets: [
      ticket({ path: 't/suche/03.md', feature: 'suche', number: '03', title: 'Quellen der Suche' }),
      ticket({ path: 't/suche/42.md', feature: 'suche', number: '42', title: 'Suchfeld weg', status: 'resolved' }),
      ticket({ path: 't/board/42.md', feature: 'board', number: '42', title: 'Spalten' }),
      ticket({ path: 't/board/07.md', feature: 'board', number: '07', title: 'Suche archiviert', status: 'archived' })
    ],
    ...fields
  }
  return { open, tickets: ticketSource({ read: () => data, open }) }
}
const run = (query: string): SearchHit[] => source().tickets.search(query, signal) as SearchHit[]
const text = ({ number, parts }: SearchHit): string =>
  (number ? `${number.text} ` : '') + parts.map((part) => part.text).join('')

describe('Quelle „Tickets“ (suche/03, Q12, Q25)', () => {
  it('findet Epics, Features und Tickets über den Titel; archivierte Tickets fehlen, geschlossene stehen hinten', () => {
    const hits = run('such')
    expect(hits.map(({ id }) => id)).toEqual([
      'epic:suche-epic',
      'feature:suche',
      'ticket:t/suche/03.md',
      'ticket:t/suche/42.md'
    ])
    expect(hits.map(({ icon }) => icon)).toEqual(['layers', 'board', 'ticket', 'ticket'])
    expect(hits.map(({ context }) => context)).toEqual(['Epic', 'Feature', 'Suche', 'Suche'])
    expect(hits[3]).toMatchObject({ faded: true, status: { word: 'geschlossen', tone: 'status-ended' } })
    expect(text(hits[2]!)).toBe('#03 Quellen der Suche')
  })

  it('eine Zahl trifft die Nummer in jedem Feature, numerisch verglichen', () => {
    expect(run('42').map(({ id }) => id)).toEqual(['ticket:t/board/42.md', 'ticket:t/suche/42.md'])
    expect(run('3').map(({ id }) => id)).toEqual(['ticket:t/suche/03.md'])
    expect(run('3')[0]!.number).toEqual({ text: '#03', match: true })
  })

  it('öffnet wie ein Klick: Ticket über den Pfad, Feature im Board, Epic auf seiner Seite', () => {
    const { tickets, open } = source()
    const hits = tickets.search('such', signal) as SearchHit[]
    for (const hit of hits.slice(0, 3)) tickets.open(hit, 'here')
    expect(open.epic).toHaveBeenCalledWith('suche-epic')
    expect(open.feature).toHaveBeenCalledWith('suche')
    expect(open.ticket).toHaveBeenCalledWith('t/suche/03.md')
  })
})
