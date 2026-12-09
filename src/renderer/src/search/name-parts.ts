import { visibleName } from '../terminal/mention'

/** Ein Stück eines Dateinamens; `match`: Es passt zur Suche und wird markiert. */
interface NamePart {
  text: string
  match: boolean
}

/**
 * Der sichtbare Name in Stücken, die Treffer der Suche markiert. `pieces`: die
 * Wörter der Eingabe (`queryPieces`).
 */
export function nameParts(filename: string, pieces: readonly string[]): NamePart[] {
  const name = visibleName(filename).normalize('NFC')
  const lower = name.toLowerCase()
  // Ein Unicode-Zeichen kann beim Kleinschreiben länger werden.
  if (!pieces.length || lower.length !== name.length) return [{ text: name, match: false }]
  const positions = new Set(pieces.flatMap((piece) => piecePositions(lower, piece)))
  return partsAt(name, positions)
}

/**
 * Wo ein Stück im Namen passt: am Stück, sonst Buchstabe für Buchstabe in
 * Folge. Ein Stück kann auch nur im Pfad passen; dann markiert es nichts.
 */
function piecePositions(lower: string, piece: string): number[] {
  const contiguous = lower.indexOf(piece)
  // Je UTF-16-Einheit, wie die Stellen in `partsAt`.
  if (contiguous !== -1) return Array.from({ length: piece.length }, (_, offset) => contiguous + offset)
  const found: number[] = []
  let from = 0
  for (let index = 0; index < piece.length; index++) {
    const position = lower.indexOf(piece[index]!, from)
    if (position === -1) return []
    found.push(position)
    from = position + 1
  }
  return found
}

/** Teilt den Namen in Stücke, die ganz oder gar nicht an `positions` liegen. */
function partsAt(name: string, positions: ReadonlySet<number>): NamePart[] {
  const parts: NamePart[] = []
  let offset = 0
  for (const character of name) {
    const match = positions.has(offset)
    const last = parts.at(-1)
    if (last?.match === match) last.text += character
    else parts.push({ text: character, match })
    offset += character.length
  }
  return parts
}
