import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../../builders'
import { mountWithApp } from '../../../../mount'
import { openBlockers } from '../../../../../../src/shared/workflow/board'
import type { Ticket } from '../../../../../../src/shared/workflow/model'
import { useSessionsStore } from '../../../../../../src/renderer/src/stores/sessions'
import { useTerminalsStore } from '../../../../../../src/renderer/src/stores/terminals'
import TicketState from '../../../../../../src/renderer/src/components/workflow/TicketState.vue'
import { openBoard, standardTickets, template, ticket } from '../../../../../../src/renderer/src/components/workflow/workflow-fixture'

const stubs = { TemplateSplitButton: { template: '<div class="split"><slot /></div>' } }

// Der Store steht vor dem Mounten: Die Karte bekommt ihr Ticket als Eigenschaft.
let pinia: Pinia
beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
})

async function mountState(one: Ticket, tickets: Ticket[] = [...standardTickets(), one]) {
  const workflow = openBoard({ tickets })
  workflow.templateLists = { repo: [template('bauen', { name: 'Bauen', entries: ['ticket'], defaults: ['ticket'], prompt: 'B' })], local: [], invalid: [] }
  const mounted = mountWithApp(TicketState, { props: { ticket: one, blockers: openBlockers(one, tickets) }, stubs, pinia })
  await flushPromises()
  return { ...mounted, workflow }
}

describe('TicketState', () => {
  it('ein bereites Ticket: Statuswort und Start mit der Standard-Vorlage, mit Akzent', async () => {
    const two = standardTickets()[1]!
    const { wrapper, workflow } = await mountState(two, standardTickets())
    expect(wrapper.get('.state.status').text()).toBe('bereit für Agent')
    const start = wrapper.get('button.start')
    expect(start.text()).toBe('Bauen')
    expect(start.classes()).toContain('accent')
    const request = vi.spyOn(workflow, 'requestStart').mockImplementation(() => undefined)
    await start.trigger('click', { altKey: true })
    expect(request).toHaveBeenCalledWith(two.path, true)
  })

  it('blockiert: die Nummer des Blockers öffnet sein Ticket, ein fehlender ist nur Text', async () => {
    const blocked = ticket('05', { blockedBy: ['02', '09'] })
    const { wrapper, workflow } = await mountState(blocked)
    const state = wrapper.get('.state.blocked')
    expect(state.text()).toMatch(/^Blockiert ·\s+#02,\s+#09$/)
    await state.get('button.blocker').trigger('click')
    expect(workflow.ticketPath).toBe('.scratch/alpha/issues/02-t.md')
    expect(state.get('.blocker.missing').text()).toBe('#09')
  })

  it('erledigt: geschlossen oder archiviert, ohne Knöpfe', async () => {
    const closed = await mountState(standardTickets()[0]!, standardTickets())
    expect(closed.wrapper.get('.state.closed').text()).toBeTruthy()
    expect(closed.wrapper.find('.state-actions').exists()).toBe(false)
    const archived = await mountState(ticket('04', { status: 'archived' }))
    expect(archived.wrapper.get('.state.archived').text()).toBeTruthy()
  })

  it('eine Session, die dich braucht: ihr Zustand und Öffnen statt Start', async () => {
    const linked = ticket('05', { sessions: ['s1'] })
    useSessionsStore().sessions = [session({ id: 's1', status: 'needs-you', location: 'app' })]
    const { wrapper } = await mountState(linked)
    expect(wrapper.find('.state.session').exists()).toBe(true)
    expect(wrapper.find('button.start').exists()).toBe(false)
    const open = wrapper.get('button.open')
    expect(open.attributes('aria-label')).toBe('Session zu #05 öffnen')
    const openSession = vi.spyOn(useTerminalsStore(), 'openSession').mockResolvedValue()
    await open.trigger('click')
    expect(openSession).toHaveBeenCalledWith(expect.objectContaining({ id: 's1' }))
  })

  it('eine Session startet gerade: das Wort, kein zweiter Start', async () => {
    const two = standardTickets()[1]!
    const { wrapper, workflow } = await mountState(two, standardTickets())
    workflow.startingSessions = new Set([two.path])
    await flushPromises()
    expect(wrapper.find('.state.starting').exists()).toBe(true)
    expect(wrapper.find('button.start').exists()).toBe(false)
  })
})
