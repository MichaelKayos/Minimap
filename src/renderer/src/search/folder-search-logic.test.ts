import { describe, expect, it } from 'vitest'
import {
  fieldText,
  hitsNote,
  isListOpen,
  resolution,
  SHOWN_FOLDER_HITS,
  steppedHighlight
} from './folder-search-logic'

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
    expect(resolution('do', false, 'docs')).toEqual({ kind: 'pick', folder: 'docs' })
    expect(resolution('', true, 'docs')).toEqual({ kind: 'pick', folder: 'docs' })
    // Die Umgebung selbst ist der leere Pfad.
    expect(resolution('', true, '')).toEqual({ kind: 'pick', folder: '' })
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
