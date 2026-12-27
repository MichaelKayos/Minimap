import { describe, expect, it } from 'vitest'
import { startArrowClass, ticketStateWord, type TicketStateFacts } from '@src/renderer/src/workflow/ticket-state'

const facts = (patch: Partial<TicketStateFacts> = {}): TicketStateFacts => ({
  archived: false,
  closed: false,
  preferOpen: false,
  showSession: false,
  blocked: false,
  hasStatus: false,
  ...patch
})

describe('Wort im Stand eines Tickets', () => {
  it('zeigt Archiv und Abschluss vor allem anderen', () => {
    expect(ticketStateWord(facts({ archived: true, closed: true, blocked: true, hasStatus: true }))).toBe('archived')
    expect(ticketStateWord(facts({ closed: true, preferOpen: true, hasStatus: true }))).toBe('closed')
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

it('gibt nur dem Pfeil des Baus eines fertig beschriebenen Tickets den Akzent', () => {
  expect(startArrowClass(true)).toBe('state-button accent')
  expect(startArrowClass(false)).toBe('state-button')
})
