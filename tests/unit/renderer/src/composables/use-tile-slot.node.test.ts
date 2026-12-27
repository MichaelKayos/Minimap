import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, shallowRef } from 'vue'
import type { SessionId } from '@src/shared/brands'
import { useTileSlot } from '@src/renderer/src/composables/use-tile-slot'

const first = '6f0c4f0e-0d43-4a63-9a39-5d0d7b0c1a01' as SessionId
const second = '6f0c4f0e-0d43-4a63-9a39-5d0d7b0c1a02' as SessionId

function setup(start: SessionId | '') {
  const id = ref<SessionId | ''>(start)
  const slot = shallowRef<HTMLElement | null>(null)
  const tile = shallowRef<HTMLElement | null>(null)
  let report: (visible: boolean) => void = () => undefined
  const observer = { observe: vi.fn(), disconnect: vi.fn() }
  const services = {
    slot: vi.fn(),
    setVisible: vi.fn(),
    watcher: (callback: (visible: boolean) => void) => {
      report = callback
      return observer
    }
  }
  const scope = effectScope()
  scope.run(() => useTileSlot(() => id.value, slot, tile, services))
  return { id, slot, tile, services, observer, scope, report: (visible: boolean) => report(visible) }
}

describe('useTileSlot: Stelle und Sichtbarkeit einer Kachel (infrastructure/24)', () => {
  it('meldet die Stelle erst mit ID und bei einer neuen ID die alte als frei', async () => {
    const { id, slot, services } = setup('')
    const element = {} as HTMLElement
    slot.value = element
    await nextTick()
    expect(services.slot).not.toHaveBeenCalled()
    id.value = first
    await nextTick()
    expect(services.slot).toHaveBeenLastCalledWith(first, element)
    id.value = second
    await nextTick()
    expect(services.slot.mock.calls.slice(-2)).toEqual([
      [first, undefined],
      [second, element]
    ])
  })

  it('meldet, ob die Kachel im Bild ist, und beim Abbau weder Stelle noch Sichtbarkeit', async () => {
    const { tile, services, observer, scope, report } = setup(first)
    const element = {} as HTMLElement
    tile.value = element
    await nextTick()
    expect(observer.observe).toHaveBeenCalledWith(element)
    report(true)
    expect(services.setVisible).toHaveBeenLastCalledWith(first, true)
    scope.stop()
    expect(services.slot).toHaveBeenLastCalledWith(first, undefined)
    expect(observer.disconnect).toHaveBeenCalled()
    expect(services.setVisible).toHaveBeenLastCalledWith(first, false)
  })

  it('ohne ID meldet die Sichtbarkeit nichts', () => {
    const { services, report } = setup('')
    report(true)
    expect(services.setVisible).not.toHaveBeenCalled()
  })
})
