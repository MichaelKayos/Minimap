import { describe, expect, it } from 'vitest'
import { sessionChanges } from '@src/shared/sessions/session-changes'
import type { SessionStatus } from '@src/shared/session'
import { sid } from '@tests/fakes/session-id'

const listed = (entries: [string, SessionStatus | undefined][]) =>
  new Map(entries.map(([id, status]) => [sid(id), { status }]))

describe('Änderungen an Sessions zwischen zwei Abfragen (erweiterungen/14)', () => {
  it('ohne beide Stände ist nichts geändert', () => {
    expect(sessionChanges(undefined, listed([['a', 'running']]))).toEqual([])
    expect(sessionChanges(listed([['a', 'running']]), undefined)).toEqual([])
  })

  it('ein anderer Status, eine neue Session mit Status und eine, die fehlt', () => {
    const before = listed([
      ['a', 'running'],
      ['b', 'free'],
      ['c', 'needs-you']
    ])
    const after = listed([
      ['a', 'needs-you'],
      ['b', 'free'],
      ['d', 'running']
    ])

    expect(sessionChanges(before, after)).toEqual([
      { kind: 'status', sessionId: 'a', status: 'needs-you' },
      { kind: 'status', sessionId: 'd', status: 'running' },
      { kind: 'ended', sessionId: 'c' }
    ])
  })

  it('ohne bekannten Status meldet eine Session keinen Wechsel', () => {
    expect(sessionChanges(listed([['a', 'running']]), listed([['a', undefined]]))).toEqual([])
  })
})
