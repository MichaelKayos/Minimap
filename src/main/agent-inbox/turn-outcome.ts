/** Der Ereignisstrom eines Turns: von den Ereignissen des Anbieters zum einen Ausgang, den die Zustellung kennt. */
import * as v from 'valibot'
import type { DeliveryReason } from '../../shared/agent-inbox/delivery'
import { turnEventSchema, type TurnDecision, type TurnEvent, type TurnInput } from '../../shared/agent-provider'
import type { SessionId } from '../../shared/brands'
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
  try {
    let permissionRequired = false
    for await (const candidate of turns.startTurn(input, signal)) {
      const decoded = v.safeParse(turnEventSchema, candidate)
      if (!decoded.success) return { reason: 'invalid-result' }
      const event = decoded.output
      if (event.kind === 'text-delta' && !signal.aborted) onText(event.text)
      if (event.kind === 'permission-required') permissionRequired = true
      if (event.kind === 'session-bound' && input.session.kind === 'new') {
        onSessionBound?.(event.sessionId)
        continue
      }
      const ended = terminalOutcome(event, input.session.id, permissionRequired)
      if (ended) return ended
    }
  } catch {
    // Der Prozess könnte bereits begonnen haben. Denselben Auftrag nicht von selbst wiederholen.
  }
  return { reason: 'unclear' }
}

function terminalOutcome(event: TurnEvent, id: SessionId, permissionRequired: boolean): TurnOutcome | undefined {
  if (event.kind === 'session-bound' && event.sessionId !== id) return { reason: 'unclear' }
  if (event.kind === 'result') {
    const { decision, sessionEnded } = event
    return { ...(permissionRequired ? { reason: 'permission-required' } : { decision }), sessionEnded }
  }
  if (event.kind === 'failure') return { reason: event.reason, sessionEnded: event.sessionEnded }
  return undefined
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
