import { holdAtLimit } from '../../shared/autopilot/run-limit'
import { autopilotQueue } from '../../shared/autopilot/queue'
import { SETTLE_MS } from '../../shared/autopilot/watch'
import type { AbsolutePath } from '../../shared/brands'
import { ticketWorktreeAmong } from '../../shared/git/worktree-preselect'
import { SETUP_TIMEOUT_MS } from '../../shared/git/worktree-setup'
import type { Session } from '../../shared/session'
import type { Ticket, WorkflowConfig, WorkflowSnapshot } from '../../shared/workflow/model'
import { ticketKey } from '../../shared/workflow/ticket-claim'
import type { AutopilotDependencies } from './watcher-dependencies'

type ForeignParts = Pick<AutopilotDependencies, 'store' | 'runs' | 'worktreesOf' | 'now' | 'platform'>

interface Stand {
  workflow: WorkflowConfig
  board: WorkflowSnapshot
  sessions: readonly Session[]
}

/**
 * Könnte ein Autopilot in einem anderen Prozess (`minimap autopilot`, ADR 0030) das Ticket gerade starten
 * (workflows/28)? Seine Reservierung liegt nur in seinem Speicher; sein Start steht erst danach im Verlauf und im
 * Gedächtnis, die beide Prozesse lesen. Er hält die Sperre des Ordners, solange er lebt. Damit ein Workflow darauf
 * nicht ewig wartet, zählt sie nur, wenn beides gilt:
 *
 * - Er würde das Ticket abholen: dieselbe Warteschlange aus der gespeicherten Konfiguration, nicht angehalten, kein
 *   gemerkter Fehlstart, kein Stopp an der Grenze.
 * - Er könnte noch dabei sein: höchstens `SETTLE_MS` nach der ersten Frage, oder das Ticket hat einen Worktree, der
 *   jünger ist als die Frist eines Vorbereitungsbefehls. Mehrere Befehle zusammen können länger dauern; dann kann ein
 *   Workflow dazwischenkommen. Beide Fristen laufen ab, auch wenn er das Ticket nie nimmt (offline,
 *   ausgelastet, Prüfbremse); das alles sieht dieser Prozess nicht.
 */
export function foreignStarts(deps: ForeignParts, elsewhere: (root: AbsolutePath) => boolean) {
  /** Wann je Ticket zuerst gefragt wurde; nach zwei Fristen gilt die Frage als neue. */
  const asked = new Map<string, number>()

  function picks(root: AbsolutePath, ticket: Ticket, { workflow, board, sessions }: Stand): boolean {
    const memory = deps.store.memory(root)
    if (memory.paused || memory.failures.some((failed) => failed.ticket === ticket.path)) return false
    const queue = autopilotQueue({
      workflow,
      autopilot: deps.store.config(root),
      features: board.features,
      tickets: board.tickets,
      doneInMain: board.doneInMain,
      worktrees: deps.worktreesOf(root) ?? [],
      sessions
    })
    return holdAtLimit(queue, deps.runs.runs(root)).pickable.some((one) => one.ticket.path === ticket.path)
  }

  function recent(root: AbsolutePath, ticket: Ticket): boolean {
    const now = deps.now()
    const worktree = ticketWorktreeAmong(deps.worktreesOf(root) ?? [], ticket)
    if (worktree && now < worktree.since + SETUP_TIMEOUT_MS) return true
    const key = ticketKey(root, ticket.path, deps.platform)
    const first = asked.get(key)
    if (first === undefined || now >= first + 2 * SETTLE_MS) {
      asked.set(key, now)
      return true
    }
    return now < first + SETTLE_MS
  }

  return {
    mayStart: (root: AbsolutePath, ticket: Ticket, stand: Stand): boolean =>
      elsewhere(root) && picks(root, ticket, stand) && recent(root, ticket)
  }
}
