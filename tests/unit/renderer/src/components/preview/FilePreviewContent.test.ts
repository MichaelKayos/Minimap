import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { FilePreview } from '@src/shared/explorer'
import { renderHtml, sortClasses } from '../render.testutil'
import FilePreviewContent from '@src/renderer/src/components/preview/FilePreviewContent.vue'

const textPreview = (text: string): FilePreview => ({ kind: 'text', text, truncated: false, hash: 'h' })

function render(props: Record<string, unknown>): Promise<string> {
  const { editable, ...rest } = props
  const base = {
    preview: undefined,
    label: 'a.png',
    text: undefined,
    asMarkdown: false,
    context: { profile: 'file', path: 'a.md', editable },
    html: undefined,
    pending: false
  }
  return renderHtml(FilePreviewContent, { ...base, ...rest })
}

describe('FilePreviewContent', () => {
  // Der Text fragt den Store der Markierungen eines Agenten (agenten-zugriff/10).
  beforeEach(() => setActivePinia(createPinia()))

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

  it('lässt Ticketkopien und Dateien ohne Pfadbasis auch mit Bearbeitungswunsch schreibgeschützt', async () => {
    for (const context of [
      { profile: 'ticket', path: 'a.md', editable: true },
      { profile: 'file', editable: true }
    ]) {
      const shown = await render({ preview: textPreview('Inhalt'), text: 'Inhalt', context })
      expect(shown).not.toContain('<textarea')
      expect(shown).toContain('Inhalt')
    }
  })

  it('Bild, Markdown, eingefärbter und reiner Text', async () => {
    const image = await render({ preview: { kind: 'image', url: 'minimap-image://bild/' } })
    expect(image).toMatch(/<div class="image">\n<img src="minimap-image:[^"]+" alt="a\.png" draggable="false">/)

    const markdown = await render({ preview: textPreview('# x'), asMarkdown: true, html: '<h1>x</h1>' })
    expect(sortClasses(markdown)).toBe(
      '<article class="markdown markdown-view" data-profile="file" data-editable="false" data-local="true">\n<h1>x</h1>\n</article>'
    )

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
