import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import { costs } from '@src/shared/contract/costs'
import { PRICES_AS_OF, PRICES_SOURCE } from '@src/shared/costs/prices'
import { useCostPricesStore } from '@src/renderer/src/stores/cost-prices'
import { useNoticesStore } from '@src/renderer/src/stores/notices'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const edit = { set: [{ model: 'claude-opus-5-5', prices: { input: 3 } }], reset: [] }

beforeEach(() => setActivePinia(createPinia()))

describe('Store „Preise konfigurieren“ (kosten/08)', () => {
  it('liest die eigenen Preise', async () => {
    const api = fakeApi()
    api.answer(costs.prices, () => ({ own: [], invalid: true, builtInAsOf: PRICES_AS_OF }))
    const store = useCostPricesStore()
    await store.load()
    expect(store.prices).toEqual({ own: [], invalid: true, builtInAsOf: PRICES_AS_OF })
  })

  it('schreibt die Änderung und meldet ruhig, dass sie gilt', async () => {
    const api = fakeApi()
    const store = useCostPricesStore()
    expect(await store.apply(edit)).toEqual({ ok: true })
    expect(api.costs.setPrices).toHaveBeenCalledWith(edit)
    expect(useNoticesStore().notice?.text).toMatch(/Eigene Preise übernommen/)
  })

  it('gibt den Grund weiter, ohne Hinweis; eine verlorene Anfrage heißt `unreachable`', async () => {
    const api = fakeApi()
    api.answer(costs.setPrices, () => ({ kind: 'failed', reason: 'newer' }))
    const store = useCostPricesStore()
    expect(await store.apply(edit)).toEqual({ ok: false, failure: 'newer' })
    expect(useNoticesStore().notice).toBeUndefined()
    api.costs.setPrices.mockRejectedValue(new Error('weg'))
    expect(await store.apply(edit)).toEqual({ ok: false, failure: 'unreachable' })
  })

  it('öffnet die Quelle der eingebauten Tabelle im Browser', () => {
    const api = fakeApi()
    useCostPricesStore().openSource()
    expect(api.app.openExternal).toHaveBeenCalledWith({ url: PRICES_SOURCE })
  })
})
