import { example } from '@src/shared/studio/ecs-graph'
import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { studio } from '@src/shared/contract/studio'
import { emptyModel } from '@src/shared/studio/product-model'
import { productModel as labels } from '@src/shared/i18n/de/product-model'
import { modelEvidence as t } from '@src/shared/i18n/de/model-evidence'
import ModelLibrary from '@src/renderer/src/components/studio/model/ModelLibrary.vue'

it('zeigt zur Abstandskopie die betroffenen Verwendungen und liest Nachweise nur auf Wunsch', async () => {
  const api = createFakeApi()
  const read = vi.fn(() => ({
    sources: [
      { kind: 'docs' as const, path: 'ticket.md', line: 9, revision: 'a' },
      { kind: 'test' as const, path: 'test.ts', line: 13, revision: 'b' }
    ]
  }))
  api.answer(studio.evidence, read)
  const model = { ...emptyModel(), copy: { major: 1, base: 30, gap: 32 } }
  const { wrapper } = mountWithApp(ModelLibrary, {
    api,
    props: { model, revision: 1, environment: '/a', initial: 'local:assignTarget' }
  })
  const view = wrapper.get('details.impact')
  await view.get('summary').trigger('click')
  await view.trigger('toggle')
  await flushPromises()
  expect(view.text()).toContain(labels.marking)
  expect(view.text()).toContain(labels.testName)
  expect(view.text()).not.toContain(labels.flow)
  expect(read).not.toHaveBeenCalled()
  await view.get('.evidence button').trigger('click')
  await flushPromises()
  expect(view.text()).toContain(t.impact.docs)
  expect(view.text()).toContain(t.impact.test)
  expect(read).toHaveBeenCalledOnce()
  ;(view.element as HTMLDetailsElement).open = false
  await view.trigger('toggle')
  await flushPromises()
  expect(view.text()).not.toContain(t.impact.docs)
  await view.get('li button').trigger('click')
  expect(wrapper.get('article').attributes('data-entry')).toBe('studio:marker')
  await wrapper.setProps({ environment: '/b' })
  expect(wrapper.text()).not.toContain('ticket.md')
  wrapper.unmount()
})

it('führt jede abhängige Vergleichsgruppe und den Prüffall einmal auf', () => {
  const compare = JSON.stringify({ ...example(true), name: 'Meine Regel' })
  const other = JSON.stringify({ ...example(false), name: 'Ohne Abstand' })
  const model = {
    ...emptyModel(),
    groups: [compare, compare, other],
    groupIds: ['group:1:0', 'group:1:1', 'group:1:2'],
    copy: { major: 1, base: 30, gap: 32 }
  }
  const { wrapper } = mountWithApp(ModelLibrary, {
    props: { model, revision: 1, environment: '/a', initial: 'local:assignTarget' }
  })
  const rows = wrapper
    .get('details.impact')
    .findAll('li')
    .map((li) => li.text())
  expect(rows.filter((text) => text.includes('Meine Regel'))).toHaveLength(2)
  expect(rows.filter((text) => text.includes(labels.testName))).toHaveLength(1)
  expect(rows.some((text) => text.includes('Ohne Abstand'))).toBe(false)
  wrapper.unmount()
})
