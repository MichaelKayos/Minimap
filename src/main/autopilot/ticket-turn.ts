import { randomUUID } from 'node:crypto'
import { sessionIdFrom, type AbsolutePath, type SessionId } from '../../shared/brands'
import type { TurnEvent } from '../../shared/agent-provider'
import type { StartInput } from '../../shared/sessions/provider-io'
import type { AgentTurns } from '../ports/agent-provider'
import type { Disposable } from '../ports/disposable'

export interface TicketTurns {
  turnsFor?(instanceId: string): AgentTurns | undefined
  turnSignal?: AbortSignal
  reserveTurn?(id: SessionId): Disposable | undefined
}

/** Kein Fenster muss eine PTY öffnen. Nur die vom Anbieter bestätigte ID darf ins Ticket. */
export async function ticketTurn(
  deps: TicketTurns,
  cwd: AbsolutePath,
  ticket: string,
  input: StartInput,
  permitted: () => Promise<boolean>
) {
  const agentId = input.providerId
  const turns = agentId && deps.turnsFor?.(agentId)
  if (!turns || !input.prompt || !(await permitted())) return
  const runId = randomUUID()
  const abort = new AbortController()
  const signal = deps.turnSignal ? AbortSignal.any([abort.signal, deps.turnSignal]) : abort.signal
  const events = turns.startTurn(
    {
      agentId,
      threadId: ticket,
      deliveryId: runId,
      runId,
      cwd,
      prompt: input.prompt,
      session: { kind: 'new', id: sessionIdFrom(runId)! },
      capabilityProfile: 'edit',
      model: input.model,
      effort: input.effort,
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
) {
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
      if (event.kind === 'result' && !signal.aborted) return bound
      if (event.kind === 'failure') return
    }
  } finally {
    abort.abort()
    lease?.dispose()
  }
}
