import { describe, expect, it, vi } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { Session } from '@src/shared/session'
import type { SearchHit } from '@src/renderer/src/search/app-search'
import { sessionSource, type SessionSearchData } from '@src/renderer/src/search/sources/sessions'
import { RECENT_ENDED_MS } from '@src/renderer/src/sessions/session-tree'
import { feature, session, ticket } from '@tests/unit/builders'

const de = messagesFor('de')
const signal = new AbortController().signal
const NOW = 100 * RECENT_ENDED_MS

function source(fields: Partial<SessionSearchData> = {}) {
  const open = vi.fn()
  const data: SessionSearchData = {
    messages: de,
    sessions: [],
    tickets: [],
    features: [],
    now: NOW,
    openable: () => true,
    ...fields
  }
  return { open, source: sessionSource({ read: () => data, open }) }
}
const search = (fields: Partial<SessionSearchData>, query = ''): SearchHit[] =>
  source(fields).source.search(query, signal) as SearchHit[]

describe('Quelle „Sessions“ (suche/03, Q16)', () => {
  it('findet Sessions unscharf über den Titel, die passenden Stellen markiert', () => {
    const hits = search(
      { sessions: [session({ id: 'a', title: 'Suche bauen' }), session({ id: 'b', title: 'Board aufräumen' })] },
      'such'
    )
    expect(hits.map(({ id }) => id)).toEqual(['a'])
    expect(hits[0]!.parts[0]).toEqual({ text: 'Such', match: true })
  })

  it('ohne Eingabe alle, die jüngste zuerst', () => {
    const hits = search({
      sessions: [
        session({ id: 'alt', title: 'Alt', lastActivity: NOW - 3000 }),
        session({ id: 'neu', title: 'Neu', lastActivity: NOW - 10 })
      ]
    })
    expect(hits.map(({ id }) => id)).toEqual(['neu', 'alt'])
  })

  it('archivierte und vor mehr als sieben Tagen beendete stehen hinten, zurückgenommen und mit Wort', () => {
    const hits = search(
      {
        sessions: [
          session({ id: 'archiv', title: 'Spike Archiv', archived: true, status: 'ended', lastActivity: NOW }),
          session({ id: 'alt', title: 'Spike alt', status: 'ended', lastActivity: NOW - RECENT_ENDED_MS - 1 }),
          session({ id: 'frisch', title: 'Spike frisch', status: 'ended', lastActivity: NOW - 5 }),
          session({ id: 'läuft', title: 'Spike läuft', status: 'running', lastActivity: NOW - 9000 })
        ]
      },
      'spike'
    )
    expect(hits.map(({ id }) => id)).toEqual(['frisch', 'läuft', 'archiv', 'alt'])
    expect(hits.map(({ faded }) => faded)).toEqual([false, false, true, true])
    expect(hits[2]!.status).toEqual({ word: 'archiviert', tone: 'status-ended' })
    expect(hits[3]!.status).toEqual({ word: 'beendet', tone: 'status-ended' })
    expect(hits[1]).toMatchObject({
      glyph: { dot: 'status-running' },
      status: { word: 'läuft', tone: 'status-running' }
    })
  })

  it('rechts das Ticket mit Feature, sonst das Feature, sonst „Ohne Ticket“; auch über eine frühere ID', () => {
    const hits = search({
      sessions: [
        session({ id: 'neu', title: 'Am Ticket', replaces: ['vorher'], lastActivity: 3 }),
        session({ id: 'f', title: 'Am Feature', lastActivity: 2 }),
        session({ id: 'lose', title: 'Lose', lastActivity: 1 })
      ],
      tickets: [ticket({ number: '07', sessions: ['vorher'] })],
      features: [feature({ title: 'Suche', sessions: ['f', 'neu'] })]
    })
    expect(hits.map(({ context }) => context)).toEqual(['Suche › #07', 'Suche', 'Ohne Ticket'])
  })

  it('daneben nur, was sich öffnen lässt; Öffnen gibt die Session mit dem Modus weiter', () => {
    const offen = session({ id: 'offen', title: 'Offen', location: 'app' })
    const fremd = session({ id: 'fremd', title: 'Fremd' })
    const { source: sessions, open } = source({
      sessions: [offen, fremd],
      openable: (one: Session) => one.location !== undefined
    })
    const hits = sessions.search('', signal) as SearchHit[]
    expect(hits.map(({ id, beside }) => [id, beside])).toEqual([
      ['offen', true],
      ['fremd', false]
    ])
    sessions.open(hits[0]!, 'beside')
    expect(open).toHaveBeenCalledWith(offen, 'beside')
  })
})
