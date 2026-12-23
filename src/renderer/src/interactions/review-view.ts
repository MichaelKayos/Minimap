/**
 * Die Vorschau von Entscheidungsmatrix und Sammelreview im Rahmen (agent-driven-interactions/44): eigene Wörter statt
 * der Blatt-IDs, vor und nach dem Senden aus denselben Werten je Blatt.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { FrameItem } from '../../../shared/interactions/frame'
import type { ComposeLeaf, ComposeValue } from '../../../shared/interactions/quick/compose-tree'
import { batchCountsWord, batchPreviewOf } from './batch-view'
import { matrixPreviewOf, weightsWord } from './matrix-view'

/** Ob die Frage eine Entscheidungsmatrix oder ein Sammelreview ist (eigene Vorschau). */
export const isReviewBlock = (item: FrameItem): boolean => item.block === 'matrix' || item.block === 'batch'

/** Die Vorschau von Matrix oder Sammelreview zu diesen Werten; `undefined` ohne Eingabe. */
export function reviewPreviewOf(item: FrameItem, words: InteractionMessages, values = item.values): string | undefined {
  if (!item.compose) return undefined
  return item.block === 'batch'
    ? batchPreviewOf(item.compose, values, words)
    : matrixPreviewOf(item.compose, values, words)
}

/** Ein Wert der Blätter aus Ticket 44 als Wort: Gewichte, gewählte Variante oder die gezählten Entscheidungen. */
export function reviewValueWord(
  leaf: ComposeLeaf & { kind: 'weights' | 'matrix' | 'batch' },
  value: ComposeValue,
  words: InteractionMessages
): string {
  if (leaf.kind === 'weights') return weightsWord(leaf, { [leaf.id]: value }, words)
  if (leaf.kind === 'batch') return batchCountsWord(leaf, value, words)
  return leaf.variants.find((variant) => variant.id === value)?.label ?? ''
}
