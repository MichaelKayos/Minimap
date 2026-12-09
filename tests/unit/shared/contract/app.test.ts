import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { app } from '../../../../src/shared/contract/app'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag App: Menü als Popup (app-rahmen/28)', () => {
  it('nimmt eine Stelle der Seite in ganzen CSS-Pixeln ab 0', () => {
    expect(app.showMenu.kind).toBe('message')
    expect(accepts(app.showMenu.input, { x: 6, y: 35 })).toBe(true)
    expect(accepts(app.showMenu.input, { x: 0, y: 0 })).toBe(true)
  })

  it('weist Brüche, negative Werte und Unsinn ab', () => {
    expect(accepts(app.showMenu.input, { x: 6.5, y: 35 })).toBe(false)
    expect(accepts(app.showMenu.input, { x: -1, y: 35 })).toBe(false)
    expect(accepts(app.showMenu.input, { x: 6, y: 1e9 })).toBe(false)
    expect(accepts(app.showMenu.input, { x: '6', y: 35 })).toBe(false)
    expect(accepts(app.showMenu.input, undefined)).toBe(false)
  })

  it('gibt weitere Felder nicht an den Handler weiter (docs/adr/0014, kein v.strictObject)', () => {
    expect(v.parse(app.showMenu.input, { x: 6, y: 35, window: 1 })).toStrictEqual({ x: 6, y: 35 })
  })
})
