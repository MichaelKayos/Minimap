import { it, expect } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import WorkflowService from '@src/renderer/src/components/workflows/inspector/WorkflowService.vue'

it('zeigt den Einzeltest eines Dienstes ohne Start und setzt die Kompensation ausdrücklich', async () => {
  const node = {
    id: 'job',
    kind: 'service' as const,
    x: 0,
    y: 0,
    width: 50,
    height: 50,
    settings: {
      action: { kind: 'command', target: 'npm test' },
      completion: 'command',
      outputs: [{ name: 'ok', type: 'boolean', required: true }]
    }
  }
  const doc = { id: 'test', name: 'Test', nodes: [{ ...node, id: 'prior' }, node], lanes: [], flows: [] }
  const { wrapper, api } = mountWithApp(WorkflowService, { props: { node, doc } })
  expect(wrapper.text()).toContain('Vorschau ohne Ausführung')
  const fields = wrapper.findAll('details textarea')
  await fields[1]?.setValue('{"ok":true}')
  expect(wrapper.get('pre').text()).toContain('"ok": true')
  await wrapper.get('select[name=compensates]').setValue('prior')
  expect(wrapper.emitted('patch')?.[0]?.[0]).toMatchObject({ action: { kind: 'command', compensates: 'prior' } })
  expect(api.workflows.publish).not.toHaveBeenCalled()
  expect(api.workflows.save).not.toHaveBeenCalled()
  wrapper.unmount()
})
