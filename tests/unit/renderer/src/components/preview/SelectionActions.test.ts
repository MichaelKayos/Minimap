import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import SelectionActions from '@src/renderer/src/components/preview/SelectionActions.vue'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { useSettingsStore } from '@src/renderer/src/stores/settings'

it('ignoriert verspätete Scrollmeldungen von vor der Auswahl und schließt erst bei Bewegung', async () => {
  const source = 'Eine Stelle'
  const { html, blocks } = await renderMarkdownFile(source, 'de')
  const body = document.createElement('div')
  body.innerHTML = '<article data-profile="file">' + html + '</article>'
  document.body.append(body)
  const doc = { path: 'Plan.md', source, body, blocks, active: true }
  const { wrapper } = mountWithApp(SelectionActions, { props: { doc }, attach: true })
  try {
    body.scrollTop = 42
    await flushPromises()
    const text = body.querySelector('p[data-source-block]')!.firstChild!
    window.getSelection()!.setBaseAndExtent(text, 0, text, source.length)
    document.dispatchEvent(new Event('selectionchange'))
    await flushPromises()
    expect(wrapper.find('[role=toolbar]').exists()).toBe(true)
    body.dispatchEvent(new Event('scroll'))
    await flushPromises()
    expect(wrapper.find('[role=toolbar]').exists()).toBe(true)
    body.scrollTop = 60
    body.dispatchEvent(new Event('scroll'))
    await flushPromises()
    expect(wrapper.find('[role=toolbar]').exists()).toBe(false)
  } finally {
    wrapper.unmount()
    body.remove()
  }
})

it('wartet das Auswahlende ab und kopiert Markdown und Text getrennt', async () => {
  const source = 'Vor **A &amp; B** und [Ort](ort.md).\n\nZweiter *Absatz* danach.'
  const { html, blocks } = await renderMarkdownFile(source, 'de')
  const body = document.createElement('div')
  body.innerHTML = '<article data-profile="file">' + html + '</article>'
  document.body.append(body)
  const doc = { path: 'Plan.md', source, body, blocks, active: true }
  const { wrapper, api } = mountWithApp(SelectionActions, { props: { doc }, attach: true })
  api.clipboard.writeText.mockResolvedValue({ ok: true })
  const selection = window.getSelection()!
  body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  selection.setBaseAndExtent(body.querySelector('strong')!.firstChild!, 0, body.querySelector('em')!.firstChild!, 6)
  document.dispatchEvent(new Event('selectionchange'))
  await flushPromises()
  expect(wrapper.find('[role=toolbar]').exists()).toBe(false)
  body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  await flushPromises()
  const buttons = wrapper.findAll('button')
  await buttons[0]!.trigger('click')
  expect(api.clipboard.writeText).toHaveBeenLastCalledWith('A & B und Ort.\n\nZweiter Absatz')
  await buttons[1]!.trigger('click')
  expect(api.clipboard.writeText).toHaveBeenLastCalledWith('**A &amp; B** und [Ort](ort.md).\n\nZweiter *Absatz*')
  useSettingsStore().set('markdownSelection', false)
  await flushPromises()
  expect(wrapper.find('[role=toolbar]').exists()).toBe(false)
  wrapper.unmount()
  body.remove()
})
