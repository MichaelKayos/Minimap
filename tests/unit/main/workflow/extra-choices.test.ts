import { it, expect } from 'vitest'
import { memoryAppData, failingAppData } from '@tests/fakes/app-data'
import { extraDecisions } from '@src/main/adapters/app-data/extra-choices'

const scope = { ticket: 'one', worktree: '/wt', assignment: 'original', head: 'abc' }
const choice = {
  path: 'package-lock.json',
  source: 'committed' as const,
  stamp: 'b'.repeat(64),
  decision: 'accept' as const
}
it('trennt Zustimmung nach Umgebung, Auftrag, Worktree, Ticket und Stand und lässt offene Entscheidungen bestehen', () => {
  const data = memoryAppData().appData
  const decisions = extraDecisions(data)
  expect(decisions.choose('/repo', scope, choice)).toBe(true)
  const second = { ...choice, source: 'open' as const, decision: 'object' as const }
  expect(decisions.choose('/repo', scope, second)).toBe(true)
  expect(extraDecisions(data).list('/repo', scope)).toEqual([choice, second])
  for (const field of ['ticket', 'worktree', 'assignment', 'head'])
    expect(decisions.list('/repo', { ...scope, [field]: 'other' })).toEqual([])
  expect(decisions.list('/other', scope)).toEqual([])
  decisions.choose('/repo', scope, { ...choice, decision: 'clear' })
  expect(decisions.list('/repo', scope)).toEqual([second])
})
it('bestätigt bei einem Schreibfehler nichts', () => {
  const decisions = extraDecisions(failingAppData({ write: new Error() }))
  expect(decisions.choose('/repo', scope, choice)).toBe(false)
})
it('unterscheidet nicht lesbare Entscheidungen von keinen und schreibt dann nicht', () => {
  const decisions = extraDecisions(failingAppData({ read: new Error() }))
  expect(decisions.read('/repo', scope)).toEqual({ reason: 'unavailable' })
  expect(decisions.list('/repo', scope)).toEqual([])
  expect(decisions.choose('/repo', scope, choice)).toBe(false)
  expect(extraDecisions(memoryAppData().appData).read('/repo', scope)).toEqual([])
  const key = JSON.stringify(['/repo', scope.ticket, scope.worktree, scope.assignment, scope.head])
  const broken = extraDecisions(memoryAppData({ 'extra-choices.json': { [key]: [{ path: 1 }] } }).appData)
  expect(broken.read('/repo', scope)).toEqual({ reason: 'unavailable' })
  expect(broken.choose('/repo', scope, choice)).toBe(true)
  expect(broken.read('/repo', scope)).toEqual([choice])
})
