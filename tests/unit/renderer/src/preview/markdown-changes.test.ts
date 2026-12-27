import { describe, it, expect } from 'vitest'
import { lineChanges, changedTargets } from '@src/renderer/src/preview/markdown-changes'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'

describe('Externe Textänderungen', () => {
  it('unterscheidet Einfügung, Ersetzung und Löschung anhand gemeinsamer Zeilen', () => {
    expect(lineChanges('A\nB\nC\nD\nE'.split('\n'), 'X\nA\nNeu\nC\nD'.split('\n'))).toEqual([
      { start: 0, end: 0, from: 0, to: 1 },
      { start: 1, end: 2, from: 2, to: 3 },
      { start: 4, end: 5, from: 5, to: 5 }
    ])
  })
  it('behält gleiche Zeilen und unterscheidet leere von fehlenden Zeilen', () => {
    expect(lineChanges(['X', '', 'X'], ['X', '', 'X'])).toEqual([])
    expect(lineChanges(['X', '', 'X'], ['X', 'X'])).toEqual([{ start: 1, end: 2, from: 1, to: 1 }])
  })
  it('ordnet mehrere Änderungen in einem Abschnitt nur einer Marke zu', async () => {
    const source = '# Berichte\n\n## Erstens\n\nNeu\n\nAuch neu\n\n## Zweitens\n\nGleich\n\n## Drittens\n\nNeu'
    const { blocks } = await renderMarkdownFile(source, 'de')
    expect(changedTargets(source.replaceAll(/neu/gi, 'alt'), source, blocks)).toEqual([1, 6])
    expect(changedTargets(source, source, blocks)).toEqual([])
  })
  it('behält für eine entfernte letzte Zeile ein Sprungziel', async () => {
    const source = '# Anfang\n\nText'
    const { blocks } = await renderMarkdownFile(source, 'de')
    expect(changedTargets(source + '\n\nLetzte Zeile', source, blocks)).toEqual([0])
  })
})
