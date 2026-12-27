/** Ob Bedingungen am gelesenen Stand gelten (workflows/73): nur am aktuellen Commit, nur eigene offene Pull Requests. */
import { describe, expect, it } from 'vitest'
import { factTargets, standingOf } from '@src/main/workflows/triggers/facts'
import type { WatchedPull } from '@src/main/ports/pull-request-watch'
import { factsOf } from '@src/shared/workflows/facts'
import { commitOf, labels, pull } from '@tests/fakes/watched-pulls'

const SINCE = 1000
function targets(conditions: object[], pr: string | number = '7') {
  const own = conditions.every((item) => 'branch' in item)
  const facts = factsOf({ kind: 'facts', minutes: 5, conditions, ...(own ? {} : { pull: '{{start.pr}}' }) })
  return facts && factTargets(facts, { 'start.pr': pr })
}
function standing(conditions: object[], pulls: WatchedPull[]) {
  const found = targets(conditions)
  if (!found) throw new Error('keine Ziele')
  return standingOf(found, pulls, { since: SINCE, commit: commitOf('a') })
}
const green = { kind: 'checks-passed' }
const approved = { kind: 'review', verdict: 'approved' }
const review = (verdict: 'approved' | 'changes' | null, commit = commitOf('a')) => ({ id: 'r', verdict, commit })

describe('Bedingungen am Pull Request', () => {
  it.each([
    ['passed', 'met'],
    ['running', 'running'],
    ['failed', 'open'],
    [null, 'open']
  ] as const)('CI %s ist %s', (checks, expected) => {
    expect(standing([green], [pull(7, { checks })])).toBe(expected)
  })

  it('prüft Entwurf und Label', () => {
    expect(standing([{ kind: 'draft', draft: true }], [pull(7)])).toBe('met')
    expect(standing([{ kind: 'draft', draft: false }], [pull(7)])).toBe('open')
    expect(standing([{ kind: 'label', label: 'done' }], [pull(7, { labels: labels('done') })])).toBe('met')
    expect(standing([{ kind: 'label', label: 'done' }], [pull(7, { labels: labels('Done') })])).toBe('met')
    expect(standing([{ kind: 'label', label: 'done' }], [pull(7, { labels: labels('done-soon') })])).toBe('open')
  })

  it('zählt ein frisches Label nur seit dem Beginn des Schritts und auf dessen Commit', () => {
    const fresh = [{ kind: 'label', label: 'done', fresh: true }]
    const at = (time: number, changes = {}) => [
      pull(7, { labels: labels('done'), labeledAt: new Map([['done', time]]), ...changes })
    ]
    expect(standing(fresh, at(SINCE))).toBe('met')
    expect(standing(fresh, at(SINCE - 1))).toBe('open')
    expect(standing(fresh, at(SINCE, { labels: labels('Done'), labeledAt: new Map([['Done', SINCE]]) }))).toBe('met')
    expect(standing(fresh, at(SINCE, { labeledAt: new Map() }))).toBe('open')
    expect(standing(fresh, at(SINCE, { labels: [] }))).toBe('open')
    expect(standing(fresh, at(SINCE, { commit: commitOf('b') }))).toBe('open')
  })

  it('zählt ein Review nur am aktuellen Commit, und davon das jüngste mit Urteil', () => {
    expect(standing([approved], [pull(7, { reviews: [review('approved')] })])).toBe('met')
    expect(standing([approved], [pull(7, { reviews: [review('approved', commitOf('b'))] })])).toBe('open')
    expect(standing([approved], [pull(7, { reviews: [review('approved'), review('changes')] })])).toBe('open')
    expect(standing([approved], [pull(7, { reviews: [review('changes'), review('approved'), review(null)] })])).toBe(
      'met'
    )
  })

  it('erkennt einen neuen Pull Request am Branch und am Beginn des Schritts', () => {
    const opened = [{ kind: 'opened', branch: 'feature/8' }]
    expect(standing(opened, [pull(8, { createdAt: SINCE })])).toBe('met')
    expect(standing(opened, [pull(8, { createdAt: SINCE - 1 })])).toBe('open')
    expect(standing(opened, [pull(9, { createdAt: SINCE })])).toBe('open')
    expect(standing(opened, [pull(8, { createdAt: SINCE, fork: true })])).toBe('open')
  })

  it('verlangt einen neuen Pull Request auf Wunsch als Entwurf', () => {
    const opened = [{ kind: 'opened', branch: 'feature/8', draft: true }]
    expect(standing(opened, [pull(8, { createdAt: SINCE })])).toBe('met')
    expect(standing(opened, [pull(8, { createdAt: SINCE, draft: false })])).toBe('open')
  })

  it('verlangt alle Bedingungen; nur die CI darf noch laufen', () => {
    const both = [green, { kind: 'label', label: 'done' }]
    expect(standing(both, [pull(7, { checks: 'passed' })])).toBe('open')
    expect(standing(both, [pull(7, { checks: 'running' })])).toBe('open')
    expect(standing(both, [pull(7, { checks: 'running', labels: labels('done') })])).toBe('running')
    expect(standing(both, [pull(7, { checks: 'passed', labels: labels('done') })])).toBe('met')
  })

  it('zählt geschlossene, fremde und andere Pull Requests nicht', () => {
    for (const other of [pull(7, { checks: 'passed', open: false }), pull(7, { checks: 'passed', fork: true })])
      expect(standing([green], [other])).toBe('open')
    expect(standing([green], [pull(8, { checks: 'passed' })])).toBe('open')
  })

  it('hat ohne gültige Nummer oder gültigen Branch keine Ziele', () => {
    expect(targets([green], 7)?.pull).toBe(7)
    expect(targets([green], 'sieben')).toBeUndefined()
    expect(targets([{ kind: 'opened', branch: 'x/{{start.pr}}' }], 'a b')).toBeUndefined()
  })
})
