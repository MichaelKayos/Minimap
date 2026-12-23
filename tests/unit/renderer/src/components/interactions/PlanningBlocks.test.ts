// Ticket 43, Q89: Tagesplanung (budget) und Auftragsrahmen (scope) als Bausteine im App-Rahmen ohne Gast. Aufgaben
// an- und abwählen, mit Knopf und Alt+Pfeil ordnen, das Budget ändern: alles nur lokale Auswahl je Blatt. Senden erst
// mit gültigem Entwurf; die Vorschau folgt der Reihenfolge, die Grenzen bleiben sichtbar.
import budget from '@fixtures/agent-driven-interactions/quick/budget.json'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { planItem } from './plan-item'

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
const sendDisabled = (wrapper: Wrapper) => wrapper.get('[data-test="send"]').attributes('disabled') !== undefined
const tick = async (wrapper: Wrapper, id: string) => wrapper.get(`[data-entry="${id}"] input`).trigger('change')

describe('Baustein budget im App-Rahmen', () => {
  it('zeigt Budget und Aufgaben ohne Vorauswahl und sperrt Senden', async () => {
    const { wrapper, api } = mountFrame(planItem('budget'))
    await flushPromises()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Tagesplanung')
    expect(wrapper.get('[data-test="plan-time"]').text()).toContain('0 von 90 Min.')
    expect(wrapper.get<HTMLInputElement>('[data-test="budget-minutes"]').element.value).toBe('90')
    expect(wrapper.findAll('input:checked')).toHaveLength(0)
    expect(sendDisabled(wrapper)).toBe(true)
    expect(api.interactions.select).not.toHaveBeenCalled()
  })

  it('mit 90 Minuten passen 20, 45 und 25 genau; eine weitere Aufgabe mit 15 Minuten sperrt das Senden', async () => {
    const { wrapper, sync } = mountFrame(planItem('budget'))
    await flushPromises()
    for (const id of ['repro', 'fix', 'test']) {
      await tick(wrapper, id)
      await sync()
    }
    expect(wrapper.get('[data-test="plan-time"]').text()).toContain('90 von 90 Min.')
    expect(sendDisabled(wrapper)).toBe(false)
    await tick(wrapper, 'docs')
    await sync()
    expect(wrapper.get('[data-test="plan-time"]').text()).toContain('15 Min. zu viel')
    expect(sendDisabled(wrapper)).toBe(true)
  })

  it('ändert Priorität mit Alt+Pfeil und das Budget per Tastatur; die Vorschau folgt der Reihenfolge', async () => {
    const { wrapper, api, sync } = mountFrame(planItem('budget', { taskIds: ['repro', 'fix', 'test', 'docs'] }))
    await flushPromises()
    await wrapper.get('[data-entry="fix"]').trigger('keydown', { key: 'ArrowUp', altKey: true })
    await sync()
    expect(lastSelect(api)).toMatchObject({ leafId: 'taskIds', value: ['fix', 'repro', 'test', 'docs'] })
    expect(entries(wrapper)).toEqual(['fix', 'repro', 'test', 'docs'])
    expect(document.activeElement?.closest('[data-entry]')?.getAttribute('data-entry')).toBe('fix')
    const minutes = wrapper.get<HTMLInputElement>('[data-test="budget-minutes"]')
    await minutes.setValue('120')
    await sync()
    expect(lastSelect(api)).toMatchObject({ leafId: 'minutes', value: 120 })
    expect(wrapper.text()).toContain('120 Min. statt 90')
    expect(wrapper.get('[data-test="plan-time"]').text()).toContain('15 Min. frei')
    expect(wrapper.get('[data-test="draft"]').text()).toContain('1. Parser korrigieren · 2. Importfehler nachstellen')
    expect(sendDisabled(wrapper)).toBe(false)
    // Ein Budget außerhalb eines Tages setzt nichts.
    await minutes.setValue('0')
    expect(api.interactions.select).toHaveBeenCalledTimes(2)
    expect(api.interactions.send).not.toHaveBeenCalled()
  })

  it('sendet die gezeigten Werte über den Rückweg des Rahmens', async () => {
    const { wrapper, api } = mountFrame(planItem('budget', { taskIds: budget.answer.taskIds }))
    await flushPromises()
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(api.interactions.send).toHaveBeenCalledTimes(1)
    expect(api.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'send', values: { taskIds: budget.answer.taskIds } })
    )
  })
})

describe('Baustein scope im App-Rahmen', () => {
  it('verlangt Auftrag und Abnahme, lässt Grenzen leer und hält sie in der Vorschau sichtbar', async () => {
    const { wrapper, api, sync } = mountFrame(planItem('scope'))
    await flushPromises()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Auftragsrahmen')
    expect(sendDisabled(wrapper)).toBe(true)
    await wrapper.get('[data-field="include"] textarea').setValue('Den Import korrigieren')
    await sync()
    expect(lastSelect(api)).toMatchObject({ leafId: 'include', value: 'Den Import korrigieren' })
    await wrapper.get('[data-field="acceptance"] textarea').setValue('   ')
    await sync()
    expect(sendDisabled(wrapper)).toBe(true)
    await wrapper.get('[data-field="acceptance"] textarea').setValue('Drei Spalten kommen an')
    await sync()
    expect(sendDisabled(wrapper)).toBe(false)
    expect(wrapper.get('[data-test="draft"]').text()).toContain('Unverändert lassen: Keine Grenzen')
    expect(wrapper.get('[data-field="exclude"]').text()).toContain('Optional')
    expect(api.interactions.send).not.toHaveBeenCalled()
  })
})
