import { describe, expect, it } from 'vitest'
import { queryPieces } from '../../../../../src/renderer/src/explorer/fuzzy'
import { nameParts } from '../../../../../src/renderer/src/search/name-parts'

const marked = (filename: string, query: string): string =>
  nameParts(filename, queryPieces(query))
    .map(({ text, match }) => (match ? `[${text}]` : text))
    .join('')

describe('nameParts', () => {
  it('lässt den Namen ohne Eingabe ungeteilt', () => {
    expect(nameParts('readme.md', [])).toEqual([{ text: 'readme.md', match: false }])
  })

  it('markiert ein zusammenhängendes Stück, gleich welcher Schreibung', () => {
    expect(nameParts('ReadMe.md', ['adm'])).toEqual([
      { text: 'Re', match: false },
      { text: 'adM', match: true },
      { text: 'e.md', match: false }
    ])
  })

  it('markiert verstreute Buchstaben in Folge, mehrere Stücke und angrenzende Treffer zusammen', () => {
    expect(marked('file-index.ts', 'fix')).toBe('[fi]le-inde[x].ts')
    expect(marked('file-index.ts', 'file ts')).toBe('[file]-index.[ts]')
    expect(marked('file-index.ts', 'fi le')).toBe('[file]-index.ts')
  })

  it('markiert nichts von einem Stück, das nur im Pfad passt', () => {
    expect(marked('index.ts', 'src')).toBe('index.ts')
    expect(marked('index.ts', 'src ind')).toBe('[ind]ex.ts')
  })

  it('markiert nichts, wenn Kleinschreiben den Namen länger macht', () => {
    expect(nameParts('İndex.ts', ['index'])).toEqual([{ text: 'İndex.ts', match: false }])
  })

  it('zählt Zeichen außerhalb der Grundebene richtig', () => {
    expect(marked('😀abc.md', 'b')).toBe('😀a[b]c.md')
    expect(marked('😀abc.md', '😀a')).toBe('[😀a]bc.md')
    expect(marked('x😀abc.md', '😀b')).toBe('x[😀]a[b]c.md')
  })

  it('zeigt Steuerzeichen nicht', () => {
    expect(marked('a‮b.md', 'b')).toBe('a�[b].md')
  })
})
