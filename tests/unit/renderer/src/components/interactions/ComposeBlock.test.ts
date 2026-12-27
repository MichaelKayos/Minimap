// Ticket 11, Q61, Q89: Der Compose-Baum rendert als Baustein im App-Rahmen ohne Gast. Auswahl, Ranking und Slider
// setzen nur den Wert ihres Blatts (kein Versand); Ranking verschiebt mit Knöpfen und Alt+Pfeil, Slider mit
// Pfeiltasten, Schritte wechseln mit Weiter/Zurück ohne Versand. Senden erst mit allen Pflichtblättern.
import { flushPromises } from '@vue/test-utils'
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { composeNodesSchema, type ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const base: FrameItem = {
  interactionId: 'i1',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'compose',
  title: 'Release planen',
  question: { id: 'values', text: 'Release planen', options: [] },
  compose: v.parse(composeNodesSchema, compose.example.content.children)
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

function mountFrame(item: FrameItem = base) {
  const api = createFakeApi()
  let values: ComposeValues = { ...item.values }
  api.answer(interactions.open, () => ({ local: true }))
  api.answer(interactions.select, (input) => {
    if ('leafId' in input) values = { ...values, [input.leafId]: input.value }
    return { ...item, values, shownHere: true }
  })
  const mounted = mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
  /** Wie die Übersicht: Der Rahmen bekommt die Frage mit dem Stand des Hauptprozesses. */
  const sync = async () => {
    await flushPromises()
    await mounted.wrapper.setProps({ item: { ...item, values } })
  }
  return { ...mounted, sync }
}

type Wrapper = ReturnType<typeof mountFrame>['wrapper']
const lastSelect = (api: ReturnType<typeof mountFrame>['api']) => api.interactions.select.mock.lastCall?.[0]
const entries = (wrapper: Wrapper) => wrapper.findAll('[data-entry]').map((row) => row.attributes('data-entry'))
const goNext = async (wrapper: Wrapper) => {
  await wrapper.get('[data-test="step-next"]').trigger('click')
  await flushPromises()
}

describe('Baustein compose im App-Rahmen', () => {
  it('zeigt Auswahl und den ersten Schritt als Wort, ohne Werte, und sperrt Senden', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    expect(api.interactions.reportBounds).not.toHaveBeenCalled()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Zusammenstellung')
    expect(wrapper.get('[data-test="leaf-choice"]').text()).toContain('Empfohlen')
    expect(wrapper.get('[data-test="node-steps"]').text()).toContain('Schritt 1 von 2')
    expect(wrapper.get('[data-test="leaf-ranking"]').text()).toContain('Reihenfolge offen')
    expect(wrapper.findAll('input:checked')).toHaveLength(0)
    expect(wrapper.get('[data-test="send"]').attributes('disabled')).toBeDefined()
  })

  it('verschiebt im Ranking mit Knopf und Alt+Pfeil, behält den Fokus und sendet nie', async () => {
    const { wrapper, api, sync } = mountFrame()
    await flushPromises()
    expect(entries(wrapper)).toEqual(['mac', 'win', 'linux'])
    await wrapper.get('[data-entry="win"] [data-move="up"]').trigger('click')
    await sync()
    expect(lastSelect(api)).toEqual({
      interactionId: 'i1',
      version: 1,
      leafId: 'platforms',
      value: ['win', 'mac', 'linux']
    })
    expect(entries(wrapper)).toEqual(['win', 'mac', 'linux'])
    // Oben angekommen, ist „nach oben“ gesperrt; der Fokus bleibt am Eintrag.
    expect(document.activeElement?.closest('[data-entry]')?.getAttribute('data-entry')).toBe('win')
    expect(wrapper.text()).toContain('Platz 1')
    await wrapper.get('[data-entry="mac"]').trigger('keydown', { key: 'ArrowDown', altKey: true })
    await sync()
    expect(entries(wrapper)).toEqual(['win', 'linux', 'mac'])
    // Ohne Alt verschiebt ein Pfeil nichts.
    await wrapper.get('[data-entry="mac"]').trigger('keydown', { key: 'ArrowUp' })
    expect(api.interactions.select).toHaveBeenCalledTimes(2)
    expect(api.interactions.send).not.toHaveBeenCalled()
  })

  it('übernimmt die vorgeschlagene Reihenfolge erst auf ausdrücklichen Klick', async () => {
    const { wrapper, api, sync } = mountFrame()
    await flushPromises()
    await wrapper.get('[data-test="keep-order"]').trigger('click')
    await sync()
    expect(lastSelect(api)).toMatchObject({ leafId: 'platforms', value: ['mac', 'win', 'linux'] })
    expect(wrapper.find('[data-test="keep-order"]').exists()).toBe(false)
  })

  it('wechselt Schritte mit Weiter und Zurück ohne Versand und fokussiert die Überschrift', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    expect(wrapper.get('[data-test="step-back"]').attributes('disabled')).toBeDefined()
    await goNext(wrapper)
    expect(wrapper.get('[data-test="node-steps"]').text()).toContain('Schritt 2 von 2')
    expect(document.activeElement?.textContent).toContain('Ausrollen')
    expect(wrapper.get('[data-test="step-next"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-test="step-back"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="node-steps"]').text()).toContain('Schritt 1 von 2')
    expect(api.interactions.send).not.toHaveBeenCalled()
    expect(api.interactions.select).not.toHaveBeenCalled()
  })

  it('setzt den Slider erst beim Bewegen und zeigt den Wert als Wort', async () => {
    const { wrapper, api, sync } = mountFrame()
    await flushPromises()
    await goNext(wrapper)
    const sliders = wrapper.findAll('[data-test="leaf-slider"]')
    expect(sliders[0]?.text()).toContain('Nicht gesetzt')
    expect(sliders[1]?.text()).toContain('Optional')
    await sliders[0]!.get('input').setValue('30')
    await sync()
    expect(lastSelect(api)).toMatchObject({ leafId: 'share', value: 30 })
    expect(wrapper.findAll('[data-test="leaf-slider"]')[0]?.text()).toContain('30 %')
  })

  it('sendet die Werte je Blatt erst, wenn alle Pflichtblätter gesetzt sind', async () => {
    const { wrapper, api } = mountFrame({ ...base, values: compose.answer })
    await flushPromises()
    expect(wrapper.get('[data-test="draft"]').text()).toContain('Welcher Kanal?: Beta')
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(api.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'send', values: compose.answer })
    )
  })

  it('setzt einen ungesetzten Slider auch mit Pos1 auf das Minimum', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    await goNext(wrapper)
    await wrapper.findAll('[data-test="leaf-slider"] input')[0]!.trigger('keyup', { key: 'Home' })
    await flushPromises()
    expect(lastSelect(api)).toMatchObject({ leafId: 'share', value: 0 })
    // Ein Buchstabe setzt nichts.
    await wrapper.findAll('[data-test="leaf-slider"] input')[1]!.trigger('keyup', { key: 'a' })
    expect(api.interactions.select).toHaveBeenCalledTimes(1)
  })

  it('behält Werte, Schritt und Fokus beim Wechsel von Sprache, Theme und Kachelbreite', async () => {
    const values = { track: 'beta', platforms: ['win', 'mac', 'linux'] }
    const { wrapper } = mountFrame({ ...base, values })
    await flushPromises()
    const button = wrapper.get<HTMLButtonElement>('[data-entry="mac"] [data-move="down"]').element
    button.focus()
    setLanguage('en')
    document.documentElement.dataset['theme'] = 'light'
    wrapper.element.parentElement!.style.width = '320px'
    await nextTick()
    // Derselbe Knopf, noch eingehängt und fokussiert; Reihenfolge und Auswahl bleiben, die Wörter folgen der Sprache.
    expect(wrapper.get('[data-entry="mac"] [data-move="down"]').element).toBe(button)
    expect(button.isConnected && document.activeElement === button).toBe(true)
    expect(entries(wrapper)).toEqual(['win', 'mac', 'linux'])
    expect(wrapper.get<HTMLInputElement>('input[type="radio"][value="beta"]').element.checked).toBe(true)
    expect(wrapper.get('[data-test="leaf-ranking"]').text()).toContain('Rank 1')
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Composition')
    await goNext(wrapper)
    setLanguage('de')
    await nextTick()
    expect(wrapper.get('[data-test="node-steps"]').text()).toContain('Schritt 2 von 2')
    delete document.documentElement.dataset['theme']
  })

  // Ticket 17, Kriterium 1: Ein Teilupdate ersetzt nur den adressierten Bereich; Eingaben und Schritt bleiben.
  it('behält Schritt und Werte, wenn eine neue Fassung nur ein anderes Blatt ersetzt', async () => {
    const values = { track: 'beta', share: 30 }
    const { wrapper } = mountFrame({ ...base, values })
    await flushPromises()
    await goNext(wrapper)
    expect(wrapper.get('[data-test="node-steps"]').text()).toContain('Schritt 2 von 2')
    const [track, plan] = base.compose!
    if (track?.kind !== 'choice' || plan?.kind !== 'steps') throw new Error('Fixture ohne Auswahl und Schritte')
    const renamed = { ...track, label: 'Welcher Release-Kanal?' }
    await wrapper.setProps({ item: { ...base, version: 2, values, compose: [renamed, plan] } })
    await flushPromises()
    expect(wrapper.get('[data-test="leaf-choice"]').text()).toContain('Welcher Release-Kanal?')
    expect(wrapper.get('[data-test="node-steps"]').text()).toContain('Schritt 2 von 2')
    expect(wrapper.findAll('[data-test="leaf-slider"]')[0]?.text()).toContain('30 %')
    expect(wrapper.get<HTMLInputElement>('input[type="radio"][value="beta"]').element.checked).toBe(true)
    // Hat die neue Fassung weniger Schritte, zeigt der Knoten ihren letzten.
    const shorter = { ...plan, steps: plan.steps.slice(0, 1) }
    await wrapper.setProps({ item: { ...base, version: 3, values, compose: [renamed, shorter] } })
    await flushPromises()
    expect(wrapper.get('[data-test="node-steps"]').text()).toContain('Schritt 1 von 1')
    expect(wrapper.get('[data-test="node-steps"]').text()).toContain('Reihenfolge')
  })

  it('sperrt die Blätter für eine beantwortete Frage und zeigt sie nicht, solange ein anderes Fenster sie zeigt', async () => {
    const { wrapper } = mountFrame({ ...base, values: { track: 'beta' } })
    await flushPromises()
    await wrapper.setProps({ item: { ...base, state: 'answered' } })
    expect(wrapper.get('[data-test="leaf-choice"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-test="leaf-ranking"]').attributes('disabled')).toBeDefined()
    await wrapper.setProps({ item: { ...base, shownHere: false } })
    await flushPromises()
    expect(wrapper.find('[data-test="block-compose"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="reopen"]').text()).toBe('Hier öffnen')
  })
})
