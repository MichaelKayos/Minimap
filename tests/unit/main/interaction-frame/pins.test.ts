// Ticket 23 (Q59, Q69): Angeheftete Favoriten und gespeicherte Werkzeuge stehen in den App-Daten, je Interaktion
// eine Art; Lösen, Wechsel der Art, Obergrenze und ein kaputter Speicher sind geregelt.
import { describe, expect, it } from 'vitest'
import { createInteractionPins } from '@src/main/interaction-frame/pins'
import { APP_FILES } from '@src/main/ports/app-data'
import { MAX_PINS } from '@src/shared/interactions/pins'
import { fakeAppData, memoryAppData } from '../../../fakes/app-data'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

describe('Angeheftete Interaktionen (Ticket 23)', () => {
  it('heftet an, macht zum Werkzeug und löst wieder', () => {
    const { appData, files } = memoryAppData()
    const pins = createInteractionPins(interactionProfileOf(appData).pins)
    expect(pins.set('int-1', 'favorite')).toEqual({ kind: 'favorite' })
    expect(pins.set('int-2', 'tool')).toEqual({ kind: 'tool' })
    expect(pins.set('int-1', 'tool')).toEqual({ kind: 'tool' })
    expect(pins.list(['int-1', 'int-2', 'int-3'])).toEqual({ 'int-1': 'tool', 'int-2': 'tool' })
    expect(pins.has('int-2')).toBe(true)
    expect(pins.set('int-2', undefined)).toEqual({})
    expect(pins.has('int-2')).toBe(false)
    expect(files.get(APP_FILES.interactionPins)).toEqual({ 'int-1': { kind: 'tool' } })
  })

  it('liest den Speicher beim Auflisten einmal und nach dem Schreiben neu', () => {
    const { appData } = memoryAppData({ [APP_FILES.interactionPins]: { 'int-1': { kind: 'favorite' } } })
    let reads = 0
    const counted = { ...appData, read: (file: Parameters<typeof appData.read>[0]) => (reads++, appData.read(file)) }
    const pins = createInteractionPins(interactionProfileOf(counted).pins)
    expect(['int-1', 'int-2', 'int-3'].map((id) => pins.has(id))).toEqual([true, false, false])
    expect(reads).toBe(1)
    pins.set('int-2', 'tool')
    expect(pins.has('int-2')).toBe(true)
    expect(reads).toBe(2)
  })

  it('liest nur gültige Einträge und lässt fremde stehen', () => {
    const { appData, files } = memoryAppData({
      [APP_FILES.interactionPins]: { 'int-1': { kind: 'favorite' }, 'int-2': { kind: 'altar' }, other: 'kaputt' }
    })
    const pins = createInteractionPins(interactionProfileOf(appData).pins)
    expect(pins.list(['int-1', 'int-2', 'other'])).toEqual({ 'int-1': 'favorite' })
    pins.set('int-3', 'favorite')
    expect(files.get(APP_FILES.interactionPins)).toMatchObject({ other: 'kaputt', 'int-3': { kind: 'favorite' } })
  })

  it('weist über der Obergrenze ab und ändert nichts; ein Wechsel der Art geht weiter', () => {
    const full = Object.fromEntries(Array.from({ length: MAX_PINS }, (_, index) => [`i${index}`, { kind: 'favorite' }]))
    const { appData, files } = memoryAppData({ [APP_FILES.interactionPins]: full })
    const pins = createInteractionPins(interactionProfileOf(appData).pins)
    expect(pins.set('neu', 'favorite')).toEqual({ reason: 'limit_exceeded' })
    expect(pins.set('i0', 'tool')).toEqual({ kind: 'tool' })
    expect(Object.keys(files.get(APP_FILES.interactionPins) as object)).toHaveLength(MAX_PINS)
  })

  it('ein unlesbarer Speicher gilt als leer, ein nicht schreibbarer ist unavailable', () => {
    const broken = fakeAppData({
      read: () => {
        throw new Error('kaputt')
      },
      update: () => {
        throw new Error('gesperrt')
      }
    })
    const pins = createInteractionPins(interactionProfileOf(broken).pins)
    expect(pins.list(['int-1'])).toEqual({})
    expect(pins.set('int-1', 'favorite')).toEqual({ reason: 'unavailable' })
  })
})
