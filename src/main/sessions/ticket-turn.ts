import { harnessTurn } from '../ports/harness-turn'
import { efforts } from '../../shared/agent-provider'
import { randomUUID } from 'node:crypto'
import { sessionIdFrom, type AbsolutePath, type SessionId } from '../../shared/brands'
import type { TurnEvent, TurnFailureReason } from '../../shared/agent-provider'
import type { FailureKind } from '../../shared/failure'
import { isCallRefusal } from '../../shared/cli-calls/types'
import type { StartInput } from '../../shared/sessions/provider-io'
import type { AgentTurns } from '../ports/agent-provider'
import type { Disposable } from '../ports/disposable'

export interface TicketTurns {
  turnsFor?(instanceId: string, environment: AbsolutePath): AgentTurns | undefined
  turnSignal?: AbortSignal
  reserveTurn?(id: SessionId): Disposable | undefined
}

type TicketTurnOutcome = { sessionId: SessionId } | { failure: FailureKind }
const failedTurn: TicketTurnOutcome = { failure: 'cli-failed' }
const outcomeOf = (sessionId: SessionId | undefined) => (sessionId ? { sessionId } : failedTurn)
/**
 * Was als Wort am Lauf stehen soll, behält seine Art: Der Lauf begann gar nicht erst (cli-aufrufe/53), oder das Konto
 * ist am Limit (mehrere-konten/10).
 */
const failureOf = (reason: TurnFailureReason) =>
  reason === 'rate-limited' || isCallRefusal(reason) ? { failure: reason } : failedTurn

/**
 * Kein Fenster muss eine PTY öffnen. Nur die vom Anbieter bestätigte ID darf ins Ticket. Sonst die Art des Fehlers:
 * `too-large`, wenn der Turn den Prompt als zu groß ablehnt (P6), ein Grund des Startdiensts wie `flag-unknown`
 * (cli-aufrufe/08), `rate-limited` am Limit des Kontos (mehrere-konten/10), jede andere als `cli-failed`.
 */
export async function ticketTurn(
  deps: TicketTurns,
  cwd: AbsolutePath,
  ticket: string,
  input: StartInput,
  permitted: () => Promise<boolean>,
  environment = cwd
): Promise<TicketTurnOutcome> {
  const agentId = input.providerId
  const turns = agentId && deps.turnsFor?.(agentId, environment)
  if (!turns || !input.prompt || !(await permitted())) return failedTurn
  const runId = randomUUID()
  const abort = new AbortController()
  const signal = deps.turnSignal ? AbortSignal.any([abort.signal, deps.turnSignal]) : abort.signal
  const events = harnessTurn(
    turns,
    {
      agentId,
      threadId: ticket,
      deliveryId: runId,
      runId,
      cwd,
      prompt: input.prompt,
      session: { kind: 'new', id: sessionIdFrom(runId)! },
      capabilityProfile: 'workspace',
      model: input.model,
      effort: efforts.find((item) => item === input.effort),
      deadline: Date.now() + 30 * 60_000
    },
    signal
  )
  return finishTurn(events, abort, signal, deps.reserveTurn)
}

async function finishTurn(
  events: AsyncIterable<TurnEvent>,
  abort: AbortController,
  signal: AbortSignal,
  reserve?: TicketTurns['reserveTurn']
): Promise<TicketTurnOutcome> {
  let bound: SessionId | undefined
  let lease: Disposable | undefined
  function bind(id: SessionId) {
    if (bound) return abort.abort()
    bound = id
    lease = reserve?.(id)
    if (!lease) abort.abort()
  }
  try {
    for await (const event of events) {
      if (event.kind === 'session-bound') bind(event.sessionId)
      if (event.kind === 'permission-required') abort.abort()
      if (event.kind === 'result' && !signal.aborted) return outcomeOf(bound)
      if (event.kind === 'failure') return failureOf(event.reason)
    }
  } finally {
    abort.abort()
    lease?.dispose()
  }
  return failedTurn
}
