import { it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ObjectEditor from '@src/renderer/src/components/studio/model/ObjectEditor.vue'
import { newField, readObjects } from '@src/shared/studio/ecs-objects'

const field = { ...newField(), title: 'Absender', required: true }
const request = { id: crypto.randomUUID(), title: 'Kundenanfrage', fields: [field] }
const types = [request]
it('bietet beim leeren Index Anlegen an und erklärt fehlende Werte', async () => {
  const model = JSON.stringify({ types, entries: [] })
  const wrapper = mount(ObjectEditor, { props: { model, environment: '/a' } })
  await wrapper.get('header strong + button').trigger('click')
  const fields = wrapper.findAll('form input')
  await fields[0]!.setValue('Test')
  expect(wrapper.get('form button[type=submit]').attributes('disabled')).toBeDefined()
  await fields[1]!.setValue('Erika')
  await wrapper.get('form').trigger('submit')
  const value = String(wrapper.emitted('change')?.[0]?.[0])
  expect(readObjects(value)?.entries[0]?.values[field.id]).toBe('Erika')
  await wrapper.setProps({ model: value })
  expect(wrapper.get('article').text()).toContain('Erika')
  wrapper.unmount()
})
it('sucht im Feld unter 1.000 Einträgen, erhält den Filter und entfernt gesperrte Werte', async () => {
  const entries = Array.from({ length: 1000 }, (_, i) => ({
    id: crypto.randomUUID(),
    title: 'Test',
    type: request.id,
    revision: i + 1,
    values: { [field.id]: 'Kontakt ' + i }
  }))
  const last = entries[999]!
  const model = JSON.stringify({ types, entries })
  const wrapper = mount(ObjectEditor, { props: { model, environment: '/a', allowed: entries.map((e) => e.id) } })
  await wrapper.get('nav select').setValue(field.id)
  await wrapper.get('input[type=search]').setValue('Kontakt 999')
  expect(wrapper.findAll('.entry-list button')).toHaveLength(1)
  await wrapper.get('.entry-list button').trigger('click')
  expect(wrapper.get('article').text()).toContain('1000')
  await wrapper.get('article button').trigger('click')
  expect(wrapper.findAll('.entry-list button')).toHaveLength(1)
  await wrapper.get('.entry-list button').trigger('click')
  await wrapper.setProps({ allowed: [entries[0]!.id] })
  expect(wrapper.find('article').exists()).toBe(false)
  expect(wrapper.html()).not.toContain(last.id)
  expect(wrapper.html()).not.toContain('Kontakt 999')
  expect(wrapper.findAll('.entry-list button')).toHaveLength(1)
  await wrapper.setProps({ environment: '/b', model: JSON.stringify({ types, entries: [] }) })
  expect(wrapper.findAll('.entry-list button')).toHaveLength(0)
  wrapper.unmount()
})
