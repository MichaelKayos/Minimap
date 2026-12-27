import type { Dataset } from '../../../shared/datasets/dataset'
import type { Messages } from '../../../shared/i18n'
import { exportTable } from '../preview/table-export'

/**
 * Die reine Sicht eines Datensatzes: der Datenblock im nativen Chat (native-agent-sessions/49) und der Datenknoten
 * im Compose-Baum (agent-driven-interactions/37) lesen dieselben Funktionen.
 */
export type DataBlock = Dataset
type DataColumn = DataBlock['columns'][number]
export type DataRow = DataBlock['rows'][number]
type DataSource = DataBlock['sources'][number]
type Cell = DataRow['cells'][number]
type Words = Messages['nativeChat']['blocks']['data']

/** Sortierung nach einer Spalte; ohne sie gilt die Reihenfolge des Agenten. */
export type DataOrder = { column: number; descending: boolean } | undefined

/** So viele Zeilen zeigt eine Datensicht auf einmal; jeder Schritt zeigt so viele weitere. */
export const DATA_PAGE = 20

/** Die längste Rückfrage, die der Composer als Zitat annimmt. */
const QUOTE_LIMIT = 4096

function compare(a: Cell, b: Cell, collator: Intl.Collator) {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return collator.compare(String(a), String(b))
}

/**
 * Die angezeigten Zeilen: sortiert, fehlende Werte in beiden Richtungen zuletzt, bis zur Grenze. Tabelle,
 * Diagramm, Export und Umfangsangabe lesen alle diese eine Folge.
 */
export function shownRows(block: DataBlock, order: DataOrder, limit: number, locale: string): DataRow[] {
  const rows = [...block.rows]
  if (order) {
    const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
    const sign = order.descending ? -1 : 1
    rows.sort((left, right) => {
      const a = left.cells[order.column] ?? null
      const b = right.cells[order.column] ?? null
      if (a === null || b === null) return Number(a === null) - Number(b === null)
      return sign * compare(a, b, collator)
    })
  }
  return rows.slice(0, limit)
}

export function columnTitle(column: DataColumn) {
  return column.unit ? `${column.label} (${column.unit})` : column.label
}

/** Ein Wert, wie Tabelle und Diagramm ihn zeigen; `undefined` steht für einen fehlenden Wert. */
export function dataCellText(value: Cell, locale: string): string | undefined {
  if (value === null) return undefined
  return typeof value === 'number' ? new Intl.NumberFormat(locale).format(value) : value
}

export type ChartBar = { rowId: string; label: string; value: number | null; share: number }

/** Je angezeigter Zeile ein Balken; die Länge ist der Anteil am größten Wert, ohne Wert oder negativ keiner. */
export function chartBars(block: DataBlock, rows: readonly DataRow[]): ChartBar[] {
  if (!block.chart) return []
  const label = block.columns.findIndex((column) => column.key === block.chart?.label)
  const value = block.columns.findIndex((column) => column.key === block.chart?.value)
  const values = rows.map((row) => row.cells[value] ?? null).map((cell) => (typeof cell === 'number' ? cell : null))
  const largest = Math.max(0, ...values.map((cell) => cell ?? 0))
  return rows.map((row, index) => {
    const cell = values[index] ?? null
    return {
      rowId: row.rowId,
      label: String(row.cells[label] ?? ''),
      value: cell,
      share: cell !== null && cell > 0 && largest > 0 ? cell / largest : 0
    }
  })
}

/** Eine Tabellenkalkulation liest `=`, `+`, `-`, `@` und Steuerzeichen am Anfang als Formel. */
function guarded(value: Cell): string {
  if (value === null) return ''
  if (typeof value === 'number') return String(value)
  return /^[=+\-@\t\r]/.test(value) ? "'" + value : value
}

/** Der Export: Kopf mit Einheiten und genau die angezeigten Zeilen in ihrer Reihenfolge. */
export function dataCsv(block: DataBlock, rows: readonly DataRow[]) {
  const header = block.columns.map((column) => guarded(columnTitle(column)))
  return exportTable([header, ...rows.map((row) => row.cells.map(guarded))], 'csv')
}

/** Der Dateiname des Exports aus dem Titel, ohne Zeichen, die ein Dateisystem nicht nimmt. */
export function csvName(block: DataBlock) {
  const safe = Array.from(block.title, (char) => (char < ' ' || '\\/:*?"<>|'.includes(char) ? '-' : char))
  return safe.join('').slice(0, 120) + '.csv'
}

type Assignment =
  | { state: 'assigned'; source: DataSource }
  | { state: 'unchecked'; reason: 'missing-source' }
  | { state: 'unchecked'; reason: 'unknown-revision' | 'other-revision'; source: DataSource }

/**
 * Ob der Beleg einer Zeile zu einer genannten Quelle in derselben Revision gehört. Die App vergleicht hier nur
 * die Angaben des Agenten untereinander; ohne Quelle oder Revision bleibt die Zuordnung ungeprüft.
 */
export function assignment(block: DataBlock, row: DataRow): Assignment {
  const evidence = row.evidence
  const source = evidence && block.sources.find((item) => item.sourceId === evidence.sourceId)
  if (!evidence || !source) return { state: 'unchecked', reason: 'missing-source' }
  if (!evidence.revision || !source.revision) return { state: 'unchecked', reason: 'unknown-revision', source }
  if (evidence.revision !== source.revision) return { state: 'unchecked', reason: 'other-revision', source }
  return { state: 'assigned', source }
}

export function assignmentWord(result: Assignment, words: Words) {
  return result.state === 'assigned' ? words.assigned : words.unchecked[result.reason]
}

/** Das kurze Statuswort je Zeile in Tabelle und Diagramm; der Grund steht am Beleg. */
export function assignmentState(block: DataBlock, row: DataRow, words: Words) {
  return assignment(block, row).state === 'assigned' ? words.assignedShort : words.uncheckedShort
}

/** Die Zeile als Bezug für die Rückfrage: Datensicht, Werte mit Einheit, Quelle, Stelle und Zuordnung. */
export function evidenceQuote(block: DataBlock, row: DataRow, words: Words, locale: string) {
  const values = block.columns.map((column, index) => {
    const text = dataCellText(row.cells[index] ?? null, locale)
    if (text === undefined) return `${column.label}: ${words.missing}`
    return `${column.label}: ${text}${column.kind === 'number' && column.unit ? ' ' + column.unit : ''}`
  })
  const result = assignment(block, row)
  const origin = [
    'source' in result ? `${words.source}: ${result.source.label}` : undefined,
    row.evidence?.revision ? `${words.revision} ${row.evidence.revision}` : undefined,
    row.evidence?.location,
    assignmentWord(result, words)
  ].filter((part) => part !== undefined)
  const lines = [block.title, values.join(' · '), origin.join(' · ')]
  const excerpt = row.evidence?.excerpt
  if (!excerpt) return lines.join('\n').slice(0, QUOTE_LIMIT)
  const room = QUOTE_LIMIT - lines.join('\n').length - words.excerpt('').length - 2
  return [...lines, words.excerpt(excerpt.length > room ? excerpt.slice(0, Math.max(0, room - 1)) + '…' : excerpt)]
    .join('\n')
    .slice(0, QUOTE_LIMIT)
}
