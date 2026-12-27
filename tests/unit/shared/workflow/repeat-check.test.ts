import { it, expect } from 'vitest'
import { ticket } from '@tests/unit/builders'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { reviewDecision } from '@src/shared/workflow/review-decision'
import { repeatOptions, repeatInput, repeatOutcome, studioTarget } from '@src/shared/workflow/repeat-check'
const plan = readCheckPlan('standard · Dialog öffnet · workflow:dialog@v1')!
const head = 'a'.repeat(40)
const old = 'b'.repeat(40)
const clean = { head, uncommitted: [] }
const item = ticket({
  hash: 'hash',
  criteria: Array.from({ length: 6 }, (_, i) => ({
    label: 'Dialog ' + i,
    checked: true,
    plan,
    evidence: [{ kind: 'test', source: 'implementer', commit: i < 2 ? old : head, text: 'OK' }]
  }))
})
const result = (index: number) => ({ input: repeatInput(item, index, head)!, outcome: 'passed' as const, runId: 'abc' })

it('erneuert zwei von sechs Punkten ohne die übrigen Nachweise oder den alten Stand zu verlieren', () => {
  const checks = new Map(
    item.criteria
      .slice(2)
      .map((c) => [c, [{ source: 'automation' as const, text: 'OK', commit: head, outcome: 'passed' as const }]])
  )
  const before = reviewDecision(item.criteria, clean, { checks })
  expect(before.counts.verified).toBe(4)
  const pending = repeatOptions(item, [result(0), { ...result(1), outcome: 'running' }], { checks })
  const active = reviewDecision(item.criteria, clean, pending)
  expect(active.counts.verified).toBe(5)
  expect(active.reasons).toContain('running')
  const after = reviewDecision(item.criteria, clean, repeatOptions(item, [result(0), result(1)], { checks }))
  expect(after.counts.verified).toBe(6)
  expect(after.rows.slice(2)).toEqual(before.rows.slice(2))
  expect(after.rows[0]?.evidence[0]?.commit).toBe(old)
  expect(reviewDecision(item.criteria, { ...clean, head: 'c'.repeat(40) }, pending).counts.verified).toBe(0)
})
it('verwirft Ergebnisse für eine andere Ticketfassung oder Workflowversion', () => {
  const first = result(0)
  for (const delta of [{ version: 'v2' }, { hash: 'old' }, { path: 'other' }]) {
    const options = repeatOptions(item, [{ ...first, input: { ...first.input, ...delta } }])
    expect(reviewDecision(item.criteria, clean, options).counts.verified).toBe(0)
  }
})
it.each([
  ['completed', 'passed'],
  ['cancelled', 'cancelled'],
  ['failed', 'failed'],
  ['blocked', 'failed'],
  ['waiting', 'running']
] as const)('ordnet %s zu', (status, expected) => {
  expect(repeatOutcome(status)).toBe(expected)
})
it('zeigt nur den gültigen Prüftab der verknüpften Session', () => {
  const state = { session: 'a', tabId: 'tab', state: 'active' as const, scope: 'observe' as const, expiresAt: 20 }
  expect(studioTarget(state, ['a'], 10)).toBe('tab')
  expect(studioTarget(state, ['b'], 10)).toBeUndefined()
  expect(studioTarget(state, ['a'], 20)).toBeUndefined()
  expect(studioTarget({ ...state, state: 'ended' }, ['a'], 10)).toBeUndefined()
})
