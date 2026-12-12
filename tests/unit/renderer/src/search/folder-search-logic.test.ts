import { describe, expect, it } from 'vitest'
import {
  comboboxKey,
  fieldText,
  hitsHints,
  hitsNote,
  listAria,
  isListOpen,
  resolution,
  SHOWN_FOLDER_HITS,
  steppedHighlight
} from '@src/renderer/src/search/folder-search-logic'

describe('Ordnersuche', () => {
  it('wandert rundum und bleibt ohne Treffer stehen', () => {
    expect(steppedHighlight(0, 1, 3)).toBe(1)
    expect(steppedHighlight(2, 1, 3)).toBe(0)
    expect(steppedHighlight(0, -1, 3)).toBe(2)
    expect(steppedHighlight(0, 1, 0)).toBeUndefined()
  })

  it('öffnet die Liste nur mit Fokus und während der Suche', () => {
    expect(isListOpen(true, '')).toBe(true)
    expect(isListOpen(true, undefined)).toBe(false)
    expect(isListOpen(false, 'a')).toBe(false)
  })

  it('zeigt im Feld die Eingabe, sonst den gewählten Ordner', () => {
    expect(fieldText('doc', 'Umgebung')).toBe('doc')
    expect(fieldText('', 'Umgebung')).toBe('')
    expect(fieldText(undefined, 'Umgebung')).toBe('Umgebung')
  })

  it('behält den alten Ordner, wenn nichts eingegeben und nichts gewählt wurde', () => {
    expect(resolution(undefined, false, undefined)).toEqual({ kind: 'keep' })
    expect(resolution('', false, 'docs')).toEqual({ kind: 'keep' })
  })

  it('nimmt den markierten Treffer, sobald etwas eingegeben oder mit Pfeilen gewählt wurde', () => {
    expect(resolution('do', false, 'docs')).toEqual({ kind: 'pick', hit: 'docs' })
    expect(resolution('', true, 'docs')).toEqual({ kind: 'pick', hit: 'docs' })
    // Die Umgebung selbst ist der leere Pfad.
    expect(resolution('', true, '')).toEqual({ kind: 'pick', hit: '' })
  })

  it('gilt als ungültig, wenn nichts passt', () => {
    expect(resolution('zzz', false, undefined)).toEqual({ kind: 'invalid' })
    expect(resolution('', true, undefined)).toEqual({ kind: 'invalid' })
  })

  it('nennt unter den Treffern, dass keiner passt oder dass es nur die ersten sind', () => {
    expect(hitsNote(0)).toBe('noMatch')
    expect(hitsNote(1)).toBeUndefined()
    expect(hitsNote(SHOWN_FOLDER_HITS - 1)).toBeUndefined()
    expect(hitsNote(SHOWN_FOLDER_HITS)).toBe('firstHits')
  })
})

describe('hitsHints', () => {
  it('sagt ohne Treffer „keiner passt“ an, als Ziel der Beschreibung', () => {
    expect(hitsHints(0, false)).toEqual([{ kind: 'noMatch', id: 'folder-search-hint', role: 'status' }])
  })
  it('nennt bei voller Liste die ersten Treffer und danach zu viele Ordner', () => {
    expect(hitsHints(SHOWN_FOLDER_HITS, true)).toEqual([{ kind: 'firstHits' }, { kind: 'tooManyFolders' }])
  })
  it('zeigt bei wenigen Treffern nur, ob die Liste gekürzt ist', () => {
    expect(hitsHints(3, false)).toEqual([])
    expect(hitsHints(3, true)).toEqual([{ kind: 'tooManyFolders' }])
  })
})

describe('listAria', () => {
  it('zeigt bei geschlossener Liste auf nichts', () => {
    expect(listAria(false, true, 3, 0)).toEqual({})
  })
  it('zeigt bei Treffern auf die Liste und den markierten', () => {
    expect(listAria(true, true, 3, 2)).toEqual({ controls: 'folder-hits', activeDescendant: 'folder-hit-2' })
  })
  it('zeigt ohne Treffer auf den Hinweis, auf die Liste nur wenn gelesen', () => {
    expect(listAria(true, true, 0, 0)).toEqual({ controls: 'folder-hits', describedBy: 'folder-search-hint' })
    expect(listAria(true, false, 0, 0)).toEqual({ describedBy: 'folder-search-hint' })
  })
})

describe('comboboxKey', () => {
  const key = (name: string, extra: Partial<KeyboardEvent> = {}) =>
    comboboxKey({ key: name, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...extra })

  it('kennt Pfeile und Esc, auch mit Zusatztaste', () => {
    expect(key('ArrowDown')).toBe('down')
    expect(key('ArrowUp', { shiftKey: true })).toBe('up')
    expect(key('Escape')).toBe('escape')
  })

  it('wählt mit Enter nur ohne Zusatztaste', () => {
    expect(key('Enter')).toBe('enter')
    expect(key('Enter', { ctrlKey: true })).toBeUndefined()
    expect(key('Enter', { metaKey: true })).toBeUndefined()
  })

  it('übergeht andere Tasten', () => {
    expect(key('a')).toBeUndefined()
    expect(key('constructor')).toBeUndefined()
  })
})
