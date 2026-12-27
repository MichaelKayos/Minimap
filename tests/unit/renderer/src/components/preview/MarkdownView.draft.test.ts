import { it, expect } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'

it('behält offene Abschnitte und die markierte Zeile neben einer Änderung', async () => {
  const context = { profile: 'file' as const, path: 'plan.md' }
  const make = (body: string) =>
    '<details><summary>Titel</summary>Text</details><p data-source-block="0">Markierung</p><p data-source-block="1">' +
    body +
    '</p>'
  const { wrapper } = mountWithApp(MarkdownView, { props: { html: make('alt'), context }, attach: true })
  const details = wrapper.get<HTMLDetailsElement>('article details').element
  details.open = true
  const paragraph = wrapper.get('article p').element
  const selection = window.getSelection()!
  selection.setBaseAndExtent(paragraph.firstChild!, 0, paragraph.firstChild!, 3)
  await wrapper.setProps({ html: make('neu') })
  expect(wrapper.get<HTMLDetailsElement>('article details').element.open).toBe(true)
  expect(wrapper.get('article p').element).toBe(paragraph)
  expect(selection.toString()).toBe('Mar')
  expect(wrapper.text()).toContain('neu')
  wrapper.unmount()
})

it('erhält zugeklappte Absätze auch wenn sich davor Nummerierung und Lesedauer ändern', async () => {
  const context = { profile: 'file' as const, path: 'plan.md' }
  const make = (count: number) =>
    '<p class="reading-stats">' + count + '</p><p data-source-block="' + count + '">Verdeckt</p>\n<p>' + count + '</p>'
  const { wrapper } = mountWithApp(MarkdownView, { props: { html: make(1), context } })
  const closed = wrapper.get<HTMLElement>('[data-source-block]').element
  closed.hidden = true
  closed.dataset['sectionHidden'] = ''
  await wrapper.setProps({ html: make(2) })
  expect(wrapper.get('[data-source-block="2"]').element).toBe(closed)
  expect(closed.hidden).toBe(true)
  expect(closed.hasAttribute('data-section-hidden')).toBe(true)
  wrapper.unmount()
})
