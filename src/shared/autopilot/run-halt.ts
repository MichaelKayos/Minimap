/**
 * Der Halt eines Laufs des Ticket-Autopiloten (workflows/89): Minimap beendet seine Session für eine Fastlane und setzt sie
 * danach fort. Er steht am Lauf im Verlauf, bevor die Session endet, und übersteht so einen Neustart der App. Der Lauf bleibt
 * offen: Er ist nicht hängengeblieben, seine Uhr steht, und das Ticket startet kein zweites Mal. Reine Funktionen;
 * ausgeführt von `src/main/autopilot/ticket-halt.ts`.
 */
import * as v from 'valibot'
import type { AutopilotQueue } from './queue'
import { clockOf, workedUntil } from './run-clock'
import { sameRun } from './run-limit'
import type { AutopilotRun } from './runs'

/**
 * `ending`: Die Session wird beendet. `halted`: Sie ist beendet. `waking`: Sie wird geweckt; endet die App dabei, ist
 * ungewiss, ob sie wieder arbeitet. `woken`: Sie ist geweckt, die Liste zeigt sie noch nicht; das gilt `WAKE_MS` lang.
 */
export const runHaltSchema = v.object({ phase: v.picklist(['ending', 'halted', 'waking', 'woken']), at: v.number() })

/** So lange darf die Liste eine geweckte Session noch als beendet zeigen. */
export const WAKE_MS = 60_000

type HaltRun = Pick<AutopilotRun, 'end' | 'halt'>

/** Ob der Halt für den Lauf spricht und nicht der Stand seiner Session. */
export const inHalt = ({ end, halt }: HaltRun): boolean => end === undefined && halt !== undefined

/** Die Tickets, für die ein Halt spricht. */
export const ticketsInHalt = (runs: readonly AutopilotRun[]): string[] =>
  runs.filter(inHalt).map(({ ticket }) => ticket)

/** Ob seine Session für die Fastlane ruht. */
export const isHalted = (run: HaltRun): boolean => inHalt(run) && run.halt?.phase !== 'woken'

/** Ändert einen offenen Lauf; ist er zu Ende, bleibt die Liste dieselbe. */
export function changedRun(
  runs: readonly AutopilotRun[],
  changing: Pick<AutopilotRun, 'ticket' | 'start'>,
  change: Partial<AutopilotRun>
): readonly AutopilotRun[] {
  const at = runs.findIndex((run) => sameRun(run, changing) && run.end === undefined)
  return at < 0 ? runs : runs.map((run, index) => (index === at ? { ...run, ...change } : run))
}

/** Die Uhr des Laufs, ab jetzt laufend oder stehend: Der Halt zählt nicht zur Arbeitszeit. */
export const clockAt = (run: Pick<AutopilotRun, 'clock' | 'start'>, now: number, working: boolean) => ({
  worked: workedUntil(clockOf(run), now),
  at: now,
  working
})

/**
 * Die Warteschlange mit den Tickets im Halt als beansprucht, wie mit einer arbeitenden Session: Ohne sie sähen sie aus wie
 * hängengeblieben oder, in der Auslöserspalte, wie abholbar.
 */
export function withHalts(queue: AutopilotQueue, tickets: readonly string[]): AutopilotQueue {
  if (!tickets.length) return queue
  const rests = ({ ticket }: { ticket: { path: string } }) => tickets.includes(ticket.path)
  const others = (row: { ticket: { path: string } }) => !rests(row)
  return {
    ...queue,
    pickable: queue.pickable.filter(others),
    unpicked: queue.unpicked.filter(others),
    stuck: queue.stuck.filter(others),
    claimed: [...queue.claimed, ...queue.stuck.filter(rests)],
    held: [
      ...queue.held,
      ...[...queue.pickable, ...queue.unpicked].filter(rests).map(({ ticket }) => ({ ticket, reason: 'live' as const }))
    ]
  }
}
