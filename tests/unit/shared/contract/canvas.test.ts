// Vertrag der Canvas; aus tests/unit/shared/contract/preview.test.ts hierher gezogen, damit die Fälle mit der
// Kern-Erweiterung Canvas gehen (Probe „Entfernen“, erweiterungen/22).
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { canvas } from '@src/shared/contract/canvas'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Canvas', () => {
  it('trägt bei Bildern die Adresse, keine Bytes', () => {
    const old = { kind: 'image', mimeType: 'image/png', data: new Uint8Array() }
    const current = { kind: 'image', url: 'minimap-image://bild/' }
    const slot = 'p1'
    const path = 'bild.png'
    for (const [image, expected] of [
      [old, false],
      [current, true]
    ] as const)
      expect(accepts(canvas.files.value, { slot, files: { [path]: { path, preview: image } } })).toBe(expected)
  })

  it('dieselbe Prüfung für Anzeige, Dateiknoten und Ereignis', () => {
    expect(accepts(canvas.show.input, { slot: 'p2', path: 'a.canvas' })).toBe(true)
    expect(accepts(canvas.show.input, { slot: 'secondary', path: 'a.canvas' })).toBe(false)
    expect(accepts(canvas.watchFiles.input, { slot: 'p2', canvasPath: 'a.canvas', files: [] })).toBe(true)
    expect(accepts(canvas.watchFiles.input, { slot: '../p2', canvasPath: 'a.canvas', files: [] })).toBe(false)
  })
})
