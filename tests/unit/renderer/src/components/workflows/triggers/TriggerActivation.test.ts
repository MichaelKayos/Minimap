import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { workflowRuns } from '@src/shared/contract/workflow-runs'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import TriggerActivation from '@src/renderer/src/components/workflows/triggers/TriggerActivation.vue'

it('öffnet die Aktivierung ohne Vorwahl und sendet erst nach Auswahl der Rechte', async () => {
  const api = createFakeApi()
  const activate = vi.fn(() => ({ ok: true as const }))
  api.answer(workflowRuns.list, () => ({ items: [] }))
  api.answer(workflowRuns.triggers, () => ({ actor: 'human:here', entries: [] }))
  api.answer(workflowRuns.activate, activate)
  const plan = {
    id: 'review',
    version: '1',
    file: 'published',
    permissions: [
      {
        right: 'human' as const,
        key: 'key',
        target: 'human:local',
        nodeIds: ['review'],
        level: 'read-only' as const,
        selected: false as const
      }
    ]
  }
  api.answer(workflowRuns.preview, () => ({ plan }))
  const definition: WorkflowDefinition = {
    id: 'review',
    name: 'Review',
    version: '1',
    flows: [],
    lanes: [],
    nodes: [
      {
        id: 'start',
        x: 0,
        y: 0,
        width: 20,
        height: 30,
        kind: 'start',
        settings: { trigger: { kind: 'schedule', minutes: 5, missed: 'ask', limit: 3 } }
      }
    ]
  }
  const { wrapper } = mountWithApp(TriggerActivation, {
    props: { definition, disabled: false, file: 'published' },
    api,
    attach: true,
    language: 'de'
  })
  await wrapper.get('[data-action=activate]').trigger('click')
  await flushPromises()
  expect(wrapper.get('button.primary').attributes('disabled')).toBeDefined()
  expect(activate).not.toHaveBeenCalled()
  await wrapper.get('input[type=checkbox]').setValue(true)
  await wrapper.get('button.primary').trigger('click')
  await flushPromises()
  expect(activate).toHaveBeenCalledOnce()
})

it('sperrt eine bereits offene Aktivierung bei nachträglichem Konflikt', async () => {
  const api = createFakeApi()
  api.answer(workflowRuns.list, () => ({ items: [] }))
  api.answer(workflowRuns.triggers, () => ({ actor: 'human:here', entries: [] }))
  api.answer(workflowRuns.preview, () => ({ plan: { id: 'demo', version: '1', file: 'original', permissions: [] } }))
  const definition: WorkflowDefinition = {
    id: 'demo',
    name: 'Demo',
    version: '1',
    nodes: [{ id: 's', x: 0, y: 0, width: 20, height: 20, kind: 'start', settings: { trigger: { kind: 'git' } } }],
    flows: [],
    lanes: []
  }
  const { wrapper } = mountWithApp(TriggerActivation, { api, props: { definition, file: 'original', disabled: false } })
  await wrapper.get('[data-action=activate]').trigger('click')
  await flushPromises()
  expect(api.workflowRuns.preview).toHaveBeenCalledWith({ id: 'demo', version: '1', file: 'original' })
  await wrapper.setProps({ disabled: true })
  expect(wrapper.get('button.primary').attributes('disabled')).toBeDefined()
  wrapper.unmount()
})
