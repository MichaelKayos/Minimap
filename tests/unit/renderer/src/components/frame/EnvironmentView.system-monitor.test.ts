import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import { viewFor } from './EnvironmentView.testutil'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})
const view = viewFor((wrapper) => (mounted = wrapper))

describe('EnvironmentView: Systemmonitor (systemmonitor/01)', () => {
  it('„Diagnose → Systemmonitor“ öffnet die Seite mit Fokus auf der Überschrift und beginnt das Abo', async () => {
    const { wrapper, api } = await view()
    api.emit('app.commandRequested', 'system-monitor')
    await flushPromises()
    expect(useViewStore().page).toBe('monitor')
    expect(document.activeElement).toBe(wrapper.get('.system-monitor h1').element)
    expect(api.monitor.watch).toHaveBeenCalledTimes(1)
  })

  it('„Raster“ schließt die Seite und beendet das Abo', async () => {
    const { wrapper, api } = await view()
    api.emit('app.commandRequested', 'system-monitor')
    await flushPromises()
    await wrapper.get('.system-monitor .back-link').trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBeUndefined()
    expect(api.monitor.unwatch).toHaveBeenCalledTimes(1)
  })

  it('noch einmal, während die Seite steht: kein neuer Schritt für Zurück', async () => {
    const { api } = await view()
    api.emit('app.commandRequested', 'system-monitor')
    await flushPromises()
    api.emit('app.commandRequested', 'system-monitor')
    await flushPromises()
    await useViewHistoryStore().back()
    await flushPromises()
    expect(useViewStore().page).toBeUndefined()
  })
})
