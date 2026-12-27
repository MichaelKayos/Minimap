// Inline-HTML als Custom-Seite (agent-driven-interactions/12, vertrag.md „Custom liefert inline HTML oder ein … Manifest“):
// genau eines von Paket und HTML, Inline-HTML ist immer `index.html` und kommt auf demselben Weg zum Stand.
import { describe, expect, it } from 'vitest'
import { pageSourceOf, readCustomPage } from '@src/shared/interactions/custom-page'

const question = {
  id: 'wahl',
  options: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' }
  ]
}

describe('readCustomPage mit Inline-HTML', () => {
  it('liest Inline-HTML als Seite mit dem Einstieg index.html', () => {
    const page = readCustomPage({ type: 'custom', html: '<p>Frage</p>', question })
    expect(page).toMatchObject({ html: '<p>Frage</p>', entry: 'index.html' })
    expect('reason' in page ? undefined : pageSourceOf(page)).toEqual({ inline: '<p>Frage</p>' })
  })

  it('nennt für ein Paket den Ordner als Quelle', () => {
    const page = readCustomPage({ type: 'custom', package: 'fragen', question })
    expect('reason' in page ? undefined : pageSourceOf(page)).toEqual({ packagePath: 'fragen' })
  })

  it('weist beides, keines, leeres HTML und einen anderen Einstieg für Inline-HTML ab', () => {
    for (const content of [
      { type: 'custom', package: 'fragen', html: '<p>x</p>', question },
      { type: 'custom', question },
      { type: 'custom', html: '', question },
      { type: 'custom', html: '<p>x</p>', entry: 'seite.html', question }
    ])
      expect(readCustomPage(content), JSON.stringify(content)).toMatchObject({ reason: 'invalid_input' })
  })
})
