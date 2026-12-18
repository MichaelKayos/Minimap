import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, onMounted, ref } from 'vue'
import { ownInterval, useDomEvent, useInterval } from '@src/renderer/src/composables/use-dom-event'
import { useNow } from '@src/renderer/src/composables/use-now'

describe('useDomEvent (architecture/100)', () => {
  it('meldet am Fenster an und mit dem Scope ab', () => {
    const listener = vi.fn()
    const owner = effectScope()
    owner.run(() => useDomEvent('window', 'resize', listener))
    window.dispatchEvent(new Event('resize'))
    expect(listener).toHaveBeenCalledOnce()
    owner.stop()
    window.dispatchEvent(new Event('resize'))
    expect(listener).toHaveBeenCalledOnce()
  })

  it('meldet in einer Komponente erst beim Einhängen an und beim Abbau ab, am Dokument im Erfassen', async () => {
    const listener = vi.fn()
    const add = vi.spyOn(document, 'addEventListener')
    const Probe = defineComponent({
      setup() {
        useDomEvent('document', 'pointerdown', listener, { capture: true })
        expect(add).not.toHaveBeenCalledWith('pointerdown', listener, { capture: true })
        return () => h('span')
      }
    })
    const wrapper = mount(Probe, { attachTo: document.body })
    await nextTick()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(listener).toHaveBeenCalledOnce()
    wrapper.unmount()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(listener).toHaveBeenCalledOnce()
  })

  it('meldet sofort an, wenn die Komponente schon eingehängt ist (Aufruf aus onMounted, wie über useFollowers)', async () => {
    const listener = vi.fn()
    const Probe = defineComponent({
      setup() {
        onMounted(() => useDomEvent('window', 'resize', listener))
        return () => h('span')
      }
    })
    const wrapper = mount(Probe, { attachTo: document.body })
    await nextTick()
    window.dispatchEvent(new Event('resize'))
    expect(listener).toHaveBeenCalledOnce()
    wrapper.unmount()
    window.dispatchEvent(new Event('resize'))
    expect(listener).toHaveBeenCalledOnce()
  })
})

describe('useInterval (architecture/100)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('tickt, solange es gilt, und endet mit dem Scope', async () => {
    const tick = vi.fn()
    const on = ref(true)
    const owner = effectScope()
    owner.run(() => useInterval(tick, 100, () => on.value))
    vi.advanceTimersByTime(250)
    expect(tick).toHaveBeenCalledTimes(2)
    on.value = false
    await nextTick()
    vi.advanceTimersByTime(500)
    expect(tick).toHaveBeenCalledTimes(2)
    on.value = true
    await nextTick()
    vi.advanceTimersByTime(100)
    expect(tick).toHaveBeenCalledTimes(3)
    owner.stop()
    vi.advanceTimersByTime(500)
    expect(tick).toHaveBeenCalledTimes(3)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('ownInterval: tickt ohne Besitzer, bis sein Aufrufer es beendet (poll der API v1)', () => {
    const tick = vi.fn()
    const stop = ownInterval(tick, 100)
    vi.advanceTimersByTime(250)
    expect(tick).toHaveBeenCalledTimes(2)
    stop()
    vi.advanceTimersByTime(500)
    expect(tick).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('useNow: eine Uhr für alle; der letzte Nutzer hält sie an', () => {
    const first = effectScope()
    const second = effectScope()
    const now = first.run(() => useNow())!
    second.run(() => useNow())
    expect(vi.getTimerCount()).toBe(1)
    const before = now.value
    vi.advanceTimersByTime(30_000)
    expect(now.value).toBeGreaterThan(before)
    first.stop()
    expect(vi.getTimerCount()).toBe(1)
    second.stop()
    expect(vi.getTimerCount()).toBe(0)
  })
})
