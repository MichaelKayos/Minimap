import { describe, expect, it } from 'vitest'
import { queryPieces } from '@src/renderer/src/explorer/fuzzy'
import { matchText, rankByMatch } from '@src/renderer/src/search/match'

const marked = (text: string, input: string): string | undefined =>
  matchText(text, queryPieces(input))
    ?.parts.map(({ text, match }) => (match ? `[${text}]` : text))
    .join('')

describe('Unscharfer Abgleich mit Hervorhebung (suche/02, Q5)', () => {
  it('markiert ein Stück am Stück, auch mitten im Titel', () => {
    expect(marked('Neue Session', 'sess')).toBe('Neue [Sess]ion')
    expect(marked('Neues Terminal', 'TERM')).toBe('Neues [Term]inal')
  })

  it('markiert verstreute Buchstaben und mehrere Wörter in beliebiger Reihenfolge', () => {
    expect(marked('Feature Backlog', 'fb')).toBe('[F]eature [B]acklog')
    expect(marked('Ordner öffnen …', 'öffnen ordner')).toBe('[Ordner] [öffnen] …')
  })

  it('kein Treffer, wenn ein Stück fehlt; ohne Eingabe alles ohne Markierung', () => {
    expect(matchText('Neue Session', queryPieces('xyz'))).toBeUndefined()
    expect(matchText('Neue Session', [])).toEqual({ score: 0, parts: [{ text: 'Neue Session', match: false }] })
  })

  it('Umlaute aus zerlegter Eingabe passen zum Titel', () => {
    expect(marked('Ordner öffnen …', 'öff')).toBe('Ordner [öff]nen …')
  })

  it('reiht nach Punkten: Wortanfang und am Stück vor verstreut; gleiche Punkte behalten die Folge', () => {
    const titles = ['Unten teilen', 'Neue Session', 'Neues Terminal', 'Neue Session mit Optionen …']
    const ranked = rankByMatch(titles, (title) => title, queryPieces('neu'))
    expect(ranked.map(({ item }) => item)).toEqual(['Neue Session', 'Neues Terminal', 'Neue Session mit Optionen …'])
    expect(rankByMatch(titles, (title) => title, queryPieces('ses')).map(({ item }) => item)).toEqual([
      'Neue Session',
      'Neue Session mit Optionen …'
    ])
    expect(rankByMatch(titles, (title) => title, []).map(({ item }) => item)).toEqual(titles)
  })
})
