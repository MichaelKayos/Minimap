// Ticket 04, Review: Die Hauptaktion trägt die Beschriftung des Agenten, eine Folgeaktion des Gastes
// sendet erst die Bestätigung im Rahmen, und ein anderes Fenster mit der Frage zeigt sich ohne Versand.
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
  title: 'Zusammenführen',
  sessionId: sid('s1'),
  state: 'pending',
  draft: 'top',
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
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mountFrame(item: FrameItem) {
  const api = createFakeApi()
  api.answer(interactions.open, () => ({ tabId: 'g1' }))
  return mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
}

describe('Aktionen im App-Rahmen', () => {
  it('beschriftet die Hauptaktion wie vom Agenten vorgeschlagen, sonst „Senden“', async () => {
    const { wrapper } = mountFrame({ ...base, mainAction: 'Übernehmen' })
    await flushPromises()
    expect(wrapper.get('[data-test="main-label"]').text()).toBe('Übernehmen')
    await wrapper.setProps({ item: { ...base, mainAction: '' } })
    expect(wrapper.get('[data-test="main-label"]').text()).toBe('Senden')
  })

  it('öffnet den Gast nur bei neuer Fassung neu, nicht bei jeder neuen Auswahl', async () => {
    const { wrapper, api } = mountFrame(base)
    await flushPromises()
    await wrapper.setProps({ item: { ...base, draft: 'side' } })
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledTimes(1)
    await wrapper.setProps({ item: { ...base, version: 2 } })
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledTimes(2)
  })

  it('zeigt „Wird geladen …“ und hält den Gast verborgen, bis sein Dokument geladen ist', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ x: 10, y: 20, width: 600, height: 400 }) as DOMRect
    )
    const { wrapper, api } = mountFrame({ ...base, guestReady: false })
    await flushPromises()
    expect(wrapper.get('.frame-surface').text()).toBe('Wird geladen …')
    expect(api.interactions.reportBounds).not.toHaveBeenCalledWith(expect.objectContaining({ rect: expect.anything() }))
    await wrapper.setProps({ item: { ...base, guestReady: true } })
    await flushPromises()
    expect(wrapper.get('.frame-surface').text()).toBe('')
    expect(api.interactions.reportBounds).toHaveBeenLastCalledWith(
      expect.objectContaining({ interactionId: 'i1', rect: { x: 10, y: 20, width: 600, height: 400 } })
    )
  })

  it('sperrt Hauptaktion, Ablehnen, Eigene Antwort und Bestätigen, solange ein anderes Fenster die Frage zeigt', async () => {
    const item: FrameItem = { ...base, mainAction: 'Übernehmen', proposal: { action: 'merge', data: {} } }
    const { wrapper } = mountFrame(item)
    await flushPromises()
    await wrapper.setProps({ item: { ...item, shownHere: false } })
    await flushPromises()
    const disabled = (name: string) =>
      wrapper
        .findAll('button')
        // Die Hauptaktion trägt ihr Kürzel hinter der Beschriftung.
        .find((each) => {
          const label = each.find('[data-test="main-label"]')
          return (label.exists() ? label.text() : each.text()) === name
        })!
        .attributes('disabled')
    for (const name of ['Übernehmen', 'Ablehnen', 'Eigene Antwort', 'Bestätigen']) expect(disabled(name)).toBeDefined()
    expect(disabled('Hier öffnen')).toBeUndefined()
    expect(disabled('Später')).toBeUndefined()
    await wrapper.setProps({ item: { ...item, shownHere: true } })
    expect(disabled('Übernehmen')).toBeUndefined()
  })

  it('setzt den Fokus von einem gesperrten Knopf auf „Hier öffnen“', async () => {
    const { wrapper } = mountFrame(base)
    await flushPromises()
    ;(wrapper.get('[data-test="send"]').element as HTMLButtonElement).focus()
    await wrapper.setProps({ item: { ...base, shownHere: false } })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('[data-test="reopen"]').element)
    wrapper.unmount()
  })

  it('schickt beim Senden die Auswahl der Vorschau mit', async () => {
    const { wrapper, api } = mountFrame(base)
    await flushPromises()
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(api.interactions.send).toHaveBeenCalledWith(expect.objectContaining({ action: 'send', optionId: 'top' }))
  })

  it('bleibt nach „Veraltet“ bedienbar und zeigt die neue Auswahl', async () => {
    const { wrapper, api } = mountFrame(base)
    api.answer(interactions.send, () => ({ reason: 'conflict' }))
    await flushPromises()
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Nicht gesendet · Veraltet')
    await wrapper.setProps({ item: { ...base, draft: 'side' } })
    expect(wrapper.get('[data-test="draft"]').text()).toBe('Seitenleiste')
    expect(wrapper.get('[data-test="send"]').attributes('disabled')).toBeUndefined()
  })

  it('zeigt eine Folgeaktion des Gastes als Vorschau und sendet sie erst mit „Bestätigen“', async () => {
    const proposed: FrameItem = { ...base, proposal: { action: 'merge', data: { branch: 'main', force: false } } }
    const { wrapper, api } = mountFrame(proposed)
    api.answer(interactions.confirmRequest, () => base)
    await flushPromises()
    expect(wrapper.get('[data-test="request"]').text()).toBe('merge · branch: main · force: false')
    expect(api.interactions.confirmRequest).not.toHaveBeenCalled()
    await wrapper.get('[data-test="confirm"]').trigger('click')
    await flushPromises()
    expect(api.interactions.confirmRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        interactionId: 'i1',
        version: 1,
        action: 'merge',
        data: { branch: 'main', force: false }
      })
    )
  })

  it('bietet keine Bestätigung an, wenn die Frage nicht mehr offen ist', async () => {
    const { wrapper } = mountFrame({ ...base, state: 'expired', proposal: { action: 'merge', data: {} } })
    await flushPromises()
    expect(wrapper.find('[data-test="confirm"]').exists()).toBe(false)
  })

  it('zeigt „In anderem Fenster“ mit „Hier öffnen“, sobald ein anderes Fenster die Frage zeigt', async () => {
    const { wrapper, api } = mountFrame({ ...base, shownHere: true })
    await flushPromises()
    expect(wrapper.find('[data-test="reopen"]').exists()).toBe(false)
    await wrapper.setProps({ item: { ...base, shownHere: false } })
    await flushPromises()
    expect(wrapper.get('.frame-surface').text()).toContain('In anderem Fenster')
    expect(api.interactions.send).not.toHaveBeenCalled()
    await wrapper.get('[data-test="reopen"]').trigger('click')
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledTimes(2)
    expect(useInteractionsStore().problems).toEqual({})
    expect(wrapper.find('[data-test="reopen"]').exists()).toBe(false)
  })
})
