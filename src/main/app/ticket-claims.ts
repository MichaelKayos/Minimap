/**
 * Die Reservierung eines Tickets im Hauptprozess (workflows/28), eine Instanz für Autopilot und Workflow-Auslöser;
 * die beiden kennen einander nicht. Sie gilt nur für den Start selbst. Danach belegt der Lauf das Ticket mit dem,
 * was ohnehin gespeichert ist: der Workflow-Lauf mit dem Laufjournal, der Lauf des Autopiloten mit seinem Verlauf
 * und seiner Session. So endet der Anspruch mit dem Lauf, gilt über einen Neustart hinaus und bleibt nie liegen.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { PathPlatform } from '../../shared/path-containment'
import { ticketKey } from '../../shared/workflow/ticket-claim'
import type { Autopilot } from '../autopilot'
import type { ClaudeStatusKeeper } from '../claude-check'
import type { ClaimTicket, TicketClaims } from '../ports/ticket-claims'
import type { WorkflowProfile } from '../ports/workflow-profile'
import { ticketInJournal } from '../workflows'

export function createTicketClaims(workflows: WorkflowProfile, platform: PathPlatform): TicketClaims {
  const starting = new Set<string>()
  return {
    claim(environment, ticket) {
      const key = ticketKey(environment, ticket, platform)
      if (starting.has(key)) return { reason: 'held' }
      const holder = ticketInJournal(workflows, environment, ticket, platform)
      if (holder) return { reason: holder }
      starting.add(key)
      let own = true
      return {
        // Ein zweites `dispose` darf die Reservierung des Nächsten nicht lösen.
        dispose() {
          if (own) starting.delete(key)
          own = false
        }
      }
    }
  }
}

/** Liegt auf diesem Rechner kein Claude? Eine laufende Prüfung wird abgewartet; danach steht die Antwort fest. */
async function withoutClaude(claude: Pick<ClaudeStatusKeeper, 'status' | 'recheck'>): Promise<boolean> {
  const now = claude.status()
  const status = now.state === 'checking' ? await claude.recheck() : now
  return status.state === 'failed' && status.fix.kind === 'install'
}

/**
 * Der Anspruch eines Workflow-Auslösers: erst reservieren, dann fragen, ob der Autopilot, eine lebende Session, ein
 * anderer Rechner oder ein Autopilot ohne Fenster das Ticket hält (`ticketHeld`). In dieser Reihenfolge kann
 * währenddessen kein Start des Autopiloten dieser App beginnen. Lässt sich der Stand nicht lesen, ist er unbekannt: Es
 * könnte jemand am Ticket arbeiten, aber sicher ist es nicht. Ohne Claude auf dem Rechner wird er nie bekannt, dort
 * kann aber auch keine Session davon laufen: Dann zählen nur die Chats der App.
 */
export function workflowTicketClaim(
  claims: TicketClaims,
  autopilot: Pick<Autopilot, 'ticketHeld'>,
  claude: Pick<ClaudeStatusKeeper, 'status' | 'recheck'>
) {
  return async (environment: AbsolutePath, ticket: string): ReturnType<ClaimTicket> => {
    const claim = claims.claim(environment, ticket)
    if ('reason' in claim) return { reason: claim.reason === 'held' ? 'held' : 'unknown' }
    const state = await autopilot
      .ticketHeld(environment, ticket, () => withoutClaude(claude))
      .catch(() => 'unknown' as const)
    if (state === 'free') return claim
    claim.dispose()
    return { reason: state }
  }
}
