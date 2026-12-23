/**
 * Der Port „Übergabe über die Agent Inbox“ (agent-driven-interactions/21, Q29, Q92), wie die Inbox ihn den
 * Interaktionsseiten über den Behälter gibt (`handoverInbox`). Empfänger sind Agenten der Inbox mit Claude Code, die
 * nicht abgeschaltet sind und schon eine Session haben: die ihres letzten Zugs. Nur dorthin kann eine Seite gehen,
 * denn nur ein Lauf mit Principal und Session bekommt den MCP-Server `minimap-interactions`. Zugestellt wird als neues
 * Gespräch der Art `handoff` an genau diesen Agenten; die Zustellung der Inbox entscheidet wie bei jeder Nachricht,
 * ob und wann ein Zug startet.
 */
import type { AbsolutePath, SessionId } from '../../../../shared/brands'
import type { DeliverySnapshot } from '../../../../shared/agent-inbox/delivery'
import { inboxProviderId, type InboxSnapshot } from '../../../../shared/agent-inbox/model'
import type { HandoverRecipient } from '../../../../shared/interactions/handover-preview'
import type { InboxThreadWriter } from '../../../agent-inbox'
import type { HandoverInbox } from '../../../ports/handover-inbox'

interface HandoverSources {
  /** Der Stand der Inbox einer Wurzel. */
  current(root: AbsolutePath): InboxSnapshot | undefined
  /** Die Zustellungen einer Wurzel mit den Sessions der Züge. */
  deliveries(root: AbsolutePath): Promise<Pick<DeliverySnapshot, 'deliveries'>>
  /** Die beschreibbare Wurzel zum Ordner; ohne Koordinator der Ordner selbst. */
  writable?(context: AbsolutePath): Promise<AbsolutePath | undefined>
  writer: Pick<InboxThreadWriter, 'create'>
}

/** Je Agent die Session seines letzten Zugs. */
function lastSessions({ deliveries }: Pick<DeliverySnapshot, 'deliveries'>): Map<string, SessionId> {
  const latest = new Map<string, { at: number; sessionId: SessionId }>()
  for (const { recipient, sessionId, updatedAt } of deliveries) {
    const known = latest.get(recipient)
    if (sessionId && (!known || updatedAt >= known.at)) latest.set(recipient, { at: updatedAt, sessionId })
  }
  return new Map([...latest].map(([agent, { sessionId }]) => [agent, sessionId]))
}

export function inboxHandover(sources: HandoverSources): HandoverInbox {
  const rootOf = (context: AbsolutePath) => (sources.writable ? sources.writable(context) : Promise.resolve(context))
  return {
    async recipients(environment) {
      const root = await rootOf(environment)
      const snapshot = root && sources.current(root)
      if (!root || !snapshot) return []
      const sessions = lastSessions(await sources.deliveries(root))
      return snapshot.profiles.flatMap((profile): HandoverRecipient[] => {
        const sessionId = sessions.get(profile.id)
        const principal = inboxProviderId(profile.provider)
        if (!sessionId || principal !== 'claude' || profile.activation === 'disabled') return []
        return [{ agent: `agent:${profile.id}`, name: profile.name, principal, sessionId }]
      })
    },
    async deliver(environment, { agent, title, body, idempotencyKey }) {
      const root = await rootOf(environment)
      if (!root) return false
      const written = await sources.writer.create(root, {
        idempotencyKey,
        kind: 'handoff',
        title,
        body,
        to: [agent],
        mode: 'addressed',
        expectsResponse: false,
        references: []
      })
      return !('reason' in written)
    }
  }
}
