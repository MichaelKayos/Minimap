import { expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { clipboard } from '@src/shared/contract/clipboard'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import WorkflowInspector from '@src/renderer/src/components/workflows/inspector/WorkflowInspector.vue'

it('erlaubt die manuelle Übergabe der sichtbaren Vorlage ohne Eingabe oder Sessionstart', async () => {
  const api = createFakeApi()
  api.answer(clipboard.writeText, () => ({ ok: true }))
  const task = {
    id: 'a',
    kind: 'prompt' as const,
    x: 0,
    y: 0,
    width: 168,
    height: 86,
    settings: { session: 'selected', sessionName: 'abc', prompt: 'Prüfe {{start.feature}}', completion: 'confirmation' }
  }
  const doc: WorkflowDefinition = { id: 'w', name: 'Review', version: '1', nodes: [task], lanes: [], flows: [] }
  const { wrapper } = mountWithApp(WorkflowInspector, { api, props: { doc, selectedId: 'a', editable: false } })
  const show = vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
  useSessionsStore().sessions = [
    {
      id: sid('abc'),
      title: 'Review',
      archived: false,
      cwd: '/a',
      lastActivity: 1,
      location: 'nowhere',
      status: 'ended'
    }
  ]
  await flushPromises()
  expect(api.clipboard.writeText).not.toHaveBeenCalled()
  expect(show).not.toHaveBeenCalled()
  await wrapper.get('[data-manual-copy]').trigger('click')
  expect(api.clipboard.writeText).toHaveBeenCalledWith(task.settings.prompt)
  await wrapper.get('[data-manual-open]').trigger('click')
  expect(show).toHaveBeenCalledWith({ kind: 'session', id: 'abc', reading: true })
  expect(api.terminal.write).not.toHaveBeenCalled()
  expect(api.newSession.start).not.toHaveBeenCalled()
  wrapper.unmount()
})
