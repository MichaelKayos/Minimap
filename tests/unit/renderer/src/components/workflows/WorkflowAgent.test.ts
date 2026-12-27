// Die Anbieterwahl im Editor (workflows/82): Sie zeigt, was das Register nennt, auch Anbieter ohne eigenen Namen hier.
import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import WorkflowAgent from '@src/renderer/src/components/workflows/inspector/WorkflowAgent.vue'
import { providers } from '@src/shared/contract/providers'
import { workflowRuns } from '@src/shared/contract/workflow-runs'
import type { ProviderTarget } from '@src/shared/sessions/provider-target'
import { targets } from '@src/shared/provider-settings'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const neu = { instanceId: 'neu', kind: 'native' } as ProviderTarget
async function mount(settings: Record<string, unknown>, base: Record<string, unknown> = {}) {
  const node = { id: 'p', kind: 'prompt' as const, x: 0, y: 0, width: 1, height: 1, settings }
  const doc: WorkflowDefinition = { id: 'w', name: 'W', settings: base, nodes: [node], lanes: [], flows: [] }
  const api = createFakeApi()
  api.answer(workflowRuns.agents, () => [{ ...targets.background, unattended: true }, neu])
  api.answer(providers.offer, (target) => ({
    value: {
      target: { instanceId: target.instanceId, kind: target.kind },
      state: 'ready' as const,
      actions: ['start'] as ['start'],
      options: { models: [{ id: 'gross', efforts: ['tief'], defaultEffort: null }], profiles: [] }
    }
  }))
  const props = { doc, node, defaults: { model: '', effort: '' } }
  const { wrapper } = mountWithApp(WorkflowAgent, { api, language: 'de', props })
  await flushPromises()
  const options = (name: string) => wrapper.findAll(`[name=${name}] option`).map((item) => item.attributes('value'))
  return { wrapper, options }
}

it('bietet jeden Anbieter des Registers an und verwirft beim Wechsel Modell und Aufwand', async () => {
  const { wrapper, options } = await mount({ model: 'opus' })
  expect(options('provider')).toEqual(['', 'terminal:claude', 'native:neu'])
  expect(wrapper.get('[name=provider]').text()).toContain('neu · Chat')
  await wrapper.get('[name=provider]').setValue('native:neu')
  expect(wrapper.emitted('patch')).toEqual([[{ provider: neu, model: undefined, effort: undefined }]])
})
it('schreibt vom Anbieter nur, was die Definition kennt', async () => {
  const { wrapper } = await mount({})
  await wrapper.get('[name=provider]').setValue('terminal:claude')
  expect(wrapper.emitted('patch')).toStrictEqual([
    [{ provider: { ...targets.background }, model: undefined, effort: undefined }]
  ])
})
it('nennt Modelle und Aufwand des gewählten Anbieters statt der geerbten', async () => {
  const { wrapper, options } = await mount({ provider: neu }, { model: 'opus', effort: 'high' })
  expect(wrapper.find('datalist option').attributes('value')).toBe('gross')
  expect(options('effort')).toEqual(['', 'tief'])
  expect(wrapper.get('[name=model]').attributes('placeholder')).toBe('Vorgabe')
})
it('zeigt einen gewählten Anbieter weiter, der gerade nicht starten kann', async () => {
  const { options } = await mount({ provider: { instanceId: 'weg', kind: 'terminal' } })
  expect(options('provider')).toContain('terminal:weg')
})
