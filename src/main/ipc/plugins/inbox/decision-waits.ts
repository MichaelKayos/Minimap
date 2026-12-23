/**
 * Die blockierende Frage des Agenten eines Autopilot-Laufs (agent-driven-interactions/22, Q94): Wartet die Session
 * eines offenen Ticketlaufs mit `wait_for_response` auf ihre Entscheidungsseite, meldet die Inbox den Lauf beim
 * Koordinator an (`autopilotDecisions.wait`). Er hält die Session an, sobald ihr Zug endet, und setzt sie nach der
 * Antwort einmal fort. Bekommt der Agent die Antwort im offenen Warten selbst, endet der Lauf ohne Anhalten.
 *
 * Woher die Angaben kommen: Session und Umgebung aus dem Grant des Aufrufs, die Seite aus dem Buch, Ticket, Start und
 * Worktree aus dem Verlauf des Autopiloten. Der Agent benennt kein Tor. Freigabe ist jede gesendete Antwort der
 * gezeigten Fassung (`anyAnswer`), auch eigener Text: Eine Frage hat kein festes Antwortfeld (eigenes Schema,
 * Kurztyp, freier Text), und der Agent soll weiterarbeiten, sobald der Nutzer geantwortet hat. Ablehnung, Ablauf und
 * Schließen geben nicht frei. Informationsseiten, Quiz und Berichte warten nicht auf eine Entscheidung.
 */
import type { AutopilotRunView } from '../../../../shared/autopilot/runs'
import * as v from 'valibot'
import type { AbsolutePath } from '../../../../shared/brands'
import type { createAutopilotDecisions } from '../../../agent-inbox'
import type { InteractionWait } from '../../../ports/interaction-controller'
import type { Logger } from '../../../ports/logger'

type Coordinator = Pick<ReturnType<typeof createAutopilotDecisions>, 'wait' | 'answered'>

interface DecisionWaitParts {
  coordinator: Coordinator
  /** Die Läufe des Autopiloten der Umgebung (`autopilot.stateOf(...).runs`). */
  runsOf(environment: AbsolutePath): readonly AutopilotRunView[]
  log: Pick<Logger, 'error'>
}

/** Umgebung und Worktree kommen aus Grant und Verlauf: als Pfad markiert erst nach der Prüfung. */
const pathSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4_096), v.brand('AbsolutePath'))
const pathOf = (value: string | undefined) => {
  const parsed = v.safeParse(pathSchema, value)
  return parsed.success ? parsed.output : undefined
}

/** Offen, auch während er auf eine frühere Entscheidung wartet: Die nächste Frage meldet ihn wieder an. */
const OPEN: readonly AutopilotRunView['result'][] = ['running', 'needs-you', 'deciding']

/** Der offene Ticketlauf der Session mit Worktree; ohne ihn ist es keine Frage des Autopiloten. */
function openRunOf(runs: readonly AutopilotRunView[], sessionId: string) {
  return runs.find(
    (run) => run.sessionId === sessionId && run.end === undefined && OPEN.includes(run.result) && run.worktree
  )
}

export function autopilotDecisionWaits({ coordinator, runsOf, log }: DecisionWaitParts) {
  async function observe({ kind, caller, interaction }: InteractionWait): Promise<void> {
    if (interaction.purpose !== 'decision' || interaction.mode === 'informational') return
    const root = pathOf(caller.environmentId)
    if (!root) return
    if (kind === 'answered') return coordinator.answered(root, caller.sessionId, interaction.id)
    const run = openRunOf(runsOf(root), caller.sessionId)
    const cwd = pathOf(run?.worktree)
    if (!run || !cwd) return
    await coordinator.wait(root, {
      ticket: run.ticket,
      // Der Start des Ticketlaufs: Wartet dieselbe Session wieder auf dieselbe Seite, ist der Lauf schon bekannt.
      startedAt: run.start,
      checkout: null,
      cwd,
      sessionId: caller.sessionId,
      actor: caller.principal,
      interactionId: interaction.id,
      release: { anyAnswer: true }
    })
  }
  return (wait: InteractionWait): void =>
    void observe(wait).catch((error: unknown) => log.error('Autopilot-Entscheidung anmelden', error))
}
