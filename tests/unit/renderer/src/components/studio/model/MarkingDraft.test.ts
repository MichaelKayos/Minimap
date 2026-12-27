import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { expect, it } from 'vitest'
import MarkingDraft from '@src/renderer/src/components/studio/model/MarkingDraft.vue'
import { copyMarkingDraft, readMarkingDraft } from '@src/shared/studio/marking-draft'
import { modelRules as t } from '@src/shared/i18n/de/model-rules'
import { markingDraftWords as words } from '@src/shared/i18n/de/marking-draft'

function open(initial?: string) {
  const raw = ref(initial)
  const mountPoint = defineComponent({
    setup() {
      return () =>
        h(MarkingDraft, {
          gap: 32,
          raw: raw.value,
          onEdit: (next: string | undefined) => {
            raw.value = next
          }
        })
    }
  })
  const view = mount(mountPoint, { global: { stubs: { RuleSurface: true } } })
  const button = (name: string) => view.findAll('button').find((item) => item.text() === name)!
  return { view, button, raw }
}
it('ändert eine Bedingung, priorisiert den ersten Treffer und nimmt die Verschiebung zurück', async () => {
  const { view, button, raw } = open()
  await button(words.copy).trigger('click')
  expect(view.get('output strong').text()).toBe(t.ambiguous)
  await view.get('.tools select').setValue('attached')
  await view.findAll('.condition')[2]!.findAll('select')[1]!.setValue('lt')
  expect(view.get('output strong').text()).toBe(t.attached)
  const previous = raw.value
  await button(words.down).trigger('click')
  expect(view.get('output strong').text()).toBe(t.ambiguous)
  const changed = raw.value!
  expect(readMarkingDraft(changed)?.table.rows.map((row) => row.id)).toEqual(['missing', 'ambiguous', 'attached'])
  await button(t.undo).trigger('click')
  expect(raw.value).toBe(previous)
  expect(view.get('output strong').text()).toBe(t.attached)
  view.unmount()
  const restored = open(changed)
  expect(restored.view.get('output strong').text()).toBe(t.ambiguous)
  restored.view.unmount()
})
it('behält beim Verschieben eines Knotens die fachliche Revision und erlaubt keine freien Kanten', async () => {
  const initial = copyMarkingDraft(32)
  const { view, button, raw } = open(initial)
  await button(words.show).trigger('click')
  const surface = view.findComponent({ name: 'RuleSurface' })
  surface.vm.$emit('move', 'row:attached', { x: 4, y: 9 })
  surface.vm.$emit('connect', { source: 'fallback', target: 'input' })
  surface.vm.$emit('select', 'row:attached')
  await view.vm.$nextTick()
  expect(view.findAll('.condition')).toHaveLength(3)
  expect(raw.value).toBe(initial)
  expect(view.getComponent(MarkingDraft).emitted('edit')).toBeUndefined()
  view.unmount()
})
it('behält unbekannte Entwürfe deaktiviert bis zur ausdrücklichen Entfernung', async () => {
  const { view, button, raw } = open('{"activation":true}')
  expect(view.get('[role=alert]').text()).toBe(words.invalid)
  expect(view.find('output').exists()).toBe(false)
  await button(words.remove).trigger('click')
  expect(raw.value).toBeUndefined()
  await button(t.undo).trigger('click')
  expect(raw.value).toBe('{"activation":true}')
  view.unmount()
})

it('wechselt zwischen Punktwert, Wahrheitswert und Grenze mit den vorgesehenen Feldern', async () => {
  const { view, raw } = open(copyMarkingDraft(32))
  const inputs = () => view.get('.condition').findAll('select')
  const current = () => readMarkingDraft(raw.value!)!.table.rows[0]!.when[0]
  await inputs()[0]!.setValue('keyed')
  expect(inputs()).toHaveLength(2)
  expect(current()).toEqual({ fact: 'keyed', op: 'is', value: true })
  await inputs()[1]!.setValue('no')
  expect(current()?.value).toBe(false)
  await inputs()[0]!.setValue('second')
  expect(current()).toEqual({ fact: 'second', op: 'gte', value: 'auto' })
  await inputs()[2]!.setValue('gap')
  await inputs()[0]!.setValue('distance')
  expect(current()).toEqual({ fact: 'distance', op: 'gte', value: 'gap' })
  await inputs()[2]!.setValue('suggest')
  await inputs()[0]!.setValue('top')
  expect(current()).toEqual({ fact: 'top', op: 'gte', value: 'suggest' })
  view.unmount()
})
