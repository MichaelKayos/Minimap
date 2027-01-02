import * as v from 'valibot'
import { turnEventSchema } from '../../shared/agent-provider'
import type { AbsolutePath } from '../../shared/brands'
import type { TurnInput, TurnEvent } from '../../shared/agent-provider'
import type { SessionEndReason } from '../../shared/sessions/session-record'
import type { AgentTurns, TurnGuard } from './agent-provider'

export type TurnSource = 'inbox' | 'assistant' | 'autopilot' | 'thought' | 'routine'
export type BeginTurn = (
  source: TurnSource,
  provider: string,
  cwd: AbsolutePath,
  environment?: AbsolutePath,
  turn?: Pick<TurnInput, 'agentId' | 'session' | 'ephemeral'> & Partial<Pick<TurnInput, 'threadId' | 'deliveryId'>>
) => ((reason: SessionEndReason) => void) | { reason: 'storage' | 'busy' }

function wrongBinding(source: TurnSource, session: TurnInput['session'], id: string, bound: boolean) {
  if ((session.kind === 'resume' || source === 'assistant') && session.id !== id) return true
  return bound && (source === 'assistant' || source === 'autopilot')
}

function resultOf(
  event: TurnEvent,
  session: TurnInput['session'],
  source: TurnSource,
  bound: boolean
): SessionEndReason {
  if (!v.is(turnEventSchema, event)) return 'failed'
  if (event.kind === 'failure' || event.kind === 'permission-required') return 'failed'
  if (event.kind === 'session-bound' && wrongBinding(source, session, event.sessionId, bound)) return 'failed'
  if (event.kind !== 'result') return 'connection-lost'
  return resultReason(event, source, bound)
}

function resultReason(
  event: Extract<TurnEvent, { kind: 'result' }>,
  source: TurnSource,
  bound: boolean
): SessionEndReason {
  if (source === 'assistant' && (!bound || event.decision.kind !== 'reply')) return 'failed'
  if (source === 'autopilot' && !bound) return 'failed'
  if (source === 'routine' && event.decision.kind !== 'reply') return 'failed'
  if (source === 'thought' && !['reply', 'request_human'].includes(event.decision.kind)) return 'failed'
  return 'exited'
}

/** Konto und Freigabe reichen den Aufruf durch. Nur die letzte Bindung vor dem Adapter eröffnet den Lauf. */
export function harnessTurn(
  turns: AgentTurns,
  input: TurnInput,
  signal: AbortSignal,
  binding?: { begin: BeginTurn; provider: string; source: TurnSource; environment?: AbsolutePath | undefined },
  mayStart?: TurnGuard
): AsyncIterable<TurnEvent> {
  if (!binding) return turns.startTurn(input, signal, mayStart)
  return tracked(binding)

  async function* tracked({
    begin,
    source,
    provider,
    environment
  }: NonNullable<typeof binding>): AsyncGenerator<TurnEvent> {
    const finish = begin(source, provider, input.cwd, environment, input)
    if (typeof finish !== 'function') {
      yield { kind: 'failure', reason: finish.reason === 'busy' ? 'session-busy' : finish.reason }
      return
    }
    let bound = false
    let reason: SessionEndReason = 'connection-lost'
    try {
      for await (const event of turns.startTurn(input, signal, mayStart)) {
        if (reason !== 'failed') {
          reason = signal.aborted ? 'stopped' : resultOf(event, input.session, source, bound)
        }
        if (event.kind === 'session-bound') bound = true
        yield event
      }
    } catch (error) {
      reason = 'failed'
      throw error
    } finally {
      finish(signal.aborted && reason === 'connection-lost' ? 'stopped' : reason)
    }
  }
}
