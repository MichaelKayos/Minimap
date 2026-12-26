/**
 * Der Dialog „Preise konfigurieren“ (kosten/08): Zeilen je Modell mit Stand und Quelle,
 * eigene Werte und unbekannte Preise als Wort, Prüfen mit Meldung und `aria-invalid`,
 * Übernehmen nur des Geänderten, „Eingebaute Werte“, Öffnen über „Preis eintragen“.
 * Fokus nach dem Öffnen prüft happy-dom nur am `document.activeElement`, ohne `:modal`.
 */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { costs } from '@src/shared/contract/costs'
import { builtInPricesOf } from '@src/shared/costs/price-edit'
import { BUILT_IN_PRICES, PRICES_AS_OF, PRICES_SOURCE, type PriceEntry } from '@src/shared/costs/prices'
import CostPricesDialog from '@src/renderer/src/components/costs/CostPricesDialog.vue'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { folderData } from '@tests/fakes/cost-folder'
import type { CostData } from '@src/shared/costs/cost-data'
import { useCostsStore } from '@src/renderer/src/stores/costs'
import { useFakeApi } from '@tests/unit/api-module'

const opus = builtInPricesOf('claude-opus-5-5')!
const ownOpus: PriceEntry = { model: 'claude-opus-5-5', prices: { ...opus, input: 3 }, own: true }

interface Options {
  model?: string
  own?: PriceEntry[]
  language?: 'de' | 'en'
  /** Der Stoff der offenen Kostenseiten. */
  data?: CostData
}

async function mountDialog({ model, own = [], language = 'de', data }: Options = {}) {
  const api = createFakeApi()
  api.answer(costs.prices, () => ({ own, invalid: false, builtInAsOf: PRICES_AS_OF }))
  const pinia = createPinia()
  if (data) {
    // Die offene Kostenseite folgt dem Stoff schon, bevor der Dialog aufgeht.
    api.answer(costs.watch, () => undefined)
    api.answer(costs.snapshot, () => data)
    useFakeApi(api)
    setActivePinia(pinia)
    useCostsStore().open()
    await flushPromises()
  }
  const mounted = mountWithApp(CostPricesDialog, { props: { model }, attach: true, api, language, pinia })
  await flushPromises()
  const { wrapper } = mounted
  const row = (name: string) => wrapper.get(`tr[data-model="${name}"]`)
  const field = (name: string, index: number) => row(name).findAll('input')[index]!
  const apply = () => wrapper.get('button[type="submit"]')
  return { ...mounted, row, field, apply, closed: () => wrapper.emitted('close') ?? [] }
}

