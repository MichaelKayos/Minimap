import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  MAX_TARGETS,
  areaFromDrag,
  canonicalRoute,
  isSelected,
  readAreaFields,
  targetName,
  toggleTarget
} from '@src/shared/browser-marking'
import { browser } from '@src/shared/contract/browser'

const node = (backendNodeId: number, documentEpoch = 1) => ({ backendNodeId, documentEpoch })

describe('Kanonische Route (S11)', () => {
  it('nimmt die Hash-Route ohne Query', () => {
    expect(canonicalRoute('http://localhost:5173/app/#/kunden?seite=2')).toBe('/kunden')
    expect(canonicalRoute('app://studio/index.html#/kunden/KA-102')).toBe('/kunden/KA-102')
  })

  it('nimmt sonst den Pfad ohne Query und Hash', () => {
    expect(canonicalRoute('http://127.0.0.1:4000/kunden?q=a#anker')).toBe('/kunden')
    expect(canonicalRoute('http://127.0.0.1:4000')).toBe('/')
  })

  it('macht aus einer unlesbaren Adresse /', () => {
    expect(canonicalRoute('kein url')).toBe('/')
  })
})

describe('Auswahl von Elementen', () => {
  it('nimmt ein Element hinzu und ein zweiter Klick auf dasselbe nimmt es wieder weg', () => {
    const one = toggleTarget([], node(3))
    expect(one).toEqual([node(3)])
    expect(toggleTarget(one as never, node(3))).toEqual([])
  })

  it('unterscheidet dieselbe backendNodeId in einer anderen Dokumentgeneration', () => {
    expect(toggleTarget([node(3, 1)], node(3, 2))).toEqual([node(3, 1), node(3, 2)])
    expect(isSelected([node(3, 1)], node(3, 2))).toBe(false)
    expect(isSelected([node(3, 1)], node(3, 1))).toBe(true)
  })

  it('wählt höchstens acht Elemente; Abwählen geht dann weiter', () => {
    const full = Array.from({ length: MAX_TARGETS }, (_, index) => node(index + 1))
    expect(toggleTarget(full, node(99))).toBe('limit')
    expect(toggleTarget(full, node(1))).toHaveLength(MAX_TARGETS - 1)
  })

  it('kürzt Namen auf 120 Zeichen und fasst Leerraum zusammen', () => {
    expect(targetName('  Kunde \n anlegen ')).toBe('Kunde anlegen')
    const long = targetName('a'.repeat(300))
    expect(long).toHaveLength(120)
    expect(long.endsWith('…')).toBe(true)
  })
})

describe('Bereich ziehen (design-studio/14)', () => {
  const viewport = { width: 390, height: 844 }

  it('rundet auf ganze CSS-Pixel, in jeder Zugrichtung', () => {
    expect(areaFromDrag({ x: 100.4, y: 50.6 }, { x: 10.2, y: 200.5 }, viewport)).toEqual({
      x: 10,
      y: 51,
      width: 90,
      height: 150
    })
  })

  it('beschneidet auf den Viewport', () => {
    expect(areaFromDrag({ x: -20, y: -5 }, { x: 500, y: 40 }, viewport)).toEqual({
      x: 0,
      y: 0,
      width: 390,
      height: 40
    })
  })

  it('verwirft einen Bereich unter 8 × 8', () => {
    expect(areaFromDrag({ x: 10, y: 10 }, { x: 17, y: 100 }, viewport)).toBeUndefined()
    expect(areaFromDrag({ x: 10, y: 10 }, { x: 18, y: 18 }, viewport)).toEqual({ x: 10, y: 10, width: 8, height: 8 })
  })
})

describe('Bereich eingeben (design-studio/14)', () => {
  const viewport = { width: 390, height: 844 }
  const fields = (x: string, y: string, width: string, height: string) => ({ x, y, width, height })

  it('liest ganze CSS-Pixel', () => {
    expect(readAreaFields(fields(' 16 ', '118', '358', '90'), viewport)).toEqual({
      x: 16,
      y: 118,
      width: 358,
      height: 90
    })
  })

  it('lehnt Text, negative und gebrochene Zahlen ab', () => {
    expect(readAreaFields(fields('a', '0', '10', '10'), viewport)).toBe('not-a-number')
    expect(readAreaFields(fields('-1', '0', '10', '10'), viewport)).toBe('not-a-number')
    expect(readAreaFields(fields('1.5', '0', '10', '10'), viewport)).toBe('not-a-number')
    expect(readAreaFields(fields('', '0', '10', '10'), viewport)).toBe('not-a-number')
  })

  it('verlangt mindestens 8 × 8 und einen Bereich im Viewport', () => {
    expect(readAreaFields(fields('0', '0', '7', '90'), viewport)).toBe('too-small')
    expect(readAreaFields(fields('0', '0', '8', '8'), viewport)).toEqual({ x: 0, y: 0, width: 8, height: 8 })
    expect(readAreaFields(fields('300', '0', '91', '10'), viewport)).toBe('outside')
    expect(readAreaFields(fields('0', '800', '10', '45'), viewport)).toBe('outside')
  })
})

describe('Bereich der Aufnahme am Vertrag (design-studio/14)', () => {
  const accepts = (rect: object) => v.safeParse(browser.capture.input, { tabId: 't1', documentEpoch: 1, rect }).success

  it('nimmt einen Bereich ab 8 × 8 an', () => {
    expect(accepts({ x: 0, y: 0, width: 8, height: 8 })).toBe(true)
    expect(accepts({ x: 10, y: 20, width: 1920, height: 1440 })).toBe(true)
  })

  it('weist zu kleine, negative und übergroße Bereiche ab', () => {
    expect(accepts({ x: 0, y: 0, width: 7, height: 8 })).toBe(false)
    expect(accepts({ x: 0, y: 0, width: 8, height: 0 })).toBe(false)
    expect(accepts({ x: -1, y: 0, width: 8, height: 8 })).toBe(false)
    expect(accepts({ x: 0, y: 0, width: 1_000_000, height: 8 })).toBe(false)
    expect(accepts({ x: 0, y: 900_000, width: 8, height: 8 })).toBe(false)
  })
})
