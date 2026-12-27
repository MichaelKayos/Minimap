import type { AbsolutePath, EventId } from '../../shared/brands'
import type { EventsApi } from '../../shared/contract/events/subscribe'
import { eventView } from '../../shared/extension-api/event-view'

// Der Sink liefert geordnet. Seine Nummer zählt auch fremde Meldungen, ein Sprung
// ist deshalb keine Lücke. Nur ein abgelaufener Cursor erzwingt einen Neuaufbau.
export function observeTicketFacts(
  source: Pick<EventsApi, 'on' | 'since'>,
  root: AbsolutePath,
  allowed: () => boolean,
  invalidate: (cause: 'live' | 'replay' | 'expired') => void
) {
  let active = true
  const live = () => active && allowed()
  const view = eventView(source, 'ticket.created', root, live)
  let last = 0n
  let boot: string | undefined
  const stop = view.on(({ id }) => {
    const [session, sequence = '0'] = id.split(':')
    const number = BigInt(sequence)
    // Ein Abonnement gehört genau einem Start des Hauptprozesses.
    boot ??= session
    if (session !== boot || number <= last) return
    last = number
    invalidate('live')
  })
  return {
    dispose() {
      active = false
      stop()
    },
    async recover(cursor: EventId) {
      if (!live()) return
      const result = await view.since(cursor)
      if (!live()) return
      // Nur den Zustand erneuern. Nachlesen erteilt keinen Befehl.
      if ('reason' in result) invalidate('expired')
      else if (result.events.length) invalidate('replay')
    }
  }
}
