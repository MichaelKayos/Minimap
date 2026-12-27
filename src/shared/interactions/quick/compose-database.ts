/**
 * Das Blatt „Datenmodell“ im Compose-Baum (agent-driven-interactions/55, komponenten.md „database“): die Tabellen,
 * die der Agent nennt, die Zieltabelle für die neue Spalte und die Zahl ihrer bestehenden Zeilen. Der Wert ist der
 * Name der neuen Spalte.
 *
 * Zwei Arten, wie Schlüssel und Ziel feststehen:
 * - **Feste Regel**, solange der Agent weder `columns` noch `targetTableId` schickt (das ursprüngliche Kurzformat):
 *   Jede Tabelle hat den Primärschlüssel `id`, die erste bekommt die neue Spalte, jede weitere verweist mit einem
 *   Fremdschlüssel auf deren `id` (eins zu viele). Belegt ist damit der Name `id`.
 * - **Angegeben**, sobald eines der beiden Felder da ist: Es gilt nur, was der Agent liefert. Ziel ist
 *   `targetTableId` (ohne Angabe die erste Tabelle), belegt sind die Spaltennamen der Zieltabelle, Schlüssel und
 *   Verweise stehen an den Spalten. Eine Tabelle ohne `columns` hat dann keine Schlüssel; nichts wird erfunden.
 *
 * Ein Spaltenname beginnt mit einem Kleinbuchstaben, danach Kleinbuchstaben, Ziffern oder Unterstrich, zusammen
 * höchstens 63 Zeichen (die Grenze von PostgreSQL für Bezeichner); das gilt für die neue Spalte wie für die Spalten
 * des Agenten. Der Datentyp einer bestehenden Spalte ist kurzer Text, nur zum Lesen, er geht nie ins SQL. Als Entwurf
 * passt jeder einzeilige Text, damit der Nutzer einen halb getippten Namen behält; als Antwort nur ein gültiger,
 * freier Name.
 *
 * Das Blatt zeigt nur: Minimap verbindet sich mit keiner Datenbank und führt kein SQL aus. Ohne Import aus
 * `compose-tree.ts` (kein Kreis): Die Form bekommt das ID-Schema des Baums übergeben.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'
import { textDraftFits } from './compose-text'

/** Die Datentypen der neuen Spalte, wie sie in der Antwort und im SQL stehen. */
export const COLUMN_TYPES = ['TEXT', 'INTEGER'] as const
export type ColumnType = (typeof COLUMN_TYPES)[number]

/** Der Füllwert je Datentyp für bestehende Zeilen einer Pflichtspalte; fest und in jeder Sprache derselbe. */
export const COLUMN_FILLS = { TEXT: '', INTEGER: 0 } as const satisfies Record<ColumnType, string | number>

/** Der Primärschlüssel jeder Tabelle nach der festen Regel; in der Zieltabelle damit ein belegter Name. */
export const PRIMARY_KEY = 'id'

const DATABASE_LIMITS = { tables: 50, columns: 50, text: 2_000, type: 63 } as const

const COLUMN_NAME = /^[a-z][a-z0-9_]{0,62}$/

const columnNameSchema = v.pipe(v.string(), v.regex(COLUMN_NAME))

/** Eine Spalte, wie der Agent sie nennt: Name, Datentyp als Text, Primärschlüssel und Verweis optional. */
const tableColumnSchema = v.strictObject({
  name: columnNameSchema,
  type: filledText(DATABASE_LIMITS.type),
  primaryKey: v.exactOptional(v.boolean()),
  references: v.exactOptional(v.strictObject({ tableId: localIdSchema, column: columnNameSchema }))
})

export type TableColumn = v.InferOutput<typeof tableColumnSchema>

/** Die Tabellen, wie Inhalt und Blatt sie tragen: 2 bis 50, je ID, Name und optional 1 bis 50 Spalten. */
export const databaseTablesSchema = v.pipe(
  v.array(
    v.strictObject({
      id: localIdSchema,
      label: filledText(DATABASE_LIMITS.text),
      columns: v.exactOptional(v.pipe(v.array(tableColumnSchema), v.minLength(1), v.maxLength(DATABASE_LIMITS.columns)))
    })
  ),
  v.minLength(2),
  v.maxLength(DATABASE_LIMITS.tables)
)

export type DatabaseTable = v.InferOutput<typeof databaseTablesSchema>[number]

/** Die Zahl bestehender Zeilen der Zieltabelle: ganz, ab 0. */
export const databaseRowsSchema = v.pipe(
  v.number(),
  v.safeInteger(),
  v.minValue(0),
  v.maxValue(Number.MAX_SAFE_INTEGER)
)

/** Die Zieltabelle, wenn der Agent sie nennt. */
export const targetTableIdSchema = v.exactOptional(localIdSchema)

/** Das Blatt mit dem ID-Schema des Baums. */
export const databaseLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('database'),
    id,
    label: filledText(200),
    tables: databaseTablesSchema,
    targetTableId: targetTableIdSchema,
    rows: databaseRowsSchema,
    optional: v.exactOptional(v.boolean())
  })

/** Was Inhalt und Blatt gemeinsam tragen: die Tabellen und die Zieltabelle. */
export interface DatabaseModel {
  tables: readonly DatabaseTable[]
  targetTableId?: string
}

/** Ob der Agent Spalten oder Zieltabelle angegeben hat; sonst gilt die feste Regel. */
export const isDeclared = (model: DatabaseModel): boolean =>
  model.targetTableId !== undefined || model.tables.some((table) => table.columns !== undefined)

/** Die Tabelle, die die neue Spalte bekommt: die genannte, ohne Angabe die erste; `undefined` bei fremder ID. */
export const targetOf = (model: DatabaseModel): DatabaseTable | undefined =>
  model.targetTableId === undefined ? model.tables[0] : model.tables.find((table) => table.id === model.targetTableId)

/** Die belegten Namen der Zieltabelle: nach fester Regel `id`, sonst die Spalten, die der Agent nennt. */
export const takenColumns = (model: DatabaseModel): string[] =>
  isDeclared(model) ? (targetOf(model)?.columns ?? []).map((column) => column.name) : [PRIMARY_KEY]

/** Was einen Spaltennamen sperrt: `pattern` (Form), `unique_ids` (in der Zieltabelle belegt), sonst nichts. */
export function columnProblem(model: DatabaseModel, name: string): 'pattern' | 'unique_ids' | undefined {
  if (!COLUMN_NAME.test(name)) return 'pattern'
  return takenColumns(model).includes(name) ? 'unique_ids' : undefined
}

/** Ob ein Wert als Entwurf passt: ein einzeiliger Text, auch ein ungültiger Name. */
export const columnDraftFits = (value: unknown): boolean => textDraftFits({ singleLine: true }, value)

/** Ob ein Wert als Antwort passt: ein gültiger, freier Spaltenname. */
export const columnFits = (model: DatabaseModel, value: unknown): value is string =>
  typeof value === 'string' && columnProblem(model, value) === undefined

/** Ob ein Wert ein angebotener Datentyp ist. */
export const columnTypeFits = (value: unknown): value is ColumnType => COLUMN_TYPES.some((type) => type === value)
