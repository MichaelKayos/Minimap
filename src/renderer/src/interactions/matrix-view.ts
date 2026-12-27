/**
 * Was der App-Rahmen an der Entscheidungsmatrix ableitet (agent-driven-interactions/44): die geltenden Gewichte neben
 * denen des Agenten, die berechnete Rangfolge als Datensatz für die Datensicht aus 37 (Tabelle und Diagramm), den
 * Platz jeder Variante an der persönlichen Wahl und die Vorschau. Gerechnet wird ungerundet (`matrixRanking`), nur
 * die Anzeige rundet auf zwei Stellen. Die Rangfolge setzt oder ändert nie die Wahl.
 */
import type { Dataset } from '../../../shared/datasets/dataset'
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import {
  matrixRanking,
  weightsOf,
  weightsValue,
  type RankedVariant
} from '../../../shared/interactions/quick/compose-matrix'
import {
  leafOf,
  leavesOf,
  type ComposeLeaf,
  type ComposeNode,
  type ComposeValues
} from '../../../shared/interactions/quick/compose-tree'
import type { QuickOption } from '../../../shared/interactions/quick/quick-type'

export type WeightsLeaf = ComposeLeaf & { kind: 'weights' }
type MatrixLeaf = ComposeLeaf & { kind: 'matrix' }

/** Die Matrix eines Baums mit dem Blatt der Gewichte, nach dem sie rechnet. */
export interface MatrixLeaves {
  weights: WeightsLeaf
  matrix: MatrixLeaf
}

/** Gewichte und Matrix eines Baums; `undefined`, wenn der Baum keine Matrix mit ihren Gewichten trägt. */
export function matrixLeavesOf(nodes: readonly ComposeNode[]): MatrixLeaves | undefined {
  const matrix = leavesOf(nodes).find((leaf): leaf is MatrixLeaf => leaf.kind === 'matrix')
  const weights = matrix && leafOf(nodes, matrix.weightsId)
  return matrix && weights?.kind === 'weights' ? { weights, matrix } : undefined
}

/** Ein Kriterium mit dem geltenden Gewicht und dem des Agenten. */
interface WeightRow {
  id: string
  label: string
  value: number
  original: number
}

/** Die Gewichte als Zeilen in Kriterienreihenfolge. */
export function weightRows(leaf: WeightsLeaf, values: ComposeValues | undefined): WeightRow[] {
  const current = weightsOf(leaf, values)
  return leaf.criteria.map(({ id, label, weight }, index) => ({
    id,
    label,
    value: current[index] ?? weight,
    original: weight
  }))
}

/** Der Wert der Gewichte, nachdem der Nutzer eines ändert; `undefined` bei fremdem Kriterium oder Wert. */
export function withWeight(
  leaf: WeightsLeaf,
  values: ComposeValues | undefined,
  criterionId: string,
  weight: number
): string[] | undefined {
  const at = leaf.criteria.findIndex((criterion) => criterion.id === criterionId)
  if (at < 0 || !Number.isSafeInteger(weight)) return undefined
  return weightsValue(weightsOf(leaf, values).map((current, index) => (index === at ? weight : current)))
}

/** Die berechnete Rangfolge zu den geltenden Gewichten; `undefined` ohne positives Gewicht. */
export function rankingOf({ weights, matrix }: MatrixLeaves, values: ComposeValues | undefined) {
  const ranked = matrixRanking(matrix.variants, weightsOf(weights, values))
  return 'reason' in ranked ? undefined : ranked
}

/** Die angezeigte Zahl: auf zwei Stellen gerundet. Nur für Tabelle, Diagramm und Wörter, nie für die Rangfolge. */
const shownScore = (score: number): number => Math.round(score * 100) / 100

/** Ein Ergebnis als Wort mit höchstens zwei Nachkommastellen. */
export const scoreWord = (score: number, locale: string): string =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(score)

const VARIANT = 'variant'
const SCORE = 'score'

/**
 * Die Rangfolge als Datensatz der Datensicht (Ticket 37): je Variante Name, Ergebnis und ihre Werte je Kriterium, in
 * der berechneten Reihenfolge. Ohne positives Gewicht stehen die Varianten in der Reihenfolge des Agenten ohne
 * Ergebnis und ohne Diagramm. Quellen nennt die Matrix keine.
 */
export function matrixDataset(
  leaves: MatrixLeaves,
  values: ComposeValues | undefined,
  words: InteractionMessages['review']['matrix']
): Dataset {
  const ranked = rankingOf(leaves, values)
  const rows: (Omit<RankedVariant, 'score' | 'rank'> & { score?: number })[] = ranked ?? leaves.matrix.variants
  return {
    title: words.ranking,
    columns: [
      { key: VARIANT, label: words.variant, kind: 'text' },
      { key: SCORE, label: words.score, kind: 'number' },
      ...leaves.weights.criteria.map((criterion, index) => ({
        key: `criterion-${index}`,
        label: criterion.label,
        kind: 'number' as const
      }))
    ],
    rows: rows.map((row) => ({
      rowId: row.id,
      cells: [row.label, row.score === undefined ? null : shownScore(row.score), ...row.scores]
    })),
    sources: [],
    ...(ranked && { chart: { label: VARIANT, value: SCORE } })
  }
}

/**
 * Die Varianten für die persönliche Wahl: in der Reihenfolge des Agenten, nicht der Rangfolge, damit eine neue
 * Rangfolge nichts unter dem Zeiger verschiebt; der Platz steht als Wort an jeder Variante.
 */
export function choiceOptions(
  leaves: MatrixLeaves,
  values: ComposeValues | undefined,
  words: InteractionMessages['review']['matrix'],
  locale: string
): QuickOption[] {
  const ranked = rankingOf(leaves, values)
  return leaves.matrix.variants.map(({ id, label }) => {
    const placed = ranked?.find((row) => row.id === id)
    if (!placed || !ranked) return { id, label }
    const place = words.place(placed.rank, ranked.length)
    return { id, label, description: words.placed(place, scoreWord(placed.score, locale)) }
  })
}

/** Die geänderten Gewichte als Wörter, ohne Änderung „Wie vorgeschlagen“. */
export function weightsWord(leaf: WeightsLeaf, values: ComposeValues | undefined, words: InteractionMessages): string {
  const changed = weightRows(leaf, values).filter((row) => row.value !== row.original)
  if (!changed.length) return words.review.matrix.agentWeights
  return words.listed(
    changed.map((row) => words.field(row.label, words.review.matrix.changed(row.value, row.original)))
  )
}

/** Die Vorschau der Matrix: die Wahl und die Gewichte; ohne Eingabe `undefined`. */
export function matrixPreviewOf(
  nodes: readonly ComposeNode[],
  values: ComposeValues | undefined,
  words: InteractionMessages
): string | undefined {
  const leaves = matrixLeavesOf(nodes)
  if (!leaves || !values || Object.keys(values).length === 0) return undefined
  const chosen = leaves.matrix.variants.find((variant) => variant.id === values[leaves.matrix.id])
  return words.listed([
    words.field(words.review.matrix.choice, chosen?.label ?? words.compose.unset),
    words.field(words.review.matrix.weights, weightsWord(leaves.weights, values, words))
  ])
}
