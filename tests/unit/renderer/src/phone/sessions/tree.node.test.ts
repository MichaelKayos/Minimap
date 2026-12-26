import { expect, it } from 'vitest'
import type { RemoteRow } from '@src/shared/remote'
import { branchesOf, pathTo, treeOf, treesOf, withBranches } from '@src/renderer/src/phone/sessions/tree'

const row = (id: string, nth: number, from: string[] = [], part: Partial<RemoteRow> = {}): RemoteRow => ({
  id,
  nth,
  title: id,
  project: 'minimap',
  provider: 'claude',
  status: 'free',
  kind: 'native',
  origins: from.map((session) => ({ session })),
  ...part
})
const ids = (rows: readonly RemoteRow[]) => rows.map(({ id }) => id)
// a → b → c, a → d, zusammengeführt aus c und d: e; f steht für sich. Die Liste beginnt mit dem Jüngsten.
const rows = [
  row('f', 6),
  row('e', 5, ['c', 'd']),
  row('d', 4, ['a']),
  row('c', 3, ['b'], { status: 'running' }),
  row('b', 2, ['a']),
  row('a', 1)
]

it('macht aus einem Gespräch eine Zeile, in der Folge der Liste, mit seinen Chats in der Folge ihrer Entstehung', () => {
  const trees = treesOf(rows)
  expect(trees.map(({ root }) => root.id)).toEqual(['f', 'a'])
  expect(ids(trees[1]!.members)).toEqual(['a', 'b', 'c', 'd', 'e'])
  expect(trees[1]!.front.id).toBe('c')
})

it('stellt den Chat nach vorn, der dich braucht', () => {
  const asking = rows.map((item) => (item.id === 'b' ? { ...item, status: 'needs-you' as const } : item))
  expect(treeOf(asking, 'e')?.front.id).toBe('b')
})

it('macht einen Zweig, dessen Ursprung nicht mehr da ist, zu einem Anfang und übersteht einen Kreis', () => {
  expect(treesOf(rows.filter(({ id }) => id !== 'a')).map(({ root }) => root.id)).toEqual(['f', 'b', 'd'])
  expect(treesOf([row('x', 1, ['y']), row('y', 2, ['x'])]).flatMap(({ members }) => ids(members))).toHaveLength(2)
})

it('nennt Zweige mit ihrer Stelle, Zusammengeführtes nicht', () => {
  const turned = [...rows, row('g', 7, [], { origins: [{ session: 'c', turn: 't1' }] })]
  expect(branchesOf(turned, 'c').map(({ row: { id }, turn }) => [id, turn])).toEqual([['g', 't1']])
})

it('kennt den Weg bis zum Anfang und was mit ins Archiv geht', () => {
  expect([...pathTo(rows, 'c')]).toEqual(['c', 'b', 'a'])
  expect([...pathTo(rows, 'e')].sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
  expect(withBranches(rows, 'a').sort()).toEqual(['a', 'b', 'c', 'd'])
  // Ein Konzept steht für sich, auch aus nur einem Chat.
  expect(withBranches([row('a', 1), row('k', 2, ['a'], { idea: {} })], 'a')).toEqual(['a'])
})
