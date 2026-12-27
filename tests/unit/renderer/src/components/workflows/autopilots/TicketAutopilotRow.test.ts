/** Der Autopilot der Tickets in der Liste (workflows/76, Entscheidung 13). */
import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import TicketAutopilotRow from '@src/renderer/src/components/workflows/autopilots/TicketAutopilotRow.vue'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import { useAutopilotStore } from '@src/renderer/src/stores/autopilot'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { mountWithApp } from '@tests/unit/mount'

const off = {
  known: true,
  on: false,
  concurrency: 1,
  running: 0,
  trigger: { kind: 'set', column: 'ready' },
  starting: [],
  pickable: [],
  held: [],
  claimed: [],
  stuck: [],
  runs: []
} satisfies AutopilotView

it('zeigt seinen Zustand als Wort, schaltet nur ihn und öffnet seine Einstellungen', async () => {
  const { wrapper } = mountWithApp(TicketAutopilotRow)
  const store = useAutopilotStore()
  store.view = off
  await flushPromises()
  const switchTo = vi.spyOn(store, 'switchTo').mockResolvedValue({ ok: true })
  expect(wrapper.text()).toContain('Ticket-Autopilot')
  expect(wrapper.get('.status-word').text()).toBe('aus')
  await wrapper.get('[role=switch]').trigger('click')
  expect(switchTo).toHaveBeenCalledWith(true)
  const open = vi.spyOn(useSettingsPageStore(), 'open')
  await wrapper.get('button.open').trigger('click')
  await flushPromises()
  expect(useViewStore().view).toMatchObject({ kind: 'settings' })
  expect(open).toHaveBeenCalledTimes(1)
})

it('heißt angehalten, solange alle seine Läufe für eine Fastlane ruhen (workflows/90)', async () => {
  const { wrapper } = mountWithApp(TicketAutopilotRow)
  const store = useAutopilotStore()
  store.view = { ...off, on: true }
  useWorkflowRunsStore().stack = {
    lane: { key: '/a:.scratch/eilig', folder: 'andere-app', own: false, feature: '.scratch/eilig' },
    works: [],
    haltedTickets: ['.scratch/alpha/issues/02-t.md']
  }
  await flushPromises()
  expect(wrapper.get('.status-word').text()).toBe('angehalten')
  expect(wrapper.text()).toContain('bis eilig (andere-app) fertig ist')
  store.view = { ...off, on: true, running: 1 }
  await flushPromises()
  expect(wrapper.get('.status-word').text()).toBe('läuft')
  expect(wrapper.text()).not.toContain('eilig')
})
