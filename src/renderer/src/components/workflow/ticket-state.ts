/**
 * Welches Wort `TicketState` links zeigt, ohne Vue: Archiv und Abschluss gehen
 * vor, dann ein Start im Hintergrund, eine Session, die dich braucht oder läuft,
 * offene Abhängigkeiten, sonst eine verknüpfte Session, der Status oder „kein Status“.
 * `cardState` in `ticket-view.ts` sammelt die Fakten.
 */
export type TicketStateWord = 'archived' | 'closed' | 'starting' | 'session' | 'blocked' | 'status' | 'none'

export interface TicketStateFacts {
  archived: boolean
  closed: boolean
  starting: boolean
  /** Öffnen ist die Handlung (braucht dich oder läuft). */
  preferOpen: boolean
  /** Es gibt eine verknüpfte Session zum Zeigen. */
  showSession: boolean
  blocked: boolean
  hasStatus: boolean
}

const order: readonly [TicketStateWord, (facts: TicketStateFacts) => boolean][] = [
  ['archived', (facts) => facts.archived],
  ['closed', (facts) => facts.closed],
  ['starting', (facts) => facts.starting],
  ['session', (facts) => facts.preferOpen],
  ['blocked', (facts) => facts.blocked],
  ['session', (facts) => facts.showSession],
  ['status', (facts) => facts.hasStatus]
]

export function ticketStateWord(facts: TicketStateFacts): TicketStateWord {
  return order.find(([, applies]) => applies(facts))?.[0] ?? 'none'
}
