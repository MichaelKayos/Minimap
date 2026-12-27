import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { criteriaOf } from '@src/shared/workflow/ticket-body'
import { reviewDecision } from '@src/shared/workflow/review-decision'

const head = 'a'.repeat(40)
const old = 'b'.repeat(40)
const clean = { head, uncommitted: [] }
const dirty = { head, uncommitted: [{ path: 'x', from: null, change: 'modified', staging: 'staged' } as const] }
const item = { checked: true, label: 'Dialog' }
const reported = criteriaOf('- [x] Dialog\n  - Beleg: test · OK · aaaaaaa')[0]!
const manual = criteriaOf('- [x] Dialog\n  - Beleg: manuell · OK')[0]!
const passed = { source: 'automation', outcome: 'passed', commit: head, text: 'OK' } as const
const failed = { ...passed, source: 'reviewer', outcome: 'failed', text: 'Fehler' } as const

describe('Prüfstand und Entscheidung', () => {
  it.each([
    [reported, clean, 'current', 'reported'],
    [reported, null, 'unknown', 'attention'],
    [reported, { ...clean, head: null }, 'unknown', 'attention'],
    [reported, { head, uncommitted: null }, 'unknown', 'attention'],
    [reported, { ...clean, head: old }, 'stale', 'attention'],
    [manual, clean, 'unknown', 'attention'],
    [manual, dirty, 'stale', 'attention'],
    [reported, dirty, 'stale', 'attention']
  ] as const)('ordnet %o am Stand %o als %s ein', (criterion, tree, status, verdict) => {
    const result = reviewDecision([criterion], tree)
    expect(result.rows[0]).toMatchObject({
      verdict,
      evidence: [{ ...criterion.evidence![0], status, outcome: 'reported' }]
    })
    expect(result.evidenceCounts[status]).toBe(1)
  })

  it.each([
    [item, [passed], 'verified', []],
    [reported, [{ ...passed, source: 'human' }], 'verified', []],
    [reported, [{ ...passed, outcome: 'running' }], 'attention', ['running']],
    [reported, [failed], 'attention', ['failed']],
    [item, [passed, failed], 'attention', ['failed', 'conflict']],
    [item, [failed, passed], 'attention', ['failed', 'conflict']],
    [{ ...item, checked: false }, [passed], 'attention', ['open']],
    [item, [{ ...passed, outcome: 'cancelled' }], 'attention', ['cancelled']],
    [item, [{ ...passed, commit: old }], 'attention', ['stale']],
    [item, [{ ...passed, commit: 'aaaaaaa' }], 'attention', ['unknown']],
    [item, [], 'attention', ['missing']]
  ] as const)('wertet %o mit %o als %s', (criterion, checks, verdict, reasons) => {
    const result = reviewDecision([criterion], clean, { checks: new Map([[criterion, checks]]) })
    expect(result.rows[0]).toMatchObject({ verdict, reasons })
    expect(result.rows[0]?.evidence).toHaveLength(checks.length + (criterion === reported ? 1 : 0))
    expect(result.counts[verdict]).toBe(1)
  })

  it('zählt Prüfungen und Kriterien getrennt und überträgt keinen Nachweis auf einen gleich lautenden Punkt', () => {
    const rows = [item, { ...item }, manual, reported]
    const checks = new Map([[item, [passed, { ...passed, commit: old }]]])
    const result = reviewDecision(rows, clean, { checks })
    expect(result.evidenceCounts).toEqual({ current: 2, unknown: 1, missing: 1, stale: 1 })
    expect(result.rows[1]?.reasons).toEqual(['missing'])
    expect(result.next).toBe('compareRevision')
  })

  it('erneuert zwei von sechs Prüfungen, ohne die restlichen vier zu ändern', () => {
    const criteria = Array.from({ length: 6 }, (_, i) => ({ ...item, label: String(i) }))
    const run = (commit: string) =>
      reviewDecision(criteria, clean, {
        checks: new Map(criteria.map((c, i) => [c, [{ ...passed, commit: i < 2 ? commit : head }]]))
      })
    const before = run(old)
    const after = run(head)
    expect(before.counts).toEqual({ verified: 4, reported: 0, attention: 2 })
    expect(after.rows.slice(2)).toEqual(before.rows.slice(2))
    expect(after.counts.verified).toBe(6)
    expect(after.next).toBe('accept')
  })

  it('priorisiert alle Befunde unabhängig von der Eingabereihenfolge', () => {
    const findings = ['protection', 'changedScope', 'stale', 'question', 'running', 'correction', 'unassigned'] as const
    const actions = [
      'return',
      'compareScope',
      'compareRevision',
      'openChat',
      'showProgress',
      'showCorrection',
      'inspect'
    ]
    actions.forEach((action, index) => {
      const active = findings.slice(index)
      const result = reviewDecision([item], clean, {
        checks: new Map([[item, [passed]]]),
        findings: [...active].reverse()
      })
      expect(result.next).toBe(action)
      expect(result.reasons).toEqual(active)
    })
  })

  it('benennt fehlende Kriterien und Belege in beiden Sprachen und empfiehlt keine leere Abnahme', () => {
    expect(reviewDecision([], null)).toMatchObject({ rows: [], reasons: ['empty'], next: 'inspect' })
    const words = messagesFor('de').workflow.board.reviewDecision
    expect(words.empty).toBe('Keine Abnahmekriterien')
    expect(words.missing).toBe('ohne Beleg')
    expect(messagesFor('en').workflow.board.reviewDecision.empty).toBe('No acceptance criteria')
  })
})
