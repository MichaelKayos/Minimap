import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import RuleVariants from '@src/renderer/src/components/studio/model/RuleVariants.vue'
import { emptyModel } from '@src/shared/studio/product-model'
import { modelRules as t } from '@src/shared/i18n/de/model-rules'
import { productModel } from '@src/shared/i18n/de/product-model'

function example() {
  const model = { ...emptyModel(), copy: { base: 30, major: 1, gap: 32 } }
  const wrapper = mount(RuleVariants, {
    props: { environment: '/projekt', model, active: { gap: 30, revision: 1 }, dirty: false },
    global: { stubs: { RuleEditor: true } }
  })
  const panel = wrapper.get('details.explanation')
  const rows = () => panel.findAll('tbody tr')
  const result = () => panel.get('tbody tr[aria-current="true"] td').text()
  return { wrapper, panel, rows, result, model }
}

it('erklärt die Kopie in Tabellenfolge und trennt sie von der aktiven Entscheidung', async () => {
  const { wrapper, panel, rows, result, model } = example()
  expect(rows().map((row) => row.get('td').text())).toEqual([t.missing, t.attached, t.ambiguous, t.suggested])
  expect(rows()[1]!.text()).toContain('≥ 32')
  expect(rows()[2]!.text()).toContain('< 32')
  expect(result()).toBe(t.ambiguous)
  expect(panel.get('output strong').text()).toContain(productModel.copy)
  expect(panel.get('output small').text()).toContain('31')
  expect(panel.get('output span').text()).toContain(t.attached)
  await wrapper.setProps({ model: { ...model, copy: { ...model.copy, gap: 30 } } })
  expect(result()).toBe(t.attached)
  expect(panel.find('output span').exists()).toBe(false)
  expect(rows()[2]!.text()).toContain(t.explanation.skipped)
  await wrapper.setProps({ model: { ...model, copy: { ...model.copy, major: 2 } } })
  expect(wrapper.find('.explanation').exists()).toBe(false)
  expect(wrapper.get('[role=alert]').text()).toBe(productModel.incompatible)
  wrapper.unmount()
})

it('erlaubt eigene Testwerte und einen einzelnen Treffer ohne den Entwurf zu ändern', async () => {
  const { wrapper, panel, rows, result } = example()
  const [best, other] = panel.findAll('input[type=number]')
  const [single, keyed] = panel.findAll('input[type=checkbox]')
  await other!.setValue('99')
  expect(panel.get('[role=alert]').text()).toBe(t.explanation.invalid)
  expect(rows()).toHaveLength(0)
  await single!.setValue(true)
  expect(result()).toBe(t.attached)
  await best!.setValue('89.9')
  expect(panel.get('output small').text()).toContain('89,9')
  expect(result()).toBe(t.suggested)
  await best!.setValue('89.99')
  expect(rows()).toHaveLength(0)
  await best!.setValue('90')
  expect(result()).toBe(t.attached)
  await keyed!.setValue(false)
  expect(result()).toBe(t.suggested)
  await best!.setValue('44')
  expect(result()).toBe(t.missing)
  expect(rows()[1]!.text()).toContain(t.explanation.skipped)
  await best!.setValue('')
  expect(panel.find('output').exists()).toBe(false)
  expect(wrapper.emitted('edit')).toBeUndefined()
  expect(wrapper.emitted('select')).toBeUndefined()
  wrapper.unmount()
})

it('entscheidet am angezeigten Abstand auch bei Zehntelpunkten einschließlich der Grenze', async () => {
  const { wrapper, panel, model, result } = example()
  await wrapper.setProps({ model: { ...model, copy: { ...model.copy, gap: 30 } } })
  const [top, second] = panel.findAll('input[type=number]')
  await top!.setValue('90.1')
  await second!.setValue('60.1')
  expect(panel.get('output small').text()).toBe(t.explanation.distance + ' 30')
  expect(result()).toBe(t.attached)
  await second!.setValue('60.2')
  expect(result()).toBe(t.ambiguous)
  wrapper.unmount()
})
