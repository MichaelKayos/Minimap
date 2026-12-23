export interface Requirement {
  id: string
  dropped: boolean
  priority: string | undefined
  sourced: boolean
}
export interface Gate {
  id: string
  date: string
  verdict: string
  who: string
  evidence: string
}
export interface Plan {
  title: string
  missing: string[]
  requirements: Requirement[]
  gates: Gate[]
  outcome: boolean
}
export interface Ticket {
  file: string
  plans: string[]
  requirements: string[]
  status: string
  criteria: { text: string; done: boolean; evidence: number }[]
}
export interface Gap {
  kind:
    | 'abschnitt'
    | 'beleg'
    | 'doppelt'
    | 'gate'
    | 'gestrichen'
    | 'kriterien'
    | 'ohneBezug'
    | 'quelle'
    | 'rang'
    | 'ticket'
    | 'unbekannt'
  where: string
  text: string
}
export interface Trace {
  title: string
  requirements: (Requirement & { tickets: string[]; criteria: number; proven: number })[]
  gates: Gate[]
  outcome: boolean
  coverage: {
    requirements: { total: number; withTicket: number }
    criteria: { total: number; proven: number }
  }
  gaps: Gap[]
}
export function readPlan(text: string): Plan
export function readTicket(text: string, file: string): Ticket
export function trace(plan: Plan, planFile: string, tickets: Ticket[]): Trace
export function report(result: Trace): string
