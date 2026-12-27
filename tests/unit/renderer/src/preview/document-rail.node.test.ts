import { describe, expect, it } from 'vitest'
import {
  closedRail,
  initialRail,
  measuredRail,
  railOpen,
  toggledRail,
  type RailState
} from '@src/renderer/src/preview/document-rail'

const rail = (fields: Partial<RailState> = {}): RailState => ({ ...initialRail, ...fields })

describe('Leiste neben dem Dokument (infrastructure/27)', () => {
  it('breit steht sie bei einem langen Dokument von selbst da, sonst wie zuletzt umgeschaltet', () => {
    expect(railOpen(rail({ wide: true, long: true }), true, true)).toBe(true)
    expect(railOpen(rail({ wide: true, long: false }), true, true)).toBe(false)
    expect(railOpen(rail({ wide: true, long: true, pinned: false }), true, true)).toBe(false)
    expect(railOpen(rail({ wide: true, long: false, pinned: true }), true, true)).toBe(true)
  })

  it('schmal nur auf Wunsch darüber; nur beim Lesen und mit etwas zu zeigen', () => {
    expect(railOpen(rail({ long: true }), true, true)).toBe(false)
    expect(railOpen(rail({ overlay: true }), true, true)).toBe(true)
    expect(railOpen(rail({ overlay: true }), false, true)).toBe(false)
    expect(railOpen(rail({ overlay: true }), true, false)).toBe(false)
    expect(railOpen(rail({ overlay: true, review: true }), true, false)).toBe(true)
  })

  it('breit werden schließt das Darüberliegen, schmal bleibt es', () => {
    expect(measuredRail(rail({ overlay: true }), true, false)).toEqual(rail({ wide: true }))
    expect(measuredRail(rail({ overlay: true }), false, true)).toEqual(rail({ overlay: true, long: true }))
  })

  it('umschalten öffnet; ein zweites Mal mit derselben Wahl schließt, mit der anderen wechselt es', () => {
    const wide = rail({ wide: true })
    expect(toggledRail(wide, false, false)).toEqual(rail({ wide: true, pinned: true }))
    expect(toggledRail(wide, false, true)).toEqual(rail({ wide: true, pinned: false }))
    expect(toggledRail(wide, true, true)).toEqual(rail({ wide: true, pinned: true, review: true }))
    expect(toggledRail(rail(), false, false)).toEqual(rail({ overlay: true }))
    expect(toggledRail(rail({ overlay: true }), false, true)).toEqual(rail())
  })

  it('schließen: breit bleibt sie zu, schmal liegt sie nicht mehr darüber', () => {
    expect(closedRail(rail({ wide: true, pinned: true }))).toEqual(rail({ wide: true, pinned: false }))
    expect(closedRail(rail({ overlay: true }))).toEqual(rail())
  })
})
