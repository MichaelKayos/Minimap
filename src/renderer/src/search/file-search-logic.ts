/**
 * Was `FileSearch.vue` über Treffer, Tasten und Hinweise entscheidet, ohne
 * Oberfläche und ohne den Arbeits-Thread der Suche.
 */
import { visibleName } from '../mention'
import type { FileHit } from './file-index'
import type { SearchState } from './search-messages'

/** Ein Stück eines Namens, mit Hervorhebung, wenn es zur Eingabe passt. */
export interface NamePart {
  text: string
  match: boolean
}

/**
 * Der Name in Stücken, die Zeichen der Eingabe (`pieces`, wie `queryPieces`
 * sie liefert) hervorgehoben. Nur Stücke, die im Namen passen, zählen: Ein
 * Stück kann auch im Pfad passen.
 */
export function nameParts(filename: string, pieces: readonly string[]): NamePart[] {
  const name = visibleName(filename).normalize('NFC')
  const lower = name.toLowerCase()
  // Ein Unicode-Zeichen kann beim Kleinschreiben länger werden.
  if (!pieces.length || lower.length !== name.length) return [{ text: name, match: false }]
  const positions = new Set<number>()
  for (const piece of pieces) {
    const contiguous = lower.indexOf(piece)
    if (contiguous !== -1) {
      for (let offset = 0; offset < piece.length; offset++) positions.add(contiguous + offset)
      continue
    }
    const found: number[] = []
    let from = 0
    for (let index = 0; index < piece.length; index++) {
      const position = lower.indexOf(piece[index]!, from)
      if (position === -1) break
      found.push(position)
      from = position + 1
    }
    if (found.length === piece.length) found.forEach((position) => positions.add(position))
  }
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

/** Der Ordner eines Treffers, wie die Liste ihn zeigt: `./` für die Umgebung selbst. */
export function folderLabel(folder: string): string {
  return visibleName(folder) || './'
}

/**
 * Der Index der Markierung: der Treffer, den die Pfeiltasten gewählt haben,
 * solange er in der Liste steht, sonst der beste.
 */
export function highlightedIndex(hits: readonly Pick<FileHit, 'path'>[], chosen: string | undefined): number {
  return Math.max(0, hits.findIndex(({ path }) => path === chosen))
}

/** Der Pfad des Treffers `step` Plätze weiter, rundum. `undefined` ohne Treffer. */
export function steppedChoice(
  hits: readonly Pick<FileHit, 'path'>[],
  highlighted: number,
  step: number
): string | undefined {
  const count = hits.length
  return count ? hits[(highlighted + step + count) % count]!.path : undefined
}

/** Ändert sich das, muss die Markierung wieder in den Blick scrollen. */
export function scrollKey(
  input: string | undefined,
  highlighted: number,
  hits: readonly Pick<FileHit, 'path'>[]
): string {
  return [input, highlighted, hits[highlighted]?.path].join('\0')
}

/** Der Teil eines Tastendrucks, den die Suche braucht. */
export interface SearchKeyPress {
  key: string
  isComposing: boolean
  repeat: boolean
  /** Der Druck kam im Suchfeld an. */
  inField: boolean
}

export type SearchKey = 'close' | 'next' | 'previous' | 'enter'

/**
 * Was eine Taste in der Suche tut. Esc gilt überall im Dialog, die übrigen nur
 * im Feld. Ein wiederholtes Enter öffnet nichts (`undefined`, aber verbraucht:
 * `swallowed`).
 */
export function searchKey(event: SearchKeyPress): { action: SearchKey | undefined; swallowed: boolean } {
  if (event.isComposing) return { action: undefined, swallowed: false }
  if (event.key === 'Escape') return { action: 'close', swallowed: true }
  if (!event.inField) return { action: undefined, swallowed: false }
  if (event.key === 'ArrowDown') return { action: 'next', swallowed: true }
  if (event.key === 'ArrowUp') return { action: 'previous', swallowed: true }
  if (event.key === 'Enter') return { action: event.repeat ? undefined : 'enter', swallowed: true }
  return { action: undefined, swallowed: false }
}

/** Was Enter tut: den markierten Treffer öffnen, oder merken, dass er noch kommt. */
export function enterOutcome(
  hit: FileHit | undefined,
  current: Pick<SearchState, 'done'> | undefined
): { open: FileHit } | { pending: boolean } {
  return hit ? { open: hit } : { pending: !current?.done }
}

/**
 * Was ein neuer Stand der Suche mit einem wartenden Enter macht: öffnen, sobald
 * es Treffer zur Eingabe gibt; verwerfen, wenn die Suche fertig ist und nichts
 * fand; sonst weiter warten.
 */
export function pendingEnterAfter(
  pending: boolean,
  next: Pick<SearchState, 'input' | 'done'> & { hits: readonly unknown[] },
  query: string
): 'none' | 'open' | 'drop' | 'wait' {
  if (!pending || next.input !== query) return 'none'
  if (next.hits.length) return 'open'
  return next.done ? 'drop' : 'wait'
}

/** Welcher Hinweis unter der Trefferliste steht, oder keiner. */
export type SearchHint = 'failed' | 'updating' | 'reading' | 'noMatch'

export function searchHint(
  failed: boolean,
  state: SearchState | undefined,
  current: SearchState | undefined
): SearchHint | undefined {
  if (failed) return 'failed'
  if (state && !current) return 'updating'
  if (!current?.done) return 'reading'
  return current.hits.length ? undefined : 'noMatch'
}
