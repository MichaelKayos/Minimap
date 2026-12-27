/**
 * Schnelles Speichern in eine Datei, die außen geändert wurde (whiteboards, `gemeinsames-system.md`, Regeln): die drei
 * Stände Grundlage, Fläche und Datei, mit der Zusammenführung des Editors (`../canvas/merge.ts`). Rein, ohne
 * Dateizugriff.
 */
import { mergeCanvas, type MergeConflict } from '../canvas/merge'
import { withBoardEntry } from '../canvas/minimap-extension'
import type { CanvasDoc, CanvasNode } from '../canvas/model'
import { parseCanvas } from '../canvas/parse'
import { serializeCanvas } from '../canvas/serialize'
import type { Board } from './board'
import { canvasWith, readWhiteboard } from './file'
import type { MergedBoard, WhiteboardPage } from './saved'

interface MergeInput {
  /** Der Stand, den die Fläche zuletzt las oder schrieb. */
  base: Board
  /** Der Text, der jetzt in der Datei steht. */
  current: string
  page?: WhiteboardPage | undefined
  /** Nach der Rückfrage: Bei einem Konflikt gilt die Fläche, aber nur für das strittige Feld. */
  overwrite?: boolean
}

type MergedWhiteboard = (MergedBoard & { text: string }) | { reason: 'changed' | 'newer-version' | 'too-large' }

/** Die strittigen Felder der Knoten aus `mine`. */
function withMine(doc: CanvasDoc, mine: CanvasDoc, conflicts: readonly MergeConflict[]): CanvasDoc {
  const fields = new Map(conflicts.map((conflict) => [conflict.id, conflict.fields]))
  const nodes = doc.nodes.map((node) => {
    const own = mine.nodes.find(({ id }) => id === node.id)
    const disputed = fields.get(node.id)
    if (!own || !disputed) return node
    return {
      ...node,
      ...Object.fromEntries(Object.entries(own).filter(([key]) => disputed.includes(key)))
    } as CanvasNode
  })
  return { ...doc, nodes }
}

/**
 * Der Text der Datei mit dem, was `mine` gegenüber `base` änderte, und dem, was darin inzwischen anders ist. `changed`:
 * Beide Seiten änderten dasselbe Feld, oder die Datei ist kein lesbares Whiteboard mehr.
 */
export function mergedText(mine: Board, { base, current, page, overwrite }: MergeInput): MergedWhiteboard {
  const parsed = parseCanvas(current)
  const readable = readWhiteboard(current)
  if (!parsed.ok || 'reason' in readable)
    return { reason: 'reason' in readable && readable.reason === 'newer-version' ? 'newer-version' : 'changed' }
  const { doc: theirs, layout } = parsed.file
  const wanted = canvasWith(theirs, mine)
  const { doc, conflicts } = mergeCanvas(canvasWith(theirs, base), wanted, theirs)
  if (conflicts.length > 0 && !overwrite) return { reason: 'changed' }
  const settled = withMine(doc, wanted, conflicts)
  const text = serializeCanvas({ doc: page ? withBoardEntry(settled, 'page', page) : settled, layout })
  const read = readWhiteboard(text)
  if ('reason' in read) return { reason: read.reason === 'too-large' ? 'too-large' : 'changed' }
  return { text, board: read.board, ...(read.cards && { cards: read.cards }) }
}
