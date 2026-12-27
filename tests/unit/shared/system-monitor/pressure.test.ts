/** Die Stufe der Last aus dem Arbeitsspeicher des Systems (architecture/127): Schwellen mit Abstand beim Sinken. */
import { describe, expect, it } from 'vitest'
import { pressureLevel } from '@src/shared/system-monitor/pressure'

const GB = 1024 ** 3
/** Belegt `percent` Prozent von 16 GB. */
const used = (percent: number) => ({ totalBytes: 16 * GB, usedBytes: (16 * GB * percent) / 100 })

describe('Stufe der Last', () => {
  it('ohne vorige Stufe: normal, ab 85 % high, ab 95 % critical', () => {
    expect(pressureLevel(used(50))).toBe('normal')
    expect(pressureLevel(used(84))).toBe('normal')
    expect(pressureLevel(used(85))).toBe('high')
    expect(pressureLevel(used(95))).toBe('critical')
  })

  it('steigt sofort, sinkt erst 5 Punkte unter der Schwelle (kein Springen je Messung)', () => {
    expect(pressureLevel(used(96), 'normal')).toBe('critical')
    expect(pressureLevel(used(84), 'high')).toBe('high')
    expect(pressureLevel(used(79), 'high')).toBe('normal')
    expect(pressureLevel(used(91), 'critical')).toBe('critical')
    expect(pressureLevel(used(89), 'critical')).toBe('high')
    expect(pressureLevel(used(50), 'critical')).toBe('normal')
  })

  it('ohne brauchbare Messung keine Stufe', () => {
    expect(pressureLevel(undefined)).toBeUndefined()
    expect(pressureLevel({ totalBytes: 0, usedBytes: 0 })).toBeUndefined()
    expect(pressureLevel({ totalBytes: GB, usedBytes: Number.NaN })).toBeUndefined()
  })
})
