import { sid } from '@tests/fakes/session-id'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { it, expect } from 'vitest'
import { reviewOverview } from '@src/shared/workflow/review-overview'
import { ticket } from '@tests/unit/builders'
import { manualKey, guidePoints, correctionCriterion } from '@src/renderer/src/workflow/guide-points'
const head = 'a'.repeat(40)
const criterion = { label: 'Zeigt Daten', checked: true }
const item = ticket({ criteria: [criterion] })
const stand = { head, uncommitted: [] }
it('bindet das Urteil an Anforderung und Ergebnis und sperrt abgebrochene Prüfungen', () => {
  const row = reviewOverview(item, stand, false).open[0]!
  expect(manualKey(row, head)).toBeTruthy()
  expect(manualKey(row, null)).toBeUndefined()
  expect(manualKey({ ...row, criterion: { ...criterion, label: 'Andere' } }, head)).not.toEqual(manualKey(row, head))
  const failed = reviewOverview(item, stand, false, {
    checks: new Map([[criterion, [{ source: 'automation', text: 'Test', commit: head, outcome: 'cancelled' }]]])
  })
  expect(manualKey(failed.open[0]!, head)).toBeUndefined()
})
it('stellt die Zusatzänderung als eigenen Befund vor', () => {
  const overview = reviewOverview(item, stand, false, { findings: ['unassigned'] })
  const extra = {
    path: 'package-lock.json',
    from: null,
    source: 'committed' as const,
    decision: undefined,
    explanation: 'Neue Bibliothek'
  }
  expect(guidePoints(item, overview, head, [extra])).toContainEqual(
    expect.objectContaining({ title: extra.path, observed: extra.explanation })
  )
})

it('bestätigt kritische Workflows erst nach Lauf und unabhängiger Review', () => {
  const point = {
    ...criterion,
    plan: readCheckPlan('critical · Prüfen · workflow:test@v1'),
    evidence: [{ source: 'implementer' as const, kind: 'manuell' as const, text: 'Gesehen', commit: head }]
  }
  const subject = ticket({ criteria: [point] })
  const independent = {
    enabled: true,
    head,
    state: 'complete' as const,
    report: {
      sessionId: sid('00000000-0000-4000-8000-000000000001'),
      revision: 'd'.repeat(64),
      observations: ['Eingabe'],
      unchecked: [],
      verdict: { date: '2026-12-15', verdict: 'accept' as const, reason: 'OK' }
    }
  }
  const checks = new Map([
    [point, [{ source: 'automation' as const, outcome: 'passed' as const, runId: 'one', text: 'Test', commit: head }]]
  ])
  const key = (options: Parameters<typeof reviewOverview>[3]) =>
    manualKey(reviewOverview(subject, stand, false, options).open[0]!, head)
  expect(key({ independent })).toBeUndefined()
  expect(key({ checks })).toBeUndefined()
  expect(key({ checks, independent })).toBeTruthy()
})

it('ordnet geänderte Positionen nur bei eindeutigem vollständigem Kriterium zu', () => {
  const first = { label: 'Erster · Punkt', checked: false }
  const next = { label: 'Zweiter', checked: false }
  const key = '#1 · Erster · Punkt'
  expect(correctionCriterion(key, [next, first])).toBe(1)
  expect(correctionCriterion(key, [first, first])).toBeUndefined()
  expect(correctionCriterion(key, [next])).toBeUndefined()
  expect(correctionCriterion('Zweiter', [next])).toBeUndefined()
})
