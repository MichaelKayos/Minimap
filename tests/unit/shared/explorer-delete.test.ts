import { describe, expect, it } from 'vitest'
import {
  affectedBy,
  collapseSelection,
  isWithin,
  listed,
  nextFocus,
  rangeOf,
  sensitiveIn
} from '../../../src/shared/explorer-delete'

describe('collapseSelection', () => {
  it('zählt Einträge in einem ebenfalls gewählten Ordner nicht mit', () => {
    expect(collapseSelection(['src/a.ts', 'src', 'docs/b.md', 'src/tief/c.ts'])).toEqual(['src', 'docs/b.md'])
  })

  it('verwirft doppelte Einträge und die Umgebung selbst', () => {
    expect(collapseSelection(['a.md', '', 'a.md', 'b.md'])).toEqual(['a.md', 'b.md'])
  })

  it('verwechselt keine Namen mit gleichem Anfang', () => {
    expect(collapseSelection(['src', 'src-alt/x.ts', 'src2'])).toEqual(['src', 'src-alt/x.ts', 'src2'])
    expect(isWithin('src-alt/x.ts', 'src')).toBe(false)
  })
})

describe('affectedBy', () => {
  it('nennt offene Dateien in gelöschten Ordnern und gelöschte Dateien selbst', () => {
    expect(affectedBy(['src/tief/c.ts', 'README.md', 'docs/b.md'], ['src', 'docs/b.md'])).toEqual([
      'src/tief/c.ts',
      'docs/b.md'
    ])
  })
})

describe('sensitiveIn', () => {
  it('warnt nur für .git und .minimap an der Wurzel', () => {
    expect(sensitiveIn(['.git', 'sub/.git', '.minimap', '.github'])).toEqual(['.git', '.minimap'])
  })
})

describe('listed', () => {
  it('nennt die ersten Einträge und die Anzahl der übrigen', () => {
    expect(listed(['a', 'b', 'c', 'd', 'e', 'f', 'g'])).toEqual({ shown: ['a', 'b', 'c', 'd', 'e'], more: 2 })
    expect(listed(['a'])).toEqual({ shown: ['a'], more: 0 })
  })
})

describe('nextFocus', () => {
  const rows = ['docs', 'docs/b.md', 'src', 'src/a.ts', 'src/tief', 'README.md']

  it('nimmt den ersten Eintrag danach, der bleibt', () => {
    expect(nextFocus(rows, ['src'])).toBe('README.md')
    expect(nextFocus(rows, ['docs/b.md'])).toBe('src')
  })

  it('nimmt am Ende den letzten davor', () => {
    expect(nextFocus(rows, ['README.md'])).toBe('src/tief')
    expect(nextFocus(['a', 'b'], ['a', 'b'])).toBeUndefined()
  })
})

describe('rangeOf', () => {
  const rows = ['a', 'b', 'c', 'd']
  it('wählt in beide Richtungen von der Ankerzeile bis zur Zielzeile', () => {
    expect(rangeOf(rows, 'b', 'd')).toEqual(['b', 'c', 'd'])
    expect(rangeOf(rows, 'd', 'b')).toEqual(['b', 'c', 'd'])
    expect(rangeOf(rows, 'weg', 'c')).toEqual(['c'])
  })
})
