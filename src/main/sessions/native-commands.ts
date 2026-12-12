import type { NativeEntry } from './native-store'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeReason } from '../../shared/sessions/native-values'

type Conversation = NativeEntry['conversation']

/** Nur ein bestätigter Start ist ein Beleg dafür, dass der Auftrag angenommen wurde. */
export function previousCommand(entry: NativeEntry, id: string): NativeReply<Conversation> | undefined {
  const refusal = entry.refusals?.find((item) => item.commandId === id)
  if (refusal) return { reason: refusal.reason }
  const turn = entry.conversation.history.find((item) => item.commandId === id)
  if (!turn) return
  return turn.events.some((event) => event.kind === 'started') ? { value: entry.conversation } : { reason: 'unclear' }
}

/** Bei einer eindeutigen Ablehnung bleibt nur der Beleg für die Anforderungs-ID zurück. */
export function refusedStart(entry: NativeEntry, reason: NativeReason): { reason: NativeReason } {
  const { history } = entry.conversation
  const turn = history.at(-1)
  if (!turn || turn.events.length || ['unclear', 'timeout', 'connection-lost', 'invalid-result'].includes(reason))
    return { reason: 'unclear' }
  history.pop()
  entry.refusals ??= []
  entry.refusals.push({ commandId: turn.commandId, reason })
  return { reason }
}
