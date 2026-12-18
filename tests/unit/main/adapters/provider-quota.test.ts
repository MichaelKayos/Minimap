import { it, expect, vi } from 'vitest'
import { quotaReports } from '@src/main/adapters/provider-quota'

it('behält beide Claude-Zeitfenster und entfernt abgelaufene Meldungen', () => {
  const reports = quotaReports()
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
  try {
    const send = (rateLimitType: string, utilization: number, resetsAt: number) =>
      reports.fromClaude({ rate_limit_info: { rateLimitType, utilization, resetsAt } })
    send('seven_day', 0, 10)
    send('five_hour', 0.7, 2)
    send('five_hour', 3, 4)
    send('seven_day_opus', 0.9, 4)
    expect(reports.read().map((item) => item.used)).toEqual([70, 0])
    now.mockReturnValue(2000)
    expect(reports.read()).toEqual([{ used: 0, minutes: 10080, reportedAt: 1000, resetsAt: 10000 }])
  } finally {
    now.mockRestore()
  }
})
it('liest Codex-Prozente unverändert und ignoriert fremde Kontingente', () => {
  const reports = quotaReports()
  reports.fromCodex({
    rateLimits: {
      limitId: 'codex',
      primary: { windowDurationMins: 300, usedPercent: 83 },
      secondary: { windowDurationMins: 10080, usedPercent: 9 }
    }
  })
  reports.fromCodex({ rateLimits: { limitId: 'other', primary: null } })
  expect(reports.read().map((item) => item.used)).toEqual([83, 9])
  reports.clear()
  expect(reports.read()).toEqual([])
})
