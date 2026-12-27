/**
 * Kurztyp `matrix`: Entscheidungsmatrix (agent-driven-interactions/44, specs/mcp/README.md „Alternativen gewichten“).
 * Eingabe `criteria` mit Gewicht und `variants` mit einem Wert je Kriterium in Kriterienreihenfolge; Ergebnis
 * `variantId` und `weights` mit genau einem Gewicht je Kriterien-ID. Keine automatische Übernahme des ersten Platzes:
 * Die berechnete Rangfolge ist nur Ansicht, die Wahl trifft der Nutzer, auch eine niedriger bewertete Alternative.
 *
 * Im App-Rahmen ist matrix ein Compose-Baum aus zwei Blättern mit den Feldnamen der Antwort als IDs: „Gewichte“
 * (optional: ohne Änderung gelten die des Agenten) und „Matrix“ mit der persönlichen Wahl (`compose-matrix.ts`).
 * Bestätigt ist eine Entscheidung erst mit dem Senden über die Aktionen des Rahmens.
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { localIdSchema } from '../ids'
import { breach, inputBreach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'
import { MATRIX_SCORE, matrixCriteriaSchema, matrixVariantsSchema, weightsOf, weightsValue } from './compose-matrix'
import { composePayloadOf, leafOf, type ComposeNode } from './compose-tree'
import type { QuickType } from './quick-type'

const matrixContent = v.strictObject({
  type: v.literal('matrix'),
  criteria: matrixCriteriaSchema,
  variants: matrixVariantsSchema
})

type MatrixContent = v.InferOutput<typeof matrixContent>

const matrixAnswer = v.strictObject({
  variantId: localIdSchema,
  weights: v.array(
    v.strictObject({
      id: localIdSchema,
      weight: v.pipe(v.number(), v.safeInteger(), v.minValue(MATRIX_SCORE.min), v.maxValue(MATRIX_SCORE.max))
    })
  )
})

type MatrixAnswer = v.InferOutput<typeof matrixAnswer>

/** Die Blatt-IDs des Baums, zugleich die Felder der Antwort. */
export const MATRIX_FIELDS = { weights: 'weights', variant: 'variantId' } as const

/** Der Baum, den der Baustein zeigt: die Gewichte und die Matrix mit der Wahl. */
const matrixTreeOf = (content: Pick<MatrixContent, 'criteria' | 'variants'>): ComposeNode[] => [
  {
    kind: 'weights',
    id: MATRIX_FIELDS.weights,
    label: MATRIX_FIELDS.weights,
    criteria: content.criteria,
    optional: true
  },
  {
    kind: 'matrix',
    id: MATRIX_FIELDS.variant,
    label: MATRIX_FIELDS.variant,
    weightsId: MATRIX_FIELDS.weights,
    variants: content.variants
  }
]

/**
 * Die Antwort zu einem Entwurf: die gewählte Variante und die geltenden Gewichte in Kriterienreihenfolge;
 * `undefined` ohne Wahl oder ohne positives Gewicht. Dieselbe Rechnung im Host, im Rahmen und in der Vorschau.
 */
export function matrixPayloadOf(nodes: readonly ComposeNode[], values: unknown): MatrixAnswer | undefined {
  const payload = composePayloadOf(nodes, values)
  const weights = leafOf(nodes, MATRIX_FIELDS.weights)
  const variantId = payload?.[MATRIX_FIELDS.variant]
  if (!payload || weights?.kind !== 'weights' || typeof variantId !== 'string') return undefined
  const chosen = weightsOf(weights, payload)
  if (!chosen.some((weight) => weight > 0)) return undefined
  return { variantId, weights: weights.criteria.map(({ id }, index) => ({ id, weight: chosen[index] ?? 0 })) }
}

/** Was die Kriterien und Varianten über mehrere Felder falsch machen; Pfad ab `/content`. */
function contentProblem({ criteria, variants }: MatrixContent): Refusal<'invalid_input'> | undefined {
  const criterion = firstRepeat(criteria.map((item) => item.id))
  if (criterion !== undefined) return breach(`/content/criteria/${criterion}/id`, 'unique_ids')
  const variant = firstRepeat(variants.map((item) => item.id))
  if (variant !== undefined) return breach(`/content/variants/${variant}/id`, 'unique_ids')
  const uneven = variants.findIndex((item) => item.scores.length !== criteria.length)
  if (uneven >= 0) return breach(`/content/variants/${uneven}/scores`, 'one_score_per_criterion')
  return criteria.some((item) => item.weight > 0) ? undefined : breach('/content/criteria', 'positive_weight')
}

/** Was eine Antwort falsch macht: Form, Variante, genau ein Gewicht je Kriterien-ID, ein positives Gewicht. */
function answerProblem(content: MatrixContent, payload: unknown, base: string): Refusal<'invalid_input'> | undefined {
  const read = v.safeParse(matrixAnswer, payload)
  if (!read.success) return inputBreach(read.issues, base)
  const { variantId, weights } = read.output
  if (!content.variants.some((item) => item.id === variantId)) return breach(`${base}/variantId`, 'known_option')
  const seen = new Set<string>()
  for (const [index, { id }] of weights.entries()) {
    if (!content.criteria.some((item) => item.id === id)) return breach(`${base}/weights/${index}/id`, 'known_option')
    if (seen.has(id)) return breach(`${base}/weights/${index}/id`, 'unique_ids')
    seen.add(id)
  }
  if (seen.size < content.criteria.length) return breach(`${base}/weights`, 'too_few')
  return weights.some((item) => item.weight > 0) ? undefined : breach(`${base}/weights`, 'positive_weight')
}

export const matrixType: QuickType<'matrix', MatrixContent> = {
  type: 'matrix',
  content: matrixContent,
  rules: contentProblem,
  title: () => undefined,
  checkAnswer: answerProblem,
  fitsSchema: () => false,
  frame: (content) => ({ question: { id: 'values', options: [] }, compose: matrixTreeOf(content) }),
  answer: (content, selection) =>
    isRecord(selection) ? matrixPayloadOf(matrixTreeOf(content), selection['values']) : undefined,
  valuesOf(content, payload) {
    const read = v.safeParse(matrixAnswer, payload)
    if (!read.success || answerProblem(content, payload, '')) return undefined
    const weightOf = (id: string) => read.output.weights.find((item) => item.id === id)?.weight ?? 0
    return {
      [MATRIX_FIELDS.weights]: weightsValue(content.criteria.map((item) => weightOf(item.id))),
      [MATRIX_FIELDS.variant]: read.output.variantId
    }
  }
}
