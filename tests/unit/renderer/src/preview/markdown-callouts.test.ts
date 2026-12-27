import { describe, it, expect } from 'vitest'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { renderMessageMarkdown } from '@src/renderer/src/preview/markdown-message'
import { patchMarkdown } from '@src/renderer/src/preview/markdown-patch'

async function read(text: string, language: 'de' | 'en' = 'de') {
  const { html, blocks } = await renderMarkdownFile(text, language)
  const article = document.createElement('article')
  article.innerHTML = html
  return { html, blocks, article }
}

describe('Hinweise in Markdown-Dateien (dateien/52)', () => {
  it.each([
    ['NOTE', 'Hinweis', 'Note'],
    ['TIP', 'Tipp', 'Tip'],
    ['IMPORTANT', 'Wichtig', 'Important'],
    ['WARNING', 'Warnung', 'Warning'],
    ['CAUTION', 'Vorsicht', 'Caution'],
    ['INFO', 'Information', 'Information'],
    ['SUCCESS', 'Erfolg', 'Success'],
    ['QUESTION', 'Frage', 'Question'],
    ['BUG', 'Fehler', 'Bug'],
    ['EXAMPLE', 'Beispiel', 'Example']
  ])('zeigt %s als Text und Symbol', async (type, german, english) => {
    const source = '> [!' + type + ']\n> Inhalt'
    const { article } = await read(source)
    expect(article.querySelector('[role=note] strong')?.textContent).toBe(german)
    expect(article.querySelector('svg[aria-hidden=true]')).not.toBeNull()
    expect((await read(source, 'en')).article.querySelector('strong')?.textContent).toBe(english)
  })
  it('erhält Listen, Zeilenbezug und den Anfangszustand mit sicherem Titel', async () => {
    const source = '> [!tip]- <script>x</script>\n> Absatz\n>\n> - eins\n>   - zwei'
    const { article, blocks, html } = await read(source)
    const details = article.querySelector('details')!
    expect(details.open).toBe(false)
    expect(details.querySelector('summary')?.textContent).toContain('<script>x</script>')
    expect(article.querySelector('script')).toBeNull()
    expect(details.querySelector('li li')?.textContent).toBe('zwei')
    expect(blocks[0]?.startLine).toBe(2)
    const opened = await read(source.replace(']-', ']+'))
    expect(opened.article.querySelector('details')?.open).toBe(true)
    patchMarkdown(article, html, opened.html)
    expect(article.querySelector('details')?.open).toBe(true)
  })
  it('lässt Zitate, unbekannte Marker und Inbox-Nachrichten unverändert', async () => {
    const { article } = await read('> Zitat\n\n> [!UNBEKANNT] Text\n> Inhalt')
    expect(article.querySelectorAll('blockquote')).toHaveLength(2)
    expect(article.textContent).toContain('[!UNBEKANNT]')
    expect(renderMessageMarkdown('> [!NOTE]\n> Text', 'de')).toContain('[!NOTE]')
  })
})
