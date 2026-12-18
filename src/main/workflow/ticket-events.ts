/**
 * Ereignisse der Tickets aus den Ständen des Boards (erweiterungen/20, ADR 0027): Der Wächter des Boards liest den
 * Basisordner jeder offenen Umgebung neu, sobald sich dort etwas ändert, gleich, wer schrieb: die App, ein Agent, ein
 * Editor oder das „Erste Konzept“. Jeder neue Stand (`board.watch.onSnapshot`) geht hierher; verglichen mit dem
 * vorigen derselben Umgebung entstehen
 *
 * - `ticket.created`: ein Pfad steht neu im Stand;
 * - `ticket.moved`: derselbe Pfad steht in einer anderen Spalte (`columnOf`);
 * - `ticket.changed`: derselbe Pfad, dieselbe Spalte, ein anderer Inhalt (Hash).
 *
 * Der erste Stand einer Umgebung, ein anderer Basisordner und ein unlesbarer Stand melden nichts. Beide Stände
 * rechnen die Spalte mit derselben, aktuellen Konfiguration: Eine geänderte Konfiguration verschiebt kein Ticket.
 * Zwei Fenster derselben Umgebung liefern denselben Stand; der zweite meldet nichts mehr. Die Stände einer Umgebung
 * kommen der Reihe nach dran, auch wenn das Lesen der Konfiguration dauert.
 */
import * as v from 'valibot'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { columnId } from '../../shared/contract/events/ticket'
import { columnOf } from '../../shared/workflow/board'
import type { Ticket, WorkflowConfig, WorkflowSnapshot } from '../../shared/workflow/model'
import type { EventSink } from '../ports/event-sink'
import type { Logger } from '../ports/logger'

/** Was von einem Ticket für den Vergleich zählt. */
type Seen = Pick<Ticket, 'status' | 'stage' | 'hash'>

/** Der zuletzt verglichene Stand einer Umgebung: Basisordner und Tickets nach Pfad. */
interface Baseline {
  readonly root: string
  readonly tickets: ReadonlyMap<EntryPath, Seen>
}

interface TicketEventParts {
  events: Pick<EventSink, 'publish'>
  /** Die Konfiguration des Workflows der Umgebung (`workflowConfigOf`). */
  configOf(environmentPath: AbsolutePath): Promise<WorkflowConfig>
  log: Pick<Logger, 'error'>
}

const asColumn = (id: string) => v.safeParse(columnId, id)

export function createTicketEventSource({ events, configOf, log }: TicketEventParts) {
  const baselines = new Map<AbsolutePath, Baseline>()
  const queues = new Map<AbsolutePath, Promise<void>>()

  function compare(environment: AbsolutePath, before: Baseline, after: WorkflowSnapshot, config: WorkflowConfig) {
    for (const ticket of after.tickets) {
      const earlier = before.tickets.get(ticket.path)
      if (!earlier) {
        events.publish('ticket.created', { environment, ticket: ticket.path })
        continue
      }
      if (earlier.hash === ticket.hash) continue
      const from = asColumn(columnOf(earlier, config))
      const to = asColumn(columnOf(ticket, config))
      if (from.success && to.success && from.output !== to.output)
        events.publish('ticket.moved', { environment, ticket: ticket.path, from: from.output, to: to.output })
      else events.publish('ticket.changed', { environment, ticket: ticket.path })
    }
  }

  async function step(environment: AbsolutePath, snapshot: WorkflowSnapshot): Promise<void> {
    if (snapshot.problem) return
    const before = baselines.get(environment)
    const tickets = new Map(snapshot.tickets.map(({ path, status, stage, hash }) => [path, { status, stage, hash }]))
    baselines.set(environment, { root: snapshot.root, tickets })
    if (!before || before.root !== snapshot.root) return
    try {
      const config = await configOf(environment)
      // Vergessen, während die Konfiguration gelesen wurde: Das Fenster ist zu.
      if (baselines.get(environment)?.tickets !== tickets) return
      compare(environment, before, snapshot, config)
    } catch (error) {
      log.error('Ereignisse der Tickets', error)
    }
  }

  return {
    /** Ein neuer Stand des Boards der Umgebung; fertig, wenn er verglichen ist. */
    observe(environment: AbsolutePath, snapshot: WorkflowSnapshot): Promise<void> {
      const next = (queues.get(environment) ?? Promise.resolve()).then(() => step(environment, snapshot))
      queues.set(environment, next)
      void next.then(() => {
        if (queues.get(environment) === next) queues.delete(environment)
      })
      return next
    },
    /** Das letzte Fenster der Umgebung ist zu: Der nächste Stand beginnt neu. */
    forget(environment: AbsolutePath): void {
      baselines.delete(environment)
    }
  }
}
