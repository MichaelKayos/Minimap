// Ticket 04: Die Seite „Entscheidungen“ zeigt die Custom-Fragen der Umgebung, offene zuerst, und den App-Rahmen der gewählten.
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DecisionsView from '@src/renderer/src/components/interactions/DecisionsView.vue'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const question = {
  id: 'layout',
  options: [
    { id: 'side', label: 'Seitenleiste' },
    { id: 'top', label: 'Kopfleiste' }
  ]
}
const done: FrameItem = {
  interactionId: 'i1',
  version: 1,
  title: 'Erledigt',
  sessionId: sid('s1'),
  state: 'answered',
  question,
  sent: { kind: 'answer', optionId: 'side', delivery: 'delivered' }
}
const open: FrameItem = {
  interactionId: 'i2',
  version: 1,
  title: 'Offen',
  sessionId: sid('s1'),
  state: 'pending',
  question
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

function mountView(items: FrameItem[]) {
  const api = createFakeApi()
  api.answer(interactions.items, () => items)
  api.answer(interactions.open, ({ interactionId }) => ({ tabId: `g-${interactionId}` }))
  const mounted = mountWithApp(DecisionsView, { api })
  // Dem Hauptprozess folgt der Store mit der Umgebung (`useEnvironmentFollowers`).
  useInteractionsStore().follow()
  return mounted
}

describe('Seite „Entscheidungen“', () => {
  it('nennt eine leere Umgebung', async () => {
    const { wrapper } = mountView([])
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Entscheidungen')
    expect(wrapper.text()).toContain('Keine Entscheidungen')
  })

  it('zeigt offene Fragen zuerst, den Rahmen der gewählten und wechselt per Liste', async () => {
    const { wrapper, api } = mountView([done, open])
    await flushPromises()
    const entries = wrapper.findAll('nav button.question')
    expect(entries.map((entry) => [entry.get('.question-title').text(), entry.get('.question-state').text()])).toEqual([
      ['Offen', 'Offen'],
      ['Erledigt', 'Zugestellt']
    ])
    expect(entries[0]!.attributes('aria-current')).toBe('true')
    expect(wrapper.get('.frame h2').text()).toBe('Offen')
    await entries[1]!.trigger('click')
    await flushPromises()
    expect(wrapper.get('.frame h2').text()).toBe('Erledigt')
    expect(api.interactions.close).toHaveBeenCalledWith({ interactionId: 'i2' })
    expect(api.interactions.open).toHaveBeenLastCalledWith({ interactionId: 'i1' })
  })

  it('stellt gespeicherte Antworten hinter offene Fragen und bleibt nach dem Senden bei der gezeigten', async () => {
    const next: FrameItem = { ...open, interactionId: 'i3', title: 'Danach' }
    let items = [open, next, done]
    const api = createFakeApi()
    api.answer(interactions.items, () => items)
    api.answer(interactions.open, ({ interactionId }) => ({ tabId: `g-${interactionId}` }))
    const { wrapper } = mountWithApp(DecisionsView, { api })
    useInteractionsStore().follow()
    await flushPromises()
    expect(wrapper.get('.frame h2').text()).toBe('Offen')
    items = [{ ...open, state: 'answered', sent: { kind: 'answer', optionId: 'top', delivery: 'stored' } }, next, done]
    api.emitEvent('interactions.changed', {})
    await flushPromises()
    const entries = wrapper.findAll('nav button.question')
    expect(entries.map((entry) => [entry.get('.question-title').text(), entry.get('.question-state').text()])).toEqual([
      ['Danach', 'Offen'],
      ['Offen', 'Gespeichert'],
      ['Erledigt', 'Zugestellt']
    ])
    expect(wrapper.get('.frame h2').text()).toBe('Offen')
    expect(entries[1]!.attributes('aria-current')).toBe('true')
  })

  it('meldet bei verdeckter Seite die Fläche des Gastes als verborgen', async () => {
    const api = createFakeApi()
    api.answer(interactions.items, () => [open])
    api.answer(interactions.open, () => ({ tabId: 'g1' }))
    const { wrapper } = mountWithApp(DecisionsView, { api, props: { hidden: false } })
    useInteractionsStore().follow()
    await flushPromises()
    await wrapper.setProps({ hidden: true })
    await flushPromises()
    expect(api.interactions.reportBounds).toHaveBeenLastCalledWith(
      expect.objectContaining({ interactionId: 'i2', shown: false })
    )
  })

  it('nennt eine abgelaufene Frage in der Liste „Abgelaufen“, auch mit gespeicherter Antwort', async () => {
    const expired: FrameItem = {
      ...open,
      interactionId: 'i3',
      title: 'Verfallen',
      state: 'expired',
      sent: { kind: 'custom_answer', text: 'Beides', delivery: 'stored' }
    }
    const { wrapper } = mountView([open, expired])
    await flushPromises()
    const states = wrapper.findAll('nav button.question').map((entry) => entry.get('.question-state').text())
    expect(states).toEqual(['Offen', 'Abgelaufen'])
  })

  it('geht mit „Später“ zurück, die Frage bleibt offen', async () => {
    const { wrapper, api } = mountView([open])
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Später')!
      .trigger('click')
    expect(wrapper.emitted('back')).toHaveLength(1)
    expect(api.interactions.send).not.toHaveBeenCalled()
  })
})
