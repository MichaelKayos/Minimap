import { defineComponent } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { studio } from '@src/shared/contract/studio'
import { emptyModel, productCommandSchema } from '@src/shared/studio/product-model'
import { useProductDocument } from '@src/renderer/src/composables/use-product-document'
import ProductStudio from '@src/renderer/src/components/studio/model/ProductStudio.vue'
import ModelLibrary from '@src/renderer/src/components/studio/model/ModelLibrary.vue'
import { readGroup, pathOf } from '@src/shared/studio/ecs-graph'
import { visibleEntries, type ModelEntry } from '@src/renderer/src/studio/model-library'
import * as v from 'valibot'

it.each(['de', 'en'] as const)(
  'folgt der Eigenschaft in beiden Richtungen, ohne das Beispiel zu speichern (%s)',
  async (language) => {
    const api = createFakeApi()
    const requests = vi.fn(() => JSON.stringify({ reason: 'unavailable' }))
    api.answer(studio.model, requests)
    const { wrapper } = mountWithApp(ProductStudio, { language, api, props: {} })
    const article = () => wrapper.get('article')
    expect(article().attributes('data-entry')).toBe('studio:assignTarget')
    await article().get('.link').trigger('click')
    expect(article().attributes('data-entry')).toBe('studio:marker')
    await article().get('.detail-tools button').trigger('click')
    expect(article().attributes('data-entry')).toBe('studio:assignTarget')
    await wrapper.get('input[type=search]').setValue(language === 'de' ? 'Zielkandidat' : 'Target candidate')
    await wrapper.get('.entry').trigger('click')
    expect(article().attributes('data-entry')).toBe('studio:candidate')
    expect(article().text()).not.toContain('studio:candidate')
    await wrapper.get('input[type=checkbox]').setValue(true)
    expect(article().text()).toContain('studio:candidate')
    expect(requests).not.toHaveBeenCalled()
    wrapper.unmount()
  }
)

it('führt vom Status zur Freigabe und derselben Eigenschaft zurück und öffnet einen prüfbaren Graphen', async () => {
  const field = { id: crypto.randomUUID(), title: 'Status', kind: 'status', required: false, target: '' }
  const type = { id: crypto.randomUUID(), title: 'Anfrage', fields: [field] }
  const model = { ...emptyModel(), objects: JSON.stringify({ types: [type], entries: [] }) }
  const { wrapper } = mountWithApp(ModelLibrary, { props: { model, revision: 1 } })
  await wrapper.get('select').setValue('property')
  await wrapper.get('input[type=search]').setValue('Status')
  await wrapper.get('.entry').trigger('click')
  expect(wrapper.get('article').attributes('data-entry')).toBe(field.id)
  const action = wrapper.findAll('.link').find((el) => el.text().includes('Freigabe prüfen'))
  expect(action).toBeDefined()
  await action?.trigger('click')
  expect(wrapper.get('article').text()).toContain('Manueller Testlauf')
  await wrapper.get('article .primary').trigger('click')
  const entry = wrapper.emitted<[ModelEntry]>('open')?.[0]?.[0]
  const graph = readGroup(entry?.group ?? '')
  if (!graph) throw Error('Prüfgraph fehlt')
  const path = pathOf(graph)
  expect('path' in path && path.path.map((item) => item.kind)).toEqual([
    'title',
    'target',
    'status',
    'confirm',
    'result'
  ])
  await wrapper.get('.detail-tools button').trigger('click')
  expect(wrapper.get('article').attributes('data-entry')).toBe(field.id)
  expect(wrapper.findAll('.entry')).toHaveLength(1)
  wrapper.unmount()
})

it('öffnet aus dem Produktmodell die ausgewählte eigene Art und ihre Bestätigungsregel', async () => {
  const api = createFakeApi()
  const field = { id: crypto.randomUUID(), title: 'Status', kind: 'status', required: false, target: '' }
  const first = { id: crypto.randomUUID(), title: 'Zuerst', fields: [] }
  const type = { id: crypto.randomUUID(), title: 'Kundenanfrage', fields: [field] }
  const model = { ...emptyModel(), objects: JSON.stringify({ types: [first, type], entries: [] }) }
  const requests = vi.fn(() => JSON.stringify({ model, expected: { revision: 1, version: 'v1' }, active: null }))
  api.answer(studio.model, requests)
  const { wrapper } = mountWithApp(ProductStudio, {
    api,
    props: { environment: '/projekt' },
    stubs: { RuleSurface: true }
  })
  await flushPromises()
  const search = wrapper.get('.library input[type=search]')
  await search.setValue(type.title)
  await wrapper.get('.entry').trigger('click')
  await wrapper.get('article .primary').trigger('click')
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(wrapper.get<HTMLSelectElement>('.objects header select').element.value).toBe(type.id)
  await wrapper.get('nav button').trigger('click')
  await search.setValue('Freigabe prüfen')
  await wrapper.get('.entry').trigger('click')
  await wrapper.get('article .primary').trigger('click')
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(wrapper.get('.rule-editor').text()).toContain('Freigabe prüfen')
  expect(wrapper.find('.variants .marking').exists()).toBe(false)
  expect(requests).toHaveBeenCalledTimes(1)
  wrapper.unmount()
})

it('findet keine gesperrten Werte, auch wenn sie im Quellbestand vorkommen', () => {
  const rows: ModelEntry[] = [
    { id: 'p', title: 'Privat', text: 'Entwurf', kind: 'property', status: 'denied', links: [] }
  ]
  expect(visibleEntries(rows, 'all', 'privat')).toEqual([])
  expect(visibleEntries(rows, 'all', 'Entwurf')).toEqual([])
})

async function setup() {
  const api = createFakeApi()
  let version = 1
  const view = () => ({ model: emptyModel(), active: null, expected: { revision: version, version: String(version) } })
  const saves: number[] = []
  api.answer(studio.model, ({ command }) => {
    const parsed = v.parse(v.pipe(v.string(), v.parseJson(), productCommandSchema), command)
    if (parsed.action === 'save') {
      saves.push(parsed.expected?.revision ?? 0)
      if (parsed.expected?.revision !== version) return JSON.stringify({ reason: 'conflict' })
      version++
      return JSON.stringify({ ...view(), model: parsed.model })
    }
    return JSON.stringify(view())
  })
  const component = defineComponent({ setup: () => useProductDocument('/projekt'), render: () => null })
  const { wrapper } = mountWithApp(component, { api })
  await flushPromises()
  return { wrapper, saves, other: () => version++ }
}
it('ersetzt beim Zurücksetzen keine fremde Änderung durch den offenen Entwurf', async () => {
  const { wrapper, saves, other } = await setup()
  const vm = wrapper.vm
  vm.edit({ ...emptyModel(), idea: 'A' })
  other()
  await vm.select(false)
  expect(vm.revision).toBe(1)
  await vm.save()
  expect(saves).toEqual([1])
  expect(vm.reason).toBe('conflict')
  expect(vm.draft.idea).toBe('A')
  wrapper.unmount()
})

it('speichert nach einer Regeländerung keine fremde Rücknahme als Vorschlagsrücknahme', async () => {
  const { wrapper, saves } = await setup()
  const vm = wrapper.vm
  await vm.apply({ model: { ...emptyModel(), idea: 'Beispiel' }, revision: 1 })
  expect(vm.undoAllowed).toBe(true)
  vm.edit({ ...vm.draft, copy: { gap: 32, base: 30, major: 1 } })
  await vm.undoProposal()
  expect(vm.draft.copy?.gap).toBe(32)
  expect(saves).toEqual([1])
  wrapper.unmount()
})
