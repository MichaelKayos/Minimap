// Die Gastfläche meldet ihr Rechteck auch, wenn ein Vorfahr rollt (Fund G9: Die Seite „Entscheidungen“ rollt bei wenig
// Höhe, die native Ansicht des Gastes muss mitwandern). Einmal je Frame, nur bei geändertem Rechteck, nur für Vorfahren;
// Resize, ResizeObserver und Wechsel von devicePixelRatio bleiben, wie sie waren.
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, useTemplateRef } from 'vue'
import { useGuestBounds } from '@src/renderer/src/composables/use-guest-bounds'

let box = { x: 10, y: 200, width: 300, height: 240 }
let queued: (() => void)[] = []
const frame = (): void => {
  const run = queued
  queued = []
  run.forEach((callback) => callback())
}

beforeEach(() => {
  box = { x: 10, y: 200, width: 300, height: 240 }
  queued = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => queued.push(callback))
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    queued[id - 1] = () => {}
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ ...box }) as DOMRect)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

/** Eine rollende Seite mit der Gastfläche darin und einem Nachbarn, der selbst rollt. */
function mountSurface() {
  const send = vi.fn()
  let generation = 0
  const Probe = defineComponent({
    setup() {
      const surface = useTemplateRef<HTMLElement>('surface')
      useGuestBounds(
        surface,
        () => 't1',
        () => true,
        () => ++generation,
        () => undefined,
        send
      )
      return () =>
        h('div', { class: 'page' }, [h('div', { class: 'scroller' }, [h('div', { ref: 'surface' })]), h('ul')])
    }
  })
  const wrapper = mount(Probe, { attachTo: document.body })
  return { wrapper, send, rects: () => send.mock.calls.map(([report]) => report.rect) }
}

const scroll = (element: Element): boolean => element.dispatchEvent(new Event('scroll'))

describe('useGuestBounds beim Rollen', () => {
  it('meldet das neue Rechteck, wenn ein Vorfahr rollt, einmal je Frame', async () => {
    const { wrapper, rects } = mountSurface()
    await nextTick()
    expect(rects()).toEqual([{ x: 10, y: 200, width: 300, height: 240 }])
    box = { ...box, y: 120 }
    scroll(wrapper.get('.scroller').element)
    scroll(wrapper.get('.page').element)
    expect(rects()).toHaveLength(1)
    frame()
    expect(rects()).toEqual([
      { x: 10, y: 200, width: 300, height: 240 },
      { x: 10, y: 120, width: 300, height: 240 }
    ])
  })

  it('meldet beim Rollen des Dokuments', async () => {
    const { rects } = mountSurface()
    await nextTick()
    box = { ...box, y: 50 }
    document.dispatchEvent(new Event('scroll'))
    frame()
    expect(rects().at(-1)).toEqual({ x: 10, y: 50, width: 300, height: 240 })
  })

  it('meldet nichts, wenn ein Nachbar rollt oder das Rechteck gleich bleibt', async () => {
    const { wrapper, rects } = mountSurface()
    await nextTick()
    box = { ...box, y: 90 }
    scroll(wrapper.get('ul').element)
    frame()
    expect(rects()).toHaveLength(1)
    box = { x: 10, y: 200, width: 300, height: 240 }
    scroll(wrapper.get('.scroller').element)
    frame()
    expect(rects()).toHaveLength(1)
  })

  it('hört nach dem Abbau nicht mehr zu und meldet keinen offenen Frame nach', async () => {
    const { wrapper, send } = mountSurface()
    await nextTick()
    const page = wrapper.get('.page').element
    box = { ...box, y: 70 }
    scroll(wrapper.get('.scroller').element)
    wrapper.unmount()
    const calls = send.mock.calls.length
    frame()
    document.body.append(page)
    scroll(page)
    frame()
    expect(send.mock.calls.length).toBe(calls)
  })
})

/** Die Fläche in einem Vorfahren, der rollt (`overflow: auto`) und dessen Innenfläche `inner` ist. */
function mountClipped(inner: { x: number; y: number; width: number; height: number }) {
  const send = vi.fn()
  let generation = 0
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return (this.classList.contains('scroller') ? { ...inner } : { ...box }) as DOMRect
  })
  const Probe = defineComponent({
    setup() {
      const surface = useTemplateRef<HTMLElement>('surface')
      useGuestBounds(
        surface,
        () => 't1',
        () => true,
        () => ++generation,
        () => undefined,
        send
      )
      return () => h('div', { class: 'scroller', style: 'overflow: auto' }, [h('div', { ref: 'surface' })])
    }
  })
  const scroller = document.createElement('div')
  document.body.append(scroller)
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => inner.width })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => inner.height })
  const wrapper = mount(Probe, { attachTo: scroller })
  return { wrapper, send, reports: () => send.mock.calls.map(([report]) => report) }
}

describe('useGuestBounds schneidet auf den sichtbaren Teil zu', () => {
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
    Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight')
  })

  it('meldet ohne Ausschnitt, solange die Fläche ganz im rollenden Vorfahren liegt', async () => {
    const { reports } = mountClipped({ x: 0, y: 100, width: 800, height: 500 })
    await nextTick()
    expect(reports().at(-1)).toEqual({ tabId: 't1', generation: 1, rect: { x: 10, y: 200, width: 300, height: 240 } })
  })

  it('meldet den sichtbaren Teil als Ausschnitt, wenn die Fläche unter den oberen Rand rollt; das Rechteck bleibt ganz', async () => {
    const { wrapper, reports } = mountClipped({ x: 0, y: 100, width: 800, height: 500 })
    await nextTick()
    box = { ...box, y: 40 }
    wrapper.element.dispatchEvent(new Event('scroll'))
    frame()
    expect(reports().at(-1)).toMatchObject({
      rect: { x: 10, y: 40, width: 300, height: 240 },
      clip: { x: 10, y: 100, width: 300, height: 180 }
    })
  })

  it('schneidet auch am unteren Rand des Fensters ab', async () => {
    box = { ...box, y: window.innerHeight - 100 }
    const { reports } = mountClipped({ x: 0, y: 0, width: 2000, height: 2000 })
    await nextTick()
    expect(reports().at(-1)?.clip).toEqual({ x: 10, y: window.innerHeight - 100, width: 300, height: 100 })
  })

  it('verbirgt den Gast, wenn nichts von der Fläche sichtbar ist, und zeigt ihn beim Zurückrollen wieder', async () => {
    const { wrapper, reports } = mountClipped({ x: 0, y: 100, width: 800, height: 500 })
    await nextTick()
    box = { ...box, y: -300 }
    wrapper.element.dispatchEvent(new Event('scroll'))
    frame()
    expect(reports().at(-1)).toEqual({ tabId: 't1', generation: 2, shown: false })
    box = { ...box, y: 200 }
    wrapper.element.dispatchEvent(new Event('scroll'))
    frame()
    expect(reports().at(-1)).toEqual({ tabId: 't1', generation: 3, rect: { x: 10, y: 200, width: 300, height: 240 } })
  })
})
