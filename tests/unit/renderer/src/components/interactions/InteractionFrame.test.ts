// Ticket 04: Der App-Rahmen zeigt Herkunft, Statuswort und Antwortvorschau, sendet nur auf Aktion
// des Nutzers und nur einmal je Aktion, und behält eine gespeicherte Antwort mit ihrem Statuswort.
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const base: FrameItem = {
  interactionId: 'i1',
  version: 1,
  title: 'Navigation vergleichen',
  sessionId: sid('s1'),
  state: 'pending',
  question: {
    id: 'layout',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  }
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
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ x: 10, y: 20, width: 600, height: 400 }) as DOMRect
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mountFrame(item: FrameItem = base) {
  const api = createFakeApi()
  api.answer(interactions.open, () => ({ tabId: 'g1' }))
  return mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
}

describe('App-Rahmen einer Custom-Seite', () => {
  it('zeigt Titel, Herkunft, Version und das Statuswort, öffnet den Gast und meldet seine Fläche', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    expect(wrapper.get('h2').text()).toBe('Navigation vergleichen')
    expect(wrapper.text()).toContain('Unbekannte Session')
    expect(wrapper.text()).toContain('Version 1')
    expect(wrapper.get('[data-test="status-word"]').text()).toBe('Offen')
    expect(wrapper.get('[data-test="status-word"]').attributes('role')).toBe('status')
    expect(api.interactions.open).toHaveBeenCalledWith({ interactionId: 'i1' })
    expect(api.interactions.reportBounds).toHaveBeenLastCalledWith(
      expect.objectContaining({ interactionId: 'i1', rect: { x: 10, y: 20, width: 600, height: 400 } })
    )
    wrapper.unmount()
    expect(api.interactions.close).toHaveBeenCalledWith({ interactionId: 'i1' })
  })

  it('Codex im Terminal steht nicht in der Liste der Sessions: Dann nennt der Rahmen den Anbieter', () => {
    const { wrapper } = mountFrame({ ...base, principal: 'codex' })
    expect(wrapper.get('[data-test="origin"]').text()).toBe('Codex')
  })

  it('lässt Senden ohne lokale Auswahl aus und zeigt die Auswahl als Vorschau', async () => {
    const { wrapper } = mountFrame()
    await flushPromises()
    expect(wrapper.get('[data-test="send"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-test="draft"]').text()).toBe('Keine Auswahl')
    await wrapper.setProps({ item: { ...base, draft: 'top' } })
    expect(wrapper.get('[data-test="draft"]').text()).toBe('Kopfleiste')
    expect(wrapper.get('[data-test="send"]').attributes('disabled')).toBeUndefined()
  })

  it('sendet bei einem Doppelklick einmal, mit einer eventId je Aktion', async () => {
    const { wrapper, api } = mountFrame({ ...base, draft: 'top' })
    let finish: (() => void) | undefined
    api.answer(
      interactions.send,
      (input) =>
        new Promise((done) => {
          finish = () => done({ ...base, sent: { kind: 'answer', optionId: 'top', delivery: 'stored' } })
          expect(input).toMatchObject({ action: 'send', version: 1 })
        })
    )
    await flushPromises()
    await wrapper.get('[data-test="send"]').trigger('click')
    await wrapper.get('[data-test="send"]').trigger('click')
    expect(api.interactions.send).toHaveBeenCalledTimes(1)
    finish?.()
    await flushPromises()
  })

  it('wiederholt einen gescheiterten Versand mit derselben eventId', async () => {
    const { wrapper, api } = mountFrame({ ...base, draft: 'top' })
    api.answer(interactions.send, () => ({ reason: 'unavailable' }))
    await flushPromises()
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Nicht gesendet')
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    const ids = api.interactions.send.mock.calls.map(([input]) => input.eventId)
    expect(ids).toHaveLength(2)
    expect(ids[0]).toBe(ids[1])
  })

  it('schickt Ablehnen und eigene Antwort als eigene Aktionen', async () => {
    const { wrapper, api } = mountFrame()
    api.answer(interactions.send, () => ({ reason: 'conflict' }))
    await flushPromises()
    const buttons = () => wrapper.findAll('button')
    await buttons()
      .find((button) => button.text() === 'Ablehnen')!
      .trigger('click')
    await flushPromises()
    await buttons()
      .find((button) => button.text() === 'Eigene Antwort')!
      .trigger('click')
    await wrapper.get('textarea').setValue('Beides behalten')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.interactions.send.mock.calls.map(([input]) => [input.action, input.text])).toEqual([
      ['decline', undefined],
      ['own', 'Beides behalten']
    ])
  })

  it('zeigt eine gespeicherte Antwort mit „Gespeichert“, bis sie zugestellt ist', async () => {
    const stored: FrameItem = {
      ...base,
      state: 'answered',
      sent: { kind: 'answer', optionId: 'side', delivery: 'stored' }
    }
    const { wrapper } = mountFrame(stored)
    await flushPromises()
    expect(wrapper.get('[data-test="status-word"]').text()).toBe('Gespeichert')
    expect(wrapper.get('[data-test="sent-answer"]').text()).toBe('Seitenleiste · Gespeichert')
    expect(wrapper.find('[data-test="send"]').exists()).toBe(false)
    await wrapper.setProps({ item: { ...stored, sent: { ...stored.sent!, delivery: 'delivered' } } })
    expect(wrapper.get('[data-test="status-word"]').text()).toBe('Zugestellt')
  })

  it('zeigt nach einer eigenen Antwort bei offener Frage die Auswahl, die Senden schicken würde', async () => {
    const { wrapper } = mountFrame({
      ...base,
      draft: 'top',
      sent: { kind: 'custom_answer', text: 'Beides', delivery: 'stored' }
    })
    await flushPromises()
    expect(wrapper.get('[data-test="draft"]').text()).toBe('Kopfleiste')
    expect(wrapper.find('[data-test="sent-answer"]').exists()).toBe(false)
  })

  it('folgt den Fragen der Umgebung über interactions.changed', async () => {
    const { api } = mountFrame()
    const store = useInteractionsStore()
    api.answer(interactions.items, () => [base])
    store.follow()
    await flushPromises()
    expect(store.items).toEqual([base])
    expect(store.open).toBe(1)
  })

  it('zeigt bei einer gescheiterten Anfrage zum Öffnen den Satz des Fehlers statt eines erfundenen Grunds', async () => {
    const api = createFakeApi()
    api.answer(interactions.open, () => Promise.reject(new Error('weg')))
    const { wrapper } = mountWithApp(InteractionFrame, { props: { item: base }, attach: true, api })
    await flushPromises()
    expect(wrapper.text()).toContain('Das hat nicht geklappt. Genaueres steht im Protokoll.')
    expect(wrapper.text()).not.toContain('Seite nicht verfügbar')
    expect(wrapper.get('[data-test="reopen"]').text()).toBe('Erneut laden')
  })

  it('klappt mit „Später“ ein, ohne zu antworten', async () => {
    const { wrapper, api } = mountFrame({ ...base, draft: 'top' })
    await flushPromises()
    await button(wrapper, 'Später').trigger('click')
    expect(wrapper.emitted('later')).toHaveLength(1)
    expect(api.interactions.send).not.toHaveBeenCalled()
  })

  it('nennt eine Frage ohne Titel und Fragetext „Frage“', async () => {
    const { wrapper } = mountFrame({ ...base, title: '', question: { ...base.question, text: '' } })
    await flushPromises()
    expect(wrapper.get('h2').text()).toBe('Frage')
  })

  it('zeigt eine Ablehnung in der Vorschau mit dem Wort des Zustands', async () => {
    const { wrapper } = mountFrame({ ...base, state: 'declined', sent: { kind: 'declined', delivery: 'stored' } })
    await flushPromises()
    expect(wrapper.get('[data-test="sent-answer"]').text()).toBe('Abgelehnt · Gespeichert')
  })

  it('zeigt bis zum Gast „Wird geladen …“', async () => {
    const api = createFakeApi()
    let done: ((value: { tabId: string }) => void) | undefined
    api.answer(interactions.open, () => new Promise((resolve) => (done = resolve)))
    const { wrapper } = mountWithApp(InteractionFrame, { props: { item: base }, attach: true, api })
    await flushPromises()
    expect(wrapper.get('.frame-surface').text()).toBe('Wird geladen …')
    done?.({ tabId: 'g1' })
    await flushPromises()
    expect(wrapper.get('.frame-surface').text()).toBe('')
  })

  it('nimmt beim Öffnen nur die Antwort des letzten Aufrufs', async () => {
    const api = createFakeApi()
    const answers: ((value: { tabId: string } | { reason: 'unavailable' }) => void)[] = []
    api.answer(interactions.open, () => new Promise((resolve) => answers.push(resolve)))
    const { wrapper } = mountWithApp(InteractionFrame, { props: { item: base }, attach: true, api })
    await flushPromises()
    await wrapper.setProps({ item: { ...base, version: 2 } })
    await flushPromises()
    answers[1]?.({ tabId: 'g2' })
    await flushPromises()
    answers[0]?.({ reason: 'unavailable' })
    await flushPromises()
    expect(wrapper.text()).not.toContain('Seite nicht verfügbar')
    expect(api.interactions.reportBounds).toHaveBeenLastCalledWith(
      expect.objectContaining({ interactionId: 'i1', rect: expect.anything() })
    )
  })

  it.each([
    ['expired', 'Nicht gesendet · Abgelaufen'],
    ['conflict', 'Nicht gesendet · Veraltet'],
    ['unauthorized', 'Nicht gesendet · In anderem Fenster'],
    ['unavailable', 'Nicht gesendet']
  ] as const)('nennt den Grund %s als Wort', async (reason, word) => {
    const { wrapper, api } = mountFrame({ ...base, draft: 'top' })
    api.answer(interactions.send, () => ({ reason }))
    await flushPromises()
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe(word)
  })

  it('vergisst „In anderem Fenster“, sobald der Gast hier wieder offen ist', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useInteractionsStore()
    store.problems = { i1: 'unauthorized' }
    const api = createFakeApi()
    api.answer(interactions.open, () => ({ tabId: 'g1' }))
    const { wrapper } = mountWithApp(InteractionFrame, { props: { item: base }, attach: true, api, pinia })
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(store.problems).toEqual({})
  })

  it('bietet nach dem Verlust des Gastes an ein anderes Fenster „Hier öffnen“ an', async () => {
    const { wrapper, api } = mountFrame({ ...base, draft: 'top' })
    api.answer(interactions.send, () => ({ reason: 'unauthorized' }))
    await flushPromises()
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.frame-surface').text()).toContain('In anderem Fenster')
    await wrapper.get('[data-test="reopen"]').trigger('click')
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="reopen"]').exists()).toBe(false)
  })

  it('zeigt eine abgelaufene Frage als „Abgelaufen“, ohne Senden und ohne eigene Antwort', async () => {
    const { wrapper } = mountFrame({ ...base, draft: 'top' })
    await flushPromises()
    await button(wrapper, 'Eigene Antwort').trigger('click')
    expect(wrapper.find('form').exists()).toBe(true)
    await wrapper.setProps({ item: { ...base, draft: 'top', state: 'expired' } })
    expect(wrapper.get('[data-test="status-word"]').text()).toBe('Abgelaufen')
    expect(wrapper.find('[data-test="send"]').exists()).toBe(false)
    expect(wrapper.find('form').exists()).toBe(false)
    await wrapper.setProps({
      item: { ...base, state: 'expired', sent: { kind: 'custom_answer', text: 'Beides', delivery: 'stored' } }
    })
    expect(wrapper.get('[data-test="status-word"]').text()).toBe('Abgelaufen')
  })
})

