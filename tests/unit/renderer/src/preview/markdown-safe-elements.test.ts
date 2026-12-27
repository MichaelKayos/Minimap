import { describe, expect, it } from 'vitest'
import { runJob } from '@src/renderer/src/preview/run-job'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { renderMessageMarkdown } from '@src/renderer/src/preview/markdown-message'

function article(html: string) {
  const content = document.createElement('article')
  content.innerHTML = html
  return content
}

const example =
  '<details open>\n<summary>**Tasten** <kbd>F1</kbd></summary>\n\n- *Hinweis*\n- <kbd>Strg</kbd> + <kbd>K</kbd>\n\n</details>'

describe('Enge HTML-Freigabe in Markdown', () => {
  it.each(['file', 'chat', 'ticket', 'canvas'] as const)('zeigt nur die erlaubte Struktur in %s', async (profile) => {
    const text = example + '\n\n<script>fremd()</script>\n\n<iframe src="https://example.org"></iframe>'
    const html =
      profile === 'file'
        ? (await runJob({ kind: 'markdown', profile, text, uiLanguage: 'de' })).html
        : (await runJob({ kind: 'markdowns', profile, texts: [text], uiLanguage: 'de' })).htmls?.[0]
    const root = article(html!)
    expect(root.querySelector('details[open] > summary strong')?.textContent).toBe('Tasten')
    expect(root.querySelectorAll('details kbd')).toHaveLength(3)
    expect(root.querySelector('details li em')?.textContent).toBe('Hinweis')
    expect(root.querySelector('iframe, script, [src]')).toBeNull()
    expect(root.textContent).toContain('<script>fremd()</script>')
  })
  it('lässt die reduzierte Inbox beim bisherigen Klartext für HTML', () => {
    const root = article(renderMessageMarkdown(example, 'de'))
    expect(root.querySelector('details, summary, kbd')).toBeNull()
    expect(root.textContent).toContain('<details open>')
  })
  it.each(['open', 'OPEN=""', "open='open'", 'open=open'])('übernimmt %s ohne fremde Attribute', async (attr) => {
    const { html } = await renderMarkdownFile(
      '<DETAILS ' + attr + '><SUMMARY>Titel</SUMMARY>**Inhalt**</DETAILS>',
      'de'
    )
    expect(article(html).querySelector('details[open] strong')?.textContent).toBe('Inhalt')
  })
  it('erhält bei Verschachtelung den geschlossenen Anfang, Quellzeilen und Code mit Endmarken', async () => {
    const text = [
      '<details>',
      '<summary>Außen</summary>',
      '',
      '<details open>',
      '<summary>Innen</summary>',
      '',
      'Absatz',
      '',
      '~~~html',
      '</details>',
      '<kbd>Alt</kbd>',
      '~~~',
      '',
      '</details>',
      '',
      '</details>'
    ].join('\n')
    const { html, blocks } = await renderMarkdownFile(text, 'de')
    const root = article(html)
    expect(root.querySelector('details')?.open).toBe(false)
    expect(root.querySelector<HTMLDetailsElement>('details details')?.open).toBe(true)
    expect(root.querySelector('details details pre')?.textContent).toContain('<kbd>Alt</kbd>')
    expect(root.querySelector('kbd')).toBeNull()
    expect(blocks.find((block) => block.kind === 'paragraph')?.startLine).toBe(7)
  })
  it('behält maskierte Startzeichen, Inline-Code und eingerückten Code wörtlich', async () => {
    const { html } = await renderMarkdownFile(
      '\\<kbd>A</kbd> und `<kbd>B</kbd>`\n\n    <details><summary>Test</summary></details>\n\n<kbd>&lt;alt&gt;</kbd>',
      'de'
    )
    const root = article(html)
    expect(root.querySelectorAll('kbd')).toHaveLength(1)
    expect(root.querySelector('kbd')?.textContent).toBe('<alt>')
    expect(root.querySelector('details')).toBeNull()
    expect(root.querySelector('code')?.textContent).toBe('<kbd>B</kbd>')
  })
  it.each([
    '<details onclick="x()"><summary>T</summary>Text</details>',
    '<details open style="color:red"><summary>T</summary>Text</details>',
    '<details><summary id="x">T</summary>Text</details>',
    '<details><summary>T</summary>Text',
    '<details>Text</details>',
    '<summary>Text</summary>',
    '<kbd onmouseover="evil()">Text</kbd>',
    '<kbd><img src=x></kbd>',
    '<details><summary>A</summary><summary>B</summary></details>'
  ])('erhält unklare Struktur als lesbaren Text %s', async (text) => {
    const { html } = await renderMarkdownFile(text, 'de')
    const root = article(html)
    expect(root.querySelector('details,summary,kbd,img,iframe,script,style,[onmouseover],[onclick]')).toBeNull()
    expect(root.textContent).toContain(text)
  })
})
