/**
 * Was der App-Rahmen an einem Baustein ableitet (agent-driven-interactions/11): ob ein Entwurf zum Senden reicht,
 * wie eine Auswahl sofort aussieht, die Reihenfolge eines Rankings und ihre Verschiebung, der Schritt eines
 * Schrittknotens und die Vorschau eines Compose-Entwurfs als Wörter.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { FrameItem } from '../../../shared/interactions/frame'
import {
  leavesOf,
  type ComposeLeaf,
  type ComposeValue,
  type ComposeValues
} from '../../../shared/interactions/quick/compose-tree'
import { stylePayloadOf } from '../../../shared/interactions/quick/style'
import {
  applyGrillingOp,
  EMPTY_ROUND,
  roundOf,
  type GrillingOp
} from '../../../shared/interactions/quick/grilling-round'
import { stylePreviewOf } from './style-view'
import { adrPreviewOf, isAdrBlock } from './adr-view'
import { blockPayloadOf } from '../../../shared/interactions/quick/tree-payload'
import { accessCountsWord } from './access-matrix-view'
import { policyWord } from './api-view'
import { strategyWord } from './failure-view'
import { fieldLabelOf } from './field-labels'
import { planWord } from './plan-view'
import { reviewValueWord } from './review-view'

/** Eine Auswahl im Baustein: eine Option, der Wert eines Blatts im Compose-Baum oder ein ganzer Entwurf (style). */
export type BlockChoice =
  | { optionId: string }
  | { leafId: string; value: ComposeValue }
  | { values: ComposeValues }
  /** Ein lokaler Schritt der Fragerunde (Ticket 15). */
  | { grilling: GrillingOp }
  /** Die zur erneuten Prüfung markierten Werte sind geprüft (Ticket 17). */
  | { reviewed: true }

/** Ob die Hauptaktion etwas zu senden hat: eine Option, bei Compose alle Pflichtblätter, bei style ein Entwurf. */
export function hasDraft(item: FrameItem): boolean {
  // Ein Wert zur erneuten Prüfung (Ticket 17) sperrt das Senden, bis der Nutzer ihn prüft.
  if (item.recheck?.length) return false
  // Die Fragerunde (Ticket 15) sendet nur vollständig: keine offene Pflicht, kein Entwurf, nichts Veraltetes.
  if (item.grilling) return roundOf(item.grilling, item.round ?? EMPTY_ROUND).complete
  if (item.style) return stylePayloadOf(item.style, item.values) !== undefined
  return item.compose ? blockPayloadOf(item.block, item.compose, item.values ?? {}) !== undefined : Boolean(item.draft)
}

/** Die Frage, wie sie nach der Auswahl aussieht, bevor der Hauptprozess sie bestätigt. */
export function withChoice(item: FrameItem, choice: BlockChoice): FrameItem {
  if ('reviewed' in choice) {
    const { recheck: _recheck, ...rest } = item
    return rest
  }
  if ('optionId' in choice) return { ...item, draft: choice.optionId }
  if ('values' in choice) return { ...item, values: choice.values }
  if ('grilling' in choice) {
    const round = item.grilling && applyGrillingOp(item.grilling, item.round ?? EMPTY_ROUND, choice.grilling)
    return round ? { ...item, round } : item
  }
  return { ...item, values: { ...item.values, [choice.leafId]: choice.value } }
}

/** Die gezeigte Reihenfolge eines Rankings: die gewählte, sonst die des Agenten (noch keine Antwort). */
export function orderOf(leaf: ComposeLeaf & { kind: 'ranking' }, values: ComposeValues | undefined): string[] {
  const chosen = values?.[leaf.id]
  return Array.isArray(chosen) ? [...chosen] : leaf.items.map((entry) => entry.id)
}

/** Die Reihenfolge nach dem Verschieben des Eintrags an `index` um `delta`; am Rand bleibt sie, wie sie ist. */
export function movedOrder(order: readonly string[], index: number, delta: -1 | 1): string[] | undefined {
  const target = index + delta
  if (target < 0 || target >= order.length) return undefined
  const next = [...order]
  const [moved] = next.splice(index, 1)
  if (moved === undefined) return undefined
  next.splice(target, 0, moved)
  return next
}

