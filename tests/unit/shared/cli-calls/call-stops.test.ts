/**
 * Die Gründe des Startdiensts, die einen Lauf mit ihrem Wort anhalten (cli-aufrufe/08), stehen einmal in
 * `CLI_CALL_STOPS`, abgeleitet aus `CLI_CALL_REASONS`: Turn, Autopilot und Ticket-Turn nehmen dieselbe Liste, ein neuer
 * Grund kommt überall an.
 */
import { describe, expect, it } from 'vitest'
import { callRefusalReason, turnFailureReasonSchema } from '@src/shared/agent-provider'
import { startCause } from '@src/shared/autopilot/unattended-start'
import { ACCOUNT_STOPS, CLI_CALL_REASONS, CLI_CALL_STOPS } from '@src/shared/cli-calls/types'

describe('Gründe des Startdiensts aus einer Liste (cli-aufrufe/08)', () => {
  it('jeder Grund außer program-missing hält mit eigenem Wort an', () => {
    expect(CLI_CALL_STOPS).toEqual(CLI_CALL_REASONS.filter((reason) => reason !== 'program-missing'))
  })

  it('Gründe eines Kontos sind keine Gründe des Zusammensetzens (mehrere-konten/04)', () => {
    expect(CLI_CALL_REASONS.filter((reason) => (ACCOUNT_STOPS as readonly string[]).includes(reason))).toEqual([])
  })

  it('der Turn kennt jeden Grund, program-missing als not-installed', () => {
    for (const reason of [...CLI_CALL_STOPS, ...ACCOUNT_STOPS]) {
      expect(turnFailureReasonSchema.options).toContain(reason)
      expect(callRefusalReason(reason)).toBe(reason)
    }
    expect(callRefusalReason('program-missing')).toBe('not-installed')
  })

  it('der Autopilot nennt jeden Grund als Ursache', () => {
    for (const reason of [...CLI_CALL_STOPS, ...ACCOUNT_STOPS])
      expect(startCause({ reason: 'start-failed', failure: reason })).toBe(reason)
  })
})
