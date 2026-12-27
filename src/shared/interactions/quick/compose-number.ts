/**
 * Das Blatt „Zahl“ im Compose-Baum (agent-driven-interactions/60): eine endliche Zahl, die der Nutzer eintippt, für
 * das Feld `number` einer eigenen Komponente (komponenten.md „Zahl null bleibt ein gültiger Wert“). Es gehört nur zum
 * Baum des Kurztyps `component`; ein freier Baum weist es ab (`compose.ts`).
 *
 * Der Entwurf ist der getippte Text, so übersteht auch ein halb getippter Wert einen Neustart, ohne dass das
 * Wertschema der Entwürfe (ganze Zahlen) wachsen muss. Die Antwort ist die Zahl selbst: `numberOfText` liest den Text,
 * leer ist leer (nie `0`), `0` bleibt `0`, alles andere als eine endliche Dezimalzahl ist kein Wert.
 *
 * Ohne Import aus `compose-tree.ts` (kein Kreis): Die Form bekommt das ID-Schema des Baums übergeben.
 */
import * as v from 'valibot'
import { filledText } from '../ids'

/** So lang ist der getippte Text einer Zahl höchstens. */
export const NUMBER_TEXT_MAX = 64

/** Die Form des Blatts mit dem ID-Schema des Baums. */
export const numberLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('number'),
    id,
    label: filledText(200),
    optional: v.exactOptional(v.boolean())
  })

/** Eine Dezimalzahl mit Punkt oder Komma, optional mit Vorzeichen und Exponent; keine Hex- oder Leerzeichenformen. */
const DECIMAL = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/

/** Die Zahl zu einem getippten Text: `empty` ohne sichtbares Zeichen, `undefined` ohne endliche Zahl. */
export function numberOfText(text: string): number | 'empty' | undefined {
  const trimmed = text.trim()
  if (trimmed === '') return 'empty'
  if (!DECIMAL.test(trimmed)) return undefined
  const number = Number(trimmed.replace(',', '.'))
  return Number.isFinite(number) ? number : undefined
}

/** Ob ein Wert als Entwurf passt: ein getippter Text in seinen Grenzen, auch leer oder noch keine Zahl. */
export const numberDraftFits = (value: unknown): boolean =>
  typeof value === 'string' && value.length <= NUMBER_TEXT_MAX && !/[\r\n]/.test(value)

/** Ob ein Wert als Antwort passt: eine endliche Zahl, auch `0`. */
export const numberFits = (value: unknown): boolean => typeof value === 'number' && Number.isFinite(value)