/**
 * Der Schlüssel des gezeigten Schritts: je Frage und Schrittknoten. Er übersteht eine neue Fassung (Ticket 17, Leseposition);
 * hat die neue weniger Schritte, zeigt der Knoten ihren letzten.
 */
export const stepKey = (item: FrameItem, stepsId: string): string => `${item.interactionId}:${stepsId}`

type SelectionLeaf = Extract<ComposeLeaf, { kind: 'choice' | 'single' | 'compare' | 'impact' | 'many' | 'ranking' }>

/** Ein Wert eines Blatts mit Einträgen als Wort: die gewählte Option, die gewählten oder die Reihenfolge. */
function selectionValueWord(leaf: SelectionLeaf, value: ComposeValue, words: InteractionMessages): string {
  if (leaf.kind === 'choice' || leaf.kind === 'single')
    return leaf.options.find((option) => option.id === value)?.label ?? ''
  if (leaf.kind === 'compare') return leaf.versions.find((entry) => entry.id === value)?.label ?? ''
  // Ticket 58: Ausgangspunkt mit Namen, Prüfbereiche als IDs; die eigene Vorschau steht in `impact-view.ts`.
  if (leaf.kind === 'impact') return leaf.nodes.find((node) => node.id === value)?.label ?? ''
  // Ticket 45: Die Mehrfachauswahl nennt ihre gewählten Einträge.
  if (leaf.kind === 'many')
    return words.listed(
      leaf.options.filter((option) => [value].flat().includes(option.id)).map((option) => option.label)
    )
  const order = Array.isArray(value) ? value : []
  return words.listed(order.map((id) => leaf.items.find((entry) => entry.id === id)?.label ?? id))
}

/** Ein Wert als Wort: Option, Reihenfolge der Beschriftungen oder Zahl mit Einheit. */
function valueWord(leaf: ComposeLeaf, value: ComposeValue, words: InteractionMessages): string {
  if (leaf.kind === 'text' || leaf.kind === 'number' || leaf.kind === 'database') return String(value).trim()
  if (leaf.kind === 'plan') return planWord(leaf, value, words)
  if (leaf.kind === 'failure') return strategyWord(value, words.failure)
  if (leaf.kind === 'slider') return words.compose.amount(Number(value), leaf.unit)
  if (leaf.kind === 'weights' || leaf.kind === 'matrix' || leaf.kind === 'batch')
    return reviewValueWord(leaf, value, words)
  if (leaf.kind === 'api') return policyWord(value, words.api)
  if (leaf.kind === 'impact-tests') return words.listed([value].flat().map(String))
  if (leaf.kind === 'access') return accessCountsWord(leaf, value, words.accessMatrix, words.listed)
  return selectionValueWord(leaf, value, words)
}

/** Die Vorschau eines Compose-Entwurfs: Blatt und Wert je beantwortetem Blatt; ohne Werte `undefined`. */
export function composePreviewOf(
  item: FrameItem,
  words: InteractionMessages,
  values = item.values
): string | undefined {
  if (item.style) return stylePreviewOf(item.style, words, values)
  // Ticket 53: Variante mit Nachteil, Begründung, Wiedervorlage und Modellstand.
  if (isAdrBlock(item)) return adrPreviewOf(item, words, values)
  if (!item.compose || !values) return undefined
  const parts = leavesOf(item.compose).flatMap((leaf) => {
    const value = values[leaf.id]
    // Ticket 60: Ein leeres Feld einer eigenen Komponente entfällt auch in der Vorschau, wie in der Antwort.
    if (
      item.component &&
      ((typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0))
    )
      return []
    return value === undefined ? [] : [words.field(fieldLabelOf(item, leaf, words), valueWord(leaf, value, words))]
  })
  return parts.length ? words.listed(parts) : undefined
}
