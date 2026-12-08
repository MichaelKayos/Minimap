import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../tests/unit/mount'
import MarkdownView from './MarkdownView.vue'

const html = '<p><a href="https://example.invalid/x"><b>Netz</b></a> <a href="README.md">Datei</a> <a>Anker</a></p>'

afterEach(() => vi.restoreAllMocks())

describe('MarkdownView', () => {
  it('zeigt das HTML in einem Artikel, mit Zeilennummern auf Wunsch', () => {
    const plain = mountWithApp(MarkdownView, { props: { html } }).wrapper
    expect(plain.get('article.markdown-view').classes()).not.toContain('line-numbers')
    const numbered = mountWithApp(MarkdownView, { props: { html, lineNumbers: true } }).wrapper
    expect(numbered.get('article').classes()).toContain('line-numbers')
  })

  it('gibt eine Adresse aus dem Netz bei einem Klick an den Browser, auch vom Inneren des Links', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const { wrapper } = mountWithApp(MarkdownView, { props: { html } })
    await wrapper.get('b').trigger('click')
    expect(open).toHaveBeenCalledWith('https://example.invalid/x')
  })

  it('führt mit keinem Link aus dem Fenster heraus', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const { wrapper } = mountWithApp(MarkdownView, { props: { html } })
    const links = wrapper.findAll('a')
    for (const link of links) {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      link.element.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    }
    // Die mittlere Taste und ein Link ohne Ziel öffnen nichts weiter.
    expect(open).toHaveBeenCalledTimes(2)
    await links[0]!.trigger('auxclick')
    expect(open).toHaveBeenCalledTimes(2)
  })

  it('lässt einen Klick außerhalb eines Links unberührt', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const { wrapper } = mountWithApp(MarkdownView, { props: { html: '<p>nur Text</p>' } })
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    wrapper.get('p').element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
    expect(open).not.toHaveBeenCalled()
  })
})
