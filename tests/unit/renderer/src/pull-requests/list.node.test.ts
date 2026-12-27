import { describe, expect, it } from 'vitest'
import { shift, dependencies, priorityGroup } from '@src/renderer/src/pull-requests/list'

describe('Priorität in der PR-Übersicht', () => {
  it('verschiebt nur die sichtbaren IDs, ohne die Eingabe zu überschreiben', () => {
    const ids = ['a', 'd', 'f']
    expect(shift(ids, 'd', 0)).toEqual(['d', 'a', 'f'])
    expect(shift(ids, 'a', 2)).toEqual(['d', 'f', 'a'])
    expect(ids).toEqual(['a', 'd', 'f'])
  })
  it('ignoriert ungültige oder wirkungslose Änderungen', () => {
    for (const [id, index] of [
      ['a', -1],
      ['x', 1],
      ['a', 0],
      ['b', 2]
    ] as const)
      expect(shift(['a', 'b'], id, index)).toBeUndefined()
  })
  it('nimmt abgeschlossene PRs aus dem Rang und lässt im Board andere Stufen stehen', () => {
    const sample = { id: 'a', stage: 'design' as const, merged: false, closed: false }
    const all = [
      sample,
      { ...sample, id: 'b', stage: null },
      { ...sample, id: 'c', merged: true },
      { ...sample, id: 'd', closed: true }
    ]
    expect(priorityGroup(all, sample, true)).toEqual(['a'])
    expect(priorityGroup(all, sample, false)).toEqual(['a', 'b'])
  })
})
describe('Gestapelte Pull Requests', () => {
  const root = { id: '1', branch: 'a', base: 'main' }
  const child = { id: '2', branch: 'b', base: 'a' }
  const grandchild = { id: '3', branch: 'c', base: 'b' }
  it('erkennt nur direkte Nachfolger und die eindeutige Basis', () => {
    expect(dependencies([root, child, grandchild], child)).toEqual({
      parent: root,
      children: [grandchild],
      ambiguous: false
    })
  })
  it('erkennt einen Kreis über drei Zweige', () => {
    const loop = { ...root, base: 'c' }
    expect(dependencies([loop, child, grandchild], child).ambiguous).toBe(true)
  })
  it('rät nicht bei gleichen Branchnamen', () => {
    expect(dependencies([root, { ...root, id: '4' }, child], child).ambiguous).toBe(true)
  })
})
