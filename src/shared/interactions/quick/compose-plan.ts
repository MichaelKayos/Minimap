/**
 * Das Blatt „Plan“ im Compose-Baum (agent-driven-interactions/43): Aufgaben mit Dauer in Minuten; der Nutzer wählt
 * einige aus und ordnet sie. Der Wert ist die geordnete Liste der gewählten IDs; nicht gewählte Aufgaben stehen
 * in der Reihenfolge des Agenten dahinter. Ein Zeitrahmen (`limit`) begrenzt die Summe der Dauern: seine Minuten,
 * oder der Wert eines Slider-Blatts (`limit.leafId`), sobald der Nutzer ihn setzt. Der Agent hat das ursprüngliche
 * Budget, der Nutzer den geänderten Wert; beide bleiben getrennt.
 *
 * Als Entwurf passt auch eine leere oder zu volle Auswahl (der Nutzer ist noch dabei); als Antwort braucht ein
 * Pflichtblatt mindestens eine Aufgabe, keine doppelt, alle bekannt, und die Summe im Zeitrahmen.
 *
 * Ohne Import aus `compose-tree.ts` (kein Kreis): Die Form bekommt das ID-Schema des Baums übergeben.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'

/** Minuten eines Tages: Grenze für Budget und Dauer einer Aufgabe. */
export const PLAN_MINUTES = { min: 1, max: 1_440 } as const

const minutes = v.pipe(v.number(), v.safeInteger(), v.minValue(PLAN_MINUTES.min), v.maxValue(PLAN_MINUTES.max))

/** Die Form des Blatts mit dem ID-Schema des Baums. */
export const planLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('plan'),
    id,
    label: filledText(200),
    items: v.pipe(
      v.array(v.strictObject({ id: localIdSchema, label: filledText(200), minutes })),
      v.minLength(1),
      v.maxLength(50)
    ),
    limit: v.exactOptional(v.strictObject({ minutes, leafId: v.exactOptional(id) })),
    optional: v.exactOptional(v.boolean())
  })

interface PlanShape {
  id: string
  items: readonly { id: string; minutes: number }[]
  limit?: { minutes: number; leafId?: string }
  optional?: boolean
}

/** Ob ein Wert als Entwurf passt: gewählte bekannte IDs ohne Doppelung, auch keine. */
export function planDraftFits(leaf: PlanShape, value: unknown): value is string[] {
  if (!Array.isArray(value) || new Set(value).size !== value.length) return false
  return value.every((id) => leaf.items.some((item) => item.id === id))
}

/** Die Summe der Dauern der gewählten Aufgaben. */
export const plannedMinutes = (leaf: PlanShape, taskIds: readonly string[]): number =>
  taskIds.reduce((sum, id) => sum + (leaf.items.find((item) => item.id === id)?.minutes ?? 0), 0)

/** Der Zeitrahmen mit den Werten der übrigen Blätter: der gesetzte Slider, sonst die Minuten des Agenten. */
export function planLimitOf(leaf: PlanShape, values: Readonly<Record<string, unknown>>): number | undefined {
  if (!leaf.limit) return undefined
  const chosen = leaf.limit.leafId === undefined ? undefined : values[leaf.limit.leafId]
  return typeof chosen === 'number' ? chosen : leaf.limit.minutes
}

/** Ob ein Wert als Antwort passt: mindestens eine Aufgabe (ein Pflichtblatt), ohne Doppelung, alle bekannt. */
export const planFits = (leaf: PlanShape, value: unknown): boolean =>
  planDraftFits(leaf, value) && (value.length > 0 || leaf.optional === true)

/** Ob die gewählten Aufgaben in den Zeitrahmen passen; ohne Zeitrahmen immer. */
export function planWithinLimit(leaf: PlanShape, values: Readonly<Record<string, unknown>>): boolean {
  const chosen = values[leaf.id]
  const limit = planLimitOf(leaf, values)
  return limit === undefined || !Array.isArray(chosen) || plannedMinutes(leaf, chosen) <= limit
}
