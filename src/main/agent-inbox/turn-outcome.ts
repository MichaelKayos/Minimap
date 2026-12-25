/** Vom Ende eines Turns (`readTurn`) zum einen Ausgang, den die Zustellung kennt, samt dem neuen Anlauf. */
import type { DeliveryReason } from '../../shared/agent-inbox/delivery'
import type { TurnDecision, TurnInput } from '../../shared/agent-provider'
import type { SessionId } from '../../shared/brands'
import { readTurn } from '../../shared/turn-reader'
import type { AgentTurns } from '../ports/agent-provider'

/** `sessionEnded`: Der Anbieter hat die Session nach dem Turn verworfen (agent-inbox/61). */
export type TurnOutcome = ({ decision: TurnDecision } | { reason: DeliveryReason }) & {
  sessionEnded?: true | undefined
}

/** Liest einen Turn des Anbieters bis zu seinem Ergebnis; ohne eindeutiges Ende bleibt er `unclear`. */
export async function collectTurn(
  turns: AgentTurns,
  input: TurnInput,
  signal: AbortSignal,
  onText: (chunk: string) => void,
  onSessionBound?: (sessionId: SessionId) => void
): Promise<TurnOutcome> {
  const read = await readTurn(() => turns.startTurn(input, signal), input.session, {
    // Nach dem Abbruch zeigt niemand mehr Text.
    onText: (chunk) => {
      if (!signal.aborted) onText(chunk)
    },
    onSessionBound
  })
  return 'reason' in read ? read : { ...read.end, sessionEnded: read.sessionEnded }
}

/** Der neue Anlauf ohne die verlorene Session, mit dem Anbieter seines Kontos. */
export interface RebuiltTurn {
  turns: AgentTurns
  input: TurnInput
}

/** Wie `collectTurn`; ist die fortgesetzte Session verloren, genau ein neuer Anlauf ohne sie. */
export async function collectWithRebuild(
  turns: AgentTurns,
  input: TurnInput,
  signal: AbortSignal,
  onText: (chunk: string) => void,
  rebuild: () => Promise<RebuiltTurn | undefined>,
  onSessionBound?: (sessionId: SessionId) => void
): Promise<TurnOutcome> {
  const outcome = await collectTurn(turns, input, signal, onText, onSessionBound)
  if (input.session.kind !== 'resume' || !('reason' in outcome) || outcome.reason !== 'session-not-found')
    return outcome
  const next = await rebuild()
  return next && !signal.aborted ? collectTurn(next.turns, next.input, signal, onText, onSessionBound) : outcome
}
