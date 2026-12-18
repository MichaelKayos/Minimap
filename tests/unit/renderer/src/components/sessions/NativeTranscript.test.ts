import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import NativeTranscript from '@src/renderer/src/components/sessions/NativeTranscript.vue'
import { flushPromises } from '@vue/test-utils'
import { useViewStore } from '@src/renderer/src/stores/view'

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

it('kürzt ein langes Zitat nur durch eine eigene Auswahl', async () => {
  const source = 'x'.repeat(4097)
  const { wrapper } = mountWithApp(NativeTranscript, {
    props: { rows: [{ id: 'a', kind: 'assistant' }], texts: new Map([['a', source]]), ready: true }
  })
  await wrapper.get('.tools button:last-child').trigger('click')
  expect(wrapper.get('textarea').element.value).toBe(source)
  expect(wrapper.get('button[type=submit]').attributes('disabled')).toBeDefined()
  expect(wrapper.emitted('quote')).toBeUndefined()
  await wrapper.get('textarea').setValue('Auszug')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.emitted('quote')).toEqual([['Auszug']])
  wrapper.unmount()
})

it('legt die Markdown-Antwort nur unter einem freien Namen an und öffnet sie in der Vorschau', async () => {
  const text = '**Original**'
  const save = vi
    .fn()
    .mockResolvedValueOnce({ ok: false, reason: 'changed', message: 'Konflikt' })
    .mockResolvedValue({ ok: true, hash: 'abc' })
  const { wrapper } = mountWithApp(NativeTranscript, {
    props: { rows: [{ id: 'a', kind: 'assistant' }], texts: new Map([['a', text]]), ready: true },
    api: { preview: { save } }
  })
  await wrapper.get('.save').trigger('click')
  const input = wrapper.get('input')
  const form = wrapper.get('form')
  await input.setValue('../außerhalb.md')
  await form.trigger('submit')
  expect(save).not.toHaveBeenCalled()
  await input.setValue('README.md')
  await form.trigger('submit')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('schon')
  expect(useViewStore().activeFile).toBeUndefined()
  await input.setValue('Plan')
  await form.trigger('submit')
  await flushPromises()
  expect(save.mock.calls).toEqual(
    ['README.md', 'Plan.md'].map((path) => [{ path, text, expectedHash: null, overwrite: false }])
  )
  expect(useViewStore().activeFile).toBe('Plan.md')
  expect(wrapper.get('.saved').text()).toBe('Plan.md')
  wrapper.unmount()
})

it('zeigt HTML als Text und lädt weder Bilder noch aktiviert es Links', async () => {
  const source = '<img src="x"> ![Foto](https://example.org/a) [Web](https://example.org) [Datei](file:///a)'
  const { wrapper, api } = mountWithApp(NativeTranscript, {
    props: { rows: [{ id: 'a', kind: 'assistant' }], texts: new Map([['a', source]]), ready: true }
  })
  expect(wrapper.get('.answer').attributes('data-profile')).toBe('chat')
  expect(wrapper.get('.answer').text()).toContain('<img src="x">')
  expect(wrapper.get('.answer a').text()).toBe('Web')
  expect(wrapper.find('img, [href], [data-image-source]').exists()).toBe(false)
  const link = wrapper.get('.answer a')
  await link.trigger('click')
  await link.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(api.app.openExternal).not.toHaveBeenCalled()
  expect(api.preview.externalImage).not.toHaveBeenCalled()
  expect(api.preview.documentImage).not.toHaveBeenCalled()
  wrapper.unmount()
})
