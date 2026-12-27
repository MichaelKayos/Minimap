import { describe, expect, it } from 'vitest'
import outcomes from '@fixtures/git/action-outcome.json'
import pushes from '@fixtures/git/push-porcelain.json'
import { failureReason, lastOutputLine, pushRejected } from '@src/shared/git/action-outcome'
import type { GitAction } from '@src/shared/git/git-actions'

describe('Grund einer gescheiterten Aktion (fixtures/git/action-outcome.json)', () => {
  it.each(outcomes.cases)('$name', ({ action, exitCode, checkout, output, expected }) => {
    expect(failureReason(action as GitAction, exitCode, checkout ?? undefined, output)).toBe(expected)
  })
})

describe('abgewiesener Push (fixtures/git/push-porcelain.json)', () => {
  it.each(pushes.cases)('$name', ({ output, expected }) => {
    expect(pushRejected(output)).toBe(expected)
  })
})

describe('letzte Zeile aus dem Terminal', () => {
  it('ohne Done und Steuerfolgen', () => {
    expect(lastOutputLine("\u001b[31mfatal: unable to access 'x'\u001b[0m\r\nDone\r\n")).toBe(
      "fatal: unable to access 'x'"
    )
  })

  it('ohne Ausgabe nichts', () => {
    expect(lastOutputLine('\r\n')).toBeUndefined()
  })
})
