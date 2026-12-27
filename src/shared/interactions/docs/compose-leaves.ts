/**
 * Die Bausteine eines Compose-Baums für get_docs `quick/compose` (agent-driven-interactions/46): je öffentlichem
 * Blatt ein Knoten und der Wert, den die Antwort unter seiner ID trägt; dazu Schritt- und Datenknoten. Die Blätter
 * eines Kurztyps (failure, matrix, batch, api, database, impact, access) sind nicht öffentlich: Ein freier Baum weist sie
 * mit `allowed_value` ab, die Doku nennt den Typ, zu dem sie gehören.
 *
 * Ein neues Blatt ohne Zeile bricht die Typprüfung; der Vertragstest schickt jedes Beispiel in einem Baum durch die
 * echte Prüfung und die Antwort durch die Antwortprüfung.
 */
import type { QuickTypeName } from '../quick'
import type { ComposeNode } from '../quick/compose-tree'

/** Ein öffentlicher Knoten: wie er im Baum steht, was er tut und welchen Wert die Antwort trägt. */
interface PublicNode {
  node: Readonly<Record<string, unknown>>
  /** Der Wert unter der ID des Blatts; ein Schritt- oder Datenknoten hat keinen eigenen. */
  value?: unknown
  /** Was die Antwort enthält oder was der Knoten zeigt. */
  note: string
}

/** Ein Blatt, das nur im Baum eines Kurztyps vorkommt. */
interface TypeLeaf {
  onlyIn: QuickTypeName
}

const options = [
  { id: 'beta', label: 'Beta' },
  { id: 'stable', label: 'Stable' }
]

export const COMPOSE_NODES = {
  choice: {
    node: { kind: 'choice', id: 'track', label: 'Which channel?', options, recommendedId: 'beta' },
    value: 'beta',
    note: 'one option id; recommendedId is shown, never preselected'
  },
  ranking: {
    node: {
      kind: 'ranking',
      id: 'platforms',
      label: 'Platforms by priority',
      items: [
        { id: 'mac', label: 'macOS' },
        { id: 'win', label: 'Windows' }
      ]
    },
    value: ['win', 'mac'],
    note: 'all item ids in the chosen order; an untouched ranking is no answer'
  },
  slider: {
    node: { kind: 'slider', id: 'share', label: 'Share of users', min: 0, max: 100, step: 10, unit: '%' },
    value: 30,
    note: 'a whole number between min and max on the step grid'
  },
  compare: {
    node: {
      kind: 'compare',
      id: 'navigation',
      label: 'Navigation',
      versions: [
        { id: 'sidebar', label: 'Sidebar', text: 'Menu on the left, always visible' },
        { id: 'topbar', label: 'Top bar', text: 'Menu on top, in one line' }
      ]
    },
    value: 'topbar',
    note: 'exactly two versions as text; the value is the chosen version id'
  },
  text: {
    node: { kind: 'text', id: 'reason', label: 'Why?', singleLine: true, optional: true },
    value: 'Fewer support calls',
    note: 'text; required unless optional'
  },
  plan: {
    node: {
      kind: 'plan',
      id: 'today',
      label: 'Today',
      items: [
        { id: 'fix', label: 'Fix the parser', minutes: 45 },
        { id: 'test', label: 'Add a test', minutes: 25 }
      ],
      limit: { minutes: 60 }
    },
    value: ['fix'],
    note: 'chosen item ids in order; their minutes stay within limit (or the slider named by limit.leafId)'
  },
  many: {
    node: { kind: 'many', id: 'checks', label: 'Checks', options },
    value: ['beta', 'stable'],
    note: 'chosen option ids, each once; at least one unless optional'
  },
  single: {
    node: { kind: 'single', id: 'channel', label: 'Channel', options },
    value: 'stable',
    note: 'one option id'
  },
  steps: {
    node: {
      kind: 'steps',
      id: 'wizard',
      steps: [
        { id: 'first', label: 'First', children: [{ kind: 'text', id: 'goal', label: 'Goal' }] },
        { id: 'second', label: 'Second', children: [{ kind: 'single', id: 'size', label: 'Size', options }] }
      ]
    },
    note: 'two to ten steps of leaves, shown one after another; values stay under the leaf ids'
  },
  data: {
    node: {
      kind: 'data',
      id: 'latency',
      title: 'Response time per endpoint',
      columns: [
        { key: 'endpoint', label: 'Endpoint', kind: 'text' },
        { key: 'p95', label: 'p95', unit: 'ms', kind: 'number' }
      ],
      rows: [{ rowId: 'search', cells: ['/search', 420], evidence: { sourceId: 'bench', line: 12 } }],
      sources: [{ sourceId: 'bench', label: 'bench/latency.csv', path: 'bench/latency.csv' }],
      chart: { label: 'endpoint', value: 'p95' }
    },
    note: 'shows data at the top level next to at least one leaf (path relative to the project root); it adds no value, a comment on a row arrives as feedback {anchor:"<data id>/<rowId>",comment}'
  },
  failure: { onlyIn: 'failure' },
  weights: { onlyIn: 'matrix' },
  matrix: { onlyIn: 'matrix' },
  batch: { onlyIn: 'batch' },
  api: { onlyIn: 'api' },
  database: { onlyIn: 'database' },
  impact: { onlyIn: 'impact' },
  'impact-tests': { onlyIn: 'impact' },
  access: { onlyIn: 'access' },
  number: { onlyIn: 'component' }
} as const satisfies Record<ComposeNode['kind'], PublicNode | TypeLeaf>

/** Die Zeilen für `quick/compose`: öffentliche Knoten mit Beispiel, Blätter eines Kurztyps mit Verweis. */
export function composeNodesDoc() {
  return Object.entries(COMPOSE_NODES).map(([kind, entry]) =>
    'onlyIn' in entry ? { kind, onlyIn: `quick/${entry.onlyIn}` } : { kind, ...entry }
  )
}
