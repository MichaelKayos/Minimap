/**
 * Kurztyp `impact`: Änderungsfolgen und Testumfang auswählen (agent-driven-interactions/58, E11, komponenten.md
 * „impact“). Der Agent schickt ein gerichtetes Abhängigkeitsmodell: Elemente mit stabiler ID, Namen und den IDs, die
 * sie nutzen (`uses`). Der Nutzer wählt die geänderte Stelle; Minimap sucht rückwärts über `uses` alle direkten und
 * indirekten Verbraucher (Breitensuche, kürzeste Distanz, endet bei Kreisen) und der Nutzer markiert darunter die
 * Bereiche für den nächsten Testlauf.
 *
 * Die Antwort ist `{rootId, testIds}`: `testIds` nur erreichbare Elemente in der Reihenfolge der Distanz, mindestens
 * eins. Erreichbar heißt möglicherweise betroffen, kein bestätigter Fehler; die Antwort startet keine Tests.
 *
 * Im App-Rahmen ist impact ein Compose-Baum aus dem Blatt `rootId` (trägt das Modell) und dem Blatt `testIds`. Der
 * Baustein setzt beide als ganzen Entwurf (`fitsValues`), damit ein Wechsel des Ausgangspunkts nicht erreichbare
 * Bereiche in einem Schritt entfernt. Vorschau und Host rechnen die Antwort mit derselben Funktion (`impactPayloadOf`).
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { localIdSchema } from '../ids'
import { breach, inputBreach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'
import { consumersOf, impactNodesSchema, impactRootFits, impactTestsDraftFits, type ImpactNode } from './compose-impact'
import { composePayloadOf, leafOf, type ComposeNode, type ComposeValues } from './compose-tree'
import type { QuickType } from './quick-type'

const impactContent = v.strictObject({ type: v.literal('impact'), nodes: impactNodesSchema })

type ImpactContent = v.InferOutput<typeof impactContent>

const impactAnswer = v.strictObject({ rootId: localIdSchema, testIds: v.array(localIdSchema) })

type ImpactAnswer = v.InferOutput<typeof impactAnswer>

/** Ein Entwurf des Bausteins: Ausgangspunkt und Prüfbereiche, beide noch offen möglich. */
const impactDraft = v.strictObject({
  rootId: v.exactOptional(v.string()),
  testIds: v.exactOptional(v.array(v.string()))
})

/** Die Blatt-IDs des Baums, zugleich die Felder der Antwort. */
export const IMPACT_FIELDS = { root: 'rootId', tests: 'testIds' } as const

/** Der Baum, den der Baustein zeigt: das Modell mit dem Ausgangspunkt, darunter die Prüfbereiche. */
const impactTreeOf = (content: Pick<ImpactContent, 'nodes'>): ComposeNode[] => [
  { kind: 'impact', id: IMPACT_FIELDS.root, label: IMPACT_FIELDS.root, nodes: content.nodes },
  {
    kind: 'impact-tests',
    id: IMPACT_FIELDS.tests,
    label: IMPACT_FIELDS.tests,
    ids: content.nodes.map((node) => node.id)
  }
]

/** Die Prüfbereiche, die vom Ausgangspunkt aus erreichbar sind, in der Reihenfolge der Distanz. */
const reachableOf = (nodes: readonly ImpactNode[], rootId: string, testIds: readonly string[]): string[] =>
  consumersOf(nodes, rootId)
    .filter((reached) => testIds.includes(reached.id))
    .map((reached) => reached.id)

/**
 * Die Antwort zu einem Entwurf: Ausgangspunkt und die von ihm aus erreichbaren Prüfbereiche; `undefined` ohne
 * Ausgangspunkt oder ohne einen erreichbaren Bereich. Dieselbe Rechnung im Host, im Rahmen und in der Vorschau.
 */
