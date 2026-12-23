/**
 * Die Blätter der Entscheidungsmatrix im Compose-Baum (agent-driven-interactions/44, specs/mcp/README.md
 * „Alternativen gewichten“): „Gewichte“ mit den Kriterien und den Gewichten des Agenten, „Matrix“ mit den Varianten
 * und ihren Werten in Kriterienreihenfolge. Die berechnete Rangfolge ist nur Ansicht; der Wert der Matrix ist allein
 * die persönliche Wahl (eine Varianten-ID), eine neue Rangfolge setzt oder ändert sie nie.
 *
 * Die Grenzen folgen der Spezifikation (`quick.mjs`): bis 50 Kriterien und Varianten, Beschriftungen bis 2000
 * Zeichen, Werte und Gewichte ganzzahlig von 0 bis 5. Darum eigene Blätter statt Slider und Auswahl (je 20).
 *
 * Der Wert der Gewichte ist eine Liste von Ziffern in Kriterienreihenfolge (`['2', '4', '3']`): Werte im Entwurf
 * sind Text, Zahl oder eine Liste lokaler IDs (`composeValuesSchema`), eine Zahlenliste gibt es dort nicht. Als
 * Entwurf passen auch lauter Nullen; als Antwort braucht es ein positives Gewicht. Fehlen die Gewichte, gelten die
 * des Agenten. Die Antwort an den Agenten trägt Zahlen (`matrix.ts`).
 *
 * Ohne Import aus `compose-tree.ts` (kein Kreis): Die Form bekommt das ID-Schema des Baums übergeben.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'

/** Werte und Gewichte liegen ganzzahlig in diesem Bereich; die Spezifikation nennt 0 bis 5. */
export const MATRIX_SCORE = { min: 0, max: 5 } as const

/** Höchstens so viele Kriterien und Varianten; Beschriftungen höchstens so lang (`quick.mjs`). */
const MATRIX_LIMITS = { criteria: 50, variants: 50, label: 2_000 } as const

const score = v.pipe(v.number(), v.safeInteger(), v.minValue(MATRIX_SCORE.min), v.maxValue(MATRIX_SCORE.max))
const label = filledText(MATRIX_LIMITS.label)

/** Die Kriterien mit dem Gewicht des Agenten, wie Inhalt und Blatt sie tragen. */
export const matrixCriteriaSchema = v.pipe(
  v.array(v.strictObject({ id: localIdSchema, label, weight: score })),
  v.minLength(1),
  v.maxLength(MATRIX_LIMITS.criteria)
)

/** Die Varianten mit einem Wert je Kriterium in Kriterienreihenfolge. */
export const matrixVariantsSchema = v.pipe(
  v.array(
    v.strictObject({
      id: localIdSchema,
      label,
      scores: v.pipe(v.array(score), v.minLength(1), v.maxLength(MATRIX_LIMITS.criteria))
    })
  ),
  v.minLength(2),
  v.maxLength(MATRIX_LIMITS.variants)
)

/** Das Blatt „Gewichte“ mit dem ID-Schema des Baums. */
export const weightsLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('weights'),
    id,
    label: filledText(200),
    criteria: matrixCriteriaSchema,
    optional: v.exactOptional(v.boolean())
  })

/** Das Blatt „Matrix“: die Varianten, die Wahl als Wert, und das Blatt der Gewichte, nach dem sie rechnet. */
export const matrixLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('matrix'),
    id,
    label: filledText(200),
    weightsId: id,
    variants: matrixVariantsSchema,
    optional: v.exactOptional(v.boolean())
  })

interface WeightsShape {
  id: string
  criteria: readonly { id: string; weight: number }[]
}

interface Variant {
  id: string
  label: string
  scores: readonly number[]
}

const inRange = (value: number) => Number.isSafeInteger(value) && value >= MATRIX_SCORE.min && value <= MATRIX_SCORE.max

/** Die Gewichte aus dem Wert des Blatts; `undefined`, wenn der Wert keine Ziffer je Kriterium ist. */
function weightsFromValue(leaf: WeightsShape, value: unknown): number[] | undefined {
  if (!Array.isArray(value) || value.length !== leaf.criteria.length) return undefined
  const digits = value.map((entry) => (typeof entry === 'string' && /^\d$/.test(entry) ? Number(entry) : Number.NaN))
  return digits.every(inRange) ? digits : undefined
}

/** Der Wert des Blatts zu Gewichten in Kriterienreihenfolge. */
export const weightsValue = (weights: readonly number[]): string[] => weights.map(String)

/** Ob ein Wert als Entwurf passt: eine Ziffer von 0 bis 5 je Kriterium, auch lauter Nullen. */
export const weightsDraftFits = (leaf: WeightsShape, value: unknown): boolean =>
  weightsFromValue(leaf, value) !== undefined

/** Ob ein Wert als Antwort passt: wie im Entwurf und mindestens ein positives Gewicht. */
export const weightsFits = (leaf: WeightsShape, value: unknown): boolean =>
  weightsFromValue(leaf, value)?.some((weight) => weight > 0) ?? false

/** Die geltenden Gewichte: die des Nutzers, sonst die des Agenten. */
export const weightsOf = (leaf: WeightsShape, values: Readonly<Record<string, unknown>> | undefined): number[] =>
  weightsFromValue(leaf, values?.[leaf.id]) ?? leaf.criteria.map((criterion) => criterion.weight)

/** Ob ein Wert zur Matrix passt: eine angebotene Variante. */
export const matrixFits = (leaf: { variants: readonly Variant[] }, value: unknown): boolean =>
  leaf.variants.some((variant) => variant.id === value)

/** Eine Variante in der berechneten Rangfolge: ihr Wert und ihr Platz; gleiche Werte teilen den Platz. */
export interface RankedVariant extends Variant {
  score: number
  rank: number
}

/** Warum keine Rangfolge entsteht; dieselben Wörter wie die Regeln im Inhalt (`INPUT_RULES`). */
type MatrixProblem = 'one_score_per_criterion' | 'out_of_range' | 'positive_weight'

/** Was an Gewichten und Werten nicht rechnet; sonst `undefined`. */
function rankingProblem(variants: readonly Variant[], weights: readonly number[]): MatrixProblem | undefined {
  if (variants.some((variant) => variant.scores.length !== weights.length)) return 'one_score_per_criterion'
  if (![...weights, ...variants.flatMap((variant) => variant.scores)].every(inRange)) return 'out_of_range'
  return weights.some((weight) => weight > 0) ? undefined : 'positive_weight'
}

/**
 * Die berechnete Rangfolge: je Variante die Summe aus Wert mal Gewicht geteilt durch die Summe der Gewichte, absteigend.
 * Bei Gleichstand bleibt die Eingabereihenfolge (die Sortierung ist stabil und vergleicht die ganzzahligen Summen,
 * der Nenner ist für alle gleich). Gerundet wird erst in der Anzeige.
 */
export function matrixRanking(
  variants: readonly Variant[],
  weights: readonly number[]
): RankedVariant[] | { reason: MatrixProblem } {
  const problem = rankingProblem(variants, weights)
  if (problem) return { reason: problem }
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const sums = variants.map((variant) =>
    variant.scores.reduce((sum, value, index) => sum + value * (weights[index] ?? 0), 0)
  )
  const order = variants.map((_, index) => index).sort((a, b) => (sums[b] ?? 0) - (sums[a] ?? 0))
  return order.map((index) => {
    const sum = sums[index] ?? 0
    const variant = variants[index]!
    return { ...variant, score: sum / total, rank: 1 + sums.filter((other) => other > sum).length }
  })
}
