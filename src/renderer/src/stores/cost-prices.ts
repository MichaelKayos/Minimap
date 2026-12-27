/**
 * Die Preise des Dialogs „Preise konfigurieren“ (kosten/08): die eigenen Einträge aus
 * `prices.json` lesen (`load`), die Änderung schreiben (`apply`) und die Quelle der
 * eingebauten Tabelle öffnen. Nach dem Schreiben rechnen offene Kostenseiten neu: Der
 * Hauptprozess schickt ihnen einen neuen Stand (`costs.changed`).
 */
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { PRICE_WRITE_REASONS } from '../../../shared/contract/costs'
import type { CostData } from '../../../shared/costs/cost-data'
import type { PriceEdit } from '../../../shared/costs/price-edit'
import { PRICES_SOURCE } from '../../../shared/costs/prices'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { useNoticesStore } from './notices'

/** `unreachable`: Die Anfrage kam nicht an oder scheiterte unterwegs. */
export type PriceApplyFailure = (typeof PRICE_WRITE_REASONS)[number] | 'unreachable'

export const useCostPricesStore = defineStore('cost-prices', () => {
  /** Noch nicht gelesen oder nicht lesbar: `undefined`. */
  const prices = shallowRef<CostData['prices'] | undefined>()

  async function load(): Promise<void> {
    try {
      prices.value = await api.costs.prices()
    } catch (error) {
      reportError('Preise lesen', error)
    }
  }

  /** Schreibt die Änderung; gespeichert kommt ein ruhiger Hinweis. Sonst der Grund, für die Meldung im Dialog. */
  async function apply(edit: PriceEdit): Promise<{ ok: true } | { ok: false; failure: PriceApplyFailure }> {
    try {
      const written = await api.costs.setPrices(edit)
      if (written.kind === 'failed') return { ok: false, failure: written.reason }
      useNoticesStore().showNotice(m().costPrices.saved)
      return { ok: true }
    } catch (error) {
      reportError('Preise schreiben', error)
      return { ok: false, failure: 'unreachable' }
    }
  }

  function openSource(): void {
    api.app.openExternal({ url: PRICES_SOURCE })
  }

  return { prices, load, apply, openSource }
})
