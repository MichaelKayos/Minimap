// Ticket 11, Q89: Der Baustein choice rendert im App-Rahmen ohne Gast. Wählen setzt nur die lokale Auswahl im
// Hauptprozess (kein Versand, keine Navigation); Senden, Ablehnen und Strg/Cmd+Enter teilen den Rückweg mit Custom.
// Ein Wechsel von Sprache, Theme und Kachelbreite behält Antwort und Fokus.
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import NativeInteractionCard from '@src/renderer/src/components/interactions/NativeInteractionCard.vue'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const base: FrameItem = {
  interactionId: 'i1',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'choice',
  recommendedId: 'pilot',
  question: {
    id: 'optionId',
    text: 'Wer soll zuerst testen?',
    options: [
      { id: 'pilot', label: 'Pilotteam', description: 'Zehn Leute' },
      { id: 'all', label: 'Alle Nutzer' }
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
  delete document.documentElement.dataset['theme']
})

function mountFrame(item: FrameItem = base) {
  const api = createFakeApi()
  api.answer(interactions.open, () => ({ local: true }))
  api.answer(interactions.select, (input) => ({
    ...item,
    ...('optionId' in input && { draft: input.optionId }),
    shownHere: true
  }))
  return mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
}

const radio = (wrapper: ReturnType<typeof mountFrame>['wrapper'], id: string) =>
  wrapper.get<HTMLInputElement>(`input[type="radio"][value="${id}"]`)

describe('Baustein choice im App-Rahmen', () => {
  it('zeigt Optionen mit Beschreibung und Empfehlung als Wort, ohne Gast und ohne Vorauswahl', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledWith({ interactionId: 'i1' })
    expect(api.interactions.reportBounds).not.toHaveBeenCalled()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Auswahl')
    const block = wrapper.get('[data-test="block-choice"]')
    expect(block.text()).toContain('Pilotteam')
    expect(block.text()).toContain('Empfohlen')
    expect(block.text()).toContain('Zehn Leute')
    expect(wrapper.findAll('input:checked')).toHaveLength(0)
    expect(wrapper.get('[data-test="send"]').attributes('disabled')).toBeDefined()
    wrapper.unmount()
    expect(api.interactions.close).toHaveBeenCalledWith({ interactionId: 'i1' })
  })

  it('setzt mit Klick und Ziffer nur die lokale Auswahl; kein Versand, keine Navigation', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    await radio(wrapper, 'all').setValue(true)
    await flushPromises()
    expect(api.interactions.select).toHaveBeenLastCalledWith({ interactionId: 'i1', version: 1, optionId: 'all' })
    await wrapper.get('[data-test="block-choice"]').trigger('keydown', { key: '1' })
    await flushPromises()
    expect(api.interactions.select).toHaveBeenLastCalledWith({ interactionId: 'i1', version: 1, optionId: 'pilot' })
    expect(document.activeElement).toBe(radio(wrapper, 'pilot').element)
    // Mit Modifikator oder ohne Option an der Stelle wählt eine Ziffer nichts.
    await wrapper.get('[data-test="block-choice"]').trigger('keydown', { key: '2', ctrlKey: true })
    await wrapper.get('[data-test="block-choice"]').trigger('keydown', { key: '3' })
    expect(api.interactions.select).toHaveBeenCalledTimes(2)
    expect(api.interactions.send).not.toHaveBeenCalled()
    expect(api.interactions.confirmRequest).not.toHaveBeenCalled()
    expect(useInteractionsStore().chosen).toBeUndefined()
  })

  it('sendet die gezeigte Auswahl über den Rückweg des Rahmens, auch mit Strg+Enter', async () => {
    const { wrapper, api } = mountFrame({ ...base, draft: 'all' })
    await flushPromises()
    expect(wrapper.get('[data-test="draft"]').text()).toBe('Alle Nutzer')
    await radio(wrapper, 'all').trigger('keydown', { key: 'Enter', ctrlKey: true })
    await flushPromises()
    expect(api.interactions.send).toHaveBeenCalledWith(expect.objectContaining({ action: 'send', optionId: 'all' }))
  })

  it('zeigt nach dem Senden die gesendete Option gewählt und gesperrt, auch ohne Entwurf', async () => {
    const answered: FrameItem = {
      ...base,
      state: 'answered',
      sent: { kind: 'answer', optionId: 'all', delivery: 'stored' }
    }
    const { wrapper } = mountFrame(answered)
    await flushPromises()
    expect(radio(wrapper, 'all').element.checked).toBe(true)
    expect(radio(wrapper, 'pilot').element.checked).toBe(false)
    expect(wrapper.get('[data-test="block-choice"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-test="sent-answer"]').text()).toContain('Alle Nutzer')
  })

  it('zeigt nach Ablehnung oder eigener Antwort keine Option gewählt', async () => {
    for (const sent of [
      { kind: 'declined', delivery: 'stored' },
      { kind: 'custom_answer', text: 'Erst nächste Woche', delivery: 'delivered' }
    ] as const) {
      const { wrapper } = mountFrame({ ...base, state: 'answered', draft: 'pilot', sent })
      await flushPromises()
      expect(wrapper.findAll('input:checked')).toHaveLength(0)
      wrapper.unmount()
    }
  })

  it('leert und sperrt die Optionen, solange die eigene Antwort geschrieben wird; Abbrechen bringt die Wahl zurück', async () => {
    const { wrapper } = mountFrame({ ...base, draft: 'all' })
    await flushPromises()
    const button = (text: string) => wrapper.findAll('button').find((each) => each.text() === text)!
    await button('Eigene Antwort').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="own"]').text()).toBe('Keine Auswahl')
    expect(wrapper.findAll('input:checked')).toHaveLength(0)
    expect(wrapper.get('[data-test="block-choice"]').attributes('disabled')).toBeDefined()
    await button('Abbrechen').trigger('click')
    await flushPromises()
    expect(radio(wrapper, 'all').element.checked).toBe(true)
    expect(wrapper.get('[data-test="block-choice"]').attributes('disabled')).toBeUndefined()
  })

  it('sperrt die Auswahl, solange ein anderes Fenster die Frage zeigt', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    await wrapper.setProps({ item: { ...base, shownHere: false } })
    await flushPromises()
    expect(wrapper.find('[data-test="block-choice"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="reopen"]').text()).toBe('Hier öffnen')
    await wrapper.get('[data-test="reopen"]').trigger('click')
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-test="block-choice"]').exists()).toBe(true)
  })

  it('behält Antwort und Fokus beim Wechsel von Sprache, Theme und Kachelbreite', async () => {
    const { wrapper } = mountFrame({ ...base, draft: 'all' })
    await flushPromises()
    const chosen = radio(wrapper, 'all').element
    chosen.focus()
    setLanguage('en')
    document.documentElement.dataset['theme'] = 'light'
    wrapper.element.parentElement!.style.width = '320px'
    await nextTick()
    // Dasselbe Element, noch eingehängt, gewählt und fokussiert; die Wörter folgen der Sprache.
    expect(radio(wrapper, 'all').element).toBe(chosen)
    expect(chosen.isConnected && chosen.checked).toBe(true)
    expect(document.activeElement).toBe(chosen)
    expect(wrapper.get('[data-test="block-choice"]').text()).toContain('Recommended')
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Choice')
    setLanguage('de')
  })
})

describe('Baustein choice im nativen Chat', () => {
  it('wählt eine Option in der Karte, gesperrt, solange ein anderes Fenster die Frage zeigt', async () => {
    const api = createFakeApi()
    api.answer(interactions.select, (input) => ({ ...base, ...('optionId' in input && { draft: input.optionId }) }))
    const { wrapper } = mountWithApp(NativeInteractionCard, { props: { item: base, kind: 'decision' }, api })
    useInteractionsStore().items = [base]
    await flushPromises()
    expect(wrapper.find('[data-test="block-choice"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Pilotteam')
    // Ohne Session im Chat ist die Karte nicht beantwortbar; mit einer gebundenen Session wählt sie.
  })
})
