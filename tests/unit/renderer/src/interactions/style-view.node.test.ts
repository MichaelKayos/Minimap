// Ticket 47: Die Stilauswahl ohne DOM. Fixierte Eigenschaften überstehen Richtungswechsel und weitere Variante,
// jede Richtung behält ihren eigenen Entwurf, und die Nachricht ist nur Daten: keine CSS- und keine Skriptausführung.
import quick from '@fixtures/agent-driven-interactions/quick/style.json'
import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { stylePayloadOf, type StyleFrame } from '@src/shared/interactions/quick/style'
import {
  changedProperties,
  draftOf,
  emptyMemory,
  nextVariant,
  pinOf,
  resetDirection,
  shownLook,
  stylePreviewOf,
  switchDirection,
  toggledLock,
  togglePin,
  valuesOf,
  withProperty,
  type StyleDraft
} from '@src/renderer/src/interactions/style-view'

const frame: StyleFrame = {
  subject: quick.example.content.subject,
  directions: [
    { id: 'studio', label: 'Studio', layout: 'dashboard', palette: 'ink', typeface: 'sans', density: 'normal' },
    { id: 'journal', label: 'Journal', layout: 'editorial', palette: 'paper', typeface: 'serif', density: 'airy' },
    { id: 'grid', label: 'Raster', layout: 'ledger', palette: 'mint', typeface: 'mono', density: 'compact' }
  ]
}
const words = de.interactions

const start = (directionId = 'studio') => switchDirection(frame, undefined, emptyMemory(), directionId)!

describe('Stilauswahl: Fixierung', () => {
  it('fixiert die Farbwelt, wechselt die Richtung, behält die Farbe und löst die Fixierung wieder', () => {
    const first = start()
    const fixed = toggledLock(first.draft, 'palette')
    expect(fixed.locked).toEqual(['palette'])
    const moved = switchDirection(frame, fixed, first.memory, 'journal')!
    expect(moved.draft).toMatchObject({
      directionId: 'journal',
      palette: 'ink',
      layout: 'editorial',
      locked: ['palette']
    })
    // Fixiert lässt sich die Farbe auch von Hand nicht ändern.
    expect(withProperty(moved.draft, 'palette', 'mint').palette).toBe('ink')
    const freed = toggledLock(moved.draft, 'palette')
    expect(freed.locked).toEqual([])
    expect(withProperty(freed, 'palette', 'mint').palette).toBe('mint')
    // Die Nachricht ist reine Daten: nur benannte Werte, kein CSS, kein Skript.
    const payload = stylePayloadOf(frame, valuesOf(moved.draft))
    expect(payload).toEqual({
      directionId: 'journal',
      layout: 'editorial',
      palette: 'ink',
      typeface: 'serif',
      density: 'airy',
      locked: ['palette'],
      target: 'page'
    })
    expect(
      Object.values(payload ?? {})
        .flat()
        .filter((value) => !/^[a-z]+$/.test(String(value)))
    ).toEqual([])
  })

  it('lässt eine weitere Variante nur eine freie Eigenschaft ändern', () => {
    const fixed = toggledLock(toggledLock(start().draft, 'layout'), 'palette')
    const variant = nextVariant(fixed)!
    expect(variant).toMatchObject({ layout: 'dashboard', palette: 'ink', typeface: 'serif', density: 'normal' })
    expect(changedProperties(fixed, variant)).toEqual(['typeface'])
  })

  it('bietet bei vier Fixierungen keine Variante an', () => {
    const all = (['layout', 'palette', 'typeface', 'density'] as const).reduce(toggledLock, start().draft)
    expect(all.locked).toEqual(['layout', 'palette', 'typeface', 'density'])
    expect(nextVariant(all)).toBeUndefined()
  })

  it('setzt beim Zurücksetzen nur die freien Eigenschaften auf die Vorgabe der Richtung', () => {
    const first = start()
    const edited: StyleDraft = toggledLock(
      withProperty(withProperty(first.draft, 'density', 'airy'), 'palette', 'mint'),
      'palette'
    )
    const reset = resetDirection(frame, edited, first.memory)
    expect(reset.draft).toMatchObject({ palette: 'mint', density: 'normal', locked: ['palette'] })
  })
})

describe('Stilauswahl: eigene Entwürfe und Vergleich', () => {
  it('merkt den Entwurf je Richtung und bringt ihn bei der Rückkehr zurück', () => {
    const first = start()
    const edited = withProperty(first.draft, 'density', 'compact')
    const away = switchDirection(frame, edited, first.memory, 'grid')!
    expect(away.draft).toMatchObject({ directionId: 'grid', layout: 'ledger', density: 'compact' })
    const back = switchDirection(frame, away.draft, away.memory, 'studio')!
    expect(back.draft).toMatchObject({ directionId: 'studio', layout: 'dashboard', density: 'compact' })
    expect(back.memory.edits['grid']).toMatchObject({ layout: 'ledger' })
  })

  it('vergleicht einen gemerkten Stand mit dem aktuellen Entwurf', () => {
    const first = start()
    const memory = togglePin(first.memory, shownLook(frame, first.draft))
    expect(memory.pinned).toEqual(pinOf({ ...first.draft }))
    const changed = withProperty(first.draft, 'typeface', 'mono')
    expect(changedProperties(memory.pinned!, changed)).toEqual(['typeface'])
    expect(togglePin(memory, shownLook(frame, changed)).pinned).toBeUndefined()
  })

  it('zeigt ohne Entwurf die erste Richtung als Vorschau und liest keinen unpassenden Entwurf', () => {
    expect(shownLook(frame, undefined)).toMatchObject({ directionId: 'studio', layout: 'dashboard' })
    expect(draftOf(frame, { directionId: 'studio' })).toBeUndefined()
    expect(draftOf(frame, valuesOf(start('grid').draft))).toMatchObject({ directionId: 'grid', comment: '' })
  })
})

describe('Stilauswahl: Vorschau vor dem Senden', () => {
  it('nennt Richtung, Eigenschaften, Fixierungen und den Kommentar mit Bezug', () => {
    const fixed = toggledLock(start('journal').draft, 'palette')
    const values = valuesOf({ ...fixed, target: 'heading', comment: 'Ruhiger' })
    expect(stylePreviewOf(frame, words, values)).toBe(
      'Richtung: Journal · Aufbau: Magazin · Farbwelt: Papier (fixiert) · Schrift: Serif · Abstände: Luftig · ' +
        'Keine Abweichungen · Kommentar zu Überschrift: Ruhiger'
    )
  })

  it('nennt ohne Kommentar den Bezug, den die Antwort trägt', () => {
    const values = valuesOf({ ...start('journal').draft, target: 'chart', comment: '' })
    expect(stylePayloadOf(frame, values)).toMatchObject({ target: 'chart' })
    expect(stylePreviewOf(frame, words, values)).toBe(
      'Richtung: Journal · Aufbau: Magazin · Farbwelt: Papier · Schrift: Serif · Abstände: Luftig · ' +
        'Keine Abweichungen · Bezug: Diagramm'
    )
  })

  it('lässt einen leeren Kommentar weg', () => {
    expect(valuesOf({ ...start().draft, comment: '   ' })).not.toHaveProperty('comment')
  })
})
