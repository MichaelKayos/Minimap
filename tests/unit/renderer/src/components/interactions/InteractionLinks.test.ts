// agent-driven-interactions/19 (Q44): Automatische und von Hand gesetzte Verknüpfungen stehen im Kopf des Rahmens
// mit ihrer Art als Wort und erscheinen an Ticket und Feature; Verknüpfen und Lösen gehen nur in die App-Daten.
import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import FeatureDecisionsHint from '@src/renderer/src/components/interactions/FeatureDecisionsHint.vue'
import InteractionLinks from '@src/renderer/src/components/interactions/InteractionLinks.vue'
import TicketDecisionsHint from '@src/renderer/src/components/interactions/TicketDecisionsHint.vue'
import { useInteractionLinksStore } from '@src/renderer/src/stores/interaction-links'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { interactionLinks } from '@src/shared/contract/interaction-links'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { LinkTarget } from '@src/shared/interactions/links'
import { feature, snapshot, ticket } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const item = (id: string, session: string): FrameItem => ({
  interactionId: id,
  version: 1,
  title: `Frage ${id}`,
  sessionId: sid(session),
  state: 'pending',
  question: { id: 'q', options: [{ id: 'a', label: 'A' }] }
})

const AUTO = '.scratch/alpha/issues/01-ticket.md'
const OTHER = '.scratch/alpha/issues/02-zweites.md'

function setup(stored: Record<string, LinkTarget[]> = {}) {
  const api = createFakeApi()
  const writes: unknown[] = []
  api.answer(interactions.items, () => [item('nav', 's1'), item('stil', 's2')])
  api.answer(interactionLinks.list, () =>
    Object.entries(stored).map(([interactionId, targets]) => ({ interactionId, targets }))
  )
  api.answer(interactionLinks.set, (input) => {
    writes.push(input)
    const own = (stored[input.interactionId] ?? []).filter(
      (one) => JSON.stringify(one) !== JSON.stringify(input.target)
    )
    stored[input.interactionId] = input.linked ? [...own, input.target] : own
    return { interactionId: input.interactionId, targets: stored[input.interactionId] ?? [] }
  })
  return { api, writes }
}

async function ready(): Promise<void> {
  useWorkflowStateStore().snapshot = snapshot({
    features: [feature()],
    tickets: [ticket({ sessions: ['s1'] }), ticket({ path: OTHER, number: '02', title: 'Zweites' })]
  })
  useInteractionsStore().follow()
  useInteractionLinksStore().follow()
  await flushPromises()
}

it('zeigt die automatische Verknüpfung über die Session mit ihrer Art, ohne Lösen', async () => {
  const { api } = setup()
  const { wrapper } = mountWithApp(InteractionLinks, { api, props: { item: item('nav', 's1') } })
  await ready()
  const link = wrapper.get('[data-source="auto"]')
  expect(link.text()).toContain('Alpha #01 Ticket')
  expect(link.text()).toContain('automatisch')
  expect(link.find('button').exists()).toBe(false)
})

it('verknüpft von Hand über die Auswahl und löst wieder; geschrieben wird nur über den Vertrag', async () => {
  const { api, writes } = setup()
  const { wrapper } = mountWithApp(InteractionLinks, { api, props: { item: item('stil', 's2') }, attach: true })
  await ready()
  await wrapper.get('[data-test="link-open"]').trigger('click')
  await flushPromises()
  const pick = [...document.querySelectorAll<HTMLButtonElement>('.pick')].find((one) =>
    one.textContent?.includes('Zweites')
  )
  pick?.click()
  await flushPromises()
  expect(writes).toEqual([{ interactionId: 'stil', target: { kind: 'ticket', path: OTHER }, linked: true }])
  const manual = wrapper.get('[data-source="manual"]')
  expect(manual.text()).toContain('von Hand')
  await manual.get('button').trigger('click')
  await flushPromises()
  expect(writes.at(-1)).toEqual({ interactionId: 'stil', target: { kind: 'ticket', path: OTHER }, linked: false })
  expect(wrapper.find('[data-source="manual"]').exists()).toBe(false)
})

it('am Ticket und am Feature stehen automatische und von Hand verknüpfte; ein Klick öffnet sie', async () => {
  const { api } = setup({ stil: [{ kind: 'ticket', path: OTHER }] })
  const first = mountWithApp(TicketDecisionsHint, { api, props: { ticket: { path: AUTO } } })
  const shared = { api: first.api, pinia: first.pinia }
  const atAuto = first.wrapper
  const atOther = mountWithApp(TicketDecisionsHint, { ...shared, props: { ticket: { path: OTHER } } }).wrapper
  const atCopy = mountWithApp(TicketDecisionsHint, { ...shared, props: { ticket: {} } }).wrapper
  const atFeature = mountWithApp(FeatureDecisionsHint, { ...shared, props: { feature: { id: 'alpha' } } }).wrapper
  await ready()
  expect(atAuto.findAll('[data-interaction]').map((one) => one.attributes('data-interaction'))).toEqual(['nav'])
  expect(atOther.findAll('[data-interaction]').map((one) => one.attributes('data-source'))).toEqual(['manual'])
  expect(atCopy.find('[data-interaction]').exists()).toBe(false)
  expect(atFeature.findAll('[data-interaction]').map((one) => one.attributes('data-interaction'))).toEqual([
    'nav',
    'stil'
  ])
  expect(atOther.text()).toContain('Frage stil')
  const navigate = vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(true)
  await atOther.get('[data-interaction="stil"]').trigger('click')
  expect(useInteractionsStore().chosen).toBe('stil')
  expect(navigate).toHaveBeenCalledWith([{ type: 'park' }, { type: 'page', kind: 'decisions' }])
})
