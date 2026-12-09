import { describe, expect, it } from 'vitest'
import { SHAPES } from '../../../../../src/shared/canvas/model'
import { shapeGeometry } from '../../../../../src/renderer/src/canvas/shape-geometry'

describe('shapeGeometry', () => {
  it('zeichnet das Rechteck mit Rundung 8, die Pille mit halber Höhe', () => {
    expect(shapeGeometry('rectangle', 100, 50)).toEqual({ kind: 'rect', rx: 8 })
    expect(shapeGeometry('pill', 100, 50)).toEqual({ kind: 'rect', rx: 25 })
  })
  it('zeichnet den Kreis als Ellipse', () => {
    expect(shapeGeometry('circle', 100, 50)).toEqual({ kind: 'ellipse' })
  })
  it('legt die Raute auf die Mitten der Seiten, 1 vom Rand', () => {
    expect(shapeGeometry('diamond', 100, 50)).toEqual({ kind: 'path', d: 'M 50 1 L 99 25 L 50 49 L 1 25 Z' })
  })
  it('begrenzt den Versatz des Parallelogramms auf 40', () => {
    expect(shapeGeometry('parallelogram', 100, 50)).toMatchObject({ d: 'M 20 1 L 99 1 L 80 49 L 1 49 Z' })
    expect(shapeGeometry('parallelogram', 400, 50)).toMatchObject({ d: 'M 40 1 L 399 1 L 360 49 L 1 49 Z' })
  })
  it('begrenzt die Streifen des vordefinierten Prozesses auf 14', () => {
    expect(shapeGeometry('predefined-process', 100, 50)).toMatchObject({
      d: expect.stringContaining('M 10 1 V 49 M 90 1 V 49')
    })
    expect(shapeGeometry('predefined-process', 400, 50)).toMatchObject({
      d: expect.stringContaining('M 14 1 V 49 M 386 1 V 49')
    })
  })
  it('hält die Welle des Dokuments und die Kappen der Datenbank in Grenzen', () => {
    expect(shapeGeometry('document', 100, 50)).toMatchObject({ d: 'M 1 1 H 99 V 42.5 Q 75 50 50 42.5 T 1 42.5 Z' })
    expect(shapeGeometry('database', 100, 50)).toMatchObject({ d: expect.stringContaining('A 49 6 0 0 1 99 6') })
    expect(shapeGeometry('database', 100, 500)).toMatchObject({ d: expect.stringContaining('A 49 14 0 0 1 99 14') })
  })
  it('rechnet mit mindestens 4, auch bei Größe 0', () => {
    expect(shapeGeometry('diamond', 0, 0)).toEqual({ kind: 'path', d: 'M 2 1 L 3 2 L 2 3 L 1 2 Z' })
  })
  it('hat für jede Form eine Geometrie', () => {
    for (const shape of SHAPES) expect(shapeGeometry(shape, 120, 60).kind).toBeDefined()
  })
})
