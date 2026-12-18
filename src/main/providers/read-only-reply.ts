import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import type { AgentProvider, AgentTurns } from '../ports/agent-provider'
import { turnEventSchema, type TurnEvent, type TurnInput } from '../../shared/agent-provider'
import { sessionIdFrom, type AbsolutePath, type SessionId } from '../../shared/brands'
import { hasCredentials } from '../../shared/util/credentials'
export interface ReplyPorts {
  provider: Pick<AgentProvider, 'authStatus' | 'turns'> | undefined
  lease<T>(sessionId: SessionId, work: () => Promise<T>): Promise<T | undefined>
}
const invalid = { reason: 'invalid' } as const
const denied = { reason: 'denied' } as const
const cancelled = { reason: 'cancelled' } as const
const failed = { reason: 'failed' } as const
function acceptEvent(event: TurnEvent, bound: boolean, id: SessionId) {
  switch (event.kind) {
    case 'session-bound':
      return !bound && event.sessionId === id ? true : invalid
    case 'permission-required':
      return denied
    case 'failure':
      return failed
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
  const provider = ports.provider
  const turns = provider?.turns
  if (!provider || !turns) return { reason: 'unavailable' } as const
  if (allow && !(await allow())) return denied
  if (signal.aborted) return cancelled
  if ((await provider.authStatus()) !== 'signed-in') return { reason: 'auth' } as const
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
  // Der Anbieter ergänzt vor der Grenze von 64 KiB noch seinen Kontext.
  if (Buffer.byteLength(prompt, 'utf8') > 60000) return invalid
  if (hasCredentials(prompt)) return { reason: 'sensitive' } as const
  try {
    return await turn(ports, environment, agentId, prompt, signal, allow)
  } catch {
    return signal.aborted ? cancelled : failed
  }
}
