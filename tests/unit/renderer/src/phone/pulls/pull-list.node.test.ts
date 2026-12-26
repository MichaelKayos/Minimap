// Das Backlog nach Geschehen (remote-control/19).
import { expect, it } from 'vitest'
import { noFilter, pullGroups, pullsIn, type PullFilter } from '@src/renderer/src/phone/pulls/pull-list'
import type { RemotePull } from '@src/shared/remote/pulls'

const pull = (id: string, part: Partial<RemotePull> = {}): RemotePull => ({
  id,
  title: id,
  project: 'minimap',
  stage: null,
  draft: true,
  review: false,
  blocked: false,
  blockers: [],
  ...part
})
const rows = [
  pull('unbekannt'),
  pull('alt', { quietMs: 900 }),
  pull('neu', { quietMs: 10, project: 'shop' }),
  pull('prüfen', { review: true }),
  pull('wartet', { handover: 'queued', review: true }),
  pull('arbeitet', { handover: 'running' }),
  pull('fragt', { handover: 'question', project: 'shop' })
]
const shown = (project: string) =>
  pullGroups(pullsIn(rows, project)).map(({ lane, rows: some }) => [lane, some.map(({ id }) => id)])

it('nennt die Gruppen in fester Folge, darin die jüngste Änderung zuerst und unbekannte am Ende', () => {
  expect(shown('')).toEqual([
    ['question', ['fragt']],
    ['running', ['arbeitet']],
    ['queued', ['wartet']],
    ['review', ['prüfen']],
    ['open', ['neu', 'alt', 'unbekannt']]
  ])
  expect(rows[0]!.id).toBe('unbekannt')
})
it('stellt rote CI zu dem, was dich braucht, solange niemand daran arbeitet', () => {
  const red = { ci: 'failed', review: true } as const
  const groups = pullGroups([
    pull('rot', red),
    pull('in Arbeit', { ...red, worked: true }),
    pull('gegeben', { ...red, handover: 'running' })
  ])
  expect(groups.map(({ lane, rows: some }) => [lane, some.map(({ id }) => id)])).toEqual([
    ['question', ['rot']],
    ['running', ['gegeben']],
    ['review', ['in Arbeit']]
  ])
})
it('lässt leere Gruppen weg und zeigt auf Wunsch nur ein Projekt', () => {
  expect(shown('shop')).toEqual([
    ['question', ['fragt']],
    ['open', ['neu']]
  ])
  expect(pullGroups([])).toEqual([])
})
it('filtert nach allem zugleich', () => {
  const some = [
    pull('a', { ci: 'failed', stage: 'in-review', quietMs: 3 }),
    pull('b', { ci: 'failed', stage: 'design', quietMs: 2 }),
    pull('c', { ci: 'passed', stage: 'design', quietMs: 1 })
  ]
  const ids = (filter: Partial<PullFilter>) => pullsIn(some, '', { ...noFilter(), ...filter }).map(({ id }) => id)
  expect(ids({})).toEqual(['c', 'b', 'a'])
  expect(ids({ ci: 'failed' })).toEqual(['b', 'a'])
  expect(ids({ ci: 'failed', stage: 'design' })).toEqual(['b'])
  expect(ids({ lane: 'question', stage: 'in-review' })).toEqual(['a'])
})
it('dreht die Folge um und lässt unbekanntes Alter am Ende', () => {
  const order = (sort: PullFilter['sort']) =>
    pullsIn(rows, '', { sort })
      .filter(({ id }) => ['alt', 'neu', 'unbekannt'].includes(id))
      .map(({ id }) => id)
  expect(order('newest')).toEqual(['neu', 'alt', 'unbekannt'])
  expect(order('oldest')).toEqual(['alt', 'neu', 'unbekannt'])
})
