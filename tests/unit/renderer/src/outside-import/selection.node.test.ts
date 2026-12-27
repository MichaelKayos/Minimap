import { expect, it } from 'vitest'
import { externalPaths, folderOf } from '@src/renderer/src/outside-import/selection'
it('nimmt nur externe Dateien und keine Texte oder internen Verweise an', () => {
  expect(externalPaths(null, () => 'x')).toEqual([])
  expect(externalPaths({ files: [1, 2] }, (n) => (n === 1 ? '' : '/tmp/a'))).toEqual(['/tmp/a'])
})
it('übernimmt beim Drop den Ordner der Datei oder den Ordner selbst', () => {
  expect(folderOf('a/b', true)).toBe('a/b')
  expect(folderOf('a/b', false)).toBe('a')
  expect(folderOf('b', false)).toBe('')
})
