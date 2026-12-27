import { it, expect } from 'vitest'
import { reviewOverview } from '@src/shared/workflow/review-overview'
import { ticket } from '@tests/unit/builders'

const head = 'b'.repeat(40)
const one = {
  label: 'Eins',
  checked: true,
  evidence: [{ source: 'implementer', kind: 'test', text: 'grün', commit: 'aaaa' }]
} as const
const current = ticket({
  criteria: [
    { ...one, evidence: [...one.evidence] },
    { label: 'Zwei', checked: false }
  ]
})
it('bündelt veraltete Belege und priorisiert geänderten Auftrag vor einer Rückfrage', () => {
  const model = reviewOverview(current, { head, uncommitted: [] }, true, { findings: ['question', 'stale'] })
  expect(model.decision.reasons).toEqual(['changedScope', 'stale', 'question', 'open', 'missing'])
  expect(model.decision.next).toBe('compareScope')
  expect(model.open).toHaveLength(2)
})
it('bestätigt nur unabhängige Prüfungen und zeigt zuerst den Klärungsbedarf', () => {
  const verified = { label: 'Geprüft', checked: true }
  const reported = { ...one, evidence: [{ ...one.evidence[0], commit: head }] }
  const model = reviewOverview(
    ticket({ criteria: [reported, verified, { label: 'Offen', checked: false }] }),
    { head, uncommitted: [] },
    false,
    { checks: new Map([[verified, [{ source: 'human', commit: head, outcome: 'passed', text: 'Geprüft' }]]]) }
  )
  expect(model.open.map((item) => item.verdict)).toEqual(['attention', 'reported'])
  expect(model.verified).toHaveLength(1)
  expect(model.decision.counts).toEqual({ verified: 1, reported: 1, attention: 1 })
})
