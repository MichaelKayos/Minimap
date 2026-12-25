/**
 * Port „Entscheidungsläufe des Autopiloten“ (agent-driven-interactions/22, Q47): Gegenstück zu
 * `AutopilotQuestionRuns` für eine benannte Entscheidung der Interaktionsseiten. Ein Ticketlauf des Autopiloten in
 * einer Hintergrund-Session wartet auf die Entscheidung `interactionId`; der Koordinator hält die Session an, sobald
 * ihr Zug endet, und setzt sie erst nach einer Freigabe fort. Die Zuordnung kommt aus einem bekannten Lauf des
 * Autopiloten, nie aus der Seite oder dem Agenten.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { RunRefusal } from '../../shared/cli-calls/types'
import type { AttachId } from '../../shared/claude/claude-cli'
import type { DecisionRelease } from '../../shared/interactions/decision-release'

/** `delivered`: Der Agent bekam die Antwort selbst, im offenen `wait_for_response`; kein Anhalten, kein Fortsetzen. */
type AutopilotDecisionPhase =
  | 'active'
  | 'holding'
  | 'waiting'
  | 'resuming'
  | 'resumed'
  | 'delivered'
  | 'refused'
  | 'uncertain'

export interface AutopilotDecisionRun {
  ticket: string
  startedAt: number
  checkout: string | null
  cwd: AbsolutePath
  sessionId: SessionId
  actor: string
  interactionId: string
  release: DecisionRelease
  phase: AutopilotDecisionPhase
  stoppedId?: AttachId | undefined
  /** Ergebnisse, die nicht (mehr) freigeben: die beim Beginn des Wartens schon geltende Freigabe, frühere Runden. */
  spent?: readonly string[] | undefined
  /** Die Freigabe, mit der der Lauf fortgesetzt wird; vor dem Prozessstart gespeichert. */
  released?: { eventId: string; version: number } | undefined
  /** Warum die Entscheidung den Lauf nicht freigibt; die Session bleibt angehalten. */
  refused?: string | undefined
  /** Wann die Session fortgesetzt wurde: Bis die Liste sie als arbeitend zeigt, vergeht noch etwas. */
  resumedAt?: number | undefined
  /** Bei `uncertain`: Der Auftrag ging sicher nicht hinaus, und warum (cli-aufrufe/53). */
  failure?: RunRefusal | undefined
}

/** Ein beendeter Lauf: fortgesetzt, selbst zugestellt, abgelehnt oder unklar; jeder andere wartet noch. */
export const finishedDecision = (run: Pick<AutopilotDecisionRun, 'phase'>): boolean =>
  run.phase === 'resumed' || run.phase === 'delivered' || run.phase === 'refused' || run.phase === 'uncertain'

type Change = Pick<
  Partial<AutopilotDecisionRun>,
  'phase' | 'stoppedId' | 'released' | 'refused' | 'resumedAt' | 'failure'
>

/** Was der Autopilot beim Anmelden nennt; Phase und verbrauchte Ergebnisse setzt der Speicher. */
export type AutopilotDecisionRequest = Pick<
  AutopilotDecisionRun,
  'ticket' | 'startedAt' | 'checkout' | 'cwd' | 'sessionId' | 'actor' | 'interactionId' | 'release'
>

/** `known`: Derselbe Lauf (Session, Interaktion, Start) war schon angemeldet; sein Stand bleibt, wie er ist. */
type AutopilotDecisionRegistration = 'registered' | 'known' | 'unavailable'

export interface AutopilotDecisionRuns {
  /** Die bekannten Entscheidungsläufe der Umgebung. */
  list(root: AbsolutePath): Promise<readonly AutopilotDecisionRun[]>
  /** Atomar nur, wenn der gespeicherte Lauf noch genau `expected` ist. */
  update(root: AbsolutePath, expected: AutopilotDecisionRun, change: Change): Promise<boolean>
  /**
   * Meldet einen Lauf an, atomar und wiederholbar: Ein schon bekannter Lauf bleibt unverändert, ein neuer beginnt
   * in `active` und übernimmt als `spent` jede Freigabe, die frühere Läufe derselben Interaktion verbraucht haben.
   */
  register(root: AbsolutePath, request: AutopilotDecisionRequest): Promise<AutopilotDecisionRegistration>
}
