import { describe, expect, it } from 'vitest'
import { sessionLookup } from '@src/shared/workflow/board'
import { ticketClaim } from '@src/shared/workflow/ticket-claim'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'

const ticket = { sessions: [sid('s-1')] }
const claimOf = (...sessions: Parameters<typeof session>[0][]) =>
  ticketClaim(ticket, sessionLookup(sessions.map(session)))

describe('ticketClaim: wer hält das Ticket', () => {
  it('lässt ein Ticket ohne verknüpfte Session frei', () => {
    expect(ticketClaim({ sessions: [] }, () => undefined)).toBeUndefined()
  })

  it('nennt die lebende Session, auch eine freie und eine unter früherer ID', () => {
    expect(claimOf({ id: 's-1', status: 'running', location: 'background' })).toMatchObject({
      reason: 'live',
      session: { id: 's-1' }
    })
    expect(claimOf({ id: 's-1', status: 'free', location: 'background' })).toMatchObject({ reason: 'live' })
    expect(claimOf({ id: 's-2', replaces: [sid('s-1')], status: 'running', location: 'background' })).toMatchObject({
      reason: 'live',
      session: { id: 's-2' }
    })
  })

  it('hält das Ticket als ungewiss, wenn die Session fehlt oder ihr Ende nicht bestätigt ist', () => {
    expect(claimOf()).toEqual({ reason: 'unknown' })
    expect(claimOf({ id: 's-1', status: undefined, location: 'background' })).toMatchObject({ reason: 'unknown' })
    expect(claimOf({ id: 's-1', status: 'ended', location: 'background' })).toMatchObject({ reason: 'unknown' })
  })

  it('gibt das Ticket nach bestätigtem Ende und bei archivierter Session frei', () => {
    expect(claimOf({ id: 's-1', status: 'ended', location: 'nowhere' })).toBeUndefined()
    expect(claimOf({ id: 's-1', status: 'running', location: 'background', archived: true })).toBeUndefined()
  })
})
