import { describe, expect, it } from 'vitest'
import type { FilePreview } from '@src/shared/explorer'
import { renderHtml } from '../render.testutil'
import FilePreviewContent from '@src/renderer/src/components/preview/FilePreviewContent.vue'

const textPreview = (text: string): FilePreview => ({ kind: 'text', text, truncated: false, hash: 'h' })

function render(props: Record<string, unknown>): Promise<string> {
  const base = {
    preview: undefined,
    editable: false,
    label: 'a.png',
    text: undefined,
    asMarkdown: false,
    html: undefined,
    pending: false
  }
  return renderHtml(FilePreviewContent, { ...base, ...props })
}

describe('FilePreviewContent', () => {
  it('zeigt, dass die Datei gelesen oder Markdown dargestellt wird', async () => {
    expect(await render({})).toContain('<span>Datei wird gelesen …</span>')
    const pending = await render({ preview: textPreview('# x'), asMarkdown: true, pending: true })
    expect(pending).toContain('<span>Markdown wird dargestellt …</span>')
  })

  it('„Keine Vorschau“ mit Grund; Öffnen nur, wenn es die Datei gibt', async () => {
    const tooLarge = await render({ preview: { kind: 'none', tooLarge: true } })
    expect(tooLarge).toContain('<h2>Keine Vorschau</h2>\n<p class="notice">Das Bild ist größer als 20 MB.</p>')
    expect(tooLarge).toContain('<button type="button" class="button">Im Standardprogramm öffnen</button>')

    const none = await render({ preview: { kind: 'none' } })
    expect(none).toContain('<h2>Keine Vorschau</h2>\n<button type="button" class="button">')
    expect(none).not.toContain('class="notice"')

    const outside = await render({ preview: { kind: 'unavailable', reason: 'outside' } })
    expect(outside).toContain('<p class="notice">Der Verweis führt zu einem Ziel außerhalb des Ordners.</p>')
    expect(outside).not.toContain('<button')
  })

  it('im Editor bleibt der Text, auch wenn die Datei fehlt', async () => {
    const html = await render({ preview: { kind: 'unavailable', reason: 'missing' }, editable: true, text: 'a\nb' })
    expect(html).not.toContain('Keine Vorschau')
    expect(html).toContain('<textarea class="input" aria-label="Text der Datei"')
  })

  it('Bild, Markdown, eingefärbter und reiner Text', async () => {
    const image = await render({ preview: { kind: 'image', mimeType: 'image/png', data: new Uint8Array() } })
    expect(image).toMatch(/<div class="image">\n<img src="blob:[^"]+" alt="a\.png" draggable="false">/)

    const markdown = await render({ preview: textPreview('# x'), asMarkdown: true, html: '<h1>x</h1>' })
    expect(markdown).toBe('<article class="markdown-view markdown">\n<h1>x</h1>\n</article>')

    const colored = await render({ preview: textPreview('a\nb'), text: 'a\nb', html: '<pre>c</pre>' })
    expect(colored).toBe(
      '<div class="numbered" style="--code-line:22px;--code-top:12px;--code-left:16px;--digits:1;">\n<pre class="gutter" aria-hidden="true">1\n2</pre>\n<div class="code">\n<pre>c</pre>\n</div>\n</div>'
    )

    const plain = await render({ preview: textPreview('a'), text: 'a' })
    expect(plain).toContain('<pre class="code">a</pre>')
  })

  it('Editor: Zeilennummern, Größe und Textfeld über der Darstellung', async () => {
    const text = 'eins\nzwei\ndrei\nvier\nfünf\nsechs\nsieben\nacht\nneun\nzehn'
    const plain = await render({ preview: textPreview(text), text, editable: true })
    expect(plain).toContain(
      '<div class="numbered" style="--code-line:22px;--code-top:12px;--code-left:16px;--digits:2;">'
    )
    expect(plain).toContain(
      `<pre class="gutter" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => i + 1).join('\n')}</pre>`
    )
    expect(plain).toContain('<div class="code editor" style="--lines:10;--cols:6;">\n<pre class="layer plain">eins')
    expect(plain).toContain(
      '<textarea class="input" aria-label="Text der Datei" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off">eins'
    )

    const colored = await render({ preview: textPreview('a'), text: 'a', html: '<b>a</b>', editable: true })
    expect(colored).toContain('<div class="layer">\n<b>a</b>\n</div>\n<textarea')
  })
})
