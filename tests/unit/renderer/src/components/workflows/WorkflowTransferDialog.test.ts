import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { workflows } from '@src/shared/contract/workflows'
import { useWorkflowsStore } from '@src/renderer/src/stores/workflows'
import WorkflowTransferDialog from '@src/renderer/src/components/workflows/transfer/WorkflowTransferDialog.vue'

const definition = { id: 'review', name: 'Review', nodes: [], flows: [], lanes: [] }
const doc = { definition, metadata: { targetNamespace: 'urn:test' }, file: 'Review.bpmn', revision: 'a' }

it('aktiviert die Vorlage nur für das aktuelle Projekt und erst nach Bestätigung', async () => {
  const api = createFakeApi()
  api.answer(workflows.inspect, () => ({
    name: 'Review',
    personal: true,
    requirements: [{ kind: 'agent', source: 'agent:reviewer' }],
    calls: []
  }))
  api.answer(workflows.importDraft, () => doc)
  const { wrapper } = mountWithApp(WorkflowTransferDialog, {
    api,
    props: { mode: 'import', environment: '/projekt' },
    attach: true
  })
  const input = wrapper.get('input[type=file]')
  Object.defineProperty(input.element, 'files', { value: [new File(['{}'], 'example.json')] })
  await input.trigger('change')
  await flushPromises()
  expect(wrapper.get('[type=submit]').attributes('disabled')).toBeDefined()
  await wrapper.get('input[placeholder]').setValue('agent:local')
  expect(wrapper.get('[type=submit]').attributes('disabled')).toBeDefined()
  await wrapper.get('input[type=checkbox]').setValue(true)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.workflows.importDraft).toHaveBeenCalledWith(
    expect.objectContaining({
      activateFor: '/projekt',
      mappings: [{ kind: 'agent', source: 'agent:reviewer', target: 'agent:local' }]
    })
  )
  expect(wrapper.emitted('imported')).toEqual([['Review.bpmn']])
  wrapper.unmount()
})

it('zeigt Standard-XML mit Verlusthinweis und Dokumentation mit eigener Dateiendung', async () => {
  const api = createFakeApi()
  api.answer(workflows.open, () => doc)
  api.answer(workflows.exportFile, ({ format }) => ({ text: format }))
  const make = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test')
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const { createPinia, setActivePinia } = await import('pinia')
  const { useFakeApi } = await import('@tests/unit/api-module')
  const pinia = createPinia()
  setActivePinia(pinia)
  useFakeApi(api)
  await useWorkflowsStore().open(doc.file)
  const { wrapper } = mountWithApp(WorkflowTransferDialog, {
    api,
    pinia,
    props: { mode: 'export', environment: '/projekt' },
    attach: true
  })
  await flushPromises()
  expect(wrapper.get('a').attributes('download')).toBe('Review.workflow.json')
  await wrapper.get('select').setValue('xml')
  await flushPromises()
  expect(wrapper.text()).toContain('Minimap-Einstellungen')
  expect(wrapper.get('a').attributes('download')).toBe('Review.bpmn')
  await wrapper.get('select').setValue('markdown')
  await flushPromises()
  expect(wrapper.get('a').attributes('download')).toBe('Review.md')
  expect(api.workflows.importDraft).not.toHaveBeenCalled()
  wrapper.unmount()
  expect(revoke).toHaveBeenCalledTimes(3)
  make.mockRestore()
  revoke.mockRestore()
})
