import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'
import { renderMarkdownFile, renderMarkdown } from '@src/renderer/src/preview/markdown'
import { renderMessageMarkdown } from '@src/renderer/src/preview/markdown-message'

describe('Erweiterte Markdown-Syntax', () => {
  it('zeichnet Hervorhebungen, Definitionen, Hoch- und Tiefstellung und Emoji-Kürzel', async () => {
    const source = 'Begriff\n: ==Wichtig== H~2~O, x^2^ und :rocket:.\n\n~~alt~~ https://example.org/hallo'
    const { html } = await renderMarkdownFile(source, 'de')
    for (const text of [
      '<dl>',
      '<dt>Begriff</dt>',
      '<dd',
      '<mark>Wichtig</mark>',
      'H<sub>2</sub>O',
      'x<sup>2</sup>',
      '🚀',
      '<s>alt</s>',
      'href="https://example.org/hallo"'
    ])
      expect(html).toContain(text)
  })

  it('lässt Quelltext in eingerücktem und eingezäuntem Code sowie Inline-Code unverändert', async () => {
    const literal = ':rocket: ==Text== H~2~O x^2^ [^x] https://example.org'
    const { html } = await renderMarkdownFile(
      '~~~\n' + literal + '\n~~~\n\n    ' + literal + '\n\n`' + literal + '`',
      'de'
    )
    const article = document.createElement('article')
    article.innerHTML = html
    const code = Array.from(article.querySelectorAll('code'), (node) => node.textContent?.trim())
    expect(code).toEqual([literal, literal, literal])
    expect(article.querySelector('a, mark, sup, sub')).toBeNull()
  })

  it('zeigt Aufgaben in Chat und Datei zunächst schreibgeschützt und erhält die Quellzeilen', async () => {
    const source = '- [x] Fertig\n  - [ ] Weiter'
    const file = await renderMarkdownFile(source, 'de')
    for (const html of [file.html, await renderMarkdown(source)]) {
      const article = document.createElement('article')
      article.innerHTML = html
      expect(article.querySelectorAll('input[type=checkbox]:disabled')).toHaveLength(2)
      expect(article.querySelectorAll('input:checked')).toHaveLength(1)
    }
    expect(file.blocks.map((block) => block.startLine)).toEqual([1, 2])
    expect(renderMessageMarkdown(source, 'de')).not.toContain('<input')
  })

  it('zeigt eine sichere Vorschau und springt von der Fußnote genau zur gewählten Referenz zurück', async () => {
    const { html } = await renderMarkdownFile(
      'Zuerst[^a] und noch einmal[^a].\n\n[^a]: **Messung** mit <script>fremd()</script>',
      'de'
    )
    const { wrapper, api } = mountWithApp(MarkdownView, { props: { html, context: { profile: 'file' } }, attach: true })
    try {
      const links = wrapper.findAll('.footnote-ref button')
      expect(links).toHaveLength(2)
      expect(wrapper.get('.footnote-preview').attributes('data-preview')).toContain('Messung mit <script>')
      expect(wrapper.find('script').exists()).toBe(false)
      await links[1]!.trigger('click')
      expect(document.activeElement).toBe(wrapper.get('.footnote-item').element)
      await wrapper.findAll('.footnote-backref')[1]!.trigger('click')
      expect(document.activeElement).toBe(links[1]!.element)
      expect(api.app.openExternal).not.toHaveBeenCalled()
    } finally {
      wrapper.unmount()
    }
  })

  it('trennt normale Links, Wikilinks, maskiertes HTML und Fußnoten', async () => {
    const { html } = await renderMarkdownFile(
      '[[Plan|Ziel]] [[Plan]] [^x]\n\n[^x]: <img src=x> und [Datei](../Hinweis.md)',
      'en'
    )
    expect(html).toContain('data-wiki="Plan"')
    expect(html).not.toContain('<img')
    expect(html).toContain('title="../Hinweis.md"')
    expect(html).not.toContain('href="../')
    expect(html).toContain('Footnote 1')
  })
})
