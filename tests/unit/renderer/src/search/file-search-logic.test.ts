import { describe, expect, it } from 'vitest'
import { queryPieces } from '../../../../../src/renderer/src/explorer/fuzzy'
import {
  activeHitId,
  countNote,
  enterOutcome,
  folderLabel,
  highlightedIndex,
  isSearching,
  pendingEnterAfter,
  scrollKey,
  searchHint,
  searchKey,
  steppedChoice,
  type SearchKeyPress
} from '../../../../../src/renderer/src/search/file-search-logic'
import type { FileHit } from '../../../../../src/renderer/src/search/file-index'
import { nameParts } from '../../../../../src/renderer/src/search/name-parts'
import type { SearchState } from '../../../../../src/renderer/src/search/search-messages'

const hit = (path: string): FileHit => ({ path, name: path.split('/').at(-1)! })
const state = (fields: Partial<SearchState> = {}): SearchState => ({
  input: 'a',
  hits: [],
  more: false,
  done: true,
  truncated: false,
  unreadable: 0,
  ...fields
})

describe('Hervorhebung im Namen', () => {
  const parts = (name: string, input: string) => nameParts(name, queryPieces(input))

  it('zeigt den Namen ungeteilt, solange nichts eingegeben ist', () => {
    expect(parts('README.md', '')).toEqual([{ text: 'README.md', match: false }])
  })

  it('hebt ein zusammenhängendes Stück hervor, ohne auf Groß- und Kleinschreibung zu achten', () => {
    expect(parts('README.md', 'read')).toEqual([
      { text: 'READ', match: true },
      { text: 'ME.md', match: false }
    ])
  })

  it('hebt verstreute Zeichen einzeln hervor und fasst Nachbarn zusammen', () => {
    expect(parts('navigation.ts', 'nvg')).toEqual([
      { text: 'n', match: true },
      { text: 'a', match: false },
      { text: 'v', match: true },
      { text: 'i', match: false },
      { text: 'g', match: true },
      { text: 'ation.ts', match: false }
    ])
  })

  it('markiert mehrere Stücke unabhängig voneinander', () => {
    expect(
      parts('plan.canvas', 'pl cvs')
        .filter((part) => part.match)
        .map((part) => part.text)
        .join('')
    ).toBe('plcvs')
  })

  it('markiert nichts, wenn ein Stück nur im Pfad passt', () => {
    expect(parts('README.md', 'viele')).toEqual([{ text: 'README.md', match: false }])
    // Ein halb passendes Stück bleibt unmarkiert.
    expect(parts('abc', 'axz')).toEqual([{ text: 'abc', match: false }])
  })

  it('zeigt Zeichen, die nicht ins Terminal dürfen, als Ersatzzeichen', () => {
    expect(parts('a\nb', '')).toEqual([{ text: 'a�b', match: false }])
  })

  it('findet zerlegte Umlaute wie zusammengesetzte', () => {
    expect(parts('Übung.md', 'übung')[0]).toEqual({ text: 'Übung', match: true })
    expect(parts('Übung.md', 'übung')[0]).toEqual({ text: 'Übung', match: true })
  })

  it('lässt Namen unmarkiert, deren Kleinschreibung länger wird', () => {
    expect(parts('İstanbul', 'i')).toEqual([{ text: 'İstanbul', match: false }])
  })

  it('geht mit Zeichen außerhalb der Grundebene um', () => {
    expect(parts('😀a.md', 'a')).toEqual([
      { text: '😀', match: false },
      { text: 'a', match: true },
      { text: '.md', match: false }
    ])
  })
})

describe('Ordner eines Treffers', () => {
  it('zeigt die Umgebung selbst als ./', () => {
    expect(folderLabel('')).toBe('./')
    expect(folderLabel('viele/unter')).toBe('viele/unter')
    expect(folderLabel('a\nb')).toBe('a�b')
  })
})

describe('Markierung', () => {
  const hits = [hit('a'), hit('b'), hit('c')]

  it('steht auf dem gewählten Treffer, sonst auf dem besten', () => {
    expect(highlightedIndex(hits, 'c')).toBe(2)
    expect(highlightedIndex(hits, undefined)).toBe(0)
    expect(highlightedIndex(hits, 'weg')).toBe(0)
    expect(highlightedIndex([], 'a')).toBe(0)
  })

  it('wandert rundum', () => {
    expect(steppedChoice(hits, 0, 1)).toBe('b')
    expect(steppedChoice(hits, 2, 1)).toBe('a')
    expect(steppedChoice(hits, 0, -1)).toBe('c')
  })

  it('bleibt ohne Treffer stehen', () => {
    expect(steppedChoice([], 0, 1)).toBeUndefined()
  })

  it('scrollt neu, wenn Eingabe, Markierung oder Treffer darunter wechseln', () => {
    const base = scrollKey('a', 0, hits)
    expect(scrollKey('a', 0, hits)).toBe(base)
    expect(scrollKey('ab', 0, hits)).not.toBe(base)
    expect(scrollKey('a', 1, hits)).not.toBe(base)
    expect(scrollKey('a', 0, [hit('z'), ...hits])).not.toBe(base)
    expect(scrollKey(undefined, 0, [])).toBeTypeOf('string')
  })
})

