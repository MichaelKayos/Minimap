/**
 * Was die Vorschau einer Übertragung über ersetzte Bezüge sagt (whiteboards/07, Spec Entscheidung
 * 16): Jeder Knoten, den `carryReferences` zum neutralen Platzhalter macht, und jede Gruppe, die ihr
 * Hintergrundbild verliert, wird ein Eintrag mit seiner Art und einem kurzen Namen, damit die Person vor der Bestätigung sieht, was im Ziel fehlt.
 * Der Name stammt aus der Quelle und erscheint nur im Dialog, nie in der Datei des Ziels: bei einer
 * Datei ihr Dateiname ohne Ordner, bei einem Link der Host, bei einer Session nichts.
 */
import type { CanvasDoc, CanvasNode } from '../canvas/model'
import { WHITEBOARD_SCOPES, type ReplacedReference, type WhiteboardScope } from '../contract/whiteboard-library'

/** So viele ersetzte Bezüge nennt die Vorschau höchstens, wie im Vertrag. */
const MAX_REPLACED = 200

/** So lang wird ein Name höchstens. */
const MAX_LABEL = 120

/** Der andere Speicherbereich: das Ziel einer Übertragung. */
export const otherScope = (scope: WhiteboardScope): WhiteboardScope =>
  WHITEBOARD_SCOPES.find((other) => other !== scope) ?? scope

const shortened = (text: string): string => (text.length > MAX_LABEL ? `${text.slice(0, MAX_LABEL - 1)}…` : text)

/** Der letzte Teil eines Pfads, ohne Ordner. */
const fileName = (path: string): string => path.split(/[\\/]/).filter(Boolean).pop() ?? ''

function hostOf(url: string): string {
  try {
    return new URL(url.trim()).host
  } catch {
    return ''
  }
}

function replacedOf(node: CanvasNode): ReplacedReference {
  if (node.type === 'file') return { id: node.id, kind: 'file', label: shortened(fileName(node.file ?? '')) }
  if (node.type === 'link') return { id: node.id, kind: 'link', label: shortened(hostOf(node.url ?? '')) }
  if (node.type === 'group') return { id: node.id, kind: 'file', label: shortened(fileName(node.background ?? '')) }
  return { id: node.id, kind: 'session', label: '' }
}

/** Die ersetzten Bezüge in der Reihenfolge der Knoten von `doc`, höchstens `MAX_REPLACED`. */
export function replacedReferences(doc: CanvasDoc, neutral: readonly string[]): ReplacedReference[] {
  const ids = new Set(neutral)
  return doc.nodes
    .filter((node) => ids.has(node.id))
    .slice(0, MAX_REPLACED)
    .map(replacedOf)
}
