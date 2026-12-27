// native-agent-sessions/57: Die Suche liest neu, sobald eine Antwortzeile wächst; daneben gibt es keine Texte mehr.
import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { shallowReactive } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import NativeFind from '@src/renderer/src/components/sessions/NativeFind.vue'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'

it('sucht neu, wenn die laufende Antwort in der Zeitleiste ersetzt wird', async () => {
  const history = document.createElement('div')
  history.innerHTML = '<p data-find-text>Zwei</p>'
  document.body.append(history)
  const rows = shallowReactive<NativeRow[]>([{ id: 'a1', kind: 'assistant', text: 'Zwei', state: 'streaming' }])
  const { wrapper } = mountWithApp(NativeFind, { props: { history, rows, count: 1 }, attach: true })
  await wrapper.get('input').setValue('Zwei')
  await flushPromises()
  expect(wrapper.get('[role="status"]').text()).toBe('1 / 1')
  history.innerHTML = '<p data-find-text>Zwei und Zwei</p>'
  // Wie der Strom: Die Zeile wird ersetzt, Zahl und Eigenschaften bleiben gleich.
  rows[0] = { id: 'a1', kind: 'assistant', text: 'Zwei und Zwei', state: 'streaming' }
  await flushPromises()
  expect(wrapper.get('[role="status"]').text()).toBe('1 / 2')
  wrapper.unmount()
  history.remove()
})
