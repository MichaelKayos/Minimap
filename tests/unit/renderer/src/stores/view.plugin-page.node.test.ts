/**
 * Seiten einer Kern-Erweiterung beim Namen (erweiterungen/36, Schritt 1): Der Kern nennt die Seite `studio` nicht als
 * Literal-Typ; `navigatePluginPage` öffnet sie nur, solange das Studio läuft, sonst `false` ohne Änderung. Die Knöpfe
 * „Interview“ außerhalb des Studios gibt es nicht mehr (erweiterungen/31).
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { pluginPageRuns } from '@src/renderer/src/frame/pages'
import { useViewStore } from '@src/renderer/src/stores/view'

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

describe('navigatePluginPage (erweiterungen/36)', () => {
  it('öffnet die Seite des laufenden Studios und behält die Anordnung', async () => {
    const view = useViewStore()
    expect(await view.navigatePluginPage('studio')).toBe(true)
    expect(view.page).toBe('studio')
  })

  it('abgeschaltet, unbekannt oder eine Seite des Kerns: `false`, die Ansicht bleibt', async () => {
    const view = useViewStore()
    usePluginStates().setEnabled('design-studio', false)
    expect(await view.navigatePluginPage('studio')).toBe(false)
    expect(await view.navigatePluginPage('gibt-es-nicht')).toBe(false)
    expect(await view.navigatePluginPage('settings')).toBe(false)
    expect(view.page).toBeUndefined()
  })

  it('pluginPageRuns fragt die Eigentümerin der Seite', () => {
    expect(pluginPageRuns('studio', new Set(['design-studio']))).toBe(true)
    expect(pluginPageRuns('studio', new Set(['inbox']))).toBe(false)
    expect(pluginPageRuns('inbox', new Set(['inbox']))).toBe(true)
    expect(pluginPageRuns('archive', new Set(['design-studio']))).toBe(false)
  })
})
