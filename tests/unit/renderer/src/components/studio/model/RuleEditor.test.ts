import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import RuleEditor from '@src/renderer/src/components/studio/model/RuleEditor.vue'
import { example } from '@src/shared/studio/ecs-graph'

it('bearbeitet mit den Listenfeldern, nimmt eine Trennung zurück und lädt die gespeicherte Gruppe', async () => {
  const wrapper = mount(RuleEditor, {
    props: { minimumGap: 30 },
    global: { stubs: { RuleSurface: true } },
    attachTo: document.body
  })
  const button = (name: string) => wrapper.findAll('button').find((b) => b.text() === name)!
  await button('Liste').trigger('click')
  const picker = wrapper.get('select[size]')
  expect(picker.element).toBe(document.activeElement)
  await button('Neue Prüfung').trigger('click')
  expect(wrapper.text()).toContain('Zielverweis')
  await button('Trennen').trigger('click')
  expect(wrapper.text()).toContain('Alle Bausteine')
  await button('Rückgängig').trigger('click')
  for (const checkbox of wrapper.findAll('details input[type=checkbox]')) await checkbox.setValue(true)
  await wrapper.get('details input[maxlength]').setValue('Gruppe')
  await button('Gruppe speichern').trigger('click')
  expect(wrapper.emitted('groups')).toHaveLength(1)
  await button('Markierungen').trigger('click')
  await button('Ausprobieren').trigger('click')
  expect(wrapper.text()).toContain('Zugeordnet')
  await button('Öffnen').trigger('click')
  expect(wrapper.text()).toContain('Zielverweis')
  await button('Ausprobieren').trigger('click')
  expect(wrapper.text()).toContain('Unvollständig')
  wrapper.unmount()
})

it('meldet ungültige Änderungen sofort und schützt sie beim Öffnen einer Gruppe bis zum Verwerfen', async () => {
  const group = JSON.stringify({ ...example(false), name: 'A' })
  const wrapper = mount(RuleEditor, { props: { minimumGap: 30 }, global: { stubs: { RuleSurface: true } } })
  const state = () => wrapper.emitted('state')?.at(-1)?.[0]
  const button = (name: string) => wrapper.findAll('button').find((b) => b.text().includes(name))!
  expect(state()).toEqual({ dirty: false, standard: true })
  await button('Trennen').trigger('click')
  expect(state()).toEqual({ dirty: true, standard: false })
  expect(wrapper.text()).toContain('Testgraph')
  await wrapper.setProps({ openGroup: group })
  expect(wrapper.emitted('blocked')).toHaveLength(1)
  expect(wrapper.text()).toContain('Alle Bausteine')
  await button('verwerfen').trigger('click')
  expect(state()).toEqual({ dirty: false, standard: true })
  await wrapper.setProps({ openGroup: undefined })
  await wrapper.setProps({ openGroup: group })
  expect(state()).toEqual({ dirty: false, standard: false })
  expect(wrapper.text()).toContain('Zielverweis')
  wrapper.unmount()
})

it('lädt eine Gruppe beim Öffnen und beendet die Bearbeitung nur beim Speichern der ganzen Auswahl', async () => {
  const wrapper = mount(RuleEditor, {
    props: { minimumGap: 30, openGroup: JSON.stringify({ ...example(true), name: 'B' }) },
    global: { stubs: { RuleSurface: true } }
  })
  const state = () => wrapper.emitted('state')?.at(-1)?.[0]
  expect(state()).toEqual({ dirty: false, standard: false })
  await wrapper.get('input[placeholder]').setValue('Eigener Schritt')
  expect(state()).toEqual({ dirty: true, standard: false })
  const save = async () => {
    await wrapper.get('details input[maxlength]').setValue('Gruppe')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Gruppe speichern')!
      .trigger('click')
  }
  await wrapper.get('details input[type=checkbox]').setValue(true)
  await save()
  expect(state()).toEqual({ dirty: true, standard: false })
  for (const check of wrapper.findAll('details input[type=checkbox]')) await check.setValue(true)
  await save()
  expect(state()).toEqual({ dirty: false, standard: false })
  await wrapper.findAll('input[type=number]')[2]!.setValue(32)
  expect(wrapper.emitted('gap')).toBeUndefined()
  wrapper.unmount()
})

it('fügt einen Baustein ein, wählt ihn aus und macht den Schritt rückgängig', async () => {
  const wrapper = mount(RuleEditor, { props: { minimumGap: 30 }, global: { stubs: { RuleSurface: true } } })
  const button = (label: string) => wrapper.findAll('button').find((b) => b.text() === label)!
  const options = () => wrapper.findAll('select[size] option')
  const count = options().length
  await button('Hinzufügen').trigger('click')
  expect(options()).toHaveLength(count + 1)
  expect(wrapper.get('select[size]').element).toHaveProperty('selectedIndex', count)
  await button('Rückgängig').trigger('click')
  expect(options()).toHaveLength(count)
  wrapper.unmount()
})

it('lässt eine unabhängige Prüfung nach fehlerhaften Markierungswerten sofort starten', async () => {
  const wrapper = mount(RuleEditor, { props: { minimumGap: 30 }, global: { stubs: { RuleSurface: true } } })
  await wrapper.get('.simulation input[type=number]').setValue('')
  expect(wrapper.find('.simulation button').exists()).toBe(false)
  await wrapper
    .findAll('button')
    .find((item) => item.text() === 'Neue Prüfung')!
    .trigger('click')
  expect(wrapper.find('.simulation input').exists()).toBe(false)
  await wrapper.get('.simulation button').trigger('click')
  expect(wrapper.text()).toContain('Unvollständig')
  wrapper.unmount()
})
