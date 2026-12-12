import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import NativeTranscript from '@src/renderer/src/components/sessions/NativeTranscript.vue'

it('setzt abgeschlossene Antworten als Markdown und bewahrt den Originaltext für Zitat und Kopie', async () => {
  const writeText = vi.fn().mockResolvedValue({ ok: true })
  const source = '**Hallo**\n\n```ts\nconst a = 1\n```'
  const { wrapper } = mountWithApp(NativeTranscript, {
    props: {
      rows: [
        { id: 'u', kind: 'user' },
        { id: 'a', kind: 'assistant' }
      ],
      texts: new Map([
        ['u', source],
        ['a', source]
      ]),
      ready: false
    },
    api: { clipboard: { writeText } }
  })
  expect(wrapper.find('strong').exists()).toBe(false)
  await wrapper.setProps({ ready: true })
  expect(wrapper.get('.user p').text()).toBe(source)
  expect(wrapper.get('.assistant strong').text()).toBe('Hallo')
  expect(wrapper.get('pre code').text()).toBe('const a = 1')
  await wrapper.get('.assistant button:first-child').trigger('click')
  expect(writeText).toHaveBeenCalledWith(source)
  await wrapper.get('.assistant button:last-child').trigger('click')
  expect(wrapper.emitted('quote')).toEqual([[source]])
  wrapper.unmount()
})

it('zeigt HTML als Text und lädt weder Bilder noch aktiviert es Links', () => {
  const source = '<img src="x"> ![Foto](https://example.org/a) [Web](https://example.org) [Datei](file:///a)'
  const { wrapper } = mountWithApp(NativeTranscript, {
    props: { rows: [{ id: 'a', kind: 'assistant' }], texts: new Map([['a', source]]), ready: true }
  })
  expect(wrapper.get('.answer').text()).toContain('<img src="x">')
  expect(wrapper.get('.answer a').text()).toBe('Web')
  expect(wrapper.find('img, [href]').exists()).toBe(false)
  wrapper.unmount()
})
