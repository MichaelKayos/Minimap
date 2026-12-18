import type { DeliverySnapshot } from '../../shared/agent-inbox/delivery'
import type { AgentProfile } from '../../shared/agent-profiles/model'

// Auch bei geschlossenem Desktop nehmen externe Postfächer Nachrichten an.
// Die Suche liest nur den vorhandenen Stand und führt keine Anbieterprobe aus.
export function agentAvailability(
  id: string,
  activation: AgentProfile['activation'] | 'mailbox',
  busy: boolean,
  desktop: boolean,
  status: DeliverySnapshot | undefined
) {
  if (busy) return 'busy'
  if (activation === 'mailbox') return 'available'
  if (activation === 'disabled') return activation
  if (status?.settings.paused || status?.pausedAgents?.includes(id)) return 'paused'
  if (
    !desktop ||
    status?.journalAvailable === false ||
    status?.authStatus === 'signed-out' ||
    status?.authStatus === 'unavailable'
  )
    return 'offline'
  return activation === 'manual' ? activation : 'available'
}
