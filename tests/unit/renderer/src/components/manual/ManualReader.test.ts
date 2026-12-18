import { expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { useManualStore } from '@src/renderer/src/stores/manual'
import ManualReader from '@src/renderer/src/components/manual/ManualReader.vue'

async function openReader() {
  const { wrapper } = mountWithApp(ManualReader)
  await vi.waitFor(() => expect(wrapper.findAll('.entry')).toHaveLength(6))
  return wrapper
}

it('zeigt dieselben vier Gruppen in der Übersicht und der einklappbaren Liste', async () => {
  const reader = await openReader()
  expect(reader.findAll('.start h2').map((el) => el.text())).toEqual([
    'Tutorials',
    'Anleitungen',
    'Referenz',
    'Erklärungen'
  ])
  expect(reader.findAll('.links button').map((el) => el.text())).toEqual(
    reader.findAll('.entry').map((el) => el.text())
  )
  await reader.get('.category').trigger('click')
  expect(reader.get('.category').attributes('aria-expanded')).toBe('false')
  expect(reader.findAll('.entry')).toHaveLength(5)
  await reader.get('.links button').trigger('click')
  expect(reader.get('.entry[aria-current]').text()).toBe(reader.get('article h1').text())
  await reader.get('.home').trigger('click')
  expect(reader.get('.start h1').text()).toBe('Handbuch')
})

it('wechselt mit demselben Artikel zur englischen Fassung', async () => {
  const reader = await openReader()
  await reader.get('.entry').trigger('click')
  const title = reader.get('article h1').text()
  setLanguage('en')
  await nextTick()
  expect(useManualStore().current).toBe('first')
  expect(reader.get('.entry[aria-current]').text()).not.toBe(title)
  expect(reader.get('article').attributes('lang')).toBe('en')
})

it('kennzeichnet den englischen Ersatz in der Liste und am Artikel', async () => {
  const reader = await openReader()
  expect(reader.get('.entry small').text()).toBe('EN')
  await reader.get('.entry small').trigger('click')
  expect(reader.get('.fallback').text()).toContain('Englisch')
  expect(reader.get('article').attributes('lang')).toBe('en')
  setLanguage('en')
  await nextTick()
  expect(reader.find('.fallback').exists()).toBe(false)
})
