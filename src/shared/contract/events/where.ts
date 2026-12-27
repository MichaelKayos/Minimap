/**
 * Der Filter `where` eines Abos (architecture/124): ein Objekt aus Feldern der Nutzlast, je Feld ein Wort (Gleichheit)
 * oder `{ prefix }` (der Text beginnt so; `startsWith`, ohne Pfadlogik). Alle Felder müssen passen. Er ist Daten, keine
 * Funktion: Er geht über die Prozessgrenze (`events.subscribe`), der Kern filtert damit vor dem Versand, und die
 * Workflow-Auslöser (architecture/129) nehmen denselben Filter.
 *
 * Ein Präfix gilt für Kennungen (Texte mit Marke, eigene Ereignisse `ext.<id>.*`), nicht für Wörter einer Auswahl.
 * Achtung bei `files.changed`: `folder: ''` heißt „alles neu lesen“; ein Präfix wie `{ prefix: 'src' }` lässt dieses
 * Ereignis aus.
 */
import * as v from 'valibot'
import { PAYLOAD_FIELDS, PAYLOAD_KEY } from './define'

/** So lang darf ein Wort oder Präfix des Filters sein, wie eine Kennung der Nutzlast. */
const WHERE_TEXT = 4_096

const whereText = v.pipe(v.string(), v.maxLength(WHERE_TEXT))

/** Ein Präfix für eine Kennung. */
// Exportiert, weil die Deklaration von `events` (subscribe.ts) den Namen braucht; sonst erzeugt das Typenpaket
// `subscribe.d.ts` nicht (scripts/lib/extension-api-types.mjs).
// fallow-ignore-next-line unused-type
export interface WherePrefix {
  readonly prefix: string
}

/** Ein Filter als Daten, wie er über die Verbindung geht. */
export type WhereData = Readonly<Record<string, string | WherePrefix>>

/** Der Filter, wie `events.subscribe` ihn nimmt. */
export const whereSchema = v.pipe(
  v.record(v.pipe(v.string(), v.regex(PAYLOAD_KEY)), v.union([whereText, v.object({ prefix: whereText })])),
  v.maxEntries(PAYLOAD_FIELDS)
) as v.GenericSchema<unknown, WhereData>

/** Ein Feld des Filters: eine Kennung (mit Marke oder freier Text) nimmt Text oder Präfix, eine Auswahl nur ihre Wörter. */
type WhereValue<T> = T extends string
  ? string extends T
    ? string | WherePrefix
    : T extends v.Brand<infer _Name>
      ? string | WherePrefix
      : T
  : never

/** Der Filter für die Nutzlast `P`: jedes Feld frei; ein Feld, das `P` nicht hat, ist ein Typfehler. */
export type Where<P> = { readonly [K in keyof P]?: WhereValue<P[K]> }

const isPrefix = (value: string | WherePrefix): value is WherePrefix => typeof value === 'object'

/** Ob `payload` zum Filter passt; ohne Filter immer. Ein Feld, das fehlt oder kein Text ist, passt nicht. */
export function matchesWhere(payload: unknown, where: WhereData | undefined): boolean {
  if (!where) return true
  const fields = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>
  return Object.entries(where).every(([field, wanted]) => {
    const value = fields[field]
    if (typeof value !== 'string') return false
    return isPrefix(wanted) ? value.startsWith(wanted.prefix) : value === wanted
  })
}

/** Ein Schlüssel je Filter, unabhängig von der Folge der Felder; ohne Filter derselbe wie für `{}`. */
export function whereKey(where: WhereData | undefined): string {
  const fields = Object.entries(where ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return JSON.stringify(fields)
}

interface Inspectable {
  readonly type: string
  readonly entries?: Readonly<Record<string, v.GenericSchema>>
  readonly wrapped?: v.GenericSchema
}

/** Ob das Schema eines Felds Text ohne feste Auswahl ist (eine Kennung), durch `optional` hindurch. */
function isText(schema: v.GenericSchema): boolean {
  const inspected = schema as unknown as Inspectable
  if (inspected.type === 'optional') return inspected.wrapped ? isText(inspected.wrapped) : false
  return inspected.type === 'string'
}

/**
 * Das erste Feld des Filters, das nicht zur Nutzlast `payload` (dem Schema eines Ereignisses) passt: ein Feld, das
 * sie nicht hat, ein Wort, das ihr Feld nie annimmt, oder ein Präfix auf einer Auswahl. Passt alles, `undefined`.
 */
export function whereProblem(payload: v.GenericSchema, where: WhereData): string | undefined {
  const entries = (payload as unknown as Inspectable).entries ?? {}
  return Object.entries(where).find(([field, wanted]) => {
    const schema = entries[field]
    if (!schema) return true
    return isPrefix(wanted) ? !isText(schema) : !v.is(schema, wanted)
  })?.[0]
}
