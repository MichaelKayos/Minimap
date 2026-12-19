/**
 * Sortierbare Kostentabellen (kosten/07): welche Spalte wie sortiert, was `aria-sort` sagt,
 * und die Zeilen in dieser Ordnung. Gleiche Werte behalten die Reihenfolge der Eingabe, Zeilen
 * ohne Wert (etwa ein unbekannter Preis) stehen in beiden Richtungen zuletzt.
 */
import { currentLocale } from '../composables/use-i18n'

type SortDirection = 'ascending' | 'descending'

export interface SortState<K extends string = string> {
  key: K
  direction: SortDirection
}

/** Ein Spaltenkopf. Ohne `sortable` ist er Text, kein Knopf; `firstDirection` gilt beim ersten Druck (Vorgabe absteigend). */
export interface SortColumn<K extends string = string> {
  key: K
  label: string
  sortable?: boolean
  firstDirection?: SortDirection
  /** Zahlen stehen rechts. */
  align?: 'start' | 'end'
  /** Nur für Screenreader, etwa der Kopf einer Spalte mit Knöpfen. */
  hiddenLabel?: boolean
}

export type SortValue = string | number | undefined

/** Derselbe Kopf kehrt die Richtung um, ein anderer beginnt mit seiner ersten Richtung. */
export function nextSort<K extends string>(
  current: SortState<K>,
  column: Pick<SortColumn<K>, 'key' | 'firstDirection'>
): SortState<K> {
  if (current.key === column.key) {
    return { key: column.key, direction: current.direction === 'ascending' ? 'descending' : 'ascending' }
  }
  return { key: column.key, direction: column.firstDirection ?? 'descending' }
}

export function ariaSort<K extends string>(state: SortState<K>, key: K): SortDirection | undefined {
  return state.key === key ? state.direction : undefined
}

/** Der Pfeil hinter dem Namen der sortierten Spalte. */
export function sortMark<K extends string>(state: SortState<K>, key: K): string {
  if (state.key !== key) return ''
  return state.direction === 'ascending' ? '↑' : '↓'
}

const collators = new Map<string, Intl.Collator>()

function collator(): Intl.Collator {
  const locale = currentLocale()
  let found = collators.get(locale)
  if (!found) {
    found = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
    collators.set(locale, found)
  }
  return found
}

function compareValues(a: SortValue, b: SortValue, compareText: (a: string, b: string) => number): number {
  if (typeof a === 'string' && typeof b === 'string') return compareText(a, b)
  return Number(a) - Number(b)
}

/** Eine sortierte Kopie der Zeilen. */
export function sortRows<R, K extends string>(
  rows: readonly R[],
  state: SortState<K>,
  valueOf: (row: R, key: K) => SortValue
): R[] {
  const sign = state.direction === 'ascending' ? 1 : -1
  const compareText = collator().compare
  return rows
    .map((row, index) => ({ row, index, value: valueOf(row, state.key) }))
    .sort((a, b) => {
      if (a.value === undefined || b.value === undefined) {
        return (a.value === undefined ? 1 : 0) - (b.value === undefined ? 1 : 0) || a.index - b.index
      }
      return sign * compareValues(a.value, b.value, compareText) || a.index - b.index
    })
    .map((entry) => entry.row)
}
