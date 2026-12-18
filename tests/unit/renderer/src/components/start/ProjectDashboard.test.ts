import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import { config, ticket } from '@tests/unit/shared/workflow/board.testutil'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import ProjectDashboard from '@src/renderer/src/components/start/ProjectDashboard.vue'

async function openDashboard() {
  const showPanel = vi.fn()
  const { wrapper, pinia } = mountWithApp(ProjectDashboard, {
    props: { showPanel },
    stubs: { ProjectComposer: true },
    api: {
      gitBar: {
        workingState: async () => ({ ok: false, reason: 'git' }),
        history: async () => ({ ok: false, reason: 'git' })
      }
    }
  })
  useEnvironmentStore(pinia).environment = { name: 'Nordlicht', path: '/n' }
  await flushPromises()
  return { wrapper, pinia, showPanel }
}

it('trennt fehlende Daten, wartende Sessions und Prüftickets und öffnet das ausgewählte Ticket', async () => {
  const { wrapper, pinia, showPanel } = await openDashboard()
  expect(wrapper.text()).toContain('Status unbekannt')
  expect(wrapper.find('.timeline').exists()).toBe(false)
  const board = useWorkflowStateStore(pinia)
  board.config = config
  const tickets = ['01', '02', '03', '04'].map((n) => ticket(n, { stage: 'verify', title: 'Aufgabe ' + n }))
  board.snapshot = { root: '.scratch', features: [], unreadable: [], tickets }
  const open = vi.spyOn(useWorkflowNavigationStore(pinia), 'openTicket').mockImplementation(() => {})
  useSessionsStore(pinia).sessions = [session({ id: 's', status: 'needs-you', title: 'Rückfrage' })]
  await flushPromises()
  expect(wrapper.get('.session').classes()).toContain('status-needs-you')
  expect(wrapper.text()).not.toContain('Aufgabe 04')
  await wrapper.get('button[aria-expanded]').trigger('click')
  const last = wrapper.findAll('.row').at(-1)!
  expect(last.text()).toContain('Aufgabe 04')
  await last.trigger('click')
  expect(open).toHaveBeenCalledWith(tickets[3]!.path)
  await wrapper
    .findAll('nav button')
    .find((button) => button.text() === 'Dateien')!
    .trigger('click')
  expect(showPanel).toHaveBeenCalledWith('explorer')
})

it('zeigt den Rückblick erst nach einem Besuch und markiert ihn als gesehen', async () => {
  const { wrapper, pinia } = await openDashboard()
  const settings = useSettingsStore(pinia)
  settings.setEntry('projectVisits', '/n', 10)
  useSessionsStore(pinia).sessions = [session({ lastActivity: 11, title: 'Weitergearbeitet' })]
  await flushPromises()
  expect(wrapper.get('.timeline').text()).toContain('Weitergearbeitet')
  await wrapper.get('.timeline h2 button').trigger('click')
  expect(wrapper.find('.timeline .row').exists()).toBe(false)
  expect(wrapper.get('.timeline h2').text()).toContain('Seit deinem Besuch')
})
