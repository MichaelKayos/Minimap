import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'
import { renderMessageMarkdown } from '@src/renderer/src/preview/markdown-message'
import { runJob } from '@src/renderer/src/preview/run-job'

const hint = '> [!WARNING]- <script>Test</script>\n> Inhalt'
const text = hint + '\n\n# Titel\n\n<script>fremd()</script>\n\n[Datei](andere.md)\n\n~~~ts\nconst x = 1\n~~~'

describe('Markdown je Ansicht', () => {
  it.each([
    { profile: 'file', path: 'docs/seite.md', editable: true, local: true },
    { profile: 'file', path: undefined, editable: false, local: false },
    { profile: 'chat', path: undefined, editable: false, local: false },
    { profile: 'ticket', path: 'issues/1.md', editable: false, local: true },
    { profile: 'canvas', path: 'docs/karte.md', editable: false, local: true },
    { profile: 'canvas', path: undefined, editable: false, local: false },
    { profile: 'inbox', path: undefined, editable: false, local: false }
  ] as const)('schützt $profile mit Pfad $path', async ({ profile, path, editable, local }) => {
    const html =
      profile === 'inbox'
        ? renderMessageMarkdown(text, 'de')
        : profile === 'file'
          ? (await runJob({ kind: 'markdown', profile, text, uiLanguage: 'de' })).html
          : (await runJob({ kind: 'markdowns', profile, texts: [text], uiLanguage: 'de' })).htmls?.[0]
    const { wrapper, api } = mountWithApp(MarkdownView, {
      props: { html: html!, context: { profile, path, editable: true } }
    })
    const article = wrapper.get('article')
    expect(article.attributes('data-profile')).toBe(profile)
    expect(article.attributes('data-editable')).toBe(String(editable))
    expect(article.attributes('data-local')).toBe(String(local))
    if (profile === 'inbox') {
      expect(article.find('.callout').exists()).toBe(false)
      expect(article.text()).toContain('[!WARNING]')
    } else {
      expect(article.get('details.callout summary strong').text()).toBe('Warnung')
      expect(article.get('details.callout').attributes('open')).toBeUndefined()
    }
    expect(article.find('script').exists()).toBe(false)
    expect(article.text()).toContain('<script>fremd()</script>')
    expect(article.get('pre').classes().includes('shiki')).toBe(profile !== 'inbox')
    await article.get('a').trigger('click')
    expect(api.app.openExternal).not.toHaveBeenCalled()
  })

  it.each([
    { profile: 'chat', path: undefined },
    { profile: 'ticket', path: 'docs/ticket.md' },
    { profile: 'canvas', path: 'docs/karte.md' },
    { profile: 'canvas', path: undefined }
  ] as const)(
    'zeigt Tabellen, Code, Bilder und Links in $profile mit Pfad $path ohne Dateiaktionen',
    async ({ profile, path }) => {
      const source = [
        hint.replace(']-', ']+'),
        '|Spalte|\n|---|\n|Wert|',
        '~~~ts\nconst x = 1\n~~~',
        '~~~mermaid\ngraph TD\nA --> B\n~~~',
        '![Foto](bild.png)',
        '[Link](ziel.md)',
        '- [ ] Lesen'
      ].join('\n\n')
      const result = await runJob({ kind: 'markdowns', profile, texts: [source], uiLanguage: 'en' })
      const api = createFakeApi()
      api.preview.documentImage.mockResolvedValue({
        data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]),
        mimeType: 'image/png'
      })
      api.explorer.linkTarget.mockResolvedValue(null)
      const { wrapper } = mountWithApp(MarkdownView, {
        api,
        props: { html: result.htmls![0]!, context: { profile, path, editable: true } }
      })
      await flushPromises()
      expect(wrapper.get('details.callout[open] summary strong').text()).toBe('Warning')
      expect(wrapper.find('figure.diagram svg').exists()).toBe(true)
      expect(wrapper.get('table td').text()).toBe('Wert')
      expect(wrapper.get('pre.shiki').text()).toContain('const x')
      expect(wrapper.find('[data-source-block],.review-toggle,.code-tools,.table-tools').exists()).toBe(false)
      expect(wrapper.get('input[type=checkbox]').attributes('disabled')).toBeDefined()
      await wrapper.get('a[title="ziel.md"]').trigger('click')
      if (path) {
        expect(api.explorer.linkTarget).toHaveBeenCalledWith('docs/ziel.md')
        expect(api.preview.documentImage).toHaveBeenCalledWith('docs/bild.png')
        expect(wrapper.get('img').attributes('alt')).toBe('Foto')
      } else {
        expect(api.explorer.linkTarget).not.toHaveBeenCalled()
        expect(api.preview.documentImage).not.toHaveBeenCalled()
        expect(wrapper.find('img').exists()).toBe(false)
      }
      wrapper.unmount()
    }
  )

  it('zeigt die Eigenschaften einer Ticketkopie ohne den Quellbezug der bearbeitbaren Datei', async () => {
    const result = await runJob({
      kind: 'markdown',
      profile: 'ticket',
      text: '---\ntitel: Inhalt\n---\n# Titel\n\n' + hint,
      uiLanguage: 'de'
    })
    expect(result.html).toContain('class="properties"')
    expect(result.html).toContain('<strong>Warnung</strong>')
    expect(result.blocks).toBeUndefined()
    expect(result.html).not.toContain('data-source-block')
  })

  it('hängt im Chat nur den Zuwachs an und ersetzt sonst den Inhalt (native-agent-sessions/55)', async () => {
    const first = renderMessageMarkdown('# Titel', 'de').trimEnd()
    const { wrapper } = mountWithApp(MarkdownView, { props: { html: first, context: { profile: 'chat' } } })
    const title = wrapper.get('h1').element
    await wrapper.setProps({ html: first + '\n' + renderMessageMarkdown('Absatz', 'de').trimEnd() })
    expect(wrapper.get('h1').element).toBe(title)
    expect(wrapper.get('p').text()).toBe('Absatz')
    // Zurück zur ersten Fassung: Dann steht nur sie da, nicht der angehängte Rest.
    await wrapper.setProps({ html: first })
    expect(wrapper.find('p').exists()).toBe(false)
    await wrapper.setProps({ html: renderMessageMarkdown('Anders', 'de') })
    expect(wrapper.find('h1').exists()).toBe(false)
    expect(wrapper.get('p').text()).toBe('Anders')
    wrapper.unmount()
  })
})
