import { describe, expect, it } from 'vitest'
import { reviewDecision } from '@src/shared/workflow/review-decision'
import { criteriaOf } from '@src/shared/workflow/ticket-body'

const commit = 'a'.repeat(40)
const head = 'b'.repeat(40)
const clean = { head, uncommitted: [] }
const dirty = {
  head: commit,
  uncommitted: [{ path: 'notes.md', from: null, change: 'modified', staging: 'staged' } as const]
}
const criterion = { label: 'Dialog', checked: true }
const check = { source: 'automation', outcome: 'passed', text: 'OK', commit } as const
const hash = 'a'.repeat(64)
const other = 'b'.repeat(64)
const code = { id: 'code', hash }
const config = { id: 'config', hash: other }
const original = {
  commit,
  complete: true,
  environment: hash,
  requirement: hash,
  required: ['code', 'config'],
  inputs: [code, config]
}
const current = { ...original, commit: head, inputs: [config, code] }
const basis = { criterion, tree: clean, original, current }
const checks = new Map([[criterion, [check]]])

describe('Weiterverwendung je Beleg', () => {
  it('übernimmt nur den Beleg mit unveränderten Grundlagen beim neuen Commit', () => {
    const second = { ...check }
    const bases = new Map([
      [check, basis],
      [second, { ...basis, current: { ...current, inputs: [config, { ...code, hash: other }] } }]
    ])
    const result = reviewDecision([criterion], clean, { checks: new Map([[criterion, [check, second]]]), bases })
    expect(result.rows[0]?.evidence).toEqual([
      { ...check, status: 'current', reuse: 'unchanged' },
      { ...second, status: 'stale', reuse: 'changed' }
    ])
    expect(result.evidenceCounts).toMatchObject({ stale: 1, current: 1 })
    expect(result.next).toBe('compareRevision')
  })

  it('wertet einen Bericht auch bei unabhängigen offenen Änderungen nie auf', () => {
    const item = criteriaOf('- [x] Dialog\n  - Beleg: test · OK · ' + commit)[0]!
    const report = item.evidence![0]!
    const bases = new Map([[report, { criterion: item, tree: dirty, original, current: original }]])
    const result = reviewDecision([item], dirty, { bases })
    expect(result.rows[0]).toMatchObject({
      verdict: 'reported',
      evidence: [{ ...report, outcome: 'reported', status: 'current', reuse: 'unchanged' }]
    })
  })

  it('behält auch ein früheres Scheitern und die ursprüngliche Fassung bei', () => {
    const failed = { ...check, outcome: 'failed', source: 'reviewer' } as const
    const result = reviewDecision([criterion], clean, {
      checks: new Map([[criterion, [failed]]]),
      bases: new Map([[failed, basis]])
    })
    expect(result.rows[0]).toMatchObject({
      verdict: 'attention',
      reasons: ['failed'],
      evidence: [{ ...failed, status: 'current', reuse: 'unchanged' }]
    })
  })

  it.each([
    ['Quelle fehlt', { current: null }, 'missing'],
    ['Original fehlt', { original: null }, 'missing'],
    ['Auftrag geändert', { current: { ...current, requirement: other } }, 'changed'],
    ['Umgebung geändert', { current: { ...current, environment: other } }, 'changed'],
    ['Umgebung unbekannt', { current: { ...current, environment: null } }, 'missing'],
    ['Messung fehlt', { current: { ...current, inputs: [config] } }, 'incomplete'],
    [
      'Neuer Eingang',
      { current: { ...current, required: ['code', 'config', 'new'], inputs: [code, config, { id: 'new', hash }] } },
      'changed'
    ],
    ['Original unvollständig', { original: { ...original, complete: false } }, 'incomplete'],
    ['Stand unvollständig', { current: { ...current, complete: false } }, 'incomplete'],
    [
      'Identische Lücke',
      { current: { ...current, inputs: [code] }, original: { ...original, inputs: [code] } },
      'incomplete'
    ],
    ['Doppelte Quelle', { current: { ...current, inputs: [code, code, config] } }, 'incomplete'],
    ['Doppelter Schlüssel', { current: { ...current, required: ['code', 'code', 'config'] } }, 'incomplete'],
    ['Unlesbare Quelle', { current: { ...current, inputs: [code, { ...config, hash: null }] } }, 'missing'],
    ['Kein Fingerabdruck', { current: { ...current, inputs: [code, { ...config, hash: 'OK' }] } }, 'missing'],
    ['Veraltete Messung', { current: original }, 'mismatch'],
    ['Anderer Ausgangsstand', { original: current }, 'mismatch'],
    ['Andere Anforderung', { criterion: { ...criterion } }, 'mismatch'],
    ['Andere Worktree-Lesung', { tree: { ...clean } }, 'mismatch']
  ] as const)('bleibt veraltet bei %s', (_name, delta, reuse) => {
    const bases = new Map([[check, { ...basis, ...delta }]])
    const result = reviewDecision([criterion], clean, { checks, bases })
    expect(result.rows[0]?.evidence[0]).toMatchObject({ status: 'stale', reuse })
  })

  it('übernimmt ohne Worktree oder bei unlesbarem Stand nichts', () => {
    for (const tree of [null, { head: null, uncommitted: [] }, { head, uncommitted: null }]) {
      expect(
        reviewDecision([criterion], tree, { checks, bases: new Map([[check, basis]]) }).rows[0]?.evidence[0]?.status
      ).toBe('unknown')
    }
  })
})
