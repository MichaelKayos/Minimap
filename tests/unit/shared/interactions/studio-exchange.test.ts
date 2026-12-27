import { describe, expect, it } from 'vitest'
import { readCustomPage } from '@src/shared/interactions/custom-page'
import { copyablePage, importPathOf, offerContentOf } from '@src/shared/interactions/studio-exchange'

const words = { question: 'Diesen Stand übernehmen?', adopt: 'Übernehmen', discard: 'Verwerfen' }
const question = {
  id: 'q',
  options: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' }
  ]
}

describe('Austausch mit dem Studio (agent-driven-interactions/20)', () => {
  it('kopiert nur eine Custom-Seite; ein Kurztyp hat kein HTML', () => {
    expect(copyablePage({ type: 'custom', html: '<p>x</p>', question })).toMatchObject({ type: 'custom' })
    expect(copyablePage({ type: 'choice', question: 'x', options: [] })).toEqual({ reason: 'unsupported' })
  })

  it('legt die Kopie unter imports/<Prototyp>/ ab', () => {
    expect(importPathOf('pr-01m9fh5nt0garhjtdh', 'index.html')).toBe(
      '.minimap/studio/imports/pr-01m9fh5nt0garhjtdh/index.html'
    )
  })

  it('stellt einen Stand in einem Paketordner als Paket zur Entscheidung, ohne Dateien und Netz', () => {
    const content = offerContentOf({ folder: 'design/entwurf', entry: 'start.html' }, undefined, words)
    expect(content).toEqual({
      type: 'custom',
      package: 'design/entwurf',
      entry: 'start.html',
      question: {
        id: 'stand',
        text: words.question,
        options: [
          { id: 'adopt', label: 'Übernehmen' },
          { id: 'discard', label: 'Verwerfen' }
        ]
      },
      answer: 'frame'
    })
    expect(content && 'reason' in readCustomPage(content)).toBe(false)
  })

  it('nimmt das HTML selbst, wenn der Ordner kein Paket sein darf (Punktordner, Wurzel)', () => {
    const html = '<!doctype html><p>Stand</p>'
    expect(offerContentOf({ folder: '.scratch/x/prototype/y', entry: 'clickdummy.html' }, html, words)).toMatchObject({
      html: '<!doctype html><p>Stand</p>'
    })
    expect(offerContentOf({ folder: '', entry: 'index.html' }, html, words)).toMatchObject({ html })
    expect(offerContentOf({ folder: '.scratch', entry: 'a.html' }, undefined, words)).toBeUndefined()
    expect(offerContentOf({ folder: '.scratch', entry: 'a.html' }, 'x'.repeat(300_000), words)).toBeUndefined()
  })

  // Review B6: Eine Kopie unter imports/ geht als Paket zurück, mit Skript und Stil; nur die App darf diesen Punktordner nennen.
  it('stellt eine Kopie unter imports/ als Paket zur Entscheidung', () => {
    const folder = '.minimap/studio/imports/pr-01m9fh5nt0garhjtdh'
    expect(offerContentOf({ folder, entry: 'index.html' }, undefined, words)).toMatchObject({ package: folder })
  })

  it('ohne answer frame (also von einem Agenten) oder an anderer Stelle bleibt der Punktordner gesperrt', () => {
    const page = (path: string, frame: boolean) => ({
      type: 'custom',
      package: path,
      question,
      ...(frame && { answer: 'frame' as const })
    })
    const folder = '.minimap/studio/imports/pr-01m9fh5nt0garhjtdh'
    expect(readCustomPage(page(folder, false))).toMatchObject({ reason: 'invalid_input', path: '/content/package' })
    for (const path of [
      '.minimap/studio/imports',
      '.minimap/studio/imports/a/b',
      '.minimap/studio/prototypes/a',
      '.minimap/studio/imports/.a',
      '.minimap/studio/imports/..'
    ])
      expect(readCustomPage(page(path, true)), path).toMatchObject({ reason: 'invalid_input' })
    expect(readCustomPage(page(folder, true))).toMatchObject({ package: folder })
  })
})
