import { createPinia, setActivePinia } from 'pinia'
import { it, expect } from 'vitest'
import { fakeApi } from '../../../api-module'
import { workflows } from '@src/shared/contract/workflows'
import { useWorkflowsStore } from '@src/renderer/src/stores/workflows'

it('behält bei Konflikt den eigenen Entwurf für den Vergleich und sperrt jede Ausführung', async () => {
  setActivePinia(createPinia())
  const api = fakeApi()
  const file = 'Test.bpmn'
  const definition = { id: 'test', name: 'Alt', nodes: [], lanes: [], flows: [] }
  const base = { file, definition, metadata: { targetNamespace: 'urn:test' }, revision: '1' }
  const external = { ...base, definition: { ...definition, name: 'Extern' }, revision: '2' }
  let current = base
  api.answer(workflows.open, () => current)
  api.answer(workflows.save, () => ({ reason: 'changed', entry: file }))
  const store = useWorkflowsStore()
  await store.open(file)
  current = external
  store.edit({ ...definition, name: 'Eigene Änderung' })
  await store.save()
  expect(store.conflict).toMatchObject({ base, external, local: { name: 'Eigene Änderung' } })
  expect(store.canStart).toBe(false)
  expect(store.draft?.name).toBe('Eigene Änderung')
  store.acceptExternal()
  expect(store.draft?.name).toBe('Extern')
  expect(store.conflict).toBeUndefined()
})

it('übernimmt während des Speicherns neu eingegebene Änderungen und schützt sie vor dem Wechsel', async () => {
  setActivePinia(createPinia())
  const api = fakeApi()
  const file = 'Test.bpmn'
  const definition = { id: 'test', name: 'Test', nodes: [], lanes: [], flows: [] }
  const base = { file, definition, metadata: { targetNamespace: 'urn:test' }, revision: '1' }
  api.answer(workflows.create, () => base)
  api.answer(workflows.save, (input) => ({ ...base, definition: input.definition, revision: '2' }))
  const store = useWorkflowsStore()
  await store.create(file, definition)
  store.edit({ ...definition, name: 'Stand 2' })
  const saved = store.save()
  store.edit({ ...definition, name: 'Stand 3' })
  await saved
  expect(store.base?.definition.name).toBe('Stand 2')
  expect(store.draft?.name).toBe('Stand 3')
  expect(store.dirty).toBe(true)
  expect(await store.publish('v1')).toMatchObject({ reason: 'conflict' })
  expect(await store.remove()).toMatchObject({ reason: 'conflict' })
  expect(await store.open('Andere.bpmn')).toMatchObject({ reason: 'conflict' })
  store.discard()
  expect(store.draft).toBeUndefined()
})

it('erkennt beim Aktualisieren auch den Verlust einer zuvor lesbaren Fassung', async () => {
  setActivePinia(createPinia())
  const api = fakeApi()
  const file = 'Test.published.bpmn'
  const definition = { id: 'test', version: 'v1', name: 'Test', nodes: [], lanes: [], flows: [] }
  const base = { file, definition, metadata: { targetNamespace: 'urn:test' }, revision: '1' }
  api.answer(workflows.version, () => base)
  api.answer(workflows.list, () => ({ items: [], problems: [] }))
  api.answer(workflows.open, () => ({ reason: 'missing', entry: file }))
  const store = useWorkflowsStore()
  await store.version('test', 'v1')
  expect(store.canStart).toBe(true)
  store.edit({ ...definition, name: 'Verboten' })
  expect(store.draft?.name).toBe('Test')
  await store.refresh()
  expect(store.canStart).toBe(false)
  expect(store.conflict?.external).toMatchObject({ reason: 'missing' })
  store.acceptExternal()
  expect(store.base).toEqual(base)
})