export function impactPayloadOf(nodes: readonly ComposeNode[], values: unknown): ImpactAnswer | undefined {
  const payload = composePayloadOf(nodes, values)
  const leaf = leafOf(nodes, IMPACT_FIELDS.root)
  const rootId = payload?.[IMPACT_FIELDS.root]
  const tests = payload?.[IMPACT_FIELDS.tests]
  if (leaf?.kind !== 'impact' || typeof rootId !== 'string' || !Array.isArray(tests)) return undefined
  const testIds = reachableOf(leaf.nodes, rootId, tests)
  return testIds.length ? { rootId, testIds } : undefined
}

/**
 * Ob ein ganzer Entwurf passt: ein bekannter Ausgangspunkt, Prüfbereiche je einmal und nur erreichbare; ohne
 * Ausgangspunkt noch keine Prüfbereiche. Leer ist er erlaubt, senden lässt ihn erst `impactPayloadOf`.
 */
function draftFitsContent(content: ImpactContent, values: unknown): boolean {
  const read = v.safeParse(impactDraft, values)
  if (!read.success) return false
  const { rootId, testIds = [] } = read.output
  if (rootId === undefined) return testIds.length === 0
  if (!impactRootFits(content.nodes, rootId)) return false
  const ids = content.nodes.map((node) => node.id)
  return impactTestsDraftFits(ids, testIds) && reachableOf(content.nodes, rootId, testIds).length === testIds.length
}

/** Was eine Antwort falsch macht: Form, unbekannter Ausgangspunkt, keine, doppelte oder nicht erreichbare Bereiche. */
function answerProblem(content: ImpactContent, payload: unknown, base: string): Refusal<'invalid_input'> | undefined {
  const read = v.safeParse(impactAnswer, payload)
  if (!read.success) return inputBreach(read.issues, base)
  const { rootId, testIds } = read.output
  if (!impactRootFits(content.nodes, rootId)) return breach(`${base}/rootId`, 'known_option')
  if (testIds.length === 0) return breach(`${base}/testIds`, 'too_few')
  const reachable = new Set(consumersOf(content.nodes, rootId).map((reached) => reached.id))
  const twice = firstRepeat(testIds)
  if (twice !== undefined) return breach(`${base}/testIds/${twice}`, 'unique_ids')
  const outside = testIds.findIndex((id) => !reachable.has(id))
  return outside < 0 ? undefined : breach(`${base}/testIds/${outside}`, 'known_option')
}

/** Fachregeln des Modells: eindeutige IDs, jede Nutzung einmal und nur auf ein Element des Modells. */
function contentProblem(content: ImpactContent): Refusal<'invalid_input'> | undefined {
  const twice = firstRepeat(content.nodes.map((node) => node.id))
  if (twice !== undefined) return breach(`/content/nodes/${twice}/id`, 'unique_ids')
  for (const [index, node] of content.nodes.entries()) {
    const repeated = firstRepeat(node.uses)
    if (repeated !== undefined) return breach(`/content/nodes/${index}/uses/${repeated}`, 'unique_ids')
    const missing = node.uses.findIndex((id) => !impactRootFits(content.nodes, id))
    if (missing >= 0) return breach(`/content/nodes/${index}/uses/${missing}`, 'known_option')
  }
  return undefined
}

export const impactType: QuickType<'impact', ImpactContent> = {
  type: 'impact',
  content: impactContent,
  rules: contentProblem,
  title: () => undefined,
  checkAnswer: answerProblem,
  fitsSchema: () => false,
  fitsValues: draftFitsContent,
  frame: (content) => ({ question: { id: 'values', options: [] }, compose: impactTreeOf(content) }),
  answer: (content, selection) =>
    isRecord(selection) ? impactPayloadOf(impactTreeOf(content), selection['values']) : undefined,
  valuesOf(content, payload): ComposeValues | undefined {
    const read = v.safeParse(impactAnswer, payload)
    if (!read.success || answerProblem(content, payload, '')) return undefined
    return { [IMPACT_FIELDS.root]: read.output.rootId, [IMPACT_FIELDS.tests]: read.output.testIds }
  }
}
