/**
 * Inhaltstyp `compose` (agent-driven-interactions/11, Q61): der Compose-Grundbaum aus `compose-tree.ts` mit
 * Auswahl, Schritten, Ranking und Slider. Kein Kurztyp im engeren Sinn (Stufe `compose`, `purposes.ts`), aber
 * im selben Verzeichnis der Inhaltstypen (`index.ts`): Form, Fachregeln, Antwortprüfung, Baustein im App-Rahmen
 * und Nutzlast laufen über denselben Weg wie choice. Die Antwort ist ein Objekt je Blatt-ID; ein eigenes
 * Nutzschema nimmt `compose` nicht an (`/schema`), damit die Antwort immer die Form des Baums hat.
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { filledText } from '../ids'
import { breach, type Refusal } from '../reasons'
import {
  answerPathProblem,
  COMPOSE_LIMITS,
  composeNodesSchema,
  composePayloadOf,
  leafOf,
  leavesOf,
  type ComposeLeaf,
  type ComposeNode
} from './compose-tree'
import { firstRepeat } from './choice'
import { compareProblem } from './compare-leaf'
import { dataNodeProblem, type ComposeDataNode } from './compose-data'
import type { QuickType } from './quick-type'

const composeContent = v.strictObject({
  type: v.literal('compose'),
  title: v.exactOptional(filledText(200)),
  children: composeNodesSchema
})

type ComposeContent = v.InferOutput<typeof composeContent>

/** Jede ID des Baums mit ihrem Pfad im Inhalt ab `/content`, in der Reihenfolge des Baums. */
function placesOf(
  nodes: readonly ComposeNode[]
): { id: string; path: string; leaf?: ComposeLeaf; data?: ComposeDataNode }[] {
  return nodes.flatMap((node, index) => {
    const at = `/content/children/${index}`
    if (node.kind === 'data') return [{ id: node.id, path: at, data: node }]
    if (node.kind !== 'steps') return [{ id: node.id, path: at, leaf: node }]
    return [
      { id: node.id, path: at },
      ...node.steps.flatMap((step, stepIndex) => [
        { id: step.id, path: `${at}/steps/${stepIndex}` },
        ...step.children.map((leaf, leafIndex) => ({
          id: leaf.id,
          path: `${at}/steps/${stepIndex}/children/${leafIndex}`,
          leaf
        }))
      ])
    ]
  })
}

/**
 * Blattarten, die zu einem eigenen Kurztyp gehören und nicht in einen freien Baum: Ausfall (Ticket 56) zu failure;
 * Gewichte, Matrix und Sammelreview (Ticket 44) zu matrix und batch; API-Vergleich (Ticket 54) zu api; Datenmodell
 * (Ticket 55) zu database; Änderungsfolgen (Ticket 58) zu impact; Berechtigungsmatrix (Ticket 57) zu access; Zahl
 * (Ticket 60) zu component.
 */
const FOREIGN_COMPOSE_LEAF_KINDS = [
  'failure',
  'weights',
  'matrix',
  'batch',
  'api',
  'database',
  'impact',
  'impact-tests',
  'access',
  'number'
] as const

type ForeignComposeLeaf = Extract<ComposeLeaf, { kind: (typeof FOREIGN_COMPOSE_LEAF_KINDS)[number] }>

const isForeignComposeLeaf = (leaf: ComposeLeaf): leaf is ForeignComposeLeaf =>
  (FOREIGN_COMPOSE_LEAF_KINDS as readonly string[]).includes(leaf.kind)

function sliderLeafProblem(
  leaf: Extract<ComposeLeaf, { kind: 'slider' }>,
  path: string
): Refusal<'invalid_input'> | undefined {
  const step = leaf.step ?? 1
  if (leaf.max <= leaf.min) return breach(`${path}/max`, 'out_of_range')
  if ((leaf.max - leaf.min) % step !== 0) return breach(`${path}/step`, 'invalid_value')
  return (leaf.max - leaf.min) / step > COMPOSE_LIMITS.sliderPositions ? breach(`${path}/step`, 'too_many') : undefined
}

