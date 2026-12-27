import { describe, expect, it, vi } from 'vitest'
import { outlineOf, sectionAt } from '@src/renderer/src/preview/document-outline'

describe('Abschnitte der Gliederung', () => {
  it('unterscheidet doppelte Titel anhand des Quellblocks und übernimmt nur den sichtbaren Wortlaut', () => {
    const article = document.createElement('article')
    article.innerHTML = `
      <h1 data-source-block="0">Glossar</h1>
      <h4 data-source-block="2">A &amp; <code>B</code></h4>
      <h6 data-source-block="3">&lt;Idee&gt; 🌊</h6>
      <h4 data-source-block="5">A &amp; <em>B</em></h4>
      <h2 data-source-block="7">Bereich</h2>
      <pre><code># Kein Titel</code></pre>`
    const items = outlineOf(article)
    expect(items.map(({ id, title }) => [id, title])).toEqual([
      ['0', 'Glossar'],
      ['2', 'A & B'],
      ['3', '<Idee> 🌊'],
      ['5', 'A & B'],
      ['7', 'Bereich']
    ])
    expect(items.map((item) => item.parents)).toEqual([[], [0], [0, 1], [0], [0]])
    items.forEach((item, index) =>
      vi.spyOn(item.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100 * index, 30, 30))
    )
    expect(sectionAt(items, 310)).toBe(3)
    expect(sectionAt(items, 0)).toBe(0)
    expect(items.map((item) => item.hasChildren)).toEqual([true, true, false, false, false])
  })

  it('setzt die Hierarchie bei einer gleichrangigen Überschrift zurück', () => {
    const article = document.createElement('article')
    article.innerHTML =
      '<h3 data-source-block="1">A</h3><h1 data-source-block="2">B</h1><h1 data-source-block="3">B</h1>'
    expect(outlineOf(article).map((item) => item.parents)).toEqual([[], [], []])
  })
})
