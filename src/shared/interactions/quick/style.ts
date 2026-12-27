/**
 * Kurztyp `style`: Stilrichtungen vergleichen und kombinieren (agent-driven-interactions/47, E9, gestaltung-c4.md).
 * Der Agent nennt ein Thema und mindestens zwei Richtungen mit stabiler ID, Beschriftung und je einem Wert für
 * Aufbau, Farbwelt, Schrift und Abstände. Die Werte stammen aus geschlossenen Mengen (`STYLE_VALUES`): Der
 * Baustein im App-Rahmen rendert dieselben lokalen Beispieldaten in jeder Richtung mit Minimap-Variablen; ein Wert
 * ist nur ein Schlüssel dafür, nie CSS, nie eine Klasse aus fremder Hand, nie ausgeführter Code. Abweichend von
 * `specs/mcp/quick.mjs` (dort freier Text) ist ein unbekannter Wert deshalb `allowed_value`.
 *
 * Die Antwort ist eine Stilpräferenz ohne Schreibrechte: gewählte Richtung, die vier Eigenschaften, welche davon
 * fixiert sind, worauf sich ein Kommentar bezieht und der optionale Kommentar. Der Entwurf steht im App-Rahmen als
 * Ganzes in `values` (`fitsValues`), denn ein Richtungswechsel ändert mehrere Eigenschaften auf einmal.
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { filledText, localIdSchema } from '../ids'
import { breach, inputBreach } from '../reasons'
import { firstRepeat } from './choice'
import type { ComposeValues } from './compose-tree'
import type { QuickType } from './quick-type'

/** Die Eigenschaften einer Richtung, in der Reihenfolge der Bedienung. */
export const STYLE_PROPERTIES = ['layout', 'palette', 'typeface', 'density'] as const
export type StyleProperty = (typeof STYLE_PROPERTIES)[number]

/** Die benannten Werte je Eigenschaft; der Baustein kennt für jeden genau eine Darstellung. */
export const STYLE_VALUES = {
  layout: ['dashboard', 'editorial', 'ledger'],
  palette: ['ink', 'paper', 'mint'],
  typeface: ['sans', 'serif', 'mono'],
  density: ['normal', 'airy', 'compact']
} as const satisfies Record<StyleProperty, readonly string[]>

export type StyleLook = { [P in StyleProperty]: (typeof STYLE_VALUES)[P][number] }

/** Worauf sich ein Kommentar bezieht: eine Fläche der Beispieldaten. */
export const STYLE_TARGETS = ['page', 'heading', 'chart', 'figures'] as const
export type StyleTarget = (typeof STYLE_TARGETS)[number]

/** So lang darf ein Kommentar zur Auswahl höchstens sein. */
export const STYLE_COMMENT_MAX = 2_000

/** So viele Richtungen nimmt ein Inhalt höchstens (wie die Listen in `quick.mjs`). */
const DIRECTIONS_MAX = 50

/** So lang ist ein Titel höchstens (`createFrameSchema`); ein längeres Thema kürzt der Titel. */
const TITLE_MAX = 200

const look = {
  layout: v.picklist(STYLE_VALUES.layout),
  palette: v.picklist(STYLE_VALUES.palette),
  typeface: v.picklist(STYLE_VALUES.typeface),
  density: v.picklist(STYLE_VALUES.density)
}

const directionSchema = v.strictObject({ id: localIdSchema, label: filledText(200), ...look })
const directionsSchema = v.pipe(v.array(directionSchema), v.minLength(2), v.maxLength(DIRECTIONS_MAX))

const styleContent = v.strictObject({
  type: v.literal('style'),
  subject: filledText(2_000),
  directions: directionsSchema
})

type StyleContent = v.InferOutput<typeof styleContent>

/** Was der Baustein zeigt: Thema und Richtungen, wie der Vertrag des Rahmens sie liest. */
export const styleFrameSchema = v.object({ subject: filledText(2_000), directions: directionsSchema })
export type StyleFrame = v.InferOutput<typeof styleFrameSchema>
export type StyleDirection = StyleFrame['directions'][number]

