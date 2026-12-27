/**
 * Was der App-Rahmen am Datenmodell ableitet (agent-driven-interactions/55): Tabellen mit Schlüsseln und Beziehung
 * (nach fester Regel oder nur aus den Angaben des Agenten, siehe `compose-database.ts`) als Datensatz der Datensicht aus 37, der Zustand des getippten Spaltennamens als Wort, Beispieldaten und SQL-Vorschau
 * zum fertigen Vorschlag und die Vorschau des Entwurfs. Alles rechnet mit derselben Antwort, die der Host bekommt
 * (`databasePayloadOf`); nichts hier verbindet sich mit einer Datenbank oder führt SQL aus.
 */
import type { Dataset } from '../../../shared/datasets/dataset'
import { currentLocale } from '../composables/use-i18n'
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { FrameItem } from '../../../shared/interactions/frame'
import {
  COLUMN_TYPES,
  columnProblem,
  columnTypeFits,
  isDeclared,
  PRIMARY_KEY,
  targetOf,
  type DatabaseTable
} from '../../../shared/interactions/quick/compose-database'
import {
  leafOf,
  type ComposeLeaf,
  type ComposeNode,
  type ComposeValues
} from '../../../shared/interactions/quick/compose-tree'
import { DATABASE_FIELDS, databasePayloadOf, NULLABILITY } from '../../../shared/interactions/quick/database'
import { sqlLiteral } from '../../../shared/interactions/quick/database-sql'
import type { QuickOption } from '../../../shared/interactions/quick/quick-type'

type DatabaseLeaf = ComposeLeaf & { kind: 'database' }
type DatabaseWords = InteractionMessages['database']
type Proposal = NonNullable<ReturnType<typeof databasePayloadOf>>

/** So viele Beispielzeilen zeigt die Vorschau höchstens. */
const SAMPLE_ROWS = 3

/** Ob die Frage ein Datenmodell ist (eigene Vorschau). */
export const isDatabaseBlock = (item: FrameItem): boolean => item.block === 'database'

/** Das Blatt mit Tabellen und Zeilen; `undefined`, wenn der Baum keins trägt. */
export function databaseLeafOf(nodes: readonly ComposeNode[]): DatabaseLeaf | undefined {
  const leaf = leafOf(nodes, DATABASE_FIELDS.column)
  return leaf?.kind === 'database' ? leaf : undefined
}

/** Die Zeilen nach fester Regel: je Tabelle `id`, jede weitere verweist auf die erste. */
function fixedRows(leaf: DatabaseLeaf, words: DatabaseWords): Dataset['rows'] {
  const [target, ...others] = leaf.tables
  const primary = words.primaryKey(PRIMARY_KEY)
  const rows = target
    ? [
        {
          rowId: target.id,
          cells: [target.label, primary, others.map((table) => words.toMany(table.label)).join(', ')]
        },
        ...others.map((table) => ({
          rowId: table.id,
          cells: [table.label, `${primary}, ${words.foreignKey(target.label, PRIMARY_KEY)}`, words.toOne(target.label)]
        }))
      ]
    : []
  return rows
}

const labelOf = (leaf: DatabaseLeaf, tableId: string): string =>
  leaf.tables.find((table) => table.id === tableId)?.label ?? tableId

/** Eine Tabelle, wie der Agent sie angibt: Spalten mit Typ, Schlüssel an den Spalten, Beziehungen nur aus Verweisen. */
function declaredRow(leaf: DatabaseLeaf, table: DatabaseTable, words: DatabaseWords): Dataset['rows'][number] {
  const columns = table.columns ?? []
  const keys = columns.flatMap((column) => [
    ...(column.primaryKey === true ? [words.primaryKey(column.name)] : []),
    ...(column.references
      ? [words.foreignKeyFrom(column.name, labelOf(leaf, column.references.tableId), column.references.column)]
      : [])
  ])
  const toOne = columns.flatMap((column) =>
    column.references ? [words.toOne(labelOf(leaf, column.references.tableId))] : []
  )
  const toMany = leaf.tables.flatMap((other) =>
    (other.columns ?? []).some((column) => column.references?.tableId === table.id) ? [words.toMany(other.label)] : []
  )
  return {
    rowId: table.id,
    cells: [
      table.label,
      columns.map((column) => words.typed(column.name, column.type)).join(', '),
      keys.join(', '),
      [...new Set([...toOne, ...toMany])].join(', ')
    ]
  }
}

/**
 * Die Tabellen als Datensatz: je Tabelle Name, Schlüssel und Beziehung. Nach fester Regel verweist jede weitere auf
 * die erste; mit Angaben des Agenten kommen dazu die Spalten, und Schlüssel und Beziehungen stammen nur aus ihnen.
 */
