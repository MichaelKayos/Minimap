/**
 * Öffnet eine Entscheidung aus Board oder Ticket in der Großansicht (agent-driven-interactions/19): wie der Eintrag
 * einer Terminal-Session (`showSessionDecision`), aber ohne Rücksprung in eine Session. Öffnen sendet nichts.
 *
 * Liest Stores, keine Composables: Die Hinweise an Ticket und Feature rufen es erst beim Klick.
 */
import { useDrawerStore } from '../stores/drawer'
import { useInteractionsStore } from '../stores/interactions'
import { useViewStore } from '../stores/view'

export function showDecision(interactionId: string): Promise<boolean> {
  useInteractionsStore().choose(interactionId)
  useDrawerStore().close()
  return useViewStore().navigate([{ type: 'park' }, { type: 'page', kind: 'decisions' }])
}
