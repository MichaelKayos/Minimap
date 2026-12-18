import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ManualReader from '@src/renderer/src/components/manual/ManualReader.vue'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { manualHits } from '@src/renderer/src/manual/search'

async function openReader() {
  const { wrapper } = mountWithApp(ManualReader)
  await vi.waitFor(() => expect(wrapper.findAll('.entry')).toHaveLength(6))
  return { reader: wrapper, input: wrapper.get('input') }
}

it('findet Fließtext über Formatgrenzen in eingeklappten Gruppen und behält die Lesestelle beim Leeren', async () => {
  const { reader, input } = await openReader()
  await reader.get('.category').trigger('click')
  await input.setValue('LINKEN RIBBON feature backlog')
  await vi.waitFor(() => expect(reader.find('.results mark').exists()).toBe(true), { timeout: 15000 })
  expect(reader.findAll('.results button')).toHaveLength(1)
  expect(reader.get('.results mark').text()).toBe('linken Ribbon Feature Backlog')
  expect(reader.get('.results small').text()).toBe('Tutorials')
  await input.trigger('keydown', { key: 'Enter' })
  await vi.waitFor(() => expect(reader.find('article img').exists()).toBe(true))
  expect(reader.get('article h1').text()).toBe('Dein erstes Ticket')
  expect(input.element.value).toBe('LINKEN RIBBON feature backlog')
  const paper = reader.get('.paper').element
  paper.scrollTop = 183
  await reader.get('.lookup button').trigger('click')
  expect(reader.get('.category').attributes('aria-expanded')).toBe('false')
  expect(paper.scrollTop).toBe(183)
})

it('durchsucht genau die gewählte Sprachfassung einschließlich Ersatz und behandelt Sonderzeichen wörtlich', async () => {
  const { reader, input } = await openReader()
  await input.setValue('reproduce the change')
  await vi.waitFor(() => expect(reader.find('.results mark').exists()).toBe(true), { timeout: 15000 })
  expect(reader.findAll('.results button')).toHaveLength(1)
  await reader.get('.results button').trigger('click')
  await vi.waitFor(() => expect(reader.find('article a').exists()).toBe(true))
  const root = reader.get('article').element
  expect(manualHits(root, 'derzeit nur')).toHaveLength(0)
  expect(manualHits(root, 'reproduce')).toHaveLength(1)
  await input.setValue('**Status:**')
  expect(reader.get('.results strong').text()).toBe('Felder einer Ticketdatei')
  await input.setValue('Ticketfelder')
  expect(reader.get('.results strong').text()).toBe('Board und Markdown')
  await input.setValue('.*')
  expect(reader.get('.results').text()).toContain('Keine Treffer')
  await input.setValue('your first ticket')
  expect(reader.get('.results').text()).toContain('Keine Treffer')
  setLanguage('en')
  await vi.waitFor(() => expect(reader.find('.results mark').exists()).toBe(true))
  expect(reader.get('.results strong').text()).toBe('Your first ticket')
  await input.setValue('  ')
  expect(reader.find('.results').exists()).toBe(false)
  expect(reader.findAll('.category')).toHaveLength(4)
})