export function schemaDataset(leaf: DatabaseLeaf, words: DatabaseWords): Dataset {
  const declared = isDeclared(leaf)
  return {
    title: words.schema,
    columns: [
      { key: 'table', label: words.table, kind: 'text' },
      ...(declared ? [{ key: 'columns', label: words.columns, kind: 'text' } as const] : []),
      { key: 'keys', label: words.keys, kind: 'text' },
      { key: 'relation', label: words.relation, kind: 'text' }
    ],
    rows: declared ? leaf.tables.map((table) => declaredRow(leaf, table, words)) : fixedRows(leaf, words),
    sources: []
  }
}

/** Der Zustand eines getippten Namens in der Zieltabelle als Wort; ein leeres Feld hat keinen. */
export function columnStateWord(leaf: DatabaseLeaf, value: unknown, words: DatabaseWords): string | undefined {
  if (typeof value !== 'string' || value === '') return undefined
  return words.columnStates[columnProblem(leaf, value) ?? 'free']
}

/** Die Datentypen als Optionen in fester Reihenfolge, ohne Empfehlung. */
export const typeOptions = (): QuickOption[] => COLUMN_TYPES.map((type) => ({ id: type, label: type }))

/** Die Pflichtangabe als Optionen, ohne Vorauswahl. */
export const nullabilityOptions = (words: DatabaseWords): QuickOption[] =>
  Object.values(NULLABILITY).map((id) => ({ id, label: words.nullabilities[id] }))

/** Der Füllwert, wie ihn SQL schreibt; ohne Pflicht `NULL`. */
export const fillWord = (fill: Proposal['fill']): string => (fill === null ? 'NULL' : sqlLiteral(fill))

/** Die Zahl bestehender Zeilen in der Sprache der App. */
export const rowsWord = (rows: number): string => new Intl.NumberFormat(currentLocale()).format(rows)

/** Der Primärschlüssel der Zieltabelle: nach fester Regel `id`, sonst der genannte oder keiner. */
const targetKeyOf = (leaf: DatabaseLeaf): string | undefined =>
  isDeclared(leaf) ? targetOf(leaf)?.columns?.find((column) => column.primaryKey === true)?.name : PRIMARY_KEY

/**
 * Bestehende Zeilen nach der Migration als Beispiel: höchstens drei, mit dem Wert der neuen Spalte und, wenn die
 * Zieltabelle einen hat, dem Primärschlüssel als laufende Nummer. Eine Spalte, die der Agent nicht nennt, steht nicht da.
 */
export function sampleDataset(proposal: Proposal, leaf: DatabaseLeaf, words: DatabaseWords): Dataset {
  const count = Math.min(leaf.rows, SAMPLE_ROWS)
  const key = targetKeyOf(leaf)
  const fill = fillWord(proposal.fill)
  return {
    title: words.sample,
    columns: [
      ...(key === undefined ? [] : [{ key: 'key', label: key, kind: 'number' } as const]),
      { key: 'column', label: proposal.column, kind: 'text' }
    ],
    rows: Array.from({ length: count }, (_, index) => ({
      rowId: String(index + 1),
      cells: key === undefined ? [fill] : [index + 1, fill]
    })),
    sources: []
  }
}

const textOf = (values: ComposeValues, id: string): string => {
  const value = values[id]
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * Die Vorschau des Datenmodells: Tabelle, Spalte, Datentyp, Pflicht und, sobald der Vorschlag vollständig ist, der
 * Füllwert aus derselben Rechnung wie die Antwort. Ohne Eingabe `undefined`.
 */
export function databasePreviewOf(
  item: FrameItem,
  words: InteractionMessages,
  values = item.values
): string | undefined {
  const leaf = databaseLeafOf(item.compose ?? [])
  if (!leaf || !values || Object.keys(values).length === 0) return undefined
  const proposal = databasePayloadOf(item.compose ?? [], values)
  const unset = words.compose.unset
  const type = values[DATABASE_FIELDS.type]
  const nullability = values[DATABASE_FIELDS.required]
  const w = words.database
  return words.listed([
    words.field(w.table, targetOf(leaf)?.label ?? ''),
    words.field(w.columnName, textOf(values, DATABASE_FIELDS.column) || unset),
    words.field(w.type, columnTypeFits(type) ? type : unset),
    words.field(
      w.nullability,
      nullability === NULLABILITY.required || nullability === NULLABILITY.optional
        ? w.nullabilities[nullability]
        : unset
    ),
    ...(proposal ? [words.field(w.fill, fillWord(proposal.fill))] : [])
  ])
}
