import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import type { AgentProvider, AgentTurns } from '../ports/agent-provider'
import { turnEventSchema, type TurnEvent, type TurnFailureReason, type TurnInput } from '../../shared/agent-provider'
import { sessionIdFrom, type AbsolutePath, type SessionId } from '../../shared/brands'
import { isCallRefusal } from '../../shared/cli-calls/types'
import { measure } from '../../shared/prompts/clip'
import { hasCredentials } from '../../shared/util/credentials'
export interface ReplyPorts {
  provider: Pick<AgentProvider, 'turns'> | undefined
  lease<T>(sessionId: SessionId, work: () => Promise<T>): Promise<T | undefined>
}
const invalid = { reason: 'invalid' } as const
const denied = { reason: 'denied' } as const
const cancelled = { reason: 'cancelled' } as const
const failed = { reason: 'failed' } as const
const auth = { reason: 'auth' } as const
const tooLarge = { reason: 'too-large' } as const
/**
 * Grenze der Prompts nur lesender Antworten (Studio, Workflow-Assistent; cli-aufrufe/22), gemessen wie im Schutzsatz
 * (`measure`, UTF-8-Bytes): 60 000 wie bisher; der Anbieter ergänzt vor der Grenze von 64 KiB noch seinen Kontext.
 * Nur die Grenze: Die übrigen Prüfungen von `guardText` (etwa C1-Steuerzeichen, die `JSON.stringify` stehen lässt)
 * würden heute gültige Prompts abweisen. Darüber heißt es `too-large`, wie beim Agenten-Turn selbst (Entscheidung P6).
 */
const REPLY_LIMIT_BYTES = 60000
/**
 * Begann der Turn gar nicht erst, behält der Grund sein Wort (P6, cli-aufrufe/53); fehlt die Anmeldung, die der Turn
 * selbst prüft, heißt es `auth`; jeder andere Fehler heißt `failed`.
 */
function failureOf(reason: TurnFailureReason) {
  if (isCallRefusal(reason)) return { reason }
  return reason === 'signed-out' ? auth : failed
}
function acceptEvent(event: TurnEvent, bound: boolean, id: SessionId) {
  switch (event.kind) {
    case 'session-bound':
      return !bound && event.sessionId === id ? true : invalid
    case 'permission-required':
      return denied
    case 'failure':
      return failureOf(event.reason)
    case 'result':
      return bound && event.decision.kind === 'reply' ? { body: event.decision.body } : invalid
    case 'started':
    case 'usage':
    case 'text-delta':
      return bound
  }
}

async function reply(turns: AgentTurns, input: TurnInput, signal: AbortSignal) {
  let bound = false
  for await (const raw of turns.startTurn(input, signal)) {
    if (signal.aborted) return cancelled
    const result = v.safeParse(turnEventSchema, raw)
    if (!result.success) return invalid
    const accepted = acceptEvent(result.output, bound, input.session.id)
    if (typeof accepted !== 'boolean') return accepted
    bound = accepted
  }
  return failed
}

async function turn(
  ports: ReplyPorts,
  environment: AbsolutePath,
  agentId: string,
  prompt: string,
  signal: AbortSignal,
  allow?: () => Promise<boolean>
) {
  const turns = ports.provider?.turns
  if (!turns) return { reason: 'unavailable' } as const
  if (allow && !(await allow())) return denied
  const id = sessionIdFrom(randomUUID())
  if (!id || signal.aborted) return cancelled
  const input: TurnInput = {
    cwd: environment,
    threadId: id,
    agentId,
    deliveryId: id,
    runId: id,
    session: { kind: 'new', id },
    prompt,
    capabilityProfile: 'read-only',
    deadline: Date.now() + 120000
  }
  const response = await ports.lease(id, () => reply(turns, input, signal))
  if (!response || signal.aborted) return cancelled
  if ('reason' in response) return response
  if (hasCredentials(response.body)) return { reason: 'sensitive' } as const
  return response
}

export async function readOnlyReply(
  ports: ReplyPorts,
  environment: AbsolutePath,
  agentId: string,
  prompt: string,
  signal: AbortSignal,
  allow?: () => Promise<boolean>
) {
  if (measure(prompt, 'bytes') > REPLY_LIMIT_BYTES) return tooLarge
  if (hasCredentials(prompt)) return { reason: 'sensitive' } as const
  try {
    return await turn(ports, environment, agentId, prompt, signal, allow)
  } catch {
    return signal.aborted ? cancelled : failed
  }
}
