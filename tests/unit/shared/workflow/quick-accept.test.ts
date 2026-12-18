import { sid } from '@tests/fakes/session-id'
import { it, expect } from 'vitest'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { reviewDecision } from '@src/shared/workflow/review-decision'
import { quickRuns } from '@src/shared/workflow/quick-accept'
const head = 'b'.repeat(40)
const criterion = { label: 'ok', checked: true, plan: readCheckPlan('standard · Prüfen · workflow:check@v1') }
const pass = { source: 'automation' as const, outcome: 'passed' as const, runId: 'one', text: 'Test', commit: head }
const clean = { head, uncommitted: [] }
it('verlangt ausschließlich eindeutige aktuelle automatische Nachweise', () => {
  const checks = new Map([[criterion, [pass]]])
  expect(quickRuns(reviewDecision([criterion], clean, { checks }))).toEqual(['one'])
  expect(quickRuns(reviewDecision([], clean))).toBeUndefined()
  expect(quickRuns(reviewDecision([criterion], null, { checks }))).toBeUndefined()
  for (const reason of [
    'unassigned',
    'question',
    'correction',
    'running',
    'protection',
    'changedScope',
    'unknown'
  ] as const)
    expect(quickRuns(reviewDecision([criterion], clean, { checks, findings: [reason] }))).toBeUndefined()
  for (const entry of [
    { ...pass, source: 'human' as const },
    { ...pass, outcome: 'failed' as const },
    { ...pass, commit: 'a'.repeat(40) }
  ])
    expect(
      quickRuns(reviewDecision([criterion], clean, { checks: new Map([[criterion, [pass, entry]]]) }))
    ).toBeUndefined()
})

const accepted = {
  enabled: true,
  head,
  state: 'complete' as const,
  report: {
    sessionId: sid('00000000-0000-4000-8000-000000000001'),
    revision: 'a'.repeat(64),
    observations: ['OK'],
    unchecked: Array<string>(),
    verdict: { date: '2026-12-15', verdict: 'accept' as const, reason: 'OK' }
  }
}
it('verlangt je nach Prüftiefe ein vollständiges aktuelles Urteil und eine menschliche Bestätigung', () => {
  const review = { ...criterion, plan: readCheckPlan('review · Prüfen · workflow:check@v1') }
  const critical = { ...criterion, plan: readCheckPlan('critical · Prüfen · workflow:check@v1') }
  const checks = new Map([
    [review, [pass]],
    [critical, [pass]]
  ])
  const decision = (independent = accepted) => reviewDecision([review], clean, { checks, independent })
  expect(quickRuns(decision())).toEqual(['one'])
  expect(quickRuns(decision({ ...accepted, head: 'e'.repeat(40) }))).toBeUndefined()
  expect(quickRuns(decision({ ...accepted, report: { ...accepted.report, unchecked: ['Fokus'] } }))).toBeUndefined()
  const pending = reviewDecision([critical], clean, { checks, independent: accepted })
  expect(pending.reasons).toContain('humanRequired')
  expect(quickRuns(pending)).toBeUndefined()
  const human = { ...pass, source: 'human' as const }
  const confirmed = reviewDecision([critical], clean, {
    checks: new Map([[critical, [pass, human]]]),
    independent: accepted
  })
  expect(confirmed.next).toBe('accept')
  expect(quickRuns(confirmed)).toBeUndefined()
})
