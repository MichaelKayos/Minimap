import { describe, expect, it } from 'vitest'
import {
  carriesFiles,
  focusAfterRemove,
  pastedImages
} from '../../../../../../src/renderer/src/components/workflow/ticket-images'

const png = new File([new Uint8Array([1])], 'a.png', { type: 'image/png' })
const jpg = new File([new Uint8Array([2])], 'b.jpg', { type: 'image/jpeg' })

describe('pastedImages', () => {
  it('nimmt die Dateien der Zwischenablage mit', () => {
    expect(pastedImages({ types: ['Files'], files: [png, jpg] }, false)).toEqual([png, jpg])
  })

  it('lässt Text vorgehen: dann bleibt es beim normalen Einfügen', () => {
    expect(pastedImages({ types: ['text/plain', 'Files'], files: [png] }, false)).toBeUndefined()
  })

  it('übergeht ein Einfügen ohne Dateien, ohne Zwischenablage und bei gesperrtem Feld', () => {
    expect(pastedImages({ types: ['text/html'], files: [] }, false)).toBeUndefined()
    expect(pastedImages(null, false)).toBeUndefined()
    expect(pastedImages(undefined, false)).toBeUndefined()
    expect(pastedImages({ types: ['Files'], files: [png] }, true)).toBeUndefined()
  })
})

describe('carriesFiles', () => {
  it('erkennt Dateien von außen', () => {
    expect(carriesFiles(['Files'])).toBe(true)
    expect(carriesFiles(['text/plain', 'Files'])).toBe(true)
  })

  it('lässt Gezogenes aus der App liegen', () => {
    expect(carriesFiles(['application/x-minimap-card'])).toBe(false)
    expect(carriesFiles([])).toBe(false)
    expect(carriesFiles(undefined)).toBe(false)
  })
})

describe('focusAfterRemove', () => {
  it('geht zum nächsten Bild, am Ende zum davor', () => {
    expect(focusAfterRemove(0, 2)).toBe(0)
    expect(focusAfterRemove(1, 2)).toBe(1)
    expect(focusAfterRemove(2, 2)).toBe(1)
    expect(focusAfterRemove(3, 3)).toBe(2)
  })

  it('geht ohne Bilder zu „Bild auswählen …“', () => {
    expect(focusAfterRemove(0, 0)).toBeUndefined()
  })
})
