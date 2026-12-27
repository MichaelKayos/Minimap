import { it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ObjectEditor from '@src/renderer/src/components/studio/model/ObjectEditor.vue'
import { newField, readObjects } from '@src/shared/studio/ecs-objects'

const due = { ...newField(), title: 'Frist', kind: 'date' as const, required: true }
const request = { id: crypto.randomUUID(), title: 'Anfrage', fields: [due] }
const ref = { ...newField(), title: 'Bezug', kind: 'reference' as const, target: request.id }
const other = { id: crypto.randomUUID(), title: 'Antwort', fields: [ref] }
const types = [request, other]
const row = {
  id: crypto.randomUUID(),
  title: 'Lieferung',
  type: request.id,
  revision: 1,
  values: { [due.id]: '2026-12-01' }
}
const link = { id: crypto.randomUUID(), title: 'Brief', type: other.id, revision: 1, values: { [ref.id]: row.id } }
const model = JSON.stringify({ types, entries: [row] })
const show = (raw: string) => mount(ObjectEditor, { props: { model: raw, environment: '/a' } })

it('legt an, ändert die Frist und liest nach erneutem Öffnen dieselbe Kennung', async () => {
  const first = show(JSON.stringify({ types, entries: [] }))
  await first.get('header strong + button').trigger('click')
  await first.get('form input').setValue('Post')
  await first.get('input[type=date]').setValue('2026-12-01')
  await first.get('form').trigger('submit')
  const created = String(first.emitted('change')?.[0]?.[0])
  const id = readObjects(created)?.entries[0]?.id
  expect(id).toBeTruthy()
  await first.setProps({ model: created })
  await first.get('article footer button').trigger('click')
  await first.get('input[type=date]').setValue('2026-12-24')
  await first.get('form').trigger('submit')
  const saved = String(first.emitted('change')?.[1]?.[0])
  first.unmount()
  const again = show(saved)
  await again.get('[data-id="' + id + '"]').trigger('click')
  expect(again.get('article').text()).toContain('2026-12-24')
  expect(readObjects(saved)?.entries[0]?.revision).toBe(2)
  again.unmount()
})

it('zeigt eingehende Verweise, verhindert die Löschung und lässt Auswahl und Filter beim Abbruch stehen', async () => {
  const wrapper = show(JSON.stringify({ types, entries: [row, link] }))
  await wrapper.get('input[type=search]').setValue('Lieferung')
  await wrapper.get('.entry-list button').trigger('click')
  await wrapper.get('article footer button:last-child').trigger('click')
  expect(wrapper.get('article li').text()).toContain('Brief · Bezug')
  expect(wrapper.get('article footer button:last-child').attributes('disabled')).toBeDefined()
  await wrapper.get('article footer button').trigger('click')
  expect(wrapper.get('article h3').text()).toBe('Lieferung')
  expect(wrapper.emitted('change')).toBeUndefined()
  await wrapper.get('article button').trigger('click')
  expect(wrapper.findAll('.entry-list button')).toHaveLength(1)
  expect(wrapper.get<HTMLInputElement>('input[type=search]').element.value).toBe('Lieferung')
  wrapper.unmount()
})

it('löscht erst nach Bestätigung und sperrt eine überholte Bestätigung', async () => {
  const wrapper = show(model)
  await wrapper.get('.entry-list button').trigger('click')
  await wrapper.get('article footer button:last-child').trigger('click')
  expect(wrapper.emitted('change')).toBeUndefined()
  await wrapper.setProps({ model: JSON.stringify({ types, entries: [{ ...row, revision: 2 }] }) })
  expect(wrapper.find('article [role=alert]').exists()).toBe(true)
  expect(wrapper.get('article footer button:last-child').attributes('disabled')).toBeDefined()
  await wrapper.get('article footer button').trigger('click')
  await wrapper.get('article footer button:last-child').trigger('click')
  await wrapper.get('article footer button:last-child').trigger('click')
  expect(wrapper.emitted('change')).toHaveLength(1)
  const changed = String(wrapper.emitted('change')?.[0]?.[0])
  expect(readObjects(changed)?.entries).toEqual([])
  await wrapper.setProps({ model: changed })
  expect(wrapper.findAll('.entry-list button')).toHaveLength(0)
  wrapper.unmount()
})

it('erhält bei Konflikt die Eingabe, sperrt Speichern und entfernt sie bei Rechteentzug', async () => {
  const wrapper = show(model)
  await wrapper.get('.entry-list button').trigger('click')
  await wrapper.get('article footer button').trigger('click')
  await wrapper.get('form input').setValue('Entwurf')
  await wrapper.setProps({ model: JSON.stringify({ types, entries: [{ ...row, revision: 2 }] }) })
  expect(wrapper.get<HTMLInputElement>('form input').element.value).toBe('Entwurf')
  expect(wrapper.get('button[type=submit]').attributes('disabled')).toBeDefined()
  await wrapper.setProps({ allowed: [row.id] })
  expect(wrapper.find('form').exists()).toBe(false)
  expect(wrapper.text()).toContain('Nur lesender Zugriff')
  await wrapper.get('.entry-list button').trigger('click')
  expect(wrapper.find('article footer').exists()).toBe(false)
  expect(wrapper.emitted('change')).toBeUndefined()
  wrapper.unmount()
})
