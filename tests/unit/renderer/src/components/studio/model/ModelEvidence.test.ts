import { defineComponent, h, provide } from 'vue'
import { sourceBaseline } from '@src/renderer/src/composables/use-product-document'
import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { studio } from '@src/shared/contract/studio'
import ModelEvidence from '@src/renderer/src/components/studio/model/ModelEvidence.vue'
import { modelEvidence as t } from '@src/shared/i18n/de/model-evidence'

it('liest nur bei Auftrag, vergleicht Fassungen und vergisst sie beim Wechsel', async () => {
  const api = createFakeApi()
  let revision = 'v1'
  const read = vi.fn(() => ({ sources: [{ kind: 'code' as const, path: 'src/a.ts', line: 9, revision }] }))
  api.answer(studio.evidence, read)
  const { wrapper } = mountWithApp(ModelEvidence, { api, props: { environment: '/a' } })
  expect(read).not.toHaveBeenCalled()
  const check = async () => {
    await wrapper.get('button').trigger('click')
    await flushPromises()
  }
  await check()
  expect(wrapper.text()).toContain('src/a.ts:9')
  expect(wrapper.text()).toContain(t.missing)
  await check()
  expect(wrapper.text()).toContain(t.same)
  revision = 'v2'
  await check()
  expect(wrapper.text()).toContain(t.changed)
  await wrapper.setProps({ environment: '/b' })
  expect(wrapper.find('dl').exists()).toBe(false)
  wrapper.unmount()
})

it('meldet Abweichungen bis zur expliziten Übernahme und schützt die alte Fassung bei fehlendem Zugriff', async () => {
  const api = createFakeApi()
  const saved = { code: 'v1', test: 'v2', docs: null }
  const stage = vi.fn()
  let missing = false
  api.answer(studio.evidence, () => ({
    sources: [
      { kind: 'test' as const, path: 'a.test.ts', line: 9, revision: 'v2' },
      ...(missing ? [] : [{ kind: 'code' as const, path: 'a.ts', line: 3, revision: 'v3' }])
    ]
  }))
  const host = defineComponent({
    setup() {
      provide(sourceBaseline, { saved, draft: saved, editable: true, stage })
      return () => h(ModelEvidence, { environment: '/a' })
    }
  })
  const { wrapper } = mountWithApp(host, { api })
  const check = async () => {
    await wrapper.get('button').trigger('click')
    await flushPromises()
  }
  await check()
  await check()
  expect(wrapper.text()).toContain(t.review.code)
  expect(wrapper.text()).not.toContain(t.review.test)
  expect(wrapper.text()).toContain('v1')
  expect(stage).not.toHaveBeenCalled()
  await wrapper.findAll('button')[1]!.trigger('click')
  expect(stage).toHaveBeenCalledWith({ ...saved, code: 'v3' })
  missing = true
  await check()
  expect(wrapper.text()).toContain(t.unavailable)
  expect(wrapper.findAll('button')).toHaveLength(1)
  wrapper.unmount()
})
