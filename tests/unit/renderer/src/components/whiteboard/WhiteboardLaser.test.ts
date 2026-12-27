import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import WhiteboardLaser from '@src/renderer/src/components/whiteboard/WhiteboardLaser.vue'
import { mountWithApp } from '@tests/unit/mount'

let time = 0
let queued: (() => void)[] = []
let reduced = false

/** Lässt `ms` vergehen und danach einen Frame laufen. */
async function after(ms: number): Promise<void> {
  time += ms
  const now = queued
  queued = []
  for (const callback of now) callback()
  await nextTick()
}

beforeEach(() => {
  time = 0
  queued = []
  reduced = false
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => queued.push(callback))
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.spyOn(performance, 'now').mockImplementation(() => time)
  vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 40 } as DOMRect)
})
enableAutoUnmount(afterEach)
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

function mountLaser() {
  const { wrapper } = mountWithApp(WhiteboardLaser, { attach: true })
  const app = document.body.appendChild(document.createElement('main'))
  const send = async (type: string, init: PointerEventInit, target: Element = app): Promise<void> => {
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, ...init }))
    await nextTick()
  }
  const point = () => {
    const circle = wrapper.find('circle')
    return circle.exists() ? [circle.attributes('cx'), circle.attributes('cy')] : undefined
  }
  return { wrapper, app, send, point, lines: () => wrapper.findAll('line').length }
}

describe('Laserpointer (app-whiteboards/04)', () => {
  it('der Punkt folgt der Maus über der App; die Spur ist nach gut einer halben Sekunde fort', async () => {
    const { send, point, lines } = mountLaser()
    expect(point()).toBeUndefined()
    await send('pointermove', { clientX: 10, clientY: 50 })
    await after(100)
    await send('pointermove', { clientX: 30, clientY: 60 })
    expect(point()).toEqual(['30', '20'])
    expect(lines()).toBe(1)
    await after(700)
    expect(lines()).toBe(0)
    expect(point()).toEqual(['30', '20'])
    expect(queued).toEqual([])
  })

  it('bei reduzierter Bewegung gibt es keine Spur', async () => {
    reduced = true
    const { send, point, lines } = mountLaser()
    await send('pointermove', { clientX: 10, clientY: 50 })
    await send('pointermove', { clientX: 30, clientY: 60 })
    expect(point()).toEqual(['30', '20'])
    expect(lines()).toBe(0)
  })

  it('über Titelzeile und Leiste, außerhalb des Fensters und in einer eingebetteten Seite steht kein Punkt', async () => {
    const { wrapper, send, point } = mountLaser()
    const appear = async () => {
      await send('pointermove', { clientX: 10, clientY: 50 })
      expect(point()).toBeDefined()
    }
    await appear()
    await send('pointermove', { clientX: 10, clientY: 20 })
    expect(point()).toBeUndefined()
    await appear()
    const tools = wrapper.element.parentElement!.appendChild(document.createElement('button'))
    await send('pointermove', { clientX: 10, clientY: 50 }, tools)
    expect(point()).toBeUndefined()
    await appear()
    await send('pointerout', { relatedTarget: null })
    expect(point()).toBeUndefined()
    await appear()
    await send('pointerout', { relatedTarget: document.createElement('iframe') })
    expect(point()).toBeUndefined()
    await appear()
    await send('pointerout', { relatedTarget: document.body })
    expect(point()).toBeDefined()
  })
})
