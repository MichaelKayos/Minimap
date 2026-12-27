import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'

/** `close` und die Marke für den Fokus im Arbeitsbereich (app-rahmen/51). */
describe('Schublade schließen', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('ohne offene Schublade setzt Schließen keine Marke', () => {
    const drawer = useDrawerStore()
    drawer.close({ focusWorkspace: true })
    expect(drawer.focusWorkspace).toBe(false)
  })

  it('eine offene Schublade schließt und setzt die Marke nur auf Wunsch', () => {
    const drawer = useDrawerStore()
    drawer.narrow = true
    drawer.open = true
    drawer.close()
    expect(drawer.visible).toBe(false)
    expect(drawer.focusWorkspace).toBe(false)
    drawer.open = true
    drawer.close({ focusWorkspace: true })
    expect(drawer.visible).toBe(false)
    expect(drawer.focusWorkspace).toBe(true)
  })
})
