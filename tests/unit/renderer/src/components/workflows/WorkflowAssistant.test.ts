import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { workflowAssistant } from '@src/shared/contract/workflow-assistant'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import WorkflowEditor from '@src/renderer/src/components/workflows/WorkflowEditor.vue'
const flow = await vi.hoisted(async () => (await import('../canvas/xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('../canvas/xyflow-stub.testutil')).xyflowModule(flow))

const empty: WorkflowDefinition = { id: 'w', name: 'Plan', nodes: [], flows: [], lanes: [] }
function setup(definition = empty) {
  const api = createFakeApi()
  const { wrapper } = mountWithApp(WorkflowEditor, {
    props: { definition, active: true, editable: true },
    api,
    attach: true
  })
  const open = () => wrapper.get('[data-mode=assistant]').trigger('click')
  async function send() {
    await wrapper.get('.assistant textarea').setValue('Bitte prüfen')
    await wrapper.get('.assistant form').trigger('submit')
    await flushPromises()
  }
  return { wrapper, open, send, api }
}
describe('Assistent im Editor', () => {
  it('ruft den Anbieter nur ausdrücklich auf und trennt Übernahme, Verwerfen und Rückgängig', async () => {
    const { wrapper, open, send, api } = setup()
    const proposal = { kind: 'task', type: 'human', name: 'Abnehmen' } as const
    api.answer(workflowAssistant.ask, () => ({
      changes: [
        { id: 'review', change: proposal, unresolved: [] },
        { id: 'check', change: { ...proposal, name: 'Bestätigen' }, unresolved: [] }
      ]
    }))
    await open()
    expect(api.workflowAssistant.ask).not.toHaveBeenCalled()
    await send()
    expect(api.workflowAssistant.ask).toHaveBeenCalledOnce()
    expect(wrapper.emitted('change')).toBeUndefined()
    await wrapper.get('[data-review=discard]').trigger('click')
    expect(wrapper.findAll('[data-review=apply]')).toHaveLength(1)
    await wrapper.get('[data-review=apply]').trigger('click')
    expect(wrapper.emitted('change')?.[0]?.[0]).toMatchObject({
      nodes: [{ kind: 'start' }, { name: 'Bestätigen' }, { kind: 'end' }]
    })
    await wrapper.get('.assistant footer button').trigger('click')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Rückgängig')!
      .trigger('click')
    expect(wrapper.emitted('change')?.[1]?.[0]).toEqual(empty)
    wrapper.unmount()
  })
  it('zeigt lokale Hinweise und blockiert die Übernahme ungeklärter Skills', async () => {
    const node = {
      id: 'step',
      kind: 'prompt' as const,
      x: 0,
      y: 0,
      width: 168,
      height: 86,
      settings: { rights: 'full', prompt: 'privat' }
    }
    const { wrapper, open, send, api } = setup({ ...empty, nodes: [node] })
    api.answer(workflowAssistant.ask, () => ({
      changes: [
        { id: 'one', change: { kind: 'task', type: 'agent', name: 'Prüfen', skill: 'extern' }, unresolved: ['extern'] }
      ]
    }))
    await open()
    expect(wrapper.text()).toContain('Vollzugriff prüfen')
    await send()
    expect(JSON.stringify(api.workflowAssistant.ask.mock.calls)).not.toContain('privat')
    expect(wrapper.text()).toContain('extern')
    expect(wrapper.get('[data-review=apply]').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})
