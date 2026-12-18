import { describe, expect, it } from 'vitest'
import { automaticIdsFrom, rememberAutomatic, withAutomatic } from '@src/shared/sessions/automatic'
import { session } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'

const started = sid('aaaaaaaa-0000-4000-8000-000000000001')
const other = sid('bbbbbbbb-0000-4000-8000-000000000002')
const later = sid('cccccccc-0000-4000-8000-000000000003')

describe('Zuordnung „automatisch“', () => {
  it('kennzeichnet eine Session, deren ID der Autopilot gestartet hat', () => {
    const [marked, plain] = withAutomatic([session({ id: started }), session({ id: other })], new Set([started]))
    expect(marked?.automatic).toBe(true)
    expect(plain).not.toHaveProperty('automatic')
  })

  it('erkennt sie auch an einer früheren ID (nach /clear oder Fortsetzen)', () => {
    const [moved] = withAutomatic([session({ id: later, replaces: [started] })], new Set([started]))
    expect(moved?.automatic).toBe(true)
  })

  it('lässt die Liste unverändert ohne gemerkte IDs', () => {
    const sessions = [session({ id: started })]
    expect(withAutomatic(sessions, new Set())).toEqual(sessions)
  })
})

describe('Gemerkte IDs lesen', () => {
  it('nimmt nur IDs aus der Liste unter „ids“; alles andere gilt als leer', () => {
    for (const stored of [undefined, null, 'text', 3, [started], {}, { ids: 'x' }]) {
      expect(automaticIdsFrom(stored)).toEqual([])
    }
    expect(automaticIdsFrom({ ids: [started, 7, '', { id: other }, other] })).toEqual([started, other])
  })
})

describe('Neue ID merken', () => {
  it('hängt die neue ID ans Ende und lässt eine bekannte, wo sie ist', () => {
    expect(rememberAutomatic([started], other, 10)).toEqual([started, other])
    expect(rememberAutomatic([started, other], started, 10)).toBeUndefined()
  })

  it('behält höchstens so viele IDs und lässt die ältesten fallen', () => {
    expect(rememberAutomatic([started, other], later, 2)).toEqual([other, later])
  })
})
