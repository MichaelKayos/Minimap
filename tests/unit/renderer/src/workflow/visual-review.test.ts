import { expect, it } from 'vitest'
import { compareFrames, visualAnchor, visualTarget } from '@src/renderer/src/workflow/visual-review'

const frame = {
  width: 2,
  height: 1,
  x: 0,
  y: 0,
  stamp: 'one',
  pixels: new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255])
}
const grant = { session: 's', tabId: 't', scope: 'observe' as const, state: 'active' as const, expiresAt: 500 }

it('markiert nur abweichende Pixel und lässt beide Fassungen unverändert', () => {
  expect(compareFrames(frame, frame)).toMatchObject({ changed: 0 })
  const result = compareFrames(frame, {
    ...frame,
    stamp: 'two',
    pixels: new Uint8ClampedArray([255, 0, 0, 255, 255, 255, 255, 255])
  })
  if ('reason' in result) throw Error(result.reason)
  expect(result.changed).toBe(1)
  expect(result.mask.slice(4)).toEqual(frame.pixels.slice(4))
  expect(result.mask.slice(0, 4)).not.toEqual(frame.pixels.slice(0, 4))
  expect(frame.pixels[0]).toBe(0)
})
it('vergleicht nur dieselbe Fenstergröße und Scrollposition', () => {
  expect(compareFrames(frame, { ...frame, width: 3 })).toEqual({ reason: 'size' })
  expect(compareFrames(frame, { ...frame, y: 20 })).toEqual({ reason: 'position' })
})
it('verweigert abgelaufene und fremde Prüftabs', () => {
  expect(visualTarget(grant, ['s'], 499, 't')).toBe(true)
  expect(visualTarget(grant, ['s'], 500, 't')).toBe(false)
  expect(visualTarget(grant, ['s'], 100, 'other')).toBe(false)
  expect(visualTarget(null, ['s'], 100, 't')).toBe(false)
})
it('bindet Element und Bereich an beide Darstellungen, die Ansicht und die Koordinaten', () => {
  const scope = { path: 'design.html', hash: 'approved', head: 'revision', index: 0, view: 'Dialog' }
  const box = { x: 1, y: 2, width: 3, height: 4 }
  const other = { ...frame, stamp: 'two' }
  expect(visualAnchor(scope, frame, other, box).kind).toBe('region')
  const anchor = visualAnchor(scope, frame, other, box, 'Button')
  expect(anchor.kind).toBe('element')
  for (const part of ['design.html', 'approved', 'revision', 'one', 'two', 'Dialog', 'Button', '1,2,3,4'])
    expect(anchor.key).toContain(part)
})
