/**
 * Die Interaktionen einer Terminal-Session (agent-driven-interactions/34, E5): Ein Verweis im Terminal und der
 * Eintrag im Sessionkopf öffnen die Großansicht derselben Interaktion; „Zur Session“ führt zurück (N47). Auswahl,
 * Filter und Entwurf stehen im Store und bleiben über den Wechsel. Nichts geht an Browser, Datei oder Terminal, und
 * Öffnen sendet nichts: Eine abgeschlossene Interaktion zeigt nur ihre Antwort.
 *
 * Lesen Stores, keine Composables: Das Terminal ruft `openTerminalLink` erst beim Klick (`TerminalSessionParts`).
 */
import type { SessionId } from '../../../shared/brands'
import { sessionByAnyId } from '../../../shared/session'
import { linkTarget } from '../interactions/terminal-target'
import { useDrawerStore } from '../stores/drawer'
import { useInteractionsStore } from '../stores/interactions'
import { useSessionsStore } from '../stores/sessions'
import { useViewStore } from '../stores/view'

/** Zeigt eine Interaktion der Session in der Großansicht, mit dem Rücksprung in diese Session. */
export function showSessionDecision(sessionId: SessionId, interactionId: string): Promise<boolean> {
  const store = useInteractionsStore()
  store.choose(interactionId)
  store.returnTo = { sessionId, interactionId }
  useDrawerStore().close()
  return useViewStore().navigate([{ type: 'park' }, { type: 'page', kind: 'decisions' }])
}

/** Die Session mit ihren früheren IDs nach `/bg` und `/clear`, wenn die Liste sie kennt. */
export const sessionChainOf = (sessionId: SessionId) =>
  sessionByAnyId(useSessionsStore().sessions ?? [], sessionId) ?? sessionId

/** Ein Verweis aus dem Terminal der Session `sessionId`: nur ihre eigene, bekannte Interaktion öffnet. */
export function openTerminalLink(sessionId: SessionId, uri: string): void {
  const target = linkTarget(useInteractionsStore().items, sessionChainOf(sessionId), uri)
  if ('item' in target) void showSessionDecision(sessionId, target.item.interactionId)
}
