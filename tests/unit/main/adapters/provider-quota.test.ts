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

it('behält eine Ablehnung ohne Fensterart, Verbrauch oder Zeitpunkt (mehrere-konten/10)', () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
  try {
    const reports = quotaReports()
    const send = (rate_limit_info: object) => reports.fromClaude({ rate_limit_info })
    send({ status: 'rejected' })
    expect(reports.limit()).toEqual({ limited: true, at: 1000 })
    send({ status: 'rejected', rateLimitType: 'neue_art', resetsAt: 7 })
    expect(reports.limit()).toEqual({ limited: true, until: 7000, at: 1000 })
    // Schon vorbei oder unlesbar: kein Zeitpunkt, die Ablehnung bleibt.
    for (const resetsAt of [1, 'bald']) {
      send({ status: 'rejected', resetsAt })
      expect(reports.limit()).toEqual({ limited: true, at: 1000 })
    }
    send({ status: 'rejected', rateLimitType: 'five_hour', utilization: 1.02, resetsAt: 7 })
    expect(reports.read()).toMatchObject([{ used: 100, resetsAt: 7000 }])
    reports.clear()
    expect(reports.limit()).toBeUndefined()
  } finally {
    now.mockRestore()
  }
})

it('hält weder eine Warnung noch gekauftes Kontingent noch das Limit eines Modells für das Limit des Kontos', () => {
  const reports = quotaReports()
  const limited = (rate_limit_info: object) => {
    reports.fromClaude({ rate_limit_info })
    return reports.limit()?.limited
  }
  expect(limited({ status: 'rejected', rateLimitType: 'seven_day_opus' })).toBeUndefined()
  expect(limited({ status: 'rejected' })).toBe(true)
  expect(limited({ status: 'unbekannt' })).toBe(true)
  for (const passed of [
    { status: 'allowed' },
    { status: 'allowed_warning', utilization: 1 },
    { status: 'rejected', isUsingOverage: true },
    { status: 'rejected', overageInUse: true }
  ]) {
    limited({ status: 'rejected' })
    expect(limited(passed)).toBe(false)
  }
})
