/**
 * Das gemeinsame Datenmodell einer Datensicht: Spalten mit Art und Einheit, Zeilen mit Beleg, die genannten
 * Quellen und ein optionales Diagramm über eine Zahlenspalte. Der Datenblock im nativen Chat
 * (native-agent-sessions/49) und der Datenknoten im Compose-Baum (agent-driven-interactions/37) lesen dieselbe
 * Form; Tabelle, Diagramm, Beleg und Export zeigen dieselben Zeilen, das Diagramm ist nur eine zweite Ansicht.
 */
import * as v from 'valibot'

const text = (limit: number) => v.pipe(v.string(), v.nonEmpty(), v.maxLength(limit))

/** Eine Kennung im Datensatz: Spalte, Zeile, Quelle oder Revision. */
const datasetId = text(200)

const column = v.strictObject({
  key: datasetId,
  label: text(200),
  /** Die Einheit gilt für jede Zahl der Spalte, in Tabelle, Diagramm und Export. */
  unit: v.optional(text(40)),
  kind: v.picklist(['text', 'number'])
})

/** Ein fehlender Wert ist `null`, nie ein Ersatzwert. */
const cell = v.nullable(
  v.union([
    v.pipe(
      v.number(),
      v.check((value: number) => Number.isFinite(value))
    ),
    v.pipe(v.string(), v.maxLength(2000))
  ])
)

/** Eine genannte Quelle; die Beschriftung ist ein Name wie ein Dateiname, nie ein Ziel zum Öffnen. */
export const datasetSource = v.strictObject({
  sourceId: datasetId,
  label: text(500),
  revision: v.optional(datasetId)
})

/**
 * Der Beleg einer Zeile. Er nennt die Quelle nur über ihre ID; ob sie bekannt ist und die Revision passt,
 * entscheidet die Ansicht. Ein Feld „geprüft“ gibt es bewusst nicht.
 */
export const datasetEvidence = v.strictObject({
  sourceId: datasetId,
  revision: v.optional(datasetId),
  location: v.optional(text(500)),
  excerpt: v.optional(text(4000))
})

/** Die Zeilen eines Datensatzes mit einem Beleg der Form `evidence`. */
export const datasetRows = <T extends v.GenericSchema>(evidence: T, max: number) =>
  v.pipe(
    v.array(
      v.strictObject({
        rowId: datasetId,
        cells: v.pipe(v.array(cell), v.maxLength(24)),
        evidence: v.optional(evidence)
      })
    ),
    v.maxLength(max)
  )

/** Die Felder eines Datensatzes; Zeilen und Quellen können eine Sicht um eigene Felder erweitern. */
export function datasetEntries<R extends v.GenericSchema, S extends v.GenericSchema>(
  rows: R,
  source: S,
  limits: { columns: number; sources: number }
) {
  return {
    title: text(300),
    columns: v.pipe(v.array(column), v.minLength(1), v.maxLength(limits.columns)),
    rows,
    sources: v.pipe(v.array(source), v.maxLength(limits.sources)),
    chart: v.optional(v.strictObject({ label: datasetId, value: datasetId }))
  }
}

type Column = v.InferOutput<typeof column>
type Cell = v.InferOutput<typeof cell>

/** Was jede Sicht eines Datensatzes trägt; Tabelle, Diagramm und Beleg lesen nur das. */
export interface Dataset {
  title: string
  columns: Column[]
  rows: {
    rowId: string
    cells: Cell[]
    evidence?: v.InferOutput<typeof datasetEvidence> | undefined
  }[]
  sources: v.InferOutput<typeof datasetSource>[]
  chart?: { label: string; value: string } | undefined
}

/** Was ein Datensatz über mehrere Felder falsch macht, mit dem Pfad relativ zum Datensatz und der Regel. */
interface DatasetProblem {
  path: string
  rule: 'unique_ids' | 'too_few' | 'too_many' | 'wrong_type' | 'known_option'
}

const fits = (value: unknown, kind: Column['kind']) =>
  value === null || typeof value === (kind === 'number' ? 'number' : 'string')

/** Der Index des ersten Eintrags, dessen ID schon vorkam; ohne Wiederholung `undefined`. */
function repeated(ids: readonly string[]): number | undefined {
  const index = ids.findIndex((id, at) => ids.indexOf(id) !== at)
  return index < 0 ? undefined : index
}

function cellsProblem(rows: Dataset['rows'], columns: readonly Column[]): DatasetProblem | undefined {
  for (const [index, row] of rows.entries()) {
    const at = `/rows/${index}/cells`
    if (row.cells.length !== columns.length)
      return { path: at, rule: row.cells.length < columns.length ? 'too_few' : 'too_many' }
    const wrong = row.cells.findIndex((value, column) => !fits(value, columns[column]!.kind))
    if (wrong >= 0) return { path: `${at}/${wrong}`, rule: 'wrong_type' }
  }
  return undefined
}

/**
 * Der erste Fehler über mehrere Felder: doppelte Spalten, Zeilen oder Quellen, eine Zeile mit falscher Zahl oder
 * Art der Zellen, ein Diagramm ohne Beschriftungsspalte oder ohne Zahlenspalte; sonst `undefined`.
 */
export function datasetProblem({ columns, rows, sources, chart }: Dataset): DatasetProblem | undefined {
  const lists = [
    ['columns', 'key', columns.map((item) => item.key)],
    ['rows', 'rowId', rows.map((item) => item.rowId)],
    ['sources', 'sourceId', sources.map((item) => item.sourceId)]
  ] as const
  for (const [list, field, ids] of lists) {
    const twice = repeated(ids)
    if (twice !== undefined) return { path: `/${list}/${twice}/${field}`, rule: 'unique_ids' }
  }
  const cells = cellsProblem(rows, columns)
  if (cells || !chart) return cells
  if (!columns.some((item) => item.key === chart.label)) return { path: '/chart/label', rule: 'known_option' }
  const value = columns.find((item) => item.key === chart.value)
  return value?.kind === 'number' ? undefined : { path: '/chart/value', rule: 'known_option' }
}

/** Ob ein Datensatz über alle Felder stimmig ist (`datasetProblem`). */
export const datasetFits = (dataset: Dataset): boolean => datasetProblem(dataset) === undefined
