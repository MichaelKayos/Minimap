import { describe, expect, it } from 'vitest'
import { trackShellTitle, withoutQueries } from '@src/main/terminal/escape-sequences'

describe('Abfragen an das Terminal im Puffer einer Shell (terminal/48)', () => {
  it.each([
    ['DA1', '\x1b[c'],
    ['DA1 mit Parameter', '\x1b[0c'],
    ['DA2', '\x1b[>c'],
    ['DA2 mit Parameter', '\x1b[>0c'],
    ['DA3', '\x1b[=c'],
    ['DSR Status', '\x1b[5n'],
    ['DSR Cursor', '\x1b[6n'],
    ['DECXCPR', '\x1b[?6n'],
    ['OSC 10 mit BEL', '\x1b]10;?\x07'],
    ['OSC 11 mit ST', '\x1b]11;?\x1b\\'],
    ['OSC 12', '\x1b]12;?\x07'],
    ['OSC 4', '\x1b]4;1;?\x07']
  ])('%s fällt weg', (_, query) => {
    expect(withoutQueries(`a${query}b`)).toBe('ab')
  })

  it.each([
    ['Farbe', '\x1b[31m'],
    ['Cursor', '\x1b[2;5H'],
    ['private Betriebsart', '\x1b[?1049h'],
    ['Titel', '\x1b]0;titel\x07'],
    ['Farbe setzen', '\x1b]11;#000000\x07'],
    ['Antwort auf DA1', '\x1b[?1;2c']
  ])('%s bleibt', (_, kept) => {
    expect(withoutQueries(`a${kept}b`)).toBe(`a${kept}b`)
  })

  it('eine unvollständige Folge am Ende bleibt, wie sie ist', () => {
    expect(withoutQueries('a\x1b[6n\x1b[')).toBe('a\x1b[')
    expect(withoutQueries('a\x1b]11;?')).toBe('a\x1b]11;?')
  })

  it('mehrere Abfragen hintereinander und Text dazwischen', () => {
    expect(withoutQueries('\x1b[c\x1b[>c1\x1b]10;?\x1b\\2\x1b[6n')).toBe('12')
  })
})

describe('Der Titel aus OSC 0 und 2 (terminal/47)', () => {
  it('der letzte, mit BEL oder ST beendet; OSC 1 und unvollständige zählen nicht', () => {
    const titles = trackShellTitle()
    titles.push('ohne\x1b]1;symbol\x07\x1b]0;halb')
    expect(titles.latest()).toBeUndefined()
    titles.push('\x1b]0;eins\x07x\x1b]2;zwei\x1b\\')
    expect(titles.latest()).toBe('zwei')
  })

  it('ignoriert einen übergroßen Titel auch in einem Stück', () => {
    const titles = trackShellTitle()
    titles.push('\x1b]0;aktueller Titel\x07')
    titles.push('\x1b]2;' + 'x'.repeat(10_000) + '\x07')
    expect(titles.latest()).toBe('aktueller Titel')
  })
})
