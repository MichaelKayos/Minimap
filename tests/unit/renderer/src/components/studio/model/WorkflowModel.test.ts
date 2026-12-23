import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import WorkflowModel from '@src/renderer/src/components/studio/model/WorkflowModel.vue'
import { workflows, type WorkflowDocument } from '@src/shared/contract/workflows'
import { workflowPreview } from '@src/shared/workflows/preview'

function setup(invalid = false) {
  const api = createFakeApi()
  const box = { x: 1, y: 1, width: 20, height: 20 }
  const doc: WorkflowDocument = {
    file: 'A.bpmn',
    revision: 'r1',
    metadata: { targetNamespace: 'urn:test' },
    definition: {
      id: 'a',
      name: 'A',
      nodes: [
        { ...box, id: 's', kind: 'start' },
        { ...box, id: 'e', kind: 'end' }
      ],
      lanes: [],
      flows: invalid ? [] : [{ id: 'se', sourceId: 's', targetId: 'e' }]
    }
  }
  api.answer(workflows.list, () => ({
    items: [
      {
        file: doc.file,
        revision: doc.revision,
        id: 'a',
        name: 'A',
        archived: false,
        preview: workflowPreview(doc.definition)
      }
    ],
    problems: []
  }))
  api.answer(workflows.open, () => doc)
  api.answer(workflows.publish, ({ version }) => ({
    ...doc,
    file: 'A.published.bpmn',
    definition: { ...doc.definition, version }
  }))
  api.answer(workflows.save, () => ({ reason: 'changed', entry: doc.file }))
  const { wrapper } = mountWithApp(WorkflowModel, {
    api,
    props: { environment: '/a' },
    stubs: { WorkflowCanvas: true }
  })
  async function open() {
    await flushPromises()
    await wrapper.get('select').setValue(doc.file)
    await wrapper.get('button').trigger('click')
    await flushPromises()
  }
  return { api, wrapper, open }
}
it('lädt ohne Umgebung nur ein Beispiel', () => {
  const { wrapper, api } = mountWithApp(WorkflowModel, { stubs: { WorkflowCanvas: true } })
  expect(api.workflows.list).not.toHaveBeenCalled()
  expect(wrapper.text()).toContain('Beispiel')
  expect(wrapper.find('fieldset').exists()).toBe(false)
  wrapper.unmount()
})
it('öffnet ohne Änderung und veröffentlicht getrennt mit der gelesenen Revision', async () => {
  const { api, wrapper, open } = setup()
  await open()
  const preview = wrapper.get('[data-workflow-signals]')
  expect(preview.text()).toContain('Manuell')
  await preview.get('summary').trigger('click')
  expect(api.workflowRuns.activate).not.toHaveBeenCalled()
  expect(api.workflowRuns.start).not.toHaveBeenCalled()
  expect(api.workflows.save).not.toHaveBeenCalled()
  expect(api.workflows.publish).not.toHaveBeenCalled()
  await wrapper.get('[name=workflow-version]').setValue('v1')
  await wrapper.get('fieldset details button').trigger('click')
  await flushPromises()
  expect(api.workflows.publish).toHaveBeenCalledWith({ file: 'A.bpmn', revision: 'r1', version: 'v1' })
  expect(wrapper.find('[name=workflow-name]').exists()).toBe(false)
  wrapper.unmount()
})
it('bewahrt den lokalen Stand bei Fremdänderung und sperrt eine ungültige Veröffentlichung', async () => {
  const { api, wrapper, open } = setup(true)
  await open()
  await wrapper.get('[name=workflow-version]').setValue('v1')
  expect(wrapper.get('fieldset details button').attributes('disabled')).toBeDefined()
  await wrapper.get('[name=workflow-name]').setValue('Variante')
  await wrapper.get('fieldset .row button').trigger('click')
  await wrapper.get('fieldset .row button:nth-of-type(2)').trigger('click')
  await flushPromises()
  expect(api.workflows.save).toHaveBeenCalledWith(expect.objectContaining({ file: 'A.bpmn', revision: 'r1' }))
  expect(wrapper.text()).toContain('Variante')
  expect(api.workflows.publish).not.toHaveBeenCalled()
  wrapper.unmount()
})