/** Der Rahmen der ersten Frage im Store, wie die Seite „Entscheidungen“ ihn zeigt. */
function mountFromStore(item: FrameItem) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useInteractionsStore().items = [item]
  const api = createFakeApi()
  api.answer(interactions.open, () => ({ tabId: 'g1' }))
  const Page = defineComponent(() => {
    const store = useInteractionsStore()
    return () => (store.items[0] ? h(InteractionFrame, { item: store.items[0] }) : null)
  })
  return mountWithApp(Page, { attach: true, api, pinia })
}

const button = (wrapper: Pick<VueWrapper, 'findAll'>, name: string) =>
  wrapper.findAll('button').find((each) => each.text() === name)!

describe('Fokus im App-Rahmen', () => {
  it('kehrt nach Abbrechen und nach Escape zu „Eigene Antwort“ zurück', async () => {
    const { wrapper } = mountFromStore(base)
    await flushPromises()
    await button(wrapper, 'Eigene Antwort').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('textarea').element)
    await button(wrapper, 'Abbrechen').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(button(wrapper, 'Eigene Antwort').element)
    await button(wrapper, 'Eigene Antwort').trigger('click')
    await flushPromises()
    await wrapper.get('textarea').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(document.activeElement).toBe(button(wrapper, 'Eigene Antwort').element)
    wrapper.unmount()
  })

  it('kehrt nach einer gesendeten eigenen Antwort bei offener Frage zu „Eigene Antwort“ zurück', async () => {
    const { wrapper, api } = mountFromStore(base)
    api.answer(interactions.send, () => ({
      ...base,
      sent: { kind: 'custom_answer', text: 'Beides', delivery: 'stored' }
    }))
    await flushPromises()
    await button(wrapper, 'Eigene Antwort').trigger('click')
    await wrapper.get('textarea').setValue('Beides')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(document.activeElement).toBe(button(wrapper, 'Eigene Antwort').element)
    wrapper.unmount()
  })

  it('setzt den Fokus auf die Überschrift, wenn nach dem Senden die Aktionen verschwinden', async () => {
    const { wrapper, api } = mountFromStore({ ...base, draft: 'top' })
    api.answer(interactions.send, () => ({
      ...base,
      state: 'answered',
      sent: { kind: 'answer', optionId: 'top', delivery: 'stored' }
    }))
    await flushPromises()
    const send = wrapper.get('[data-test="send"]')
    ;(send.element as HTMLButtonElement).focus()
    await send.trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="send"]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('h2').element)
    expect(wrapper.get('h2').attributes('tabindex')).toBe('-1')
    wrapper.unmount()
  })

  it('behält den Fokus auf Senden, wenn der Versand scheitert', async () => {
    const { wrapper, api } = mountFromStore({ ...base, draft: 'top' })
    api.answer(interactions.send, () => ({ reason: 'unavailable' }))
    await flushPromises()
    const send = wrapper.get('[data-test="send"]')
    ;(send.element as HTMLButtonElement).focus()
    await send.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('[data-test="send"]').element)
    wrapper.unmount()
  })
})
