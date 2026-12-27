import { describe, it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { useSettingsStore } from '@src/renderer/src/stores/settings'

async function open(count: number) {
  const content = Array.from({ length: count }, (_, index) => '  const n = ' + index + ';').join('\n') + '\n'
  const { html } = await renderMarkdownFile('~~~ts filename="src/Mein Plan.ts"\n' + content + '~~~', 'de')
  const mounted = mountWithApp(MarkdownView, {
    props: { html, context: { profile: 'file', path: 'docs/Plan.md' } },
    stubs: { teleport: false },
    attach: true
  })
  await flushPromises()
  return { ...mounted, content }
}
describe('Codeblöcke (dateien/46)', () => {
  it.each([29, 30, 31])('zeigt bei %i Zeilen Sprache, Dateiname und die richtige Vorschau', async (count) => {
    const { wrapper, api, content } = await open(count)
    const block = wrapper.get('.markdown-code')
    expect(block.text()).toContain('ts')
    expect(block.text()).toContain('src/Mein Plan.ts')
    expect(block.find('.code-expand').exists()).toBe(count >= 30)
    expect(block.attributes('data-short') !== undefined).toBe(count >= 30)
    api.clipboard.writeText.mockResolvedValue({ ok: true })
    await block.get('.code-numbers').trigger('click')
    await block.get('.code-copy').trigger('click')
    await flushPromises()
    expect(api.clipboard.writeText).toHaveBeenCalledExactlyOnceWith(content)
    expect(block.get('[role=status]').text()).toContain('Kopiert')
    useSettingsStore().set('markdownShortCode', false)
    await flushPromises()
    expect(block.attributes('data-short')).toBeUndefined()
    wrapper.unmount()
  })
})
it('zeigt eine gefundene Zeile vollständig und behält die Wahl beim Bearbeiten eines Nachbarabsatzes', async () => {
  const { wrapper, content } = await open(31)
  const block = wrapper.get('.markdown-code')
  await block.get('pre').trigger('beforematch')
  await flushPromises()
  expect(block.attributes('data-short')).toBeUndefined()
  const changed = await renderMarkdownFile('~~~ts filename="src/Mein Plan.ts"\n' + content + '~~~\n\nNeu', 'de')
  await wrapper.setProps({ html: changed.html })
  expect(wrapper.get('.markdown-code').element).toBe(block.element)
  expect(wrapper.get('.markdown-code').attributes('data-short')).toBeUndefined()
  await block.get('.code-wrap').trigger('click')
  expect(block.attributes('data-wrap')).toBeDefined()
  wrapper.unmount()
})

it('übernimmt die farbigen Zeilen in die Großansicht ohne das Original zu verschieben', async () => {
  const { wrapper } = await open(31)
  const original = wrapper.get('.markdown-code pre').element
  await wrapper.get('.code-large').trigger('click')
  await flushPromises()
  const clone = wrapper.get('.code-full pre').element
  expect(clone).not.toBe(original)
  expect(clone.isEqualNode(original)).toBe(true)
  expect(wrapper.get('.markdown-code pre').element).toBe(original)
  wrapper.unmount()
})
