import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { PendingChange } from '@src/renderer/src/workflow/ticket-view'
import TicketNotices from '@src/renderer/src/components/workflow/TicketNotices.vue'
import { openBoard, standardTickets } from './workflow-fixture'
import { useWorkflowNoticesStore } from '@src/renderer/src/stores/workflow-notices'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'
import { sid } from '@tests/fakes/session-id'

const two = standardTickets()[1]!
let pinia: Pinia
beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
})

async function mountNotices(setup: (workflow: ReturnType<typeof openBoard>) => void = () => undefined) {
  const workflow = openBoard({ ticketPath: two.path })
  setup(workflow)
  const mounted = mountWithApp(TicketNotices, { props: { ticket: two, busy: false }, pinia })
  await flushPromises()
  return { ...mounted, workflow }
}

const conflict = (reason: PendingChange['reason']): PendingChange => ({
  path: two.path,
  change: { kind: 'criterion', index: 0, label: 'a', checked: true },
  reason,
  description: 'Kriterium „a“ abhaken',
  message: 'EACCES'
})

describe('TicketNotices', () => {
  it('ohne etwas zum Ticket kein Kasten', async () => {
    const { wrapper } = await mountNotices()
    expect(wrapper.find('.notices').exists()).toBe(false)
  })

  it('eine parallele Änderung: anwenden, verwerfen oder die Datei ansehen', async () => {
    const { wrapper, workflow } = await mountNotices((store) => {
      store.pending = new Map([[two.path, conflict('changed')]])
    })
    const box = wrapper.get('.ticket-notice.error')
    expect(box.attributes('role')).toBe('alert')
    expect(box.text()).toContain('inzwischen geändert')
    const buttons = box.findAll('button').map((one) => one.text())
    expect(buttons).toEqual(['Auf neuem Stand anwenden', 'Meine Änderung verwerfen', 'Datei ansehen'])
    const show = vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(true)
    await box.findAll('button')[2]!.trigger('click')
    expect(show).toHaveBeenCalledWith(two.path)
    await wrapper.findAll('.ticket-notice.error button')[1]!.trigger('click')
    expect(workflow.pending.size).toBe(0)
    expect(wrapper.find('.notices').exists()).toBe(false)
  })

  it('ein Schreibfehler bietet „Erneut speichern“; die gleiche Meldung steht nicht doppelt', async () => {
    const { wrapper } = await mountNotices((store) => {
      store.pending = new Map([[two.path, conflict('failed')]])
      useWorkflowNoticesStore().notify('x')
    })
    expect(wrapper.get('.ticket-notice.error').text()).toContain('Speichern gescheitert')
    expect(wrapper.get('.ticket-notice.error button').text()).toBe('Erneut speichern')
    // Die Meldung „x“ ist eine andere: Sie steht daneben.
    expect(wrapper.findAll('.ticket-notice')).toHaveLength(2)
  })

  it('eine gescheiterte Verknüpfung: erneut verknüpfen oder nicht mehr', async () => {
    const { wrapper, api } = await mountNotices(() => {
      useWorkflowWritesStore().failedLinks = [{ sessionId: sid('s1'), path: two.path }]
    })
    const retry = vi.spyOn(useWorkflowWritesStore(), 'retryLink').mockImplementation(() => undefined)
    const box = wrapper.get('.ticket-notice.error')
    expect(box.text()).toContain('Verknüpfung mit dem Ticket ist gescheitert')
    await box.findAll('button')[0]!.trigger('click')
    expect(retry).toHaveBeenCalledWith('s1')
    await box.findAll('button')[1]!.trigger('click')
    expect(api.workflow.forgetLink).toHaveBeenCalledWith({ sessionId: 's1' })
  })

  it('ein Erfolg wird höflich angesagt, mit Aktion und zum Ausblenden', async () => {
    const run = vi.fn()
    const { wrapper } = await mountNotices(() => {
      useWorkflowNoticesStore().notify('Datei zum Ticket hinzugefügt.', false, {
        kind: 'undoRemove',
        label: 'Rückgängig',
        run
      })
    })
    const notice = wrapper.get('.ticket-notice.success')
    expect(notice.attributes('role')).toBe('status')
    await notice.get('button.notice-action').trigger('click')
    expect(run).toHaveBeenCalled()
    await notice.get('button.dismiss').trigger('click')
    expect(useWorkflowNoticesStore().ticketNotice).toBeUndefined()
  })
})
