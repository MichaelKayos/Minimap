import { useIdeaDraftStore } from '@src/renderer/src/stores/idea-draft'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { mount, flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { ideation } from '@src/shared/contract/ideation'
import IdeaModel from '@src/renderer/src/components/studio/model/IdeaModel.vue'
import { emptyModel } from '@src/shared/studio/product-model'
import { objectTypes } from '@src/shared/studio/ecs-objects'
import type { ProposeIdea } from '@src/shared/studio/ecs-idea'

const proposal = {
  role: 'Design',
  author: 'A',
  idea: 'Beispiel',
  target: 'Anfrage',
  assumption: 'Frist?',
  fields: [{ title: 'Ende', kind: 'date' }]
}
const pair = [proposal, { ...proposal, author: 'B', role: 'Review' }]
it('fragt den Agenten nur ausdrücklich und ersetzt eine Ablehnung nicht durch Vorlagen', async () => {
  const api = createFakeApi()
  const ask = vi.fn(() => ({ reason: 'denied' as const }))
  api.answer(ideation.proposals, ask)
  const { wrapper } = mountWithApp(IdeaModel, {
    api,
    props: { environment: '/projekt', model: emptyModel(), revision: 2 }
  })
  await wrapper.get('textarea').setValue('Idee')
  expect(ask).not.toHaveBeenCalled()
  await wrapper.get('.sources button').trigger('click')
  await flushPromises()
  expect(ask).not.toHaveBeenCalled()
  await wrapper.get('.sources button:last-child').trigger('click')
  await flushPromises()
  expect(ask).toHaveBeenCalledOnce()
  expect(wrapper.get('[role=alert]').text()).toContain('Freigabe')
  expect(wrapper.find('.proposals').exists()).toBe(false)
  wrapper.unmount()
})
it('übermittelt nur bestätigte Typnamen und verwirft veraltete oder ungültige Antworten', async () => {
  const pending: ((value: unknown) => void)[] = []
  const propose = vi.fn<ProposeIdea>(() => new Promise((resolve) => pending.push(resolve)))
  const model = {
    ...emptyModel(),
    objects: JSON.stringify({ entries: [], types: [{ title: 'Privat', id: crypto.randomUUID(), fields: [] }] })
  }
  const wrapper = mount(IdeaModel, { props: { model, revision: 1, propose } })
  const input = wrapper.get('textarea')
  await input.setValue('Alt')
  await wrapper.get('button').trigger('click')
  expect(propose).toHaveBeenCalledWith({ idea: 'Alt', revision: 1 })
  await input.setValue('Neu')
  await wrapper.get('button').trigger('click')
  pending[1]?.(pair)
  await flushPromises()
  expect(wrapper.text()).toContain('Anfrage')
  pending[0]?.([{ ...proposal, target: 'Veraltet' }, proposal])
  await flushPromises()
  expect(wrapper.text()).not.toContain('Veraltet')
  await wrapper.get('input[type=checkbox]').setValue(true)
  await wrapper.get('button').trigger('click')
  expect(propose.mock.calls[2]?.[0].types?.[0]?.title).toBe('Privat')
  pending[2]?.([{ ...proposal, script: 'x' }, proposal])
  await flushPromises()
  expect(wrapper.find('[role=alert]').exists()).toBe(true)
  expect(wrapper.find('footer').exists()).toBe(false)
  wrapper.unmount()
})
it('übernimmt nur den gewählten Teil und behält den zweiten Vorschlag bei geändertem Stand', async () => {
  const model = emptyModel()
  const wrapper = mount(IdeaModel, { props: { model, revision: 0, propose: async () => pair } })
  await wrapper.get('textarea').setValue('Idee')
  await wrapper.get('button').trigger('click')
  await flushPromises()
  await wrapper.findAll('input[type=checkbox]')[1]!.setValue(false)
  await wrapper.get('footer button').trigger('click')
  const applied = wrapper.emitted<{ model: typeof model; revision: number }[]>('apply')?.[0]?.[0]
  if (!applied) throw Error('Übernahme fehlt')
  expect(applied.model.idea).toBe('')
  expect(objectTypes(applied.model.objects)[0]?.title).toBe('Anfrage')
  await wrapper.setProps({ model: applied.model, revision: 1 })
  const other = wrapper.findAll('input[type=radio]')[1]!
  await other.setValue()
  expect(wrapper.findAll('footer button')).toHaveLength(1)
  expect(wrapper.get('[role=status]').text()).toContain('geändert')
  await wrapper.findAll('button').at(-1)!.trigger('click')
  expect(wrapper.emitted('undo')).toHaveLength(1)
  await wrapper.setProps({ undoAllowed: false })
  expect(wrapper.text()).not.toContain('rückgängig')
  await wrapper.setProps({ undoAllowed: true, revision: 2 })
  expect(wrapper.text()).not.toContain('rückgängig')
  await wrapper.setProps({ revision: 1, model: { ...applied.model, groups: ['Gruppe'] } })
  expect(wrapper.text()).not.toContain('rückgängig')
  await wrapper.setProps({ model: { ...applied.model, copy: { major: 1, base: 30, gap: 31 } } })
  expect(wrapper.text()).not.toContain('rückgängig')
  expect(wrapper.emitted('apply')).toHaveLength(1)
  wrapper.unmount()
})
it('entwertet lokale Vorschläge bei einer Entwurfsänderung ohne neue Fassung', async () => {
  const model = emptyModel()
  const wrapper = mount(IdeaModel, { props: { model, revision: 0 } })
  await wrapper.get('textarea').setValue('Kundenanfrage')
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(wrapper.findAll('footer button')).toHaveLength(2)
  await wrapper.setProps({ model: { ...model, groups: ['Geändert'] } })
  expect(wrapper.findAll('footer button')).toHaveLength(1)
  expect(wrapper.get('[role=status]').text()).toContain('geändert')
  wrapper.unmount()
})

it('nutzt ohne Assistenten weiter lokale Vorlagen und sendet nichts zum Anbieter', async () => {
  const api = createFakeApi()
  const ask = vi.fn(() => ({ reason: 'denied' as const }))
  api.answer(ideation.proposals, ask)
  const { wrapper } = mountWithApp(IdeaModel, {
    api,
    props: { environment: '/projekt', model: emptyModel(), revision: 2 }
  })
  const slots = usePluginSlotsStore()
  slots.parts = slots.parts.filter((part) => part.id !== 'studio-assistants')
  await wrapper.get('textarea').setValue('Idee')
  await wrapper.get('.sources button:last-child').trigger('click')
  await flushPromises()
  expect(ask).not.toHaveBeenCalled()
  expect(wrapper.get('[role=alert]').text()).toContain('Keine Agentenvorschläge')
  await wrapper.get('.sources button').trigger('click')
  await flushPromises()
  expect(wrapper.find('.proposals').exists()).toBe(true)
  wrapper.unmount()
})

it('übernimmt nur einen ausdrücklich gewählten Entwurf der aktuellen Umgebung', async () => {
  const { wrapper } = mountWithApp(IdeaModel, {
    api: createFakeApi(),
    props: { environment: '/a', model: emptyModel(), revision: 1 }
  })
  const env = useEnvironmentStore()
  const draft = useIdeaDraftStore()
  const field = wrapper.get('textarea')
  await field.setValue('Eigener Text')
  const take = () => wrapper.get('.idea-model > div button').trigger('click')
  env.environment = { path: '/b', name: 'B' }
  draft.set('/b', 'Fremd')
  await take()
  expect(field.element.value).toBe('Eigener Text')
  env.environment = { path: '/a', name: 'A' }
  await take()
  expect(field.element.value).toBe('Eigener Text')
  draft.set('/a', 'Skizze')
  await take()
  expect(field.element.value).toBe('Skizze')
  wrapper.unmount()
})
