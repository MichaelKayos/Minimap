import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useOverlaysStore } from '../../../../../src/renderer/src/stores/overlays'

beforeEach(() => setActivePinia(createPinia()))

describe('Stapel der Overlays (technik/137)', () => {
  it('legt das zuletzt geöffnete oben auf und nimmt jedes einzeln heraus', () => {
    const overlays = useOverlaysStore()
    expect(overlays.covered).toBe(false)
    const dialog = overlays.open('dialog')
    const menu = overlays.open('menu')
    expect(overlays.top).toEqual(menu)
    expect(overlays.covered).toBe(true)
    expect(overlays.has('menu')).toBe(true)
    expect(overlays.has('search', 'picker')).toBe(false)
    overlays.close(dialog)
    expect(overlays.stack).toEqual([menu])
    overlays.close(menu)
    expect(overlays.top).toBeUndefined()
  })

  it('merkt sich je Taste den Stand, als sie ankam', () => {
    const overlays = useOverlaysStore()
    const menu = overlays.open('menu')
    const key = new KeyboardEvent('keydown', { key: 'Escape' })
    expect(overlays.topAt(key)).toEqual(menu)
    // Das Menü schließt im eigenen Zuhörer: Für dieselbe Taste liegt es noch oben.
    overlays.close(menu)
    expect(overlays.topAt(key)).toEqual(menu)
    expect(overlays.topAt(new KeyboardEvent('keydown', { key: 'Escape' }))).toBeUndefined()
  })
})
