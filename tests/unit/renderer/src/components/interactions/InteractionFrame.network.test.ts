// Ticket 35, Kriterium 1: Der Rahmen zeigt je Netzaufruf Zweck, Methode, Ziel und Daten mit Stand als Wort. Der
// Nutzer entscheidet dort; danach lädt die Seite neu, und der Host ruft ab. Ein Einmalrecht ist danach verbraucht.
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { interactionAccess } from '@src/shared/contract/interaction-access'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { NetworkAccessItem } from '@src/shared/interactions/network-access'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const base: FrameItem = {
  interactionId: 'i1',
  version: 1,
  title: 'Build-Stand',
  sessionId: sid('s1'),
  state: 'pending',
  question: { id: 'weiter', options: [{ id: 'ja', label: 'Ja' }] },
  shownHere: true,
  guestReady: true
}
const melden: NetworkAccessItem = {
  id: 'melden',
  purpose: 'Ergebnis melden',
  method: 'POST',
  url: 'https://api.example.com/meldung',
  headers: { 'content-type': 'application/json' },
  body: '{"wahl":"ja"}',
  decision: 'ask'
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

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Wie der Hauptprozess: Das nächste Öffnen ruft ab und verbraucht ein Einmalrecht. */
function mountFrame(item: FrameItem = base) {
  const api = createFakeApi()
  let current: NetworkAccessItem = melden
  let guests = 0
  api.answer(interactionAccess.files, () => [])
  api.answer(interactionAccess.network, () => [current])
  api.answer(interactionAccess.decideNetwork, ({ choice }) => {
    current = { ...current, decision: choice === 'revoke' ? 'ask' : choice }
    return [current]
  })
  api.answer(interactions.open, () => {
    if (current.decision === 'once') current = { ...current, decision: 'ask', outcome: 'received' }
    return { tabId: `g${++guests}` }
  })
  return mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
}

describe('Netzaufrufe der Seite im Rahmen (Ticket 35)', () => {
  it('zeigt Methode, Ziel, Zweck und Daten; eine ändernde Anfrage gibt es nur abgelehnt oder einmal', async () => {
    const { wrapper } = mountFrame()
    await flushPromises()
    const row = wrapper.get('[data-test="network-melden"]')
    expect(row.text()).toContain('POST https://api.example.com/meldung')
    expect(row.text()).toContain('Ergebnis melden')
    expect(row.get('[data-test="network-data"]').text()).toContain('content-type: application/json')
    expect(row.get('[data-test="network-data"]').text()).toContain('{"wahl":"ja"}')
    expect(row.get('[role="status"]').text()).toBe('Nicht entschieden')
    expect(row.findAll('button').map((button) => button.text())).toEqual(['Ablehnen', 'Einmal'])
  })

  it('einmal erlauben lädt die Seite neu; danach ist das Recht verbraucht und der Abruf steht als Wort', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    await wrapper.get('[data-test="network-once"]').trigger('click')
    await flushPromises()
    expect(api.interactionAccess.decideNetwork).toHaveBeenCalledWith({
      interactionId: 'i1',
      version: 1,
      requestId: 'melden',
      choice: 'once'
    })
    expect(api.interactions.open).toHaveBeenCalledTimes(2)
    const states = wrapper.findAll('[data-test="network-melden"] [role="status"]').map((state) => state.text())
    expect(states).toEqual(['Nicht entschieden', 'Abgerufen'])
  })

  it('sperrt die Entscheidung, solange ein anderes Fenster die Frage zeigt', async () => {
    const { wrapper } = mountFrame({ ...base, shownHere: false })
    await flushPromises()
    expect(wrapper.get('[data-test="network-once"]').attributes('disabled')).toBeDefined()
  })
})
