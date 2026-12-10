import { describe, expect, it } from 'vitest'
import { linkedSessions, sessionLookup } from '@src/shared/workflow/board'
import { ticket } from '@tests/unit/builders'

describe('Verknüpfte Sessions nach Dringlichkeit', () => {
  it('stellt eine Session ohne Status vor eine beendete und hinter eine laufende', () => {
    const list = [{ id: 'e', status: 'ended' as const }, { id: 'u' }, { id: 'r', status: 'running' as const }]
    const found = linkedSessions(ticket({ sessions: ['e', 'u', 'r'] }), sessionLookup(list))
    expect(found.map(({ id }) => id)).toEqual(['r', 'u', 'e'])
  })
})
