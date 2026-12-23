/**
 * Was der App-Rahmen am Sammelreview ableitet (agent-driven-interactions/44): die Vorschläge in der gewählten
 * Anzeige-Reihenfolge mit ihrer Entscheidung, wie viele eingeordnet sind, und die Vorschau. Die Anzeige-Reihenfolge
 * ist nur Ansicht: Zugeordnet wird über die ID (`withAction`), nie über die Stelle in der Anzeige.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import { BATCH_OPEN, batchActionsOf, type BatchAction } from '../../../shared/interactions/quick/compose-batch'
import {
  leavesOf,
  type ComposeLeaf,
  type ComposeNode,
  type ComposeValues
} from '../../../shared/interactions/quick/compose-tree'

export type BatchLeaf = ComposeLeaf & { kind: 'batch' }

/** Die Anzeige-Reihenfolge: wie vorgeschlagen, oder offene Vorschläge zuerst (sonst wie vorgeschlagen). */
export const BATCH_ORDERS = ['given', 'open-first'] as const
export type BatchOrder = (typeof BATCH_ORDERS)[number]

/** Ein Vorschlag in der Anzeige mit seiner Entscheidung. */
interface BatchRow {
  id: string
  label: string
  action: BatchAction | typeof BATCH_OPEN
}

/** Die Vorschläge in der Anzeige-Reihenfolge; die Sortierung ist stabil. */
export function batchRowsOf(leaf: BatchLeaf, values: ComposeValues | undefined, order: BatchOrder): BatchRow[] {
  const actions = batchActionsOf(leaf, values?.[leaf.id])
  const rows = leaf.items.map(({ id, label }, index) => ({ id, label, action: actions[index] ?? BATCH_OPEN }))
  if (order === 'given') return rows
  return [...rows].sort((a, b) => Number(b.action === BATCH_OPEN) - Number(a.action === BATCH_OPEN))
}

/**
 * Die Zeilen in einer festgehaltenen Reihenfolge (die IDs beim Umschalten auf „Offene zuerst“): Eine Entscheidung
 * verschiebt ihre Zeile so nicht unter Zeiger und Fokus weg. Unbekannte IDs zählen nicht, fehlende Zeilen stehen hinten.
 */
export function rowsIn(rows: readonly BatchRow[], ids: readonly string[] | undefined): BatchRow[] {
  if (!ids) return [...rows]
  const rank = (id: string) => {
    const at = ids.indexOf(id)
    return at < 0 ? ids.length : at
  }
  return [...rows].sort((a, b) => rank(a.id) - rank(b.id))
}

/** Wie viele Vorschläge eingeordnet sind, als Wort. */
export function batchProgressWord(leaf: BatchLeaf, values: ComposeValues | undefined, words: InteractionMessages) {
  const actions = batchActionsOf(leaf, values?.[leaf.id])
  const decided = actions.filter((action) => action !== BATCH_OPEN).length
  return words.review.batch.progress(decided, actions.length)
}

/** Die Entscheidungen gezählt als Wörter, etwa „Übernehmen 2 · Offen 1“; leere Gruppen fehlen. */
export function batchCountsWord(leaf: BatchLeaf, value: unknown, words: InteractionMessages): string {
  const actions = batchActionsOf(leaf, value)
  const groups = (['accept', 'defer', 'reject', BATCH_OPEN] as const).flatMap((action) => {
    const count = actions.filter((entry) => entry === action).length
    return count ? [words.review.batch.counted(words.review.batch.action[action], count)] : []
  })
  return words.listed(groups)
}

/** Die Vorschau des Sammelreviews: die Entscheidungen gezählt; ohne Eingabe `undefined`. */
export function batchPreviewOf(
  nodes: readonly ComposeNode[],
  values: ComposeValues | undefined,
  words: InteractionMessages
): string | undefined {
  const leaf = leavesOf(nodes).find((entry): entry is BatchLeaf => entry.kind === 'batch')
  if (!leaf || values?.[leaf.id] === undefined) return undefined
  return batchCountsWord(leaf, values[leaf.id], words)
}
