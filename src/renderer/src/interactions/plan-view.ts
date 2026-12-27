/**
 * Was der App-Rahmen an Tagesplanung und Auftragsrahmen ableitet (agent-driven-interactions/43): welche Aufgaben
 * gewählt sind und in welcher Reihenfolge sie stehen, wie viel Zeit sie brauchen und was übrig bleibt, und die
 * Vorschau als Wörter. Gewählte Aufgaben stehen in der Reihenfolge des Nutzers vorn, die übrigen in der des
 * Agenten dahinter; nur gewählte lassen sich verschieben. Das Budget des Agenten bleibt neben dem geänderten Wert
 * sichtbar.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { FrameItem } from '../../../shared/interactions/frame'
import { BUDGET_FIELDS } from '../../../shared/interactions/quick/budget'
import { planLimitOf, plannedMinutes } from '../../../shared/interactions/quick/compose-plan'
import {
  leafOf,
  type ComposeLeaf,
  type ComposeNode,
  type ComposeValues
} from '../../../shared/interactions/quick/compose-tree'
import { SCOPE_FIELDS } from '../../../shared/interactions/quick/scope'

export type PlanLeaf = ComposeLeaf & { kind: 'plan' }

/** Die gewählten Aufgaben in der Reihenfolge des Nutzers; ohne Wahl keine. */
export function chosenOf(leaf: PlanLeaf, values: ComposeValues | undefined): string[] {
  const chosen = values?.[leaf.id]
  return Array.isArray(chosen) ? [...chosen] : []
}

/** Die gezeigten Zeilen: gewählte Aufgaben vorn, die übrigen in der Reihenfolge des Agenten. */
export function planRowsOf(leaf: PlanLeaf, values: ComposeValues | undefined): string[] {
  const chosen = chosenOf(leaf, values)
  return [...chosen, ...leaf.items.map((item) => item.id).filter((id) => !chosen.includes(id))]
}

/** Die Auswahl nach dem An- oder Abwählen einer Aufgabe: neu gewählte kommen ans Ende. */
export const toggledTask = (chosen: readonly string[], id: string): string[] =>
  chosen.includes(id) ? chosen.filter((each) => each !== id) : [...chosen, id]

/** Die Zeit eines Plans: verplant, Zeitrahmen (gesetzt oder vom Agenten) und der des Agenten. */
export function planTimeOf(leaf: PlanLeaf, values: ComposeValues | undefined) {
  const used = plannedMinutes(leaf, chosenOf(leaf, values))
  return { used, limit: planLimitOf(leaf, values ?? {}), original: leaf.limit?.minutes }
}

/** Was übrig bleibt oder zu viel ist, als Wort; ohne Zeitrahmen nichts. */
export function leftWord(leaf: PlanLeaf, values: ComposeValues | undefined, words: InteractionMessages) {
  const { used, limit } = planTimeOf(leaf, values)
  if (limit === undefined) return undefined
  return used > limit ? words.plan.over(used - limit) : words.plan.left(limit - used)
}

/** Ein Plan als Wort: die gewählten Aufgaben nummeriert in ihrer Reihenfolge. */
export function planWord(leaf: PlanLeaf, value: unknown, words: InteractionMessages): string {
  const chosen = Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []
  const labelOf = (id: string) => leaf.items.find((item) => item.id === id)?.label ?? id
  return words.listed(chosen.map((id, index) => words.plan.numbered(index + 1, labelOf(id))))
}

/** Das Budget als Wort: der Wert, und wenn der Nutzer es änderte, daneben das des Agenten. */
function timeWord(leaf: PlanLeaf, values: ComposeValues | undefined, words: InteractionMessages): string {
  const { limit, original } = planTimeOf(leaf, values)
  if (limit === undefined) return ''
  return original !== undefined && original !== limit ? words.plan.changed(limit, original) : words.plan.minutes(limit)
}

/** Die Vorschau der Tagesplanung: Zeit, Aufgaben in Reihenfolge, Rest; ohne Eingabe `undefined`. */
function budgetPreviewOf(nodes: readonly ComposeNode[], values: ComposeValues | undefined, words: InteractionMessages) {
  const plan = leafOf(nodes, BUDGET_FIELDS.tasks)
  if (plan?.kind !== 'plan' || !values || Object.keys(values).length === 0) return undefined
  const tasks = chosenOf(plan, values)
  return words.listed([
    words.field(words.plan.time, timeWord(plan, values, words)),
    ...(tasks.length ? [planWord(plan, tasks, words)] : []),
    leftWord(plan, values, words) ?? ''
  ])
}

/** Die Vorschau des Auftragsrahmens: alle drei Felder, Grenzen auch ohne Text; ohne Eingabe `undefined`. */
function scopePreviewOf(values: ComposeValues | undefined, words: InteractionMessages): string | undefined {
  const text = (field: string) => String(values?.[field] ?? '').trim()
  if (!SCOPE_FIELDS.some((field) => text(field))) return undefined
  const filled = (field: string) => text(field) || words.compose.unset
  return words.listed([
    words.field(words.plan.include, filled('include')),
    words.field(words.plan.exclude, text('exclude') || words.plan.noBounds),
    words.field(words.plan.acceptance, filled('acceptance'))
  ])
}

/** Ob die Frage eine Tagesplanung oder ein Auftragsrahmen ist (eigene Vorschau). */
export const isPlanBlock = (item: FrameItem): boolean => item.block === 'budget' || item.block === 'scope'

/** Die Vorschau von Tagesplanung oder Auftragsrahmen zu diesen Werten; `undefined` ohne Eingabe. */
export function planPreviewOf(item: FrameItem, words: InteractionMessages, values = item.values): string | undefined {
  if (item.block === 'scope') return scopePreviewOf(values, words)
  return item.compose && budgetPreviewOf(item.compose, values, words)
}
