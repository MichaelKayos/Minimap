/**
 * Was der App-Rahmen an den Änderungsfolgen ableitet (agent-driven-interactions/58): je Element ein Statuswort mit
 * der kürzesten Distanz zum Ausgangspunkt, den Entwurf beim Wechsel des Ausgangspunkts, die Vorschau aus derselben
 * Antwort, die der Host bekommt (`impactPayloadOf`), und die Zeichnung im festen Layout der C4-Sichten aus 50.
 * Erreichbar heißt nur möglicherweise betroffen; kein Wort hier nennt einen Fehler, nichts startet einen Test.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { C4Model } from '../../../shared/interactions/c4/model'
import { resolveC4View } from '../../../shared/interactions/c4/resolve'
import type { FrameItem } from '../../../shared/interactions/frame'
import { consumersOf } from '../../../shared/interactions/quick/compose-impact'
import {
  leafOf,
  type ComposeLeaf,
  type ComposeNode,
  type ComposeValues
} from '../../../shared/interactions/quick/compose-tree'
import { IMPACT_FIELDS, impactPayloadOf } from '../../../shared/interactions/quick/impact'
import { layoutC4View, type C4Layout } from '../../../shared/interactions/c4/layout'

export type ImpactLeaf = ComposeLeaf & { kind: 'impact' }
type ImpactWords = InteractionMessages['impact']

/** Ein Element mit seinem Statuswort; `reached` heißt erreichbar vom Ausgangspunkt (er selbst eingeschlossen). */
interface ImpactRow {
  id: string
  label: string
  reached: boolean
  status: string
}

/** Ob die Frage Änderungsfolgen zeigt (eigene Vorschau). */
export const isImpactBlock = (item: FrameItem): boolean => item.block === 'impact'

/** Das Blatt mit dem Modell; `undefined`, wenn der Baum keins trägt. */
export function impactLeafOf(nodes: readonly ComposeNode[]): ImpactLeaf | undefined {
  const leaf = leafOf(nodes, IMPACT_FIELDS.root)
  return leaf?.kind === 'impact' ? leaf : undefined
}

/** Das Statuswort zu einer Distanz: Ausgangspunkt, direkt, indirekt mit Schritten, sonst nicht erreichbar. */
function statusOf(distance: number | undefined, words: ImpactWords): string {
  if (distance === undefined) return words.unreachable
  if (distance === 0) return words.start
  return distance === 1 ? words.direct : words.indirect(distance)
}

/** Alle Elemente: die erreichbaren in der Reihenfolge der Distanz zuerst, dann die übrigen in ihrer Reihenfolge. */
export function impactRows(leaf: ImpactLeaf, rootId: string | undefined, words: ImpactWords): ImpactRow[] {
  const reached = rootId === undefined ? [] : consumersOf(leaf.nodes, rootId)
  const distances = new Map(reached.map((entry) => [entry.id, entry.distance]))
  const labels = new Map(leaf.nodes.map((node) => [node.id, node.label]))
  const row = (id: string): ImpactRow => ({
    id,
    label: labels.get(id) ?? id,
    reached: distances.has(id),
    status: statusOf(distances.get(id), words)
  })
  const rest = leaf.nodes.filter((node) => !distances.has(node.id)).map((node) => node.id)
  return [...reached.map((entry) => entry.id), ...rest].map(row)
}

/** Ausgangspunkt und Prüfbereiche eines Entwurfs; fremde Werte zählen nicht. */
export function draftOf(values: ComposeValues | undefined): { rootId?: string; testIds: string[] } {
  const rootId = values?.[IMPACT_FIELDS.root]
  const tests = values?.[IMPACT_FIELDS.tests]
  return { ...(typeof rootId === 'string' && { rootId }), testIds: Array.isArray(tests) ? tests : [] }
}

/** Der Entwurf mit diesen Prüfbereichen. */
export const withTests = (rootId: string, testIds: readonly string[]): ComposeValues => ({
  [IMPACT_FIELDS.root]: rootId,
  [IMPACT_FIELDS.tests]: [...testIds]
})

/** Der Entwurf nach dem Wechsel des Ausgangspunkts: Prüfbereiche, die nicht mehr erreichbar sind, fallen weg. */
export function withRoot(leaf: ImpactLeaf, values: ComposeValues | undefined, rootId: string): ComposeValues {
  const reachable = new Set(consumersOf(leaf.nodes, rootId).map((entry) => entry.id))
  return withTests(
    rootId,
    draftOf(values).testIds.filter((id) => reachable.has(id))
  )
}

/**
 * Die Vorschau: Ausgangspunkt und die Prüfbereiche der Antwort, die der Host bekäme; ohne erreichbaren Bereich
 * „nicht gesetzt“. Ohne Eingabe `undefined`.
 */
export function impactPreviewOf(item: FrameItem, words: InteractionMessages, values = item.values): string | undefined {
  const leaf = impactLeafOf(item.compose ?? [])
  const { rootId } = draftOf(values)
  if (!leaf || rootId === undefined) return undefined
  const labels = new Map(leaf.nodes.map((node) => [node.id, node.label]))
  const payload = impactPayloadOf(item.compose ?? [], values)
  const tests = payload ? payload.testIds.map((id) => labels.get(id) ?? id).join(', ') : words.compose.unset
  return words.listed([
    words.field(words.impact.root, labels.get(rootId) ?? rootId),
    words.field(words.impact.tests, tests)
  ])
}

/**
 * Die Zeichnung im festen Layout der C4-Sichten (50): jedes Element ein Kasten, jede Nutzung eine Linie vom
 * Verbraucher zum genutzten Element. Das Layout liest nur IDs und Verbindungen; das Modell dazu ist nur Hülle.
 */
export function impactLayoutOf(leaf: ImpactLeaf): C4Layout {
  const relations = leaf.nodes.flatMap((node) => node.uses.map((used) => ({ from: node.id, to: used })))
  const model: C4Model = {
    title: leaf.id,
    revision: leaf.id,
    elements: leaf.nodes.map((node) => ({
      id: node.id,
      label: node.label,
      kind: 'component',
      description: node.label
    })),
    relations: relations.map((relation, index) => ({ id: `u${index}`, ...relation, label: '', protocol: '' })),
    views: [
      {
        id: leaf.id,
        kind: 'landscape',
        title: leaf.id,
        members: leaf.nodes.map((node) => node.id),
        links: relations.map((_relation, index) => `u${index}`)
      }
    ]
  }
  const shown = resolveC4View(model, leaf.id)
  return shown ? layoutC4View(model, shown) : { width: 0, height: 0, boxes: [], groups: [], edges: [] }
}
