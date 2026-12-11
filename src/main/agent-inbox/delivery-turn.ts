import * as v from 'valibot'
import { turnEventSchema, type TurnDecision, type TurnInput } from '../../shared/agent-provider'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { AgentProfile, InboxMessage } from '../../shared/agent-inbox/model'
import type { DeliveryReason, DeliveryStatus } from '../../shared/agent-inbox/delivery'
import type { DeliveryRecord } from './delivery-journal'
import type { AgentProvider, AgentTurns } from '../ports/agent-provider'

export type TurnOutcome = { decision: TurnDecision } | { reason: DeliveryReason }

export async function collectTurn(
  turns: AgentTurns,
  input: TurnInput,
  signal: AbortSignal,
  onText: (chunk: string) => void
): Promise<TurnOutcome> {
  try {
    let permissionRequired = false
    for await (const candidate of turns.startTurn(input, signal)) {
      const decoded = v.safeParse(turnEventSchema, candidate)
      if (!decoded.success) return { reason: 'invalid-result' }
      const event = decoded.output
      if (event.kind === 'session-bound' && event.sessionId !== input.session.id) return { reason: 'unclear' }
      if (event.kind === 'text-delta' && !signal.aborted) onText(event.text)
      if (event.kind === 'permission-required') permissionRequired = true
      if (event.kind === 'result') {
        return permissionRequired ? { reason: 'permission-required' } : { decision: event.decision }
      }
      if (event.kind === 'failure') return { reason: event.reason }
    }
  } catch {
    // Der Prozess könnte bereits begonnen haben. Denselben Auftrag nicht von selbst wiederholen.
  }
  return { reason: 'unclear' }
}

export type InboxAnswer = {
  id: string
  message: InboxMessage
  profile: AgentProfile
  decision: Exclude<TurnDecision, { kind: 'no_reply' }>
}

export interface DeliveryRuntime {
  provider: Pick<AgentProvider, 'turns' | 'authStatus'>
  writeAnswer?(root: AbsolutePath, answer: InboxAnswer): Promise<{ ok: true } | { reason: 'failed' | 'unauthorized' }>
  sessionBusy?(id: SessionId): Promise<boolean>
  now(): number
  uuid(): string
}

export type Stop = 'user' | 'shutdown' | 'timeout'

type FinalTurn = { status: DeliveryStatus; reason?: DeliveryReason }
type FinishedTurn = {
  root: AbsolutePath
  row: DeliveryRecord
  outcome: TurnOutcome
  profile: AgentProfile
  current: AgentProfile | undefined
  message: InboxMessage
  stop: Stop | undefined
}

export async function finalizeTurn(
  runtime: Pick<DeliveryRuntime, 'writeAnswer'>,
  turn: FinishedTurn
): Promise<FinalTurn> {
  const { stop, outcome } = turn
  if (stop === 'user' && 'reason' in outcome && outcome.reason === 'canceled')
    return { status: 'canceled', reason: 'canceled' }
  if (stop) return { status: 'uncertain', reason: stop === 'timeout' ? 'timeout' : 'interrupted' }
  if ('decision' in outcome) return writeDecision(runtime, turn, outcome.decision)
  const ambiguous = outcome.reason === 'unclear' || outcome.reason === 'timeout' || outcome.reason === 'canceled'
  return { status: ambiguous ? 'uncertain' : 'failed', reason: outcome.reason }
}

async function writeDecision(
  runtime: Pick<DeliveryRuntime, 'writeAnswer'>,
  { root, row, profile, current, message }: FinishedTurn,
  decision: TurnDecision
): Promise<FinalTurn> {
  if (decision.kind === 'no_reply') return { status: 'completed' }
  const target =
    decision.kind === 'delegate' ? decision.target : decision.kind === 'request_human' ? 'human:owner' : message.from
  const invalidDelegation =
    decision.kind === 'delegate' && (!target.startsWith('agent:') || target === 'agent:' + row.recipient)
  if (invalidDelegation || !profile.allowedTargets.includes(target) || !current?.allowedTargets.includes(target))
    return { status: 'failed', reason: 'unauthorized' }
  const saved = await runtime
    .writeAnswer?.(root, { id: row.responseId, message, profile, decision })
    .catch(() => ({ reason: 'failed' }) as const)
  if (saved && 'ok' in saved) return { status: 'completed' }
  if (saved?.reason === 'unauthorized') return { status: 'failed', reason: 'unauthorized' }
  return { status: 'uncertain', reason: 'answer-unconfirmed' }
}
