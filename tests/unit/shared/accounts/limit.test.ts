import { expect, it } from 'vitest'
import { latestWindows, OPEN_LIMIT_MS, reachedLimit } from '@src/shared/accounts/limit'

const now = 1000
const window = (used: number, resetsAt: number | null, more = {}) => ({
  used,
  resetsAt,
  minutes: 300,
  reportedAt: 0,
  ...more
})
const limit = (...windows: ReturnType<typeof window>[]) => reachedLimit({ windows }, now)?.limit

it('ist erst bei einem ganz verbrauchten, noch nicht zurückgesetzten Fenster am Limit', () => {
  expect(limit()).toBeUndefined()
  expect(limit(window(99.9, 2000))).toBeUndefined()
  expect(limit(window(100, 1000))).toBeUndefined()
  expect(limit(window(100, 2000), window(20, 9000))).toEqual({ until: 2000 })
})

it('nennt den spätesten Zeitpunkt und keinen, wenn einer fehlt', () => {
  expect(limit(window(100, 2000), window(100, 9000, { minutes: 10080 }))).toEqual({ until: 9000 })
  expect(limit(window(100, 2000), window(100, null, { minutes: 10080 }))).toEqual({})
})

it('sperrt das Konto nicht wegen einer Modellgruppe', () => {
  expect(limit(window(100, 2000, { group: 'Modelle' }))).toBeUndefined()
})

it('hält eine Ablehnung bis zu ihrem Zeitpunkt, ohne Zeitpunkt bis zu einer neueren Lesung (mehrere-konten/10)', () => {
  const refused = (windows: ReturnType<typeof window>[], until?: number) =>
    reachedLimit({ windows, report: { limited: true, at: 500, ...(until && { until }) } }, now)
  expect(refused([], 2000)).toEqual({ limit: { until: 2000 }, at: 500 })
  expect(refused([], 900)).toBeUndefined()
  expect(refused([window(10, 2000, { reportedAt: 400 })])).toEqual({ limit: {}, at: 500 })
  expect(refused([window(10, 2000, { reportedAt: 600 })])).toBeUndefined()
  expect(refused([window(10, 2000, { reportedAt: 600 })], 2000)).toEqual({ limit: { until: 2000 }, at: 500 })
})

it('hält eine Ablehnung ohne Zeitpunkt höchstens eine Stunde, sonst höbe sie ohne Fenster kein Turn mehr auf', () => {
  const report = { limited: true, at: 500 }
  expect(OPEN_LIMIT_MS).toBe(3_600_000)
  expect(reachedLimit({ windows: [], report }, 500 + OPEN_LIMIT_MS - 1)).toEqual({ limit: {}, at: 500 })
  expect(reachedLimit({ windows: [], report }, 500 + OPEN_LIMIT_MS)).toBeUndefined()
  const until = 500 + 2 * OPEN_LIMIT_MS
  expect(reachedLimit({ windows: [], report: { ...report, until } }, until - 1)?.limit).toEqual({ until })
})

it('zählt kein volles Fenster von vor einem zugelassenen Turn, etwa mit gekauftem Kontingent', () => {
  const report = { limited: false, at: 500 }
  expect(reachedLimit({ windows: [window(100, 2000, { reportedAt: 400 })], report }, now)).toBeUndefined()
  expect(reachedLimit({ windows: [window(100, 2000, { reportedAt: 600 })], report }, now)).toBeDefined()
})

it('behält je Fenster die jüngste Meldung', () => {
  const old = window(100, 2000)
  const recent = window(3, 5000, { reportedAt: 5 })
  const week = window(40, null, { minutes: 10080 })
  expect(latestWindows([old, week, recent])).toEqual([recent, week])
  expect(latestWindows([recent, old])).toEqual([recent])
})
