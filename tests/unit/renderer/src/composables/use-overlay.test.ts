import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { effectScope, ref } from 'vue'
import { useOverlay } from '@src/renderer/src/composables/use-overlay'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'

let overlays: ReturnType<typeof useOverlaysStore>
beforeEach(() => {
  setActivePinia(createPinia())
  overlays = useOverlaysStore()
})

describe('useOverlay (user-interface/03)', () => {
  it('ohne Bedingung liegt es sofort im Stapel und geht mit dem Besitzer', () => {
    const scope = effectScope()
    const handle = scope.run(() => useOverlay('dialog'))!
    expect(overlays.stack.map((one) => one.kind)).toEqual(['dialog'])
    expect(handle.isTop()).toBe(true)
    scope.stop()
    expect(overlays.stack).toEqual([])
  })

  it('mit Bedingung steht es im Stapel, solange sie gilt, und zwar sofort', () => {
    const open = ref(false)
    const scope = effectScope()
    const handle = scope.run(() => useOverlay('menu', () => open.value))!
    expect(overlays.stack).toEqual([])
    expect(handle.isTop()).toBe(false)
    open.value = true
    expect(overlays.has('menu')).toBe(true)
    open.value = true
    expect(overlays.stack).toHaveLength(1)
    open.value = false
    expect(overlays.stack).toEqual([])
    scope.stop()
  })

  it('beim Aufbau schon offen: angemeldet, noch bevor etwas eingehängt ist', () => {
    const scope = effectScope()
    scope.run(() => useOverlay('picker', () => true))
    expect(overlays.has('picker')).toBe(true)
    scope.stop()
    expect(overlays.has('picker')).toBe(false)
  })

  it('isTop fragt nur das oberste, mit Taste so, wie es beim Eintreffen der Taste war', () => {
    const outer = effectScope()
    const inner = effectScope()
    const below = outer.run(() => useOverlay('dialog'))!
    const above = inner.run(() => useOverlay('menu'))!
    expect([below.isTop(), above.isTop()]).toEqual([false, true])
    const key = new KeyboardEvent('keydown', { key: 'Escape' })
    expect(above.isTop(key)).toBe(true)
    // Das Menü schließt im eigenen Zuhörer; für dieselbe Taste liegt der Dialog noch unter ihm.
    inner.stop()
    expect(above.isTop(key)).toBe(false)
    expect(below.isTop(key)).toBe(false)
    expect(below.isTop()).toBe(true)
    outer.stop()
  })
})
