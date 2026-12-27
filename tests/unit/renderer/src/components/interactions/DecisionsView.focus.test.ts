// Ticket 09, Q57: Der Fokusmodus blendet die Liste aus und behält Zurück und den Rahmen mit seinen Aktionen.
// Der Rahmen bleibt derselbe: Sein Gast öffnet nicht neu und verliert so nichts. Escape beendet den Modus.
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DecisionsView from '@src/renderer/src/components/interactions/DecisionsView.vue'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const open: FrameItem = {
  interactionId: 'i2',
  version: 1,
  title: 'Offen',
  sessionId: sid('s1'),
  state: 'pending',
  question: { id: 'layout', options: [{ id: 'side', label: 'Seitenleiste' }] }
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
})

afterEach(() => vi.unstubAllGlobals())

describe('Fokusmodus der Seite „Entscheidungen“', () => {
  it('blendet die Liste aus, behält Zurück und Rahmen, öffnet den Gast nicht neu und endet mit Escape', async () => {
    const api = createFakeApi()
    api.answer(interactions.items, () => [open])
    api.answer(interactions.open, ({ interactionId }) => ({ tabId: `g-${interactionId}` }))
    const { wrapper } = mountWithApp(DecisionsView, { api, attach: true })
    useInteractionsStore().follow()
    await flushPromises()
    const toggle = wrapper.get('[data-test="focus-mode"]')
    expect(toggle.text()).toBe('Fokusmodus')
    expect(toggle.attributes('aria-pressed')).toBe('false')
    await toggle.trigger('click')
    expect(wrapper.get('[data-test="focus-mode"]').text()).toBe('Fokusmodus beenden')
    expect(wrapper.get('[data-test="focus-mode"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('.list').isVisible()).toBe(false)
    expect(wrapper.find('.back-link').exists()).toBe(true)
    expect(wrapper.find('[data-test="send"]').exists()).toBe(true)
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledTimes(1)
    await wrapper.get('.decisions').trigger('keydown', { key: 'Escape' })
    expect(useInteractionsStore().focused).toBe(false)
    expect(wrapper.get('.list').isVisible()).toBe(true)
    expect(api.interactions.open).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
