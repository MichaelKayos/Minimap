import type { AbsolutePath } from '../../../shared/brands'
import type { RunControl } from '../../../shared/contract/workflow-runs'
import { sameFolder, type PathPlatform } from '../../../shared/path-containment'
import { ticketKey } from '../../../shared/workflow/ticket-claim'
import { intercepted, type WorkflowRun } from '../../../shared/workflows/journal'
import { triggerOf } from '../../../shared/workflows/triggers'
import type { ClaimTicket } from '../../ports/ticket-claims'
import type { WorkflowProfile } from '../../ports/workflow-profile'

const ENDED = ['completed', 'stopped', 'cancelled', 'failed', 'rejected']
const OPEN = ['running', 'waiting', 'unknown']

/**
 * Hält der Lauf sein Ticket noch? Ja, solange eine seiner Aufgaben offen ist, auch nach Fehlschlag, Stoppen oder
 * Abbruch: Das Signal fordert ihr Ende nur an, und eine unklare Aufgabe kann noch schreiben, bis der Nutzer sie
 * abgleicht. Ohne offene Aufgabe hält ein Lauf, der noch weitergeht (wartend, angehalten, von einem Eingreifer oder
 * einem Hindernis aufgehalten). Ein `blocked` ohne jede Aufgabe geht nie weiter und hält nichts; ein Dienst-Test auch
 * nicht.
 */
function holds(run: WorkflowRun): boolean {
  const state = run.checkpoints.at(-1)?.state
  if (run.testNodeId || !state) return false
  if (state.pending.some(({ status }) => OPEN.includes(status))) return true
  if (state.status === 'blocked') return state.pending.length > 0 || intercepted(run) === 'held'
  return !ENDED.includes(state.status)
}

/** Das Ticket, auf das der Workflow des Laufs auslöst; nur um dieses geht es beim Anspruch. */
function ticketOf(run: WorkflowRun): string | undefined {
  const trigger = triggerOf(run.definition)
  return trigger?.kind === 'ticket' ? trigger.path : undefined
}

/**
 * Hält laut Laufjournal ein Lauf dieses Ticket, dessen Workflow auf das Ticket auslöst (workflows/28)? Das Journal
 * überdauert den Neustart. Ist es nicht lesbar, sperrt es (`journal`) nur Umgebungen mit einer Aktivierung auf
 * ein Ticket: Anderswo konnte kein Auslöser eines halten. Sind auch die Aktivierungen nicht lesbar, sperrt es überall.
 */
export function ticketInJournal(
  data: WorkflowProfile,
  environment: AbsolutePath,
  ticket: string,
  platform: PathPlatform
): 'held' | 'journal' | undefined {
  const local = (entry: { environment: string }) => sameFolder(entry.environment, environment, platform)
  const journal = data.runs.read()
  if ('reason' in journal) {
    const triggers = data.triggers.read()
    if ('reason' in triggers) return 'journal'
    const possible = triggers.value?.entries.some((entry) => local(entry) && entry.trigger.kind === 'ticket')
    return possible ? 'journal' : undefined
  }
  const key = ticketKey(environment, ticket, platform)
  const held = (journal.value?.runs ?? []).some((entry) => {
    const path = ticketOf(entry.run)
    return path !== undefined && local(entry) && ticketKey(environment, path, platform) === key && holds(entry.run)
  })
  return held ? 'held' : undefined
}

/** Der Grund für den Nutzer; ob ein Autopilot ohne Fenster gerade startet, ist für ihn auch nur „noch nicht bekannt“. */
const REFUSALS = {
  held: 'held',
  remote: 'ticket-remote',
  unknown: 'ticket-unknown',
  headless: 'ticket-unknown'
} as const

/**
 * Wiederholen und Neustart setzen einen Lauf in Gang, der sein Ticket nicht mehr hält: vorher den Anspruch holen wie
 * ein Auslöser. Ein Lauf, der es noch hält, fragt nicht; er stünde sich sonst selbst im Weg.
 */
export async function claimedControl<T>(
  claimTicket: ClaimTicket,
  kind: RunControl['kind'],
  run: WorkflowRun | undefined,
  apply: () => Promise<T>
): Promise<T | { reason: 'held' | 'ticket-remote' | 'ticket-unknown' }> {
  const ticket = run && !run.testNodeId && !holds(run) ? ticketOf(run) : undefined
  if (ticket === undefined || (kind !== 'retry' && kind !== 'restart')) return apply()
  const claim = await claimTicket(ticket)
  if ('reason' in claim) return { reason: REFUSALS[claim.reason] }
  return apply().finally(() => claim.dispose())
}
