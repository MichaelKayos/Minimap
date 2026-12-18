import { describe, expect, it } from 'vitest'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { wikiTarget } from '@src/renderer/src/preview/wiki-links'

const paths = ['a/Plan.md', 'b/Plan.md', 'a/Ideen.markdown']
describe('Wikilinks (dateien/62)', () => {
  it('maskiert den Alias, behält den Abschnitt und lässt Code unberührt', async () => {
    const { html } = await renderMarkdownFile('[[Plan#Start|<Los>]] und `[[Code]]`', 'de')
    const article = document.createElement('article')
    article.innerHTML = html
    const link = article.querySelector('a')!
    expect(link.dataset['wiki']).toBe('Plan#Start')
    expect(link.textContent).toBe('<Los>')
    expect(link.hasAttribute('href')).toBe(false)
    expect(article.querySelectorAll('a')).toHaveLength(1)
  })
  it('bietet bei gleichem Namen die Auswahl und erhält das Ziel hinter dem Alias', () => {
    expect(wikiTarget('Plan#Start', 'a/Index.md', paths)).toMatchObject({
      matches: ['a/Plan.md', 'b/Plan.md'],
      heading: 'Start'
    })
    expect(wikiTarget('b/Plan', 'a/Index.md', paths).matches).toEqual(['b/Plan.md'])
    expect(wikiTarget('#Start', 'a/Index.md', paths).matches).toEqual(['a/Index.md'])
  })
  it('schlägt ähnliche Namen und einen sicheren Dateinamen vor', () => {
    expect(wikiTarget('Plane', 'a/Index.md', paths)).toMatchObject({
      matches: [],
      suggestions: ['a/Plan.md', 'b/Plan.md'],
      create: 'a/Plane.md'
    })
    expect(wikiTarget('../../ausweg', 'a/Index.md', paths).create).toBeUndefined()
  })
})
