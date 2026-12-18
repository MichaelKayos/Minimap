import { describe, expect, it, vi } from 'vitest'
import type { RecentItem } from '@src/shared/recent-items'
import type { SearchHit } from '@src/renderer/src/search/app-search'
import { openedViaSearch, recentGroups, type RecentHitsOf } from '@src/renderer/src/search/sources/recent'

const item = (kind: RecentItem['kind'], id: string, openedAt: number): RecentItem => ({ kind, id, openedAt })
const hit = (source: SearchHit['source'], id: string, fields: Partial<SearchHit> = {}): SearchHit => ({
  id,
  source,
  parts: [{ text: id, match: false }],
  icon: 'arrow',
  ...fields
})

/** Was die Quellen ohne Eingabe zeigen: Session s1 (archiviert), Ticket 05, Feature suche und Chat c1. */
const live = {
  sessions: [hit('sessions', 's1', { faded: true, status: { word: 'archiviert', tone: '' }, beside: false })],
  tickets: [hit('tickets', 'ticket:.scratch/suche/issues/05.md'), hit('tickets', 'feature:suche')],
  chats: [hit('chats', 'c1')]
}
const hitsOf: RecentHitsOf = (source) => live[source]

describe('recentGroups (suche/05)', () => {
  it('ordnet je Kategorie in fester Folge, das Neueste zuerst, Verschwundenes fällt still weg', () => {
    const groups = recentGroups(
      [
        item('file', 'docs/a.md', 1),
        item('session', 'weg', 9),
        item('chat', 'c1', 2),
        item('feature', 'suche', 3),
        item('ticket', '.scratch/suche/issues/05.md', 4),
        item('session', 's1', 5),
        item('action', 'save', 8),
        item('file', 'README.md', 6)
      ],
      hitsOf
    )
    expect(groups.map(({ id, hits }) => [id, hits.map(({ id: one }) => one)])).toEqual([
      ['sessions', ['s1']],
      ['tickets', ['ticket:.scratch/suche/issues/05.md', 'feature:suche']],
      ['files', ['README.md', 'docs/a.md']],
      ['chats', ['c1']]
    ])
  })

  it('nimmt Sessions, Tickets und Chats als Treffer ihrer Quelle, so wie sie dort stehen und öffnen', () => {
    const [sessions, tickets, , chats] = recentGroups(
      [
        item('session', 's1', 4),
        item('ticket', '.scratch/suche/issues/05.md', 3),
        item('file', 'docs/a.md', 2),
        item('chat', 'c1', 1)
      ],
      hitsOf
    )
    expect(sessions!.hits[0]).toBe(live.sessions[0])
    expect(tickets!.hits[0]).toBe(live.tickets[0])
    expect(chats!.hits[0]).toBe(live.chats[0])
  })

  it('zeigt eine Datei mit Namen, Ordner als Kontext und daneben zu öffnen', () => {
    const [files] = recentGroups([item('file', 'docs/a.md', 2), item('file', 'README.md', 1)], hitsOf)
    expect(files!.hits).toEqual([
      {
        id: 'docs/a.md',
        source: 'files',
        parts: [{ text: 'a.md', match: false }],
        icon: 'file',
        glyph: { file: 'a.md' },
        context: 'docs',
        beside: true
      },
      expect.not.objectContaining({ context: expect.anything() })
    ])
  })

  it('zeigt Steuerzeichen in Name und Ordner wie unter „Dateien“ als „�“', () => {
    const [files] = recentGroups([item('file', 'do\u0007cs/a‮b.md', 1)], hitsOf)
    expect(files!.hits[0]).toMatchObject({
      id: 'do\u0007cs/a‮b.md',
      parts: [{ text: 'a�b.md', match: false }],
      context: 'do�cs'
    })
  })

  it('fragt jede Quelle höchstens einmal und nur, wenn sie gebraucht wird', () => {
    const spy = vi.fn(hitsOf)
    recentGroups([item('session', 's1', 3), item('session', 'weg', 2), item('file', 'a.md', 1)], spy)
    expect(spy).toHaveBeenCalledExactlyOnceWith('sessions')
  })

  it('zeigt höchstens fünf je Kategorie und keine leere Gruppe', () => {
    const files = Array.from({ length: 8 }, (_, index) => item('file', `${index}.md`, index))
    const groups = recentGroups(files, hitsOf)
    expect(groups).toHaveLength(1)
    expect(groups[0]!.hits.map(({ id }) => id)).toEqual(['7.md', '6.md', '5.md', '4.md', '3.md'])
    expect(recentGroups([], hitsOf)).toEqual([])
  })
})

describe('openedViaSearch', () => {
  it('zählt Aktionen; den Rest melden die Stores selbst', () => {
    expect(openedViaSearch({ source: 'actions', id: 'save' })).toEqual({ kind: 'action', id: 'save' })
    expect(openedViaSearch({ source: 'chats', id: 'c1' })).toBeUndefined()
    expect(openedViaSearch({ source: 'files', id: 'a.md' })).toBeUndefined()
  })
})
