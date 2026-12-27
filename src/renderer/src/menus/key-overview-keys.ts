/**
 * Tasten und Markierung im Dialog „Tastenkürzel“ (hotkeys-anzeigen/03,
 * `components/dialogs/KeyOverviewDialog.vue`). Was er zeigt und welche Zeilen
 * passen, sagen `buildKeyOverview` und `filterOverview` in `src/shared/`.
 */
import type { FoundRow, TextRange } from '../../../shared/key-overview-filter'
import type { NamePart } from '../search/name-parts'

export interface KeyOverviewPress {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  isComposing: boolean
  /** Die Taste kam im Filterfeld. */
  inField: boolean
}

type KeyOverviewAction = 'clear' | 'close' | 'scroll-up' | 'scroll-down' | 'type'

/** So weit rollt ein Druck auf ↑ oder ↓ die Liste, etwa eine Zeile. */
export const SCROLL_STEP = 40

/**
 * Esc leert zuerst einen Filter, dann schließt es, überall im Dialog. ↑ und ↓
 * ohne Modifier rollen im Filterfeld die Liste: Ein Feld mit einer Zeile braucht
 * sie nicht. Ein druckbares Zeichen außerhalb des Filters (etwa auf dem
 * Schließen-Knopf) geht in den Filter (`type`); die Leertaste bleibt dem Knopf.
 * Alles andere bleibt beim Feld und beim Browser.
 */
export function keyOverviewKey(press: KeyOverviewPress, query: string): KeyOverviewAction | undefined {
  if (press.isComposing) return undefined
  if (press.key === 'Escape') return query === '' ? 'close' : 'clear'
  if (press.altKey || press.ctrlKey || press.metaKey) return undefined
  if (!press.inField) return [...press.key].length === 1 && press.key !== ' ' ? 'type' : undefined
  if (press.shiftKey) return undefined
  if (press.key === 'ArrowDown') return 'scroll-down'
  if (press.key === 'ArrowUp') return 'scroll-up'
  return undefined
}

/** Eine Taste einer Zeile: `or`, wenn „oder“ davor steht; `found`, wenn der Filter sie trifft. */
interface KeyPiece {
  key: string
  or: boolean
  found: boolean
}

/** Die Tasten einer Zeile: Alternativen mit „oder“ dazwischen, eine Reihe (← ↑ → ↓) ohne. */
export function keyPieces(row: Pick<FoundRow, 'keys' | 'series' | 'found'>): KeyPiece[] {
  return row.keys.map((key, index) => ({ key, or: index > 0 && !row.series, found: row.found.keys.includes(index) }))
}

/** Der Text in Stücken für `MarkedText.vue`, der Treffer an `range` markiert. */
export function rangeParts(text: string, range: TextRange | undefined): NamePart[] {
  if (!range) return [{ text, match: false }]
  const parts = [
    { text: text.slice(0, range.start), match: false },
    { text: text.slice(range.start, range.end), match: true },
    { text: text.slice(range.end), match: false }
  ]
  return parts.filter((part) => part.text !== '')
}
