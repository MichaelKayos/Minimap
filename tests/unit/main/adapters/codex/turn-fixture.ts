import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { absolutePath, sessionIdFrom } from '@src/shared/brands'

export const NEW = sessionIdFrom('00000000-0000-4000-8000-000000000001')!
export const turnInput = (change: Partial<TurnInput> = {}): TurnInput => ({
  cwd: absolutePath('C:/Repo/Projekt'),
  threadId: 'thread',
  agentId: 'agent',
  deliveryId: 'delivery',
  runId: 'run',
  session: { kind: 'new', id: NEW },
  prompt: 'Prüfe das.',
  capabilityProfile: 'read-only',
  deadline: Date.now() + 60_000,
  ...change
})

export async function collect(events: AsyncIterable<TurnEvent>): Promise<TurnEvent[]> {
  const all: TurnEvent[] = []
  for await (const event of events) all.push(event)
  return all
}
