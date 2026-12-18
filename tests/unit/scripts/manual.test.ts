import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { readManual } from '../../../scripts/manual/read'

let root: string
const article = { id: 'start', type: 'tutorial', files: { en: 'start.md' } }
function write(path: string, text: string) {
  writeFileSync(join(root, path), text)
}
function manifest(...articles: unknown[]) {
  write('user-manuals-manifest.json', JSON.stringify({ articles }))
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'manual-'))
  manifest(article)
  write('start.md', '# Start')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

it('liefert nur aufgeführte Artikel in Manifestreihenfolge und löst Verweise auf', () => {
  manifest(article, { id: 'next', type: 'how-to', files: { en: 'next.md', de: 'weiter.md' } })
  write('next.md', '# Next')
  write('weiter.md', '# Weiter')
  write('extra.md', '# Extra')
  write('test.gif', 'GIF')
  write('start.md', '# Start\n\n[Weiter](./weiter.md) ![Bild](test.gif)')
  const result = readManual(root)
  expect(result.map((a) => a.id)).toEqual(['start', 'next'])
  expect(result[0]?.files.en.links).toEqual({ './weiter.md': 'next' })
  expect(result[0]?.files.en.images['test.gif']).toContain('test.gif')
  expect(result[0]?.files.de).toBeUndefined()
  expect(result[1]?.files.de?.title).toBe('Weiter')
})

it.each([
  ['Doppelte ID', article, /start/],
  ['Datei doppelt', { ...article, id: 'second' }, /start.md/],
  ['Typ', { ...article, type: 'other' }, /type/],
  ['Englisch fehlt', { ...article, files: { de: 'start.md' } }, /en/],
  ['Artikel fehlt', { ...article, id: 'other', files: { en: 'other.md' } }, /other.md/]
])('meldet einen fehlerhaften Eintrag: %s', (_, other, reason) => {
  manifest(article, other)
  expect(() => readManual(root)).toThrow(reason)
})
it.each(['../escape.png', 'missing.png', 'https://outside.test/image.gif'])(
  'meldet Quelle und Ziel für das Bild %s',
  (image) => {
    write('start.md', '# Start\n\n![Bild](' + image + ')')
    expect(() => readManual(root)).toThrow('start.md')
    expect(() => readManual(root)).toThrow(image)
  }
)
it('verlangt eine echte H1 und überspringt Code', () => {
  write('start.md', '~~~\n# Beispiel\n~~~')
  expect(() => readManual(root)).toThrow(/H1/)
})
it('stoppt bei einem Ziel außerhalb des Manifests', () => {
  write('extra.md', '# Extra')
  write('start.md', '# Start\n\n[Extra](extra.md)')
  expect(() => readManual(root)).toThrow(/start.md.*extra.md/)
})

it('liest den sichtbaren Titel der ersten H1 außerhalb von Zitaten', () => {
  write('start.md', '> # Zitat\n\n# **Start** mit `Code` und [Link](start.md)\n\n# Ende')
  expect(readManual(root)[0]?.files.en.title).toBe('Start mit Code und Link')
  write('start.md', '> # Nur ein Zitat')
  expect(() => readManual(root)).toThrow(/H1/)
})
