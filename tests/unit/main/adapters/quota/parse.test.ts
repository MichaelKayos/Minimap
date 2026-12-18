import { it, expect } from 'vitest'
import { claudeWindows, antigravityWindows, codexWindows } from '@src/main/adapters/quota/parse'

it('liest Claude-Kontowerte als Prozent und verwirft fehlende Zeitfenster', () => {
  const rate_limits = { five_hour: { utilization: 0.7, resets_at: '2030-01-01T00:00:00Z' }, seven_day: null }
  const data = {
    type: 'control_response',
    response: { request_id: 'quota', subtype: 'success', response: { rate_limits } }
  }
  expect(claudeWindows(data)).toMatchObject([{ minutes: 300, used: 0.7, resetsAt: Date.UTC(2030, 0, 1) }])
  expect(claudeWindows({})).toEqual([])
})
it('übernimmt nur die erwartete Codex-Antwort und keine Kontokennung', () => {
  const result = { accountId: 'private', rateLimits: { primary: { usedPercent: 75, windowDurationMins: 300 } } }
  expect(codexWindows({ id: 1, result })).toBeUndefined()
  expect(codexWindows({ id: 2, result })).toEqual([
    { used: 75, minutes: 300, resetsAt: null, reportedAt: expect.any(Number) }
  ])
})
it('rechnet Restwerte für gleich lange Antigravity-Zeitfenster je Modellgruppe um', () => {
  const groups = [
    {
      name: 'Gemini',
      buckets: [
        { window: '5h', remaining_fraction: 0.25 },
        { window: 'weekly', remaining_fraction: 0, reset_time: '2030-01-01T00:00:00Z' }
      ]
    },
    {
      name: 'Claude',
      buckets: [{ window: 'weekly', remaining_fraction: 1 }, { window: 'unknown', remaining_fraction: 0 }, null]
    }
  ]
  expect(antigravityWindows({ command: { data: { groups } } })).toMatchObject([
    { group: 'Gemini', used: 75, minutes: 300 },
    { group: 'Gemini', used: 100, minutes: 10080, resetsAt: Date.UTC(2030, 0, 1) },
    { group: 'Claude', used: 0, minutes: 10080 }
  ])
})
