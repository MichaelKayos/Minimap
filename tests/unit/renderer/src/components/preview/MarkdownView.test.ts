import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'

const context = { profile: 'chat' } as const
const html = '<p><a href="https://example.invalid/x"><b>Netz</b></a> <a href="README.md">Datei</a> <a>Anker</a></p>'

describe('MarkdownView', () => {
  it('zeigt das HTML in einem Artikel, mit Zeilennummern auf Wunsch', () => {
    const plain = mountWithApp(MarkdownView, { props: { html, context: { profile: 'file' } } }).wrapper
    expect(plain.get('article.markdown-view').classes()).not.toContain('line-numbers')
    const numbered = mountWithApp(MarkdownView, { props: { html, context } }).wrapper
    expect(numbered.get('article').classes()).toContain('line-numbers')
  })

  it('gibt eine Adresse aus dem Netz bei einem Klick an den Browser, auch vom Inneren des Links', async () => {
    const { wrapper, api } = mountWithApp(MarkdownView, { props: { context, html } })
    await wrapper.get('b').trigger('click')
    expect(api.app.openExternal).toHaveBeenCalledWith({ url: 'https://example.invalid/x' })
  })

  it('führt mit keinem Link aus dem Fenster heraus', async () => {
    const { wrapper, api } = mountWithApp(MarkdownView, { props: { context, html } })
    const links = wrapper.findAll('a')
    for (const link of links) {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      link.element.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    }
    // Die mittlere Taste und ein Link ohne Ziel öffnen nichts weiter.
    expect(api.app.openExternal).toHaveBeenCalledTimes(2)
    await links[0]!.trigger('auxclick')
    expect(api.app.openExternal).toHaveBeenCalledTimes(2)
  })

  it('lässt einen Klick außerhalb eines Links unberührt', () => {
    const { wrapper, api } = mountWithApp(MarkdownView, { props: { context, html: '<p>nur Text</p>' } })
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    wrapper.get('p').element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
    expect(api.app.openExternal).not.toHaveBeenCalled()
  })
})
it('prüft einen lokalen Pfad und zeigt bei Ablehnung eine Erklärung', async () => {
  const { wrapper, api } = mountWithApp(MarkdownView, {
    props: { context: { profile: 'file', path: 'docs/Plan.md' }, html: '<a title="../A%20B.md#L42-L60">A</a>' }
  })
  api.explorer.linkTarget.mockResolvedValue(null)
  await wrapper.get('a').trigger('click')
  await vi.waitFor(() => expect(wrapper.get('[role=alert]').text()).toContain('Umgebung'))
  expect(api.explorer.linkTarget).toHaveBeenCalledWith('A B.md')
  expect(api.app.openExternal).not.toHaveBeenCalled()
})

it('bietet am lokalen Link das Kontextmenü ohne Öffnen an', async () => {
  const { wrapper, api } = mountWithApp(MarkdownView, {
    props: { context: { profile: 'file', path: 'docs/Plan.md' }, html: '<a title="A.md">A</a>' }
  })
  await wrapper.get('a').trigger('contextmenu')
  expect(wrapper.findAll('[role=menuitem]')).toHaveLength(3)
  expect(api.explorer.linkTarget).not.toHaveBeenCalled()
  wrapper.unmount()
})
