import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useEnvironmentScope } from '@src/renderer/src/composables/use-environment-scope'

beforeEach(() => vi.stubGlobal('window', new EventTarget()))
afterEach(() => vi.unstubAllGlobals())

function setup() {
  const path = ref('/a')
  const services = { withoutEpic: vi.fn(), closeSwitcher: vi.fn(), dragEnded: vi.fn() }
  const scope = effectScope()
  scope.run(() => useEnvironmentScope(() => path.value, services))
  return { path, services, scope }
}

describe('useEnvironmentScope: was mit der Umgebung endet (infrastructure/24)', () => {
  it('schließt das Epic beim Wechsel der Umgebung', async () => {
    const { path, services } = setup()
    path.value = '/b'
    await nextTick()
    expect(services.withoutEpic).toHaveBeenCalledTimes(1)
    expect(services.closeSwitcher).not.toHaveBeenCalled()
  })

  it('schließt beim Verlassen Epic und Umschalter und hört nicht mehr aufs Fenster', () => {
    const { services, scope } = setup()
    scope.stop()
    expect(services.withoutEpic).toHaveBeenCalledTimes(1)
    expect(services.closeSwitcher).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new Event('drop'))
    expect(services.dragEnded).not.toHaveBeenCalled()
  })

  it('beendet das Ziehen bei dragend und drop am Fenster', () => {
    const { services, scope } = setup()
    window.dispatchEvent(new Event('dragend'))
    window.dispatchEvent(new Event('drop'))
    expect(services.dragEnded).toHaveBeenCalledTimes(2)
    scope.stop()
  })
})