/** Die Antwort: Richtung, Eigenschaften, Fixierungen ohne Wiederholung, Bezug und optionaler Kommentar. */
const answerSchema = v.strictObject({
  directionId: localIdSchema,
  ...look,
  locked: v.pipe(v.array(v.picklist(STYLE_PROPERTIES)), v.maxLength(STYLE_PROPERTIES.length)),
  target: v.picklist(STYLE_TARGETS),
  comment: v.exactOptional(filledText(STYLE_COMMENT_MAX))
})

export type StyleAnswer = v.InferOutput<typeof answerSchema>

/** Die Antwort mit Pfad und Regel geprüft, relativ zu `base`; sonst `undefined`. */
function answerProblem(frame: StyleFrame, payload: unknown, base: string) {
  const read = v.safeParse(answerSchema, payload)
  if (!read.success) return inputBreach(read.issues, base)
  if (!frame.directions.some((direction) => direction.id === read.output.directionId))
    return breach(`${base}/directionId`, 'known_option')
  const twice = firstRepeat(read.output.locked)
  return twice === undefined ? undefined : breach(`${base}/locked/${twice}`, 'unique_ids')
}

/**
 * Die Nutzlast zu einem Entwurf im Rahmen; ein leerer Kommentar fällt weg. `undefined`, solange der Entwurf nicht
 * vollständig ist oder etwas nicht zum Inhalt passt. Dieselbe Prüfung im Hauptprozess und in der Oberfläche.
 */
export function stylePayloadOf(frame: StyleFrame, values: unknown): StyleAnswer | undefined {
  if (!isRecord(values)) return undefined
  const { comment, ...rest } = values
  const kept = typeof comment === 'string' && comment.trim() ? { ...rest, comment } : rest
  if (answerProblem(frame, kept, '')) return undefined
  return v.parse(answerSchema, kept)
}

const frameOf = (content: StyleContent): StyleFrame => ({ subject: content.subject, directions: content.directions })

/**
 * Ein Entwurf für eine neue Fassung, deren gewählte Richtung fehlt (Ticket 48): Er wechselt auf die erste Richtung,
 * fixierte Eigenschaften behalten ihren Wert, Bezug und Kommentar bleiben. `undefined`, wenn er auch so nicht passt.
 */
function rebasedValues(frame: StyleFrame, values: ComposeValues): ComposeValues | undefined {
  const first = frame.directions[0]
  const locked = values['locked']
  if (!first || !Array.isArray(locked)) return undefined
  const kept = Object.fromEntries(
    STYLE_PROPERTIES.filter((property) => locked.includes(property)).map((property) => [property, values[property]])
  )
  const { id, label: _label, ...look } = first
  const rebased: ComposeValues = { ...values, directionId: id, ...look, ...kept }
  return stylePayloadOf(frame, rebased) ? rebased : undefined
}

export const styleType: QuickType<'style', StyleContent> = {
  type: 'style',
  content: styleContent,
  rules(content) {
    const twice = firstRepeat(content.directions.map((direction) => direction.id))
    return twice === undefined ? undefined : breach(`/content/directions/${twice}/id`, 'unique_ids')
  },
  title: (content) => content.subject.trim().slice(0, TITLE_MAX),
  checkAnswer: (content, payload, base) => answerProblem(frameOf(content), payload, base),
  fitsSchema: () => false,
  fitsValues: (content, values: ComposeValues) => stylePayloadOf(frameOf(content), values) !== undefined,
  carryValues: (content, values: ComposeValues) => rebasedValues(frameOf(content), values),
  frame: (content) => ({
    question: { id: 'values', text: content.subject, options: [] },
    style: frameOf(content)
  }),
  answer: (content, selection) =>
    isRecord(selection) ? stylePayloadOf(frameOf(content), selection['values']) : undefined
}