/** Auswahl, Schritte und Ranking: eindeutige IDs, die Empfehlung einer Auswahl nennt eine ihrer Optionen. */
function entriesLeafProblem(
  leaf: Exclude<ComposeLeaf, ForeignComposeLeaf | { kind: 'compare' | 'slider' | 'text' | 'many' | 'single' }>,
  path: string
): Refusal<'invalid_input'> | undefined {
  const entries = leaf.kind === 'choice' ? leaf.options : leaf.items
  const field = leaf.kind === 'choice' ? 'options' : 'items'
  const twice = firstRepeat(entries.map((entry) => entry.id))
  if (twice !== undefined) return breach(`${path}/${field}/${twice}/id`, 'unique_ids')
  if (leaf.kind === 'choice' && leaf.recommendedId !== undefined)
    if (!leaf.options.some((option) => option.id === leaf.recommendedId))
      return breach(`${path}/recommendedId`, 'known_option')
  return undefined
}

/** Die Fachregel, die ein Blatt bricht: doppelte Einträge, eine fremde Empfehlung, ein schiefes Raster. */
function leafProblem(leaf: ComposeLeaf, path: string): Refusal<'invalid_input'> | undefined {
  if (leaf.kind === 'compare') return compareProblem(leaf, path)
  if (leaf.kind === 'slider') return sliderLeafProblem(leaf, path)
  if (leaf.kind === 'text') return undefined
  if (isForeignComposeLeaf(leaf)) return breach(`${path}/kind`, 'allowed_value')
  // Ticket 45: Mehrfach- und Einzelwahl prüfen ihre Optionen wie eine Auswahl.
  if (leaf.kind === 'many' || leaf.kind === 'single') {
    const repeat = firstRepeat(leaf.options.map((option) => option.id))
    return repeat === undefined ? undefined : breach(`${path}/options/${repeat}/id`, 'unique_ids')
  }
  return entriesLeafProblem(leaf, path)
}

/** Der Zeitrahmen eines Plans (Ticket 43) nennt, wenn überhaupt, ein Slider-Blatt desselben Baums. */
function limitProblem(nodes: readonly ComposeNode[], leaf: ComposeLeaf, path: string) {
  const from = leaf.kind === 'plan' ? leaf.limit?.leafId : undefined
  if (from === undefined || leafOf(nodes, from)?.kind === 'slider') return undefined
  return breach(`${path}/limit/leafId`, 'known_option')
}

/**
 * Ein Baum braucht mindestens ein Blatt (Ticket 37): Ein Datenknoten allein hätte keine Antwort, die „Senden“
 * schicken könnte; Daten ohne Entscheidung zeigt der Datenblock im Gespräch. Höchstens `COMPOSE_LIMITS.leaves`.
 */
function leafCountProblem(children: readonly ComposeNode[]): Refusal<'invalid_input'> | undefined {
  const count = leavesOf(children).length
  if (count === 0) return breach('/content/children', 'too_few')
  return count > COMPOSE_LIMITS.leaves ? breach('/content/children', 'too_many') : undefined
}

/** Die Fachregel, die ein Blatt (auch der Zeitrahmen eines Plans) oder ein Datenknoten (Ticket 37) bricht. */
const placeProblem =
  (nodes: readonly ComposeNode[]) =>
  ({ leaf, data, path }: ReturnType<typeof placesOf>[number]) =>
    leaf ? (leafProblem(leaf, path) ?? limitProblem(nodes, leaf, path)) : data && dataNodeProblem(data, path)

export const composeType: QuickType<'compose', ComposeContent> = {
  type: 'compose',
  content: composeContent,
  rules({ children }) {
    const places = placesOf(children)
    const twice = firstRepeat(places.map((place) => place.id))
    if (twice !== undefined) return breach(places[twice]?.path ?? '/content/children', 'unique_ids')
    const counted = leafCountProblem(children)
    if (counted) return counted
    return places.map(placeProblem(children)).find((problem) => problem !== undefined)
  },
  title: (content) => content.title,
  checkAnswer(content, payload, base) {
    const problem = answerPathProblem(content.children, payload, base)
    return problem && breach(problem.path, problem.rule)
  },
  fitsSchema: () => false,
  frame: (content) => ({
    question: { id: 'values', ...(content.title !== undefined && { text: content.title }), options: [] },
    compose: content.children
  }),
  answer: (content, selection) =>
    isRecord(selection) ? composePayloadOf(content.children, selection['values']) : undefined
}
