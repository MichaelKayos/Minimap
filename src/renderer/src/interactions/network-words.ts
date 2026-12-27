/**
 * Die Entscheidung je Netzaufruf im Rahmen einer eigenen Seite (agent-driven-interactions/35): welche Aktionen er
 * anbietet und welche Daten er sichtbar sendet. Ein `GET` lässt sich wie eine Datei ablehnen, einmal oder bis
 * Widerruf erlauben; eine ändernde Anfrage nur ablehnen oder einmal. Eine getroffene Entscheidung lässt sich
 * immer widerrufen.
 */
import type { FileDecision } from '../../../shared/interactions/file-access'
import { networkChoicesFor, type NetworkAccessItem } from '../../../shared/interactions/network-access'

type NetworkChoice = FileDecision | 'revoke'

/** Die Aktionen des Aufrufs: offen die Entscheidungen seiner Methode, entschieden nur „Widerrufen“. */
export function networkChoicesOf(item: NetworkAccessItem): NetworkChoice[] {
  return item.decision === 'ask' ? [...networkChoicesFor(item.method)] : ['revoke']
}

/** Was der Aufruf außer Methode und Ziel sendet, Zeile für Zeile: Kopfzeilen, dann der Körper. */
export function networkDataOf(item: NetworkAccessItem): string[] {
  const headers = Object.entries(item.headers ?? {}).map(([name, value]) => `${name}: ${value}`)
  return item.body === undefined ? headers : [...headers, item.body]
}
