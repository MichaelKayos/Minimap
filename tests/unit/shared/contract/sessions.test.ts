import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { sessions } from '../../../../src/shared/contract/sessions'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Sessions', () => {
  it('verlangt eine Session-ID', () => {
    expect(accepts(sessions.history.input, 'abc')).toBe(true)
    expect(accepts(sessions.history.input, '')).toBe(false)
    expect(accepts(sessions.resume.input, 42)).toBe(false)
  })

  it('verlangt zum Beenden Titel und eine ganze Zahl als Anfrage-Nummer', () => {
    expect(accepts(sessions.stop.input, { sessionId: 'abc', title: 'T', requestId: 3 })).toBe(true)
    expect(accepts(sessions.stop.input, { sessionId: 'abc', requestId: 3 })).toBe(false)
    expect(accepts(sessions.stop.input, { sessionId: 'abc', title: 'T', requestId: 1.5 })).toBe(false)
    expect(accepts(sessions.answerStop.input, { requestId: 3, confirmed: 'ja' })).toBe(false)
  })

  it('nimmt nur bekannte Aktionen ins Menü', () => {
    const entry = { action: 'session-stop', label: 'Beenden …', enabled: true }
    expect(accepts(sessions.showMenu.input, { sessionId: 'abc', entries: [entry] })).toBe(true)
    expect(accepts(sessions.showMenu.input, { sessionId: 'abc', entries: [{ ...entry, action: 'delete' }] })).toBe(
      false
    )
  })
})
