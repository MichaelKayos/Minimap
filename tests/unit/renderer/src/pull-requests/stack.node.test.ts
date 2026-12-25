/** Arbeit und Ansprüche als Zeilen des Stapels (workflows/90). */
import { describe, expect, it } from 'vitest'
import { stackOf } from '@src/renderer/src/pull-requests/stack'
import type { ClaimStand } from '@src/shared/pull-request-claim'
import type { StackWork } from '@src/shared/workflows/autopilots/stack-view'
import { commitOf } from '@tests/fakes/watched-pulls'

const work = (pull: number, state: StackWork['state'], more: Partial<StackWork> = {}): StackWork => ({
  key: `org/demo#${pull}`,
  folder: 'demo',
  own: true,
  pull,
  state,
  autopilot: 'Umsetzen',
  fastlane: false,
  at: 1,
  ...more
})
const claim = (number: number, own = true) => ({
  key: `org/demo#${number}`,
  number,
  tag: commitOf('b'),
  machine: own ? 'Büro' : 'Zuhause',
  since: 1,
  own
})
const stand = (claims: ClaimStand['claims'], fastlane: number[] = [], more: Partial<ClaimStand> = {}): ClaimStand => ({
  folder: 'demo',
  own: true,
  repository: 'org/demo',
  claims,
  fastlane: fastlane.map((number) => `org/demo#${number}`),
  ...more
})
const short = (works: StackWork[], stands: ClaimStand[]) =>
  stackOf(works, stands).rows.map(({ pull, state }) => [pull, state])

describe('Reihenfolge', () => {
  it('Fastlane zuerst, dann Begonnenes, dann Wartendes in seiner Folge, zuletzt Beanspruchtes ohne Arbeit', () => {
    const works = [work(1, 'running'), work(2, 'needs-you'), work(3, 'waiting'), work(4, 'waiting')]
    const rows = short(works, [stand([claim(1), claim(5)], [4])])
    expect(rows).toEqual([
      [4, 'waiting'],
      [1, 'running'],
      [2, 'needs-you'],
      [3, 'waiting'],
      [5, 'waiting']
    ])
  })

  it('je Pull Request eine Zeile: was dich braucht, vor dem, was läuft, vor dem, was ruht', () => {
    expect(short([work(1, 'halted'), work(1, 'running'), work(1, 'waiting')], [])).toEqual([[1, 'running']])
    expect(short([work(1, 'running'), work(1, 'needs-you')], [])).toEqual([[1, 'needs-you']])
  })
})

describe('Ansprüche', () => {
  it('ein fremder steht nur bei den anderen Rechnern, außer hier läuft noch Arbeit', () => {
    const stands = [stand([claim(1, false), claim(2, false)])]
    const { rows, others } = stackOf([work(1, 'waiting'), work(2, 'running')], stands)
    expect(rows.map(({ pull, claim: held }) => [pull, held])).toEqual([[2, undefined]])
    expect(others.map(({ pull }) => pull)).toEqual([1, 2])
  })

  it('ein beendeter Lauf steht nur da, solange der Rechner den Pull Request hält', () => {
    const works = [work(1, 'finished'), work(2, 'stopped')]
    const { rows } = stackOf(works, [stand([claim(1)])])
    expect(rows).toMatchObject([{ pull: 1, state: 'waiting', work: { state: 'finished' } }])
  })

  it('zeigen zwei Ordner dasselbe Repository, gilt der dieses Fensters', () => {
    const other = stand([claim(1)], [], { folder: 'zweite', own: false })
    const { rows } = stackOf([work(1, 'running', { folder: 'zweite', own: false })], [other, stand([claim(1)])])
    expect(rows).toMatchObject([{ folder: 'demo', own: true, repository: 'org/demo' }])
    expect(rows[0]?.claim?.number).toBe(1)
  })
})

describe('Fastlane', () => {
  it('eines Pull Requests kommt vom Label, eines Features aus seiner Datei', () => {
    const feature = { pull: undefined, key: '/a:.scratch/eilig', feature: '.scratch/eilig', fastlane: true }
    const { rows } = stackOf([work(1, 'running', { fastlane: true }), work(0, 'waiting', feature)], [stand([])])
    expect(rows.map(({ pull, fastlane }) => [pull, fastlane])).toEqual([
      [undefined, true],
      [1, false]
    ])
  })
})
