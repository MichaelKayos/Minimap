import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, onMounted, ref, type EffectScope } from 'vue'
import { useOverlay, type OverlayHandle } from '@src/renderer/src/composables/use-overlay'
import { useWindowKey, type WindowKeyOptions } from '@src/renderer/src/composables/use-window-key'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'

const scopes: EffectScope[] = []
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
})

function inScope<T>(run: () => T): T {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(run)!
}

function listen(options: WindowKeyOptions = {}): ReturnType<typeof vi.fn> {
  const handler = vi.fn()
  inScope(() => useWindowKey(handler, options))
  return handler
}

const press = (
  key = 'Escape',
  type: 'keydown' | 'keyup' = 'keydown',
  target: EventTarget = document.body
): KeyboardEvent => {
  const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

describe('useWindowKey (user-interface/03)', () => {
  it('gibt der Ansicht die Taste nur, solange kein Overlay darüber liegt', () => {
    const view = listen()
    press()
    expect(view).toHaveBeenCalledTimes(1)
    const overlay = useOverlaysStore().open('dialog')
    press()
    expect(view).toHaveBeenCalledTimes(1)
    useOverlaysStore().close(overlay)
    press()
    expect(view).toHaveBeenCalledTimes(2)
  })

  it('gibt einem Overlay die Taste nur, wenn es oben liegt', () => {
    const picker: OverlayHandle = inScope(() => useOverlay('picker'))
    const own = listen({ owner: picker })
    press()
    expect(own).toHaveBeenCalledTimes(1)
    const menu = useOverlaysStore().open('menu')
    press()
    expect(own).toHaveBeenCalledTimes(1)
    useOverlaysStore().close(menu)
    press()
    expect(own).toHaveBeenCalledTimes(2)
  })

  it('mit `always` auch unter einem Overlay, mit `type` für keyup', () => {
    useOverlaysStore().open('dialog')
    const down = listen({ always: true, capture: true })
    const up = listen({ always: true, type: 'keyup' })
    press('Alt')
    press('Alt', 'keyup')
    expect(down).toHaveBeenCalledTimes(1)
    expect(up).toHaveBeenCalledTimes(1)
  })

  it('zählt den Stand, als die Taste ankam: Ein Menü, das bei Esc schon schließt, nimmt sie der Ansicht', () => {
    const view = listen()
    const overlays = useOverlaysStore()
    const menu = overlays.open('menu')
    const element = document.body.appendChild(document.createElement('div'))
    element.addEventListener('keydown', () => overlays.close(menu))
    press('Escape', 'keydown', element)
    expect(overlays.covered).toBe(false)
    expect(view).not.toHaveBeenCalled()
    element.remove()
  })

  it('meldet sich mit dem Besitzer ab', () => {
    const handler = vi.fn()
    const scope = effectScope()
    scope.run(() => useWindowKey(handler))
    scope.stop()
    press()
    expect(handler).not.toHaveBeenCalled()
  })

  it('gilt in einer Komponente, solange sie eingehängt ist', () => {
    const handler = vi.fn()
    const wrapper = mount(defineComponent({ setup: () => (useWindowKey(handler), () => h('span')) }))
    press()
    expect(handler).toHaveBeenCalledTimes(1)
    wrapper.unmount()
    press()
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('gilt sofort, wenn die Komponente schon eingehängt ist, und endet mit dem eigenen Scope des Aufrufers', () => {
    const own = vi.fn()
    const detached = vi.fn()
    const scope = effectScope(true)
    const setup = () => {
      onMounted(() => {
        useWindowKey(own)
        scope.run(() => useWindowKey(detached))
      })
      return () => h('span')
    }
    const wrapper = mount(defineComponent({ setup }))
    press()
    expect(own).toHaveBeenCalledTimes(1)
    expect(detached).toHaveBeenCalledTimes(1)
    scope.stop()
    press()
    expect(own).toHaveBeenCalledTimes(2)
    expect(detached).toHaveBeenCalledTimes(1)
    wrapper.unmount()
    press()
    expect(own).toHaveBeenCalledTimes(2)
  })

  it('aus dem Setup hört das Kind vor dem Elternteil, in der Reihenfolge des Dokuments', () => {
    const order: string[] = []
    const Child = defineComponent({
      setup: () => (useWindowKey(() => order.push('Kind')), () => h('span'))
    })
    const Parent = defineComponent({ setup: () => (useWindowKey(() => order.push('Eltern')), () => h(Child)) })
    const wrapper = mount(Parent)
    press()
    expect(order).toEqual(['Kind', 'Eltern'])
    wrapper.unmount()
  })
})

describe('useOverlay (user-interface/03)', () => {
  it('meldet sich sofort an, mit `open` nur solange es offen ist', async () => {
    const overlays = useOverlaysStore()
    const open = ref(false)
    inScope(() => useOverlay('dialog'))
    const menu = inScope(() => useOverlay('menu', () => open.value))
    expect(overlays.stack.map(({ kind }) => kind)).toEqual(['dialog'])
    open.value = true
    await nextTick()
    expect(overlays.stack.map(({ kind }) => kind)).toEqual(['dialog', 'menu'])
    expect(menu.isTop()).toBe(true)
    open.value = false
    await nextTick()
    expect(menu.isTop()).toBe(false)
    expect(overlays.stack.map(({ kind }) => kind)).toEqual(['dialog'])
  })

  it('meldet sich mit dem Besitzer ab', () => {
    const scope = effectScope()
    scope.run(() => useOverlay('search'))
    expect(useOverlaysStore().covered).toBe(true)
    scope.stop()
    expect(useOverlaysStore().covered).toBe(false)
  })
})
