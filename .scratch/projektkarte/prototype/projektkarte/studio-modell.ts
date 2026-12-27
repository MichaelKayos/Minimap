import {
  decide,
  reanchor,
  scoreCandidates,
  type AnchorFacts,
  type PageElement,
  type PageFacts
} from '@src/shared/studio/reanchor'
import { markerBoxes, targetWord } from '@src/renderer/src/studio/target-markers'

export const scenarios = ['unique', 'similar', 'confirmed', 'collision', 'hidden'] as const
export type Scenario = (typeof scenarios)[number]
export const source = 'https://github.com/MichaelKayos/Minimap/blob/30fb9f4c4456c94a25ea39e08a69a9ee8dee4114/'
const shared = 'src/shared/studio/reanchor.ts'
const renderer = 'src/renderer/src/studio/anchoring.ts'
export const steps = [
  {
    name: 'scoreCandidates',
    input: 'AnchorFacts + PageFacts',
    output: 'ScoredElement[]',
    file: shared,
    line: 239,
    test: 59
  },
  { name: 'reanchor', input: 'AnchorFacts[] + PageFacts', output: 'TargetMatch[]', file: shared, line: 332, test: 179 },
  {
    name: 'markerBoxes',
    input: 'Map<NoteId, TargetMatch[]>',
    output: 'Map<NoteId, PageRect>',
    file: renderer,
    line: 82,
    test: 83
  }
] as const

// Die ersten beiden Fälle beginnen mit bewerteten Kandidaten wie im Modultest zu decide.
// Die übrigen durchlaufen zusätzlich die Suche im Dokument und die Gruppenprüfung.
export function simulate(scenario: Scenario, runnerUp: number) {
  const box = { x: 100, y: 40, width: 80, height: 30 }
  const route = '/kunden'
  const viewport = { width: 1280, height: 800 }
  const testId = scenario === 'confirmed' ? undefined : 'create-customer'
  const element: PageElement = {
    backendNodeId: 1,
    tag: 'button',
    role: 'button',
    name: '+ Neu',
    testId,
    ancestors: [],
    classes: ['action'],
    path: ['main'],
    htmlId: 'neu',
    box: scenario === 'hidden' ? undefined : box
  }
  const keys = testId ? [testId] : []
  const page: PageFacts = { route, viewport, keys, elements: [element], opaque: false }
  const anchor: AnchorFacts = {
    ...element,
    classes: [...element.classes],
    path: [...element.path],
    ancestors: [...element.ancestors],
    box,
    route,
    viewport,
    pageKeys: keys,
    confirmed: scenario === 'confirmed'
  }
  const preset = scenario === 'unique' || scenario === 'similar'
  const scored = preset
    ? [
        { element, score: 95, keyed: true, flags: [] },
        { element: { ...element, backendNodeId: 2, testId: undefined }, score: runnerUp, keyed: false, flags: [] }
      ]
    : scoreCandidates(anchor, page)
  const state = decide(scored)
  const matches = preset
    ? [
        {
          state,
          hidden: false,
          candidates: scored.slice(0, state === 'attached' ? 1 : 2).map(({ element, score }) => ({ ...element, score }))
        }
      ]
    : reanchor(scenario === 'collision' ? [anchor, anchor] : [anchor], page)
  const first = matches[0]
  const marker = markerBoxes(new Map([['19', matches]])).get('19')
  return {
    fields: [
      { role: element.role, name: element.name, testId: testId ?? null },
      { targets: matches.length, state: first?.state },
      { hidden: first?.hidden, box: marker ?? null }
    ],
    scores: scored.map((item) => item.score).join(' / '),
    word: first ? targetWord(first) : 'missing',
    matched: first?.state,
    marker: Boolean(marker)
  }
}
