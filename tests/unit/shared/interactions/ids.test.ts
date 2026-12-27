// Kriterium 1: stabile IDs nach dem Muster aus quick.mjs.
import { describe, expect, it } from 'vitest'
import { eventIdFrom, ID_PATTERN, interactionIdFrom, requestKeyFrom } from '@src/shared/interactions/ids'

describe('stabile IDs', () => {
  it.each(['i7', 'e4', 'navigation-1', 'a.b_c-d', '9', 'a'.repeat(64)])('nimmt %s an', (id) => {
    expect(interactionIdFrom(id)).toBe(id)
    expect(eventIdFrom(id)).toBe(id)
    expect(requestKeyFrom(id)).toBe(id)
  })

  it.each(['', '-i7', '.x', '_x', 'a b', 'ä', 'a/b', 'a'.repeat(65), 7, null])('weist %s ab', (id) => {
    expect(interactionIdFrom(id)).toBeUndefined()
    expect(eventIdFrom(id)).toBeUndefined()
    expect(requestKeyFrom(id)).toBeUndefined()
  })

  it('folgt dem Muster aus quick.mjs', () => {
    expect(ID_PATTERN.source).toBe('^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$')
  })
})
