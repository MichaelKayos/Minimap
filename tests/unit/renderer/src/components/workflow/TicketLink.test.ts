import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { feature } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { Ticket } from '@src/shared/workflow/model'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import TicketLink from '@src/renderer/src/components/workflow/TicketLink.vue'
import { openBoard, standardTickets, ticket } from './workflow-fixture'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'
import { sid, sids } from '@tests/fakes/session-id'
import type { SessionId } from '@src/shared/brands'

let pinia: Pinia
beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
})

async function mountLink(
  sessionId: SessionId | undefined,
  tickets: Ticket[],
  setup: (workflow: ReturnType<typeof openBoard>) => void = () => undefined
) {
  const workflow = openBoard({ tickets })
  useWorkflowNavigationStore().close()
  setup(workflow)
  const mounted = mountWithApp(TicketLink, { props: { sessionId }, pinia, stubs: { LinkTicketDialog: true } })
  await flushPromises()
  return { ...mounted, workflow }
}

describe('TicketLink', () => {
  it('verknüpft: der Chip „Alpha #02“ springt zum Ticket', async () => {
    const tickets = standardTickets().map((one) => (one.number === '02' ? { ...one, sessions: sids('s1') } : one))
    const { wrapper, workflow } = await mountLink(sid('s1'), tickets)
    const chip = wrapper.get('button.ticket-link')
    expect(chip.text()).toBe('Alpha#02')
    vi.spyOn(useSessionPanesStore(), 'back').mockResolvedValue()
    await chip.trigger('click')
    expect(workflow.ticketPath).toBe('.scratch/alpha/issues/02-t.md')
    expect(workflow.view).toBe('board')
  })

  it('verknüpft: „Verknüpfung ändern …“ neben dem Chip öffnet die Auswahl (sessions/55)', async () => {
    const tickets = standardTickets().map((one) => (one.number === '02' ? { ...one, sessions: sids('s1') } : one))
    const { wrapper } = await mountLink(sid('s1'), tickets)
    const change = wrapper.get('button.change-link')
    expect(change.attributes('aria-label')).toBe('Verknüpfung ändern …')
    expect(wrapper.findComponent({ name: 'LinkTicketDialog' }).exists()).toBe(false)
    await change.trigger('click')
    expect(wrapper.findComponent({ name: 'LinkTicketDialog' }).exists()).toBe(true)
  })

  it('gescheitert: „Erneut verknüpfen“ und Verwerfen', async () => {
    const { wrapper, api } = await mountLink(sid('s2'), standardTickets(), () => {
      useWorkflowWritesStore().failedLinks = [{ sessionId: sid('s2'), path: '.scratch/alpha/issues/02-t.md' }]
    })
    const failed = wrapper.get('.link-failed')
    expect(failed.attributes('role')).toBe('status')
    expect(failed.get('.failed-word').text()).toContain('Alpha #02')
    await failed.get('button.icon').trigger('click')
    expect(api.workflow.forgetLink).toHaveBeenCalledWith({ sessionId: 's2' })
    expect(useWorkflowWritesStore().failedLinks).toEqual([])
    await flushPromises()
    expect(wrapper.find('.link-failed').exists()).toBe(false)
  })

  it('ohne Ticket: „Verknüpfen …“ öffnet die Auswahl, solange es ein laufendes Feature gibt', async () => {
    const { wrapper } = await mountLink(sid('s3'), standardTickets())
    await wrapper.get('button.link-offer').trigger('click')
    expect(wrapper.findComponent({ name: 'LinkTicketDialog' }).exists()).toBe(true)
    expect(wrapper.get('button.link-offer').attributes('aria-label')).toBe('Mit Ticket oder Feature verknüpfen …')

    // Auch ohne offenes Ticket: Das Feature selbst lässt sich wählen (sessions/54).
    const closedOnly = await mountLink(sid('s3'), [ticket('01', { status: 'resolved' })])
    expect(closedOnly.wrapper.find('button.link-offer').exists()).toBe(true)
    const sunset = await mountLink(sid('s3'), standardTickets(), (store) => {
      store.snapshot = { ...store.snapshot!, features: [feature({ sunset: true })] }
    })
    expect(sunset.wrapper.find('button.link-offer').exists()).toBe(false)
  })

  it('am Feature selbst: der Chip „Alpha“ öffnet sein Board (sessions/54)', async () => {
    const { wrapper, workflow } = await mountLink(sid('s4'), standardTickets(), (store) => {
      store.snapshot = {
        ...store.snapshot!,
        features: store.snapshot!.features.map((one) => (one.id === 'alpha' ? { ...one, sessions: sids('s4') } : one))
      }
    })
    const chip = wrapper.get('button.ticket-link')
    expect(chip.text()).toBe('Alpha')
    expect(chip.attributes('aria-label')).toBe('Board von Alpha öffnen')
    vi.spyOn(useSessionPanesStore(), 'back').mockResolvedValue()
    await chip.trigger('click')
    expect(workflow.featureId).toBe('alpha')
    expect(workflow.view).toBe('board')
  })

  it('gescheitert am Feature: sein Name mit „Erneut verknüpfen“ (sessions/54)', async () => {
    const { wrapper, api } = await mountLink(sid('s5'), standardTickets(), () => {
      useWorkflowWritesStore().failedLinks = [{ sessionId: sid('s5'), path: '.scratch/alpha', feature: true }]
    })
    expect(wrapper.get('.failed-word').text()).toContain('Alpha')
    await wrapper.get('.link-failed button:not(.icon)').trigger('click')
    expect(api.workflow.linkFeatureSession).toHaveBeenCalledWith({ feature: 'alpha', sessionId: 's5' })
  })

  it('ohne Session nichts', async () => {
    const { wrapper } = await mountLink(undefined, standardTickets())
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
