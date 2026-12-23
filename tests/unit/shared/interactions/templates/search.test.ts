// Ticket 13: Suche im lokalen Katalog nach dem Ziel des Nutzers, ohne Modell. Lernen findet das Quiz, Prüfen den
// Bericht, Entscheiden die Entscheidungsvorlagen; das Ziel filtert, Umlaute und Groß-/Kleinschreibung zählen nicht.
import { describe, expect, it } from 'vitest'
import { STANDARD_TEMPLATES } from '@src/shared/interactions/templates'
import { hasSearchWords, normalizeSearch, searchTemplates } from '@src/shared/interactions/templates/search'

const ids = (query?: string, goal?: 'decision' | 'quiz' | 'report') =>
  searchTemplates(STANDARD_TEMPLATES, { query, goal }).map((template) => template.id)

describe('searchTemplates', () => {
  it('ohne Anfrage liefert sie den ganzen Katalog in seiner Reihenfolge', () => {
    expect(ids()).toEqual(STANDARD_TEMPLATES.map((template) => template.id))
    expect(ids('  ')).toHaveLength(11)
  })

  it.each([
    ['Ich möchte das Gelernte mit einem Selbsttest üben', 'quiz'],
    ['learn the API with a practice test', 'quiz'],
    ['Befunde des Reviews mit Belegen prüfen', 'report'],
    ['audit findings with evidence', 'report'],
    ['Zwischen zwei Optionen entscheiden', 'decision'],
    ['Prioritäten der Plattformen festlegen', 'ranking'],
    ['Alternativen nach gewichteten Kriterien abwägen', 'matrix'],
    ['Vorher und nachher einer Änderung', 'diff']
  ])('„%s“ empfiehlt %s zuerst', (query, first) => {
    expect(ids(query)[0]).toBe(first)
  })

  it('unterscheidet Entscheidungen, Quiz und Bericht über das Ziel', () => {
    expect(ids(undefined, 'quiz')).toEqual(['quiz'])
    expect(ids(undefined, 'report')).toEqual(['report'])
    expect(ids(undefined, 'decision')).toHaveLength(9)
    expect(ids('quiz', 'decision')).toEqual([])
  })

  it('lässt Vorlagen ohne Treffer weg', () => {
    expect(ids('xylophon')).toEqual([])
  })

  it('kurze Wörter zählen nur genau, nicht als Wortanfang', () => {
    expect(ids('pros and cons')).toEqual([])
    expect(ids('des ein vor')).toEqual([])
    expect(ids('Vor- und Nachteile abwägen')[0]).toBe('matrix')
  })

  it('erkennt, ob eine Anfrage ein zählendes Wort hat', () => {
    expect(hasSearchWords('UI')).toBe(false)
    expect(hasSearchWords(undefined)).toBe(false)
    expect(hasSearchWords('Quiz')).toBe(true)
  })

  it('normalisiert Umlaute, ß und Großschreibung', () => {
    expect(normalizeSearch('Größe ÄNDERN')).toBe('grosse andern')
    expect(ids('ÄNDERUNG')[0]).toBe('diff')
  })
})
