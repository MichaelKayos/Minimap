/**
 * Die Blätter „Änderungsfolgen“ im Compose-Baum (agent-driven-interactions/58, komponenten.md „impact“): `impact`
 * trägt das gerichtete Abhängigkeitsmodell (Elemente mit `uses`) und hat als Wert den Ausgangspunkt, die geänderte
 * Stelle; `impact-tests` nennt die IDs der Elemente und hat als Wert die gewählten Prüfbereiche. Welche Bereiche zum
 * Ausgangspunkt passen, rechnet `consumersOf`: rückwärts über `uses` zu allen direkten und indirekten Verbrauchern.
 *
 * Erreichbar heißt nur möglicherweise betroffen, nie fehlerhaft; die Blätter starten keine Tests und lesen keinen
 * Code. Grenzen nach der Spezifikation (`quick.mjs`): 1 bis 50 Elemente, je Element 0 bis 50 `uses`, Namen bis 2000
 * Zeichen. Ohne Import aus `compose-tree.ts` (kein Kreis): Die Form bekommt das ID-Schema des Baums übergeben.
 */
import * as v from 'valibot'
import { reachFrom, type GraphEdge, type Reached } from '../graph-reach'
import { filledText, localIdSchema } from '../ids'

/** So viele Elemente und so viele `uses` je Element nimmt ein Inhalt höchstens. */
const IMPACT_LIMITS = { nodes: 50, uses: 50, text: 2_000 } as const

/** Die Elemente des Abhängigkeitsmodells, wie Inhalt und Blatt sie tragen. */
export const impactNodesSchema = v.pipe(
  v.array(
    v.strictObject({
      id: localIdSchema,
      label: filledText(IMPACT_LIMITS.text),
      uses: v.pipe(v.array(localIdSchema), v.maxLength(IMPACT_LIMITS.uses))
    })
  ),
  v.minLength(1),
  v.maxLength(IMPACT_LIMITS.nodes)
)

export type ImpactNode = v.InferOutput<typeof impactNodesSchema>[number]

const optional = v.exactOptional(v.boolean())
const label = filledText(200)

/** Das Blatt mit dem Modell; sein Wert ist der Ausgangspunkt. */
export const impactLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({ kind: v.literal('impact'), id, label, nodes: impactNodesSchema, optional })

/** Das Blatt der Prüfbereiche; sein Wert sind die gewählten Element-IDs. */
export const impactTestsLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('impact-tests'),
    id,
    label,
    ids: v.pipe(v.array(localIdSchema), v.minLength(1), v.maxLength(IMPACT_LIMITS.nodes)),
    optional
  })

/** Die Kanten rückwärts: vom genutzten Element zu seinem Verbraucher, in der Reihenfolge der Elemente. */
const consumerEdges = (nodes: readonly ImpactNode[]): GraphEdge[] =>
  nodes.flatMap((node) => node.uses.map((used) => ({ from: used, to: node.id })))

/**
 * Der Ausgangspunkt und alle Elemente, die ihn direkt oder indirekt nutzen, mit der kürzesten Distanz; gleiche
 * Distanz in der Reihenfolge der Elemente. Leer, wenn `rootId` kein Element ist.
 */
export function consumersOf(nodes: readonly ImpactNode[], rootId: string): Reached[] {
  if (!nodes.some((node) => node.id === rootId)) return []
  const order = new Map(nodes.map((node, index) => [node.id, index]))
  return reachFrom(rootId, consumerEdges(nodes)).sort(
    (a, b) => a.distance - b.distance || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
  )
}

/** Ob ein Wert ein Element des Modells ist; als Entwurf und als Antwort dasselbe. */
export const impactRootFits = (nodes: readonly ImpactNode[], value: unknown): value is string =>
  nodes.some((node) => node.id === value)

/** Ob ein Wert als Entwurf der Prüfbereiche passt: bekannte IDs je einmal, auch keine. */
export function impactTestsDraftFits(ids: readonly string[], value: unknown): value is string[] {
  if (!Array.isArray(value) || new Set(value).size !== value.length) return false
  return value.every((id: unknown) => typeof id === 'string' && ids.includes(id))
}

/** Ob ein Wert als Antwort der Prüfbereiche passt: wie im Entwurf, mit mindestens einem Bereich. */
export const impactTestsFits = (ids: readonly string[], value: unknown): value is string[] =>
  impactTestsDraftFits(ids, value) && value.length > 0