describe('CostPricesDialog', () => {
  it('zeigt je Modell fünf Preise, Stand und Quelle der eingebauten Tabelle', async () => {
    const { wrapper, field, api } = await mountDialog()
    expect(wrapper.get('h1').text()).toBe('Preise konfigurieren')
    expect(wrapper.findAll('tbody tr')).toHaveLength(BUILT_IN_PRICES.length)
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      'Modell',
      'Eingabe',
      'Ausgabe',
      'Cache schreiben (5 min)',
      'Cache schreiben (1 h)',
      'Cache lesen',
      'Aktion'
    ])
    expect((field('claude-opus-5-5', 4).element as HTMLInputElement).value).toBe('0,2')
    expect(field('claude-opus-5-5', 0).attributes('aria-label')).toBe(
      'claude-opus-5-5, Eingabe, US-Dollar je Million Tokens'
    )
    expect(wrapper.get('.source').text()).toContain('Eingebaute Tabelle vom 26. Dezember 2026')
    await wrapper.get('.source button').trigger('click')
    expect(api.app.openExternal).toHaveBeenCalledWith({ url: PRICES_SOURCE })
    wrapper.unmount()
  })

  it('markiert eigene Werte und nennt den Zustand der Zeile als Wort', async () => {
    const { wrapper, row, field } = await mountDialog({ own: [ownOpus] })
    expect(row('claude-opus-5-5').get('.row-note').text()).toBe('eigene Werte')
    expect(field('claude-opus-5-5', 0).classes()).toContain('own')
    expect(field('claude-opus-5-5', 1).classes()).not.toContain('own')
    expect(field('claude-opus-5-5', 1).attributes('title')).toBe(`Eingebaut: ${opus.output}`)
    wrapper.unmount()
  })

  it('über „Preis eintragen“: ein unbekanntes Modell als neue Zeile, hervorgehoben, erstes Feld fokussiert', async () => {
    const { wrapper, row, field } = await mountDialog({ model: 'claude-neu-1-20261201' })
    expect(row('claude-neu-1').classes()).toContain('highlighted')
    expect(row('claude-neu-1').get('.row-note').text()).toBe('Preis unbekannt')
    expect(document.activeElement).toBe(field('claude-neu-1', 0).element)
    wrapper.unmount()
  })

  it('über „Preise konfigurieren“: jedes Modell der Kosten ohne Preis als Zeile „Preis unbekannt“', async () => {
    const { wrapper, row } = await mountDialog({ data: folderData() })
    expect(wrapper.findAll('tbody tr')).toHaveLength(BUILT_IN_PRICES.length + 1)
    expect(row('claude-neu-1').get('.row-note').text()).toBe('Preis unbekannt')
    expect(wrapper.findAll('tr.highlighted')).toHaveLength(0)
    wrapper.unmount()
  })

  it('über „Preis eintragen“ mit den Kosten: die Zeile des Modells hervorgehoben und fokussiert, nicht doppelt', async () => {
    const { wrapper, row, field } = await mountDialog({ data: folderData(), model: 'claude-neu-1' })
    expect(wrapper.findAll('tr[data-model="claude-neu-1"]')).toHaveLength(1)
    expect(row('claude-neu-1').classes()).toContain('highlighted')
    expect(document.activeElement).toBe(field('claude-neu-1', 0).element)
    wrapper.unmount()
  })

  it('über „Preis eintragen“ bei einem bekannten Modell: dessen Zeile', async () => {
    const { wrapper, row, field } = await mountDialog({ model: 'claude-sonnet-5-5' })
    expect(wrapper.findAll('tr.highlighted')).toHaveLength(1)
    expect(row('claude-sonnet-5-5').classes()).toContain('highlighted')
    expect(document.activeElement).toBe(field('claude-sonnet-5-5', 0).element)
    wrapper.unmount()
  })

  it('ungültige Zahlen: Meldung, Felder ungültig, „Übernehmen“ gesperrt', async () => {
    const { wrapper, field, apply } = await mountDialog()
    await field('claude-opus-5-5', 0).setValue('-1')
    await field('claude-opus-5-5', 1).setValue('viel')
    expect(wrapper.get('[role="alert"]').text()).toBe(
      '2 Felder enthalten keine gültige Zahl. Erlaubt sind Zahlen ab 0, etwa 3 oder 0,30.'
    )
    expect(field('claude-opus-5-5', 0).attributes('aria-invalid')).toBe('true')
    expect(field('claude-opus-5-5', 0).attributes('aria-describedby')).toBe('cost-prices-message')
    expect(field('claude-opus-5-5', 2).attributes('aria-invalid')).toBeUndefined()
    expect(apply().attributes('disabled')).toBeDefined()
    await field('claude-opus-5-5', 0).setValue('4,5')
    await field('claude-opus-5-5', 1).setValue('20')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(apply().attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('halb ausgefüllte Zeile: Meldung, die leeren Felder ungültig', async () => {
    const { wrapper, field, apply } = await mountDialog({ model: 'claude-neu-1' })
    await field('claude-neu-1', 0).setValue('1')
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Für claude-neu-1 fehlen Werte. Trage alle fünf ein oder lass die Zeile leer.'
    )
    expect(field('claude-neu-1', 0).attributes('aria-invalid')).toBeUndefined()
    expect(field('claude-neu-1', 1).attributes('aria-invalid')).toBe('true')
    expect(apply().attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('„Übernehmen“ schreibt nur die geänderten Werte, mit Komma als Dezimalzeichen, und schließt', async () => {
    const { wrapper, field, api, closed } = await mountDialog()
    await field('claude-opus-5-5', 1).setValue('18,5')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.costs.setPrices).toHaveBeenCalledWith({
      set: [{ model: 'claude-opus-5-5', prices: { output: 18.5 } }],
      reset: []
    })
    expect(closed()).toHaveLength(1)
    wrapper.unmount()
  })

  it('„Eingebaute Werte“ nimmt die eigenen Werte eines Modells zurück', async () => {
    const { wrapper, row, field, api } = await mountDialog({ own: [ownOpus] })
    expect(row('claude-sonnet-5-5').get('button.reset').attributes('disabled')).toBeDefined()
    await row('claude-opus-5-5').get('button.reset').trigger('click')
    expect((field('claude-opus-5-5', 0).element as HTMLInputElement).value).toBe(String(opus.input))
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.costs.setPrices).toHaveBeenCalledWith({ set: [], reset: ['claude-opus-5-5'] })
    wrapper.unmount()
  })

  it('ohne Änderung schließt „Übernehmen“, ohne zu schreiben', async () => {
    const { wrapper, api, closed } = await mountDialog()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.costs.setPrices).not.toHaveBeenCalled()
    expect(closed()).toHaveLength(1)
    wrapper.unmount()
  })

  it('scheitert das Schreiben, bleibt er offen und nennt den Grund', async () => {
    const { wrapper, field, api, closed } = await mountDialog()
    api.answer(costs.setPrices, () => ({ kind: 'failed', reason: 'io' }))
    await field('claude-opus-5-5', 0).setValue('3')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('prices.json ließ sich nicht schreiben')
    expect(closed()).toHaveLength(0)
    wrapper.unmount()
  })

  it('auf Englisch, mit Punkt als Dezimalzeichen', async () => {
    const { wrapper, field } = await mountDialog({ language: 'en' })
    expect(wrapper.get('h1').text()).toBe('Configure prices')
    expect((field('claude-opus-5-5', 4).element as HTMLInputElement).value).toBe('0.2')
    await field('claude-opus-5-5', 0).setValue('x')
    expect(wrapper.get('[role="alert"]').text()).toBe(
      '1 field does not contain a valid number. Numbers from 0 are allowed, such as 3 or 0.30.'
    )
    wrapper.unmount()
  })

  it('auf Englisch: Modelle der Kosten ohne Preis als „price unknown“', async () => {
    const { wrapper, row } = await mountDialog({ data: folderData(), language: 'en' })
    expect(row('claude-neu-1').get('.row-note').text()).toBe('price unknown')
    wrapper.unmount()
  })
})
