/**
 * Die Entscheidung je Datei im Rahmen einer eigenen Seite (agent-driven-interactions/10, gebaut in 09): welches
 * Wort ihren Stand nennt und welche Aktionen sie anbietet. Eine Datei, die gerade nicht kopierbar ist (außerhalb
 * des Ordners, fehlt, zu groß), nennt das statt der Entscheidung und lässt sich nicht freigeben; eine getroffene
 * Entscheidung lässt sich immer widerrufen.
 */
import type { FileAccessItem, FileDecision } from '../../../shared/interactions/file-access'

type FileWord = FileAccessItem['decision'] | Exclude<FileAccessItem['target'], 'ok'>
type FileChoice = FileDecision | 'revoke'

/** Das Wort zum Stand der Datei. */
export const fileWordOf = (item: FileAccessItem): FileWord =>
  item.target !== 'ok' && item.decision === 'ask' ? item.target : item.decision

/** Die Aktionen der Datei: offen und kopierbar die drei Entscheidungen, entschieden nur „Widerrufen“. */
export function fileChoicesOf(item: FileAccessItem): FileChoice[] {
  if (item.decision !== 'ask') return ['revoke']
  return item.target === 'ok' ? ['deny', 'once', 'interaction'] : []
}