describe('Tasten der Suche', () => {
  const press = (fields: Partial<SearchKeyPress>): SearchKeyPress => ({
    key: '',
    isComposing: false,
    repeat: false,
    inField: true,
    ...fields
  })

  it('schließt mit Esc, auch außerhalb des Felds', () => {
    expect(searchKey(press({ key: 'Escape' }))).toEqual({ action: 'close', swallowed: true })
    expect(searchKey(press({ key: 'Escape', inField: false }))).toEqual({ action: 'close', swallowed: true })
  })

  it('wählt mit den Pfeilen und öffnet mit Enter, aber nur im Feld', () => {
    expect(searchKey(press({ key: 'ArrowDown' })).action).toBe('next')
    expect(searchKey(press({ key: 'ArrowUp' })).action).toBe('previous')
    expect(searchKey(press({ key: 'Enter' })).action).toBe('enter')
    for (const key of ['ArrowDown', 'ArrowUp', 'Enter']) {
      expect(searchKey(press({ key, inField: false }))).toEqual({ action: undefined, swallowed: false })
    }
  })

  it('öffnet bei gehaltenem Enter nur einmal, verschluckt die Wiederholung aber', () => {
    expect(searchKey(press({ key: 'Enter', repeat: true }))).toEqual({ action: undefined, swallowed: true })
  })

  it('lässt Tasten im Eingabemodus und Buchstaben in Ruhe', () => {
    expect(searchKey(press({ key: 'Escape', isComposing: true }))).toEqual({ action: undefined, swallowed: false })
    expect(searchKey(press({ key: 'Enter', isComposing: true })).swallowed).toBe(false)
    expect(searchKey(press({ key: 'a' }))).toEqual({ action: undefined, swallowed: false })
  })
})

describe('Enter vor den Treffern', () => {
  it('öffnet den markierten Treffer', () => {
    expect(enterOutcome(hit('a'), state())).toEqual({ open: hit('a') })
  })

  it('merkt sich Enter, solange die Suche noch läuft, und verwirft es danach', () => {
    expect(enterOutcome(undefined, state({ done: false }))).toEqual({ pending: true })
    expect(enterOutcome(undefined, undefined)).toEqual({ pending: true })
    expect(enterOutcome(undefined, state({ done: true }))).toEqual({ pending: false })
  })

  it('öffnet das wartende Enter, sobald Treffer zur Eingabe da sind', () => {
    expect(pendingEnterAfter(true, state({ hits: [hit('a')], done: false }), 'a')).toBe('open')
  })

  it('wartet weiter, solange nichts da ist und die Suche läuft, und gibt danach auf', () => {
    expect(pendingEnterAfter(true, state({ done: false }), 'a')).toBe('wait')
    expect(pendingEnterAfter(true, state({ done: true }), 'a')).toBe('drop')
  })

  it('ignoriert Stände zu einer anderen Eingabe und ohne wartendes Enter', () => {
    expect(pendingEnterAfter(true, state({ input: 'ab', hits: [hit('a')] }), 'a')).toBe('none')
    expect(pendingEnterAfter(false, state({ hits: [hit('a')] }), 'a')).toBe('none')
  })
})

describe('Hinweis unter den Treffern', () => {
  it('nennt den Ausfall vor allem anderen', () => {
    expect(searchHint(true, state(), state())).toBe('failed')
  })

  it('sagt „aktualisieren“, wenn ein Stand da ist, aber zu einer früheren Eingabe', () => {
    expect(searchHint(false, state({ input: 'a' }), undefined)).toBe('updating')
  })

  it('sagt „lesen“, solange nichts da ist oder die Suche läuft', () => {
    expect(searchHint(false, undefined, undefined)).toBe('reading')
    expect(searchHint(false, state({ done: false }), state({ done: false }))).toBe('reading')
  })

  it('sagt „keine Datei passt“ erst, wenn alles gelesen ist und nichts passt', () => {
    expect(searchHint(false, state(), state())).toBe('noMatch')
  })

  it('schweigt bei Treffern', () => {
    expect(searchHint(false, state({ hits: [hit('a')] }), state({ hits: [hit('a')] }))).toBeUndefined()
  })
})

describe('Anzeige der Suche', () => {
  it('nennt den markierten Treffer nur mit Treffern', () => {
    expect(activeHitId(0, 0)).toBeUndefined()
    expect(activeHitId(3, 2)).toBe('file-hit-2')
  })
  it('sucht, bis die Treffer zur Eingabe fertig sind, außer bei Ausfall', () => {
    expect(isSearching(false, undefined)).toBe(true)
    expect(isSearching(false, state({ done: false }))).toBe(true)
    expect(isSearching(false, state({ done: true }))).toBe(false)
    expect(isSearching(true, undefined)).toBe(false)
  })
  it('zählt die ersten Treffer oder alle, ohne Treffer zur Eingabe nichts', () => {
    expect(countNote(undefined)).toBeUndefined()
    expect(countNote(state({ more: true }))).toBe('firstHits')
    expect(countNote(state({ more: false }))).toBe('fileCount')
  })
})
