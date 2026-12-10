import { afterEach, describe, expect, it, vi } from 'vitest'
import { placeWithoutAnchor } from '@src/renderer/src/terminal/anchor-placement'

const rect = (r: { top: number; bottom: number; left: number; right: number }) => () =>
  ({ ...r, width: r.right - r.left, height: r.bottom - r.top, x: r.left, y: r.top, toJSON: () => ({}) }) as DOMRect

function setup(support: boolean, anchor: Parameters<typeof rect>[0], box: { width: number; height: number }) {
  vi.stubGlobal('CSS', { supports: () => support })
  vi.stubGlobal('innerHeight', 600)
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1000 })
  const anchorEl = document.createElement('button')
  anchorEl.getBoundingClientRect = rect(anchor)
  const boxEl = document.createElement('div')
  boxEl.getBoundingClientRect = rect({ top: 0, left: 0, bottom: box.height, right: box.width })
  return { anchorEl, boxEl }
}

afterEach(() => vi.unstubAllGlobals())

describe('placeWithoutAnchor', () => {
  it('setzt mit Unterstützung nichts', () => {
    const { anchorEl, boxEl } = setup(
      true,
      { top: 100, bottom: 124, left: 50, right: 150 },
      { width: 220, height: 200 }
    )
    placeWithoutAnchor(boxEl, anchorEl, { align: 'start' })
    expect([boxEl.style.top, boxEl.style.left]).toEqual(['', ''])
    expect(boxEl.classList.contains('anchor-fallback')).toBe(false)
  })

  it('steht linksbündig mit Versatz unter dem Knopf', () => {
    const { anchorEl, boxEl } = setup(
      false,
      { top: 100, bottom: 124, left: 50, right: 150 },
      { width: 220, height: 200 }
    )
    placeWithoutAnchor(boxEl, anchorEl, { align: 'start', inset: 6 })
    expect([boxEl.style.top, boxEl.style.left]).toEqual(['128px', '44px'])
    expect(boxEl.classList.contains('anchor-fallback')).toBe(true)
  })

  it('klappt nach oben, wenn unten kein Platz ist', () => {
    const { anchorEl, boxEl } = setup(
      false,
      { top: 500, bottom: 524, left: 50, right: 150 },
      { width: 220, height: 200 }
    )
    placeWithoutAnchor(boxEl, anchorEl, { align: 'start' })
    expect(boxEl.style.top).toBe('296px')
  })

  it('rückt nach links, wenn rechts kein Platz ist, und nie über den linken Rand', () => {
    const near = setup(false, { top: 100, bottom: 124, left: 900, right: 990 }, { width: 220, height: 200 })
    placeWithoutAnchor(near.boxEl, near.anchorEl, { align: 'start', inset: 6 })
    expect(near.boxEl.style.left).toBe('780px')
    const far = setup(false, { top: 100, bottom: 124, left: 2, right: 40 }, { width: 220, height: 200 })
    placeWithoutAnchor(far.boxEl, far.anchorEl, { align: 'start', inset: 6 })
    expect(far.boxEl.style.left).toBe('0px')
  })
})
