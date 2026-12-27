import { describe, expect, it } from 'vitest'
import { footerOf } from '@src/renderer/src/autopilot/autopilot-dialog'

describe('Fuß des Dialogs „Autopilot“', () => {
  it('aus: „Einschalten“ ist der Hauptknopf', () => {
    expect(footerOf({ tone: 'off' })).toEqual({ toggle: ['switchOn'], primary: 'switchOn' })
  })

  it('angehalten: „Fortsetzen“ als Hauptknopf und „Ausschalten“', () => {
    expect(footerOf({ tone: 'paused' })).toEqual({ toggle: ['resume', 'switchOff'], primary: 'resume' })
  })

  it('an: nur „Ausschalten“, ohne Hauptknopf', () => {
    expect(footerOf({ tone: 'on' })).toEqual({ toggle: ['switchOff'], primary: undefined })
  })

  it('bietet beim Warten auf ein Limit ohne Zeitpunkt „Fortsetzen“ an (mehrere-konten/10)', () => {
    expect(footerOf({ tone: 'on', held: true })).toEqual({ toggle: ['resume', 'switchOff'], primary: 'resume' })
  })

  it('ohne Stand kein Schalter', () => {
    expect(footerOf(undefined).toggle).toEqual([])
  })
})
