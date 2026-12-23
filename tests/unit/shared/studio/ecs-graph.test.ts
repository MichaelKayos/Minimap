import { it, expect } from 'vitest'
import { example, insertGroup, pathOf, previewRule, readGroup, selection } from '@src/shared/studio/ecs-graph'

it('behält ungültige Kanten mit Grund bis zur Korrektur', () => {
  const graph = example(false)
  graph.edges = [{ source: 'n0', target: 'n2' }]
  expect(pathOf(graph)).toEqual({ reason: 'type' })
  graph.edges.push({ source: 'n2', target: 'n0' })
  expect(pathOf(graph)).toEqual({ reason: 'cycle' })
  graph.edges = []
  expect(pathOf(graph)).toEqual({ reason: 'incomplete' })
})
it('liest nur deklarierte Gruppen und vergibt beim Einfügen neue Kennungen', () => {
  const graph = example(false)
  const group = selection(graph, ['n0', 'n1'], 'A')
  expect(group.edges).toHaveLength(1)
  expect(readGroup(JSON.stringify(group))).toEqual(group)
  expect(readGroup(JSON.stringify({ ...group, script: 'x' }))).toBeUndefined()
  const result = insertGroup(graph, group)
  expect(result.edges.at(-1)).toEqual({ source: 'n4', target: 'n5' })
  expect(graph.nodes.length).toBe(4)
})
it('berechnet den gespeicherten Prüfweg und die Zuordnung mit denselben Parametern wie im Studio', () => {
  const probe = { top: 95, second: 65, keyed: true, gap: 30 }
  function outcome(marker: boolean, gap: number) {
    const run = previewRule(example(marker).nodes, { ...probe, gap }, 3)
    run.run()
    const last = run.read().trace.at(-1)!
    return last.data[last.node + '.result']
  }
  expect(outcome(true, 30)).toBe('attached')
  expect(outcome(true, 32)).toBe('ambiguous')
  expect(outcome(false, 32)).toBe('failed')
})
