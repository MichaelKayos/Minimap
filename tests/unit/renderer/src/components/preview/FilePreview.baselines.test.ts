import { flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import { open, text } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)
const path = 'Plan.md'
const version = {
  path,
  id: '189810cd-407f-4ae7-b521-c2ce8b3a5a46',
  at: 10,
  kind: 'named' as const,
  name: 'Start',
  bytes: 5
}

async function setup() {
  const view = await open(text('Beim Öffnen\nZweite Zeile', 'h1'), { path })
  const { api, wrapper, send } = view
  api.preview.markdownHistory.mockResolvedValue({ entries: [] })
  await send(text('Neue Fassung', 'h2'))
  await wrapper.get('.document-history').trigger('click')
  await vi.dynamicImportSettled()
  await wrapper.get('.compare-document').trigger('click')
  await vi.dynamicImportSettled()
  await flushPromises()
  return view
}

it('hält die Fassung beim Öffnen mit Zeilen und Versionskennung unabhängig vom Nachladen fest', async () => {
  const { wrapper, api } = await setup()
  expect(wrapper.get('.comparison-base').text()).toContain('Beim Öffnen')
  expect(wrapper.get('.comparison-base').text()).toMatch(/2\s+Zweite Zeile/)
  expect(wrapper.get('.comparison-current').text()).toContain('Neue Fassung')
  expect(wrapper.get('.baseline-id').text()).toContain('h1')
  expect(api.preview.save).not.toHaveBeenCalled()
})

it('erklärt fehlende Prüfung, Übergabe und Git-Basis, ohne die Datei zu verändern', async () => {
  const { wrapper, api } = await setup()
  api.git.markdownHead.mockResolvedValue({ reason: 'noRepository' })
  for (const [choice, word] of [
    ['review', 'Prüfung'],
    ['handoff', 'Übergabe'],
    ['head', 'Git'],
    ['named', 'benannten']
  ] as const) {
    await wrapper.get('.choose-base').setValue(choice)
    await flushPromises()
    expect(wrapper.get('.base-unavailable').text()).toContain(word)
    expect(wrapper.find('.comparison-base').exists()).toBe(false)
  }
  expect(api.git.markdownHead).toHaveBeenCalledWith(path)
  expect(api.preview.save).not.toHaveBeenCalled()
})

it('verwendet den ausgewählten benannten Stand nur für seine Datei und erklärt eine zwischenzeitliche Löschung', async () => {
  const { wrapper, api } = await setup()
  api.preview.markdownHistory.mockResolvedValueOnce({ entries: [version] }).mockResolvedValueOnce({ reason: 'missing' })
  await wrapper.get('.choose-base').setValue('named')
  await flushPromises()
  await wrapper.get('.choose-version').setValue(version.id)
  await flushPromises()
  expect(api.preview.markdownHistory).toHaveBeenLastCalledWith({ action: 'open', path, id: version.id })
  expect(wrapper.get('.base-unavailable').text()).toContain('gelöscht')
})

it('zeigt den bestätigten Prüfstand genau dieser Datei samt unveränderlicher Kennung', async () => {
  const { wrapper, api } = await setup()
  const reviewed = { ...version, kind: 'review' as const, name: null }
  const other = { ...reviewed, path: 'Andere.md', id: '8f69a10b-b52e-4242-a58b-3df59ec21d80' }
  api.preview.markdownHistory
    .mockResolvedValueOnce({ entries: [other, reviewed] })
    .mockResolvedValueOnce({ entries: [reviewed], text: 'Geprüft' })
  await wrapper.get('.choose-base').setValue('review')
  await flushPromises()
  expect(api.preview.markdownHistory).toHaveBeenLastCalledWith({ action: 'open', path, id: reviewed.id })
  expect(wrapper.get('.comparison-base').text()).toContain('Geprüft')
  expect(wrapper.get('.baseline-id').text()).toContain(reviewed.id)
})

it('übernimmt keinen verspäteten Git-Stand nach Wechsel der Auswahl', async () => {
  const { wrapper, api } = await setup()
  let answer!: (result: { path: string; revision: string; text: string }) => void
  api.git.markdownHead.mockReturnValue(
    new Promise((resolve) => {
      answer = resolve
    })
  )
  await wrapper.get('.choose-base').setValue('head')
  await wrapper.get('.choose-base').setValue('opening')
  answer({ path, text: 'Fremd', revision: 'alt' })
  await flushPromises()
  expect(wrapper.get('.comparison-base').text()).toContain('Beim Öffnen')
})
