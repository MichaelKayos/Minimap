import { describe, expect, it } from 'vitest'
import { ticketStateWord, type TicketStateFacts } from '../../../../../../src/renderer/src/components/workflow/ticket-state'

const facts = (patch: Partial<TicketStateFacts> = {}): TicketStateFacts => ({
  archived: false, closed: false, starting: false, preferOpen: false, showSession: false, blocked: false, hasStatus: false, ...patch
})

describe('Wort im Stand eines Tickets', () => {
  it('zeigt Archiv und Abschluss vor allem anderen', () => {
    expect(ticketStateWord(facts({ archived: true, closed: true, blocked: true, hasStatus: true }))).toBe('archived')
    expect(ticketStateWord(facts({ closed: true, starting: true, hasStatus: true }))).toBe('closed')
  })

  it('zeigt einen Start im Hintergrund vor der Session', () => {
    expect(ticketStateWord(facts({ starting: true, preferOpen: true, showSession: true }))).toBe('starting')
  })

  it('zeigt eine Session, die dich braucht, vor den Abhängigkeiten, eine andere erst danach', () => {
    expect(ticketStateWord(facts({ preferOpen: true, showSession: true, blocked: true }))).toBe('session')
    expect(ticketStateWord(facts({ showSession: true, blocked: true }))).toBe('blocked')
    expect(ticketStateWord(facts({ showSession: true, hasStatus: true }))).toBe('session')
  })

  it('zeigt sonst den Status oder „kein Status“', () => {
    expect(ticketStateWord(facts({ hasStatus: true }))).toBe('status')
    expect(ticketStateWord(facts())).toBe('none')
  })
})
