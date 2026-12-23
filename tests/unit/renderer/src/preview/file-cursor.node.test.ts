import { describe, expect, it } from 'vitest'
import { cursorAt, withCursor } from '@src/renderer/src/preview/file-cursor'

describe('Zeile und Auswahl einer Datei für die Ansicht (agenten-zugriff/05)', () => {
  const text = 'eins\nzwei\ndrei\nvier'

  it('nennt die Zeile der Schreibmarke ab eins, ohne Auswahl', () => {
    expect(cursorAt(text, 0, 0)).toEqual({ line: 1 })
    expect(cursorAt(text, 7, 7)).toEqual({ line: 2 })
    expect(cursorAt(text, text.length, text.length)).toEqual({ line: 4 })
  })

  it('nennt die Auswahl als Zeilen von oben nach unten, gleich in welche Richtung markiert', () => {
    expect(cursorAt(text, 2, 12)).toEqual({ line: 3, selection: { from: 1, to: 3 } })
    expect(cursorAt(text, 12, 2)).toEqual({ line: 1, selection: { from: 1, to: 3 } })
  })

  it('zählt die Zeile nicht mit, an deren Anfang die Auswahl endet', () => {
    expect(cursorAt(text, 0, 5)).toEqual({ line: 2, selection: { from: 1, to: 1 } })
  })

  it('zählt Zeilen mit Windows-Zeilenenden wie mit LF', () => {
    expect(cursorAt('a\r\nb\r\nc', 3, 7)).toEqual({ line: 3, selection: { from: 2, to: 3 } })
  })

  it('ergänzt nur die Ansicht einer Datei, alles andere bleibt, wie es ist', () => {
    const file = { kind: 'file', entry: 'src/a.ts' } as const
    expect(withCursor(file, { line: 3, selection: { from: 2, to: 4 } })).toEqual({
      ...file,
      line: 3,
      selection: { from: 2, to: 4 }
    })
    expect(withCursor(file, { line: 3 })).toEqual({ ...file, line: 3 })
    expect(withCursor(file, undefined)).toEqual(file)
    const page = { kind: 'page', page: 'settings' } as const
    expect(withCursor(page, { line: 3 })).toEqual(page)
  })
})
