/** Die Reihenfolge im Stapel (workflows/86): Fastlane, Priorität, Alter, unabhängig davon, wie die Liste vorher lag. Zwei Fastlanes: die ältere (88). */
import { expect, it } from 'vitest'
import { byRank, stackRank } from '@src/shared/workflows/autopilots/stack'

const waiting = [
  { name: 'alt ohne Label', rank: stackRank([], 1) },
  { name: 'P3', rank: stackRank(['priority:P3'], 9) },
  { name: 'jung ohne Label', rank: stackRank(['ui'], 8) },
  { name: 'P0 jung', rank: stackRank(['p0'], 7) },
  { name: 'P0 alt', rank: stackRank(['P0'], 2) },
  { name: 'Fastlane ohne Priorität', rank: stackRank(['fastlane'], 9) },
  { name: 'Fastlane P1', rank: stackRank(['Fastlane', 'P1'], 10) },
  { name: 'zwei Prioritäten', rank: stackRank(['P2', 'Priority:p1'], 3) }
]
const order = [
  'Fastlane ohne Priorität',
  'Fastlane P1',
  'P0 alt',
  'P0 jung',
  'zwei Prioritäten',
  'P3',
  'alt ohne Label',
  'jung ohne Label'
]

it.each([
  ['wie angegeben', waiting],
  ['umgekehrt', waiting.toReversed()]
])('ordnet Fastlane vor Priorität vor Alter (%s)', (_, list) => {
  expect(list.toSorted((a, b) => byRank(a.rank, b.rank)).map(({ name }) => name)).toEqual(order)
})

it('lässt Gleiche in ihrer Folge', () => {
  expect(byRank(stackRank(['P1'], 5), stackRank(['priority:P1', 'ui'], 5))).toBe(0)
})
