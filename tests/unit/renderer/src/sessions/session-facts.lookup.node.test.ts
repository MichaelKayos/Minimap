import { describe, expect, it } from 'vitest'
import type { SessionId } from '@src/shared/brands'
import { sessionOf } from '@src/renderer/src/sessions/session-facts'

describe('Die Session zur ID aus den Props (infrastructure/27)', () => {
  const sessions = [{ id: 'a' as SessionId }, { id: 'b' as SessionId }]

  it('nur die genaue ID zählt; ohne ID oder ohne Treffer nichts', () => {
    expect(sessionOf(sessions, 'b')).toBe(sessions[1])
    expect(sessionOf(sessions, 'c')).toBeUndefined()
    expect(sessionOf(sessions, undefined)).toBeUndefined()
  })
})
