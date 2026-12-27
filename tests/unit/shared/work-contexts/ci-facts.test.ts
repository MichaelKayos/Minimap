import { describe, expect, it } from 'vitest'
import { feedbackFacts, isChecksCommand, type GitFeedback } from '@src/shared/work-contexts/ci-facts'

const S1 = '6a1f0b52-35a1-4d5e-9a3b-2f4f0b0c1a09'
const version = 'b'.repeat(64)
const check = (checkState: 'passed' | 'failed' | 'pending') => ({ kind: 'check' as const, checkState })
const feedback = (items: GitFeedback['items'], partial = false): GitFeedback => ({
  kind: 'git-feedback',
  sessionId: S1,
  number: 12,
  version,
  items,
  partial
})

describe('CI-Status aus vorhandenen Quellen (Ticket 62.1)', () => {
  it.each([
    ['gh pr checks', true],
    ['gh pr checks --watch', true],
    ['gh pr checks --watch --fail-fast -i 5', true],
    ['gh pr checks --interval=20', true],
    // Exit-Code 0 belegt dann nur die Pflicht-Checks.
    ['gh pr checks --required', false],
    ['gh pr checks 12', false],
    ['gh pr checks feature/x', false],
    ['gh pr checks -R o/r', false],
    ['gh pr checks --json state', false],
    ['gh pr checks --web', false],
    ['gh pr checks && echo grün', false],
    ['gh pr checks | tail', false],
    ['echo gh pr checks', false],
    ['gh run watch 7 --exit-status', false],
    ['gh run view 7 --exit-status', false]
  ])('nimmt nur ein einzelnes gh pr checks zum eigenen Branch: %s → %s', (command, expected) => {
    expect(isChecksCommand(command)).toBe(expected)
  })

  it('hält bestandene Checks der Rückmeldung mit Herkunft, Pull Request und Zeitpunkt fest', () => {
    expect(feedbackFacts(feedback([check('passed'), check('passed')]), 70)).toEqual([
      {
        key: expect.any(String),
        kind: 'ci',
        outcome: 'passed',
        subject: '#12',
        source: 'minimap',
        session: S1,
        at: 70
      }
    ])
  })

  it('ein fehlgeschlagener Check macht die CI fehlgeschlagen, auch bei unvollständiger Liste', () => {
    const [fact] = feedbackFacts(feedback([check('passed'), check('failed'), check('pending')], true), 1)
    expect(fact).toMatchObject({ kind: 'ci', outcome: 'failed' })
  })

  it.each([
    ['ausstehenden Checks', [check('passed'), check('pending')], false],
    ['unvollständiger Liste', [check('passed')], true],
    ['ohne Checks', [], false],
    ['nur Reviews und Kommentaren', [{ kind: 'review' as const }, { kind: 'comment' as const }], false],
    ['Checks ohne Zustand', [{ kind: 'check' as const }], false]
  ])('erfindet bei %s kein Ergebnis', (_name, items, partial) => {
    expect(feedbackFacts(feedback(items, partial), 1)).toEqual([])
  })

  it('ein neuer Stand oder ein anderes Ergebnis ist ein neuer Fakt, derselbe wirkt einmal', () => {
    const passed = feedbackFacts(feedback([check('passed')]), 1)[0]?.key
    const again = feedbackFacts(feedback([check('passed')]), 2)[0]?.key
    const failed = feedbackFacts(feedback([check('failed')]), 3)[0]?.key
    const later = feedbackFacts({ ...feedback([check('passed')]), version: 'c'.repeat(64) }, 4)[0]?.key
    expect(again).toBe(passed)
    expect(new Set([passed, failed, later]).size).toBe(3)
  })
})
