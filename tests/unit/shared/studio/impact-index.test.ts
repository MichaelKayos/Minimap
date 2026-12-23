import { it, expect } from 'vitest'
import { impactIndex, type ImpactNode } from '@src/shared/studio/impact-index'

const rule: ImpactNode = { id: 'assign', role: 'uses', dependencies: ['gap'] }
const rows: ImpactNode[] = [
  { id: 'gap', role: 'uses', dependencies: [] },
  rule,
  { id: 'marker', role: 'uses', dependencies: ['assign'] },
  { id: 'workflow', role: 'uses', dependencies: [] }
]
const sources: ImpactNode[] = [
  { id: 'test', role: 'checks', dependencies: ['assign', 'marker'] },
  { id: 'requirement', role: 'documents', dependencies: ['assign'] }
]
it('findet geteilte Verwendungen genau einmal und erfasst keinen unbeteiligten Workflow', () => {
  const index = impactIndex('/a', () => true)
  index.replace('/a', 'model', rows)
  index.replace('/a', 'refs', sources)
  const result = index.affected('/a', 'gap')
  expect(result.items.map((item) => item.id)).toEqual(['assign', 'gap', 'marker', 'requirement', 'test'])
  expect(result.gaps).toEqual([])
})
it('beendet Kreise und lässt doppelte und fehlende Ziele offen', () => {
  const index = impactIndex('/a', () => true)
  index.replace('/a', 'model', [...rows, { id: 'cycle', role: 'uses', dependencies: ['cycle', 'assign', 'absent'] }])
  expect(index.affected('/a', 'gap').gaps).toEqual(['absent'])
  expect(index.affected('/a', 'absent')).toEqual({ items: [], gaps: ['absent'] })
  index.replace('/a', 'other', [rule])
  expect(index.affected('/a', 'gap')).toEqual({ items: [{ id: 'gap', role: 'uses' }], gaps: ['assign'] })
  index.replace('/a', 'other', [])
  expect(index.affected('/a', 'gap').items).toHaveLength(4)
})
it('filtert vor der Suche, beachtet Widerruf und liefert nach Teilersatz dasselbe wie ein Neuaufbau', () => {
  const denied = new Set(['hidden'])
  const read = (id: string) => !denied.has(id)
  const index = impactIndex('/a', read)
  const updated: ImpactNode[] = [sources[1]!, { id: 'hidden', role: 'uses', dependencies: ['gap'] }]
  index.replace('/a', 'model', rows)
  index.replace('/a', 'refs', sources)
  index.replace('/b', 'model', [rule])
  expect(index.affected('/b', 'gap')).toEqual({ items: [], gaps: [] })
  denied.add('test')
  expect(index.affected('/a', 'test')).toEqual({ items: [], gaps: [] })
  expect(index.affected('/a', 'gap').items).toHaveLength(4)
  index.replace('/a', 'refs', updated)
  const fresh = impactIndex('/a', read)
  fresh.replace('/a', 'all', [...updated, ...rows])
  expect(index.affected('/a', 'gap')).toEqual(fresh.affected('/a', 'gap'))
  expect(index.affected('/a', 'gap').items.map((item) => item.id)).toEqual(['assign', 'gap', 'marker', 'requirement'])
})
