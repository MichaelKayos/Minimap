/**
 * Der Ticket-Autopilot einer Umgebung und die Fastlane des Rechners (workflows/89). Beide Ordner kennen einander nicht: Die
 * Fastlane (`workflows/fastlane`) liest, woran der Ticket-Autopilot arbeitet, und sagt ihm, was ruht und was startet; er
 * hält seine Sessions selbst an und setzt sie fort (`autopilot/ticket-halt.ts`).
 */

/** Ein Ticket relativ zur Umgebung; `branch`: der seines Pull Requests, wenn es an einen gebunden ist. */
export interface LaneTicket {
  readonly ticket: string
  readonly branch?: string | undefined
}

/** `since`: seit wann es an seinem Feature Arbeit gibt, für die Reihenfolge mehrerer Fastlanes. */
export interface ReadyTicket extends LaneTicket {
  readonly since: number
}

/**
 * Wie ein Lauf für die Fastlane steht. `human`: Er wartet auf einen Menschen. `left`: ohne Ergebnis zu Ende, etwa abgebrochen;
 * danach ist ein Mensch am Zug.
 */
export type LaneStanding = 'working' | 'human' | 'halted' | 'completed' | 'left'

/** `at`: seit wann `standing` gilt. */
export interface TicketRun extends ReadyTicket {
  readonly standing: LaneStanding
  readonly at: number
}

export interface TicketWork {
  /** Offene Läufe, Starts unterwegs und was vor Kurzem endete. */
  readonly runs: readonly TicketRun[]
  /** Was jetzt starten könnte, wäre ein Platz frei. */
  readonly ready: readonly ReadyTicket[]
}

/** Was die Fastlane dem Ticket-Autopiloten sagt. */
export interface LaneForTickets {
  /** `first`: Es gehört zur Fastlane, die dran ist. `later`: Erst ist eine andere dran. */
  turnOf(ticket: LaneTicket): 'first' | 'later' | 'free'
  /** Ob seine Session ruht; ohne Wert steht es noch nicht fest, und sie bleibt, wie sie ist. */
  rests(ticket: LaneTicket): boolean | undefined
  /** Woran der Ticket-Autopilot arbeitet, ist anders als beim letzten Mal. */
  changed(): void
}

export interface TicketLane {
  /** Ab jetzt fragt der Ticket-Autopilot diese Fastlane. */
  join(lane: LaneForTickets): void
  read(): TicketWork
  /** Eine Antwort der Fastlane ist anders: Der Ticket-Autopilot fragt neu. */
  touch(): void
}
