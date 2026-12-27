import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { defaultQuietHours, inQuietHours } from '@src/shared/agent-inbox/quiet-hours'
import { changeMemory, initialMemory, inboxMemory } from '@src/shared/agent-inbox/view-memory'

const at = (time: string) => new Date(`2026-12-24T${time}:00`).getTime()
const quiet = (from: string, to: string) => ({ enabled: true, from, to })

describe('Ruhezeit der Hinweise', () => {
  it.each([
    ['über Mitternacht, abends', '22:00', '07:00', '22:00', true],
    ['über Mitternacht, nachts', '22:00', '07:00', '03:30', true],
    ['über Mitternacht, am Ende', '22:00', '07:00', '07:00', false],
    ['über Mitternacht, mittags', '22:00', '07:00', '12:00', false],
    ['am selben Tag, darin', '12:00', '13:00', '12:59', true],
    ['am selben Tag, davor', '12:00', '13:00', '11:59', false],
    ['gleiche Zeiten', '08:00', '08:00', '08:00', false]
  ])('%s', (_name, from, to, now, expected) => {
    expect(inQuietHours(quiet(from, to), at(now))).toBe(expected)
  })
  it('ist zuerst aus', () => {
    expect(inQuietHours(defaultQuietHours, at('23:00'))).toBe(false)
    expect(inQuietHours(undefined, at('23:00'))).toBe(false)
  })
  it('liest ein altes Gedächtnis ohne Ruhezeit und ersetzt eine unlesbare', () => {
    const memory = { ...initialMemory(), notices: { enabled: true, kinds: ['question'] } }
    expect(v.parse(inboxMemory, memory)).toEqual(memory)
    const broken = { ...memory, quiet: { enabled: true, from: '25:00', to: 'x' } }
    expect(v.parse(inboxMemory, broken)).toEqual({ ...memory, quiet: defaultQuietHours })
  })
  it('bleibt neben den Hinweisen gespeichert, deren Form eine ältere Fassung genau prüft', () => {
    // So stand es vor der Ruhezeit im Modell; ein unbekanntes Feld darin verwarf das ganze Gedächtnis.
    const older = v.object({ notices: v.strictObject({ enabled: v.boolean(), kinds: v.array(v.string()) }) })
    const shown = changeMemory(initialMemory(), { kind: 'notices', value: { enabled: true, kinds: ['question'] } })
    const memory = changeMemory(shown, { kind: 'quiet', value: quiet('22:00', '07:00') })
    expect(v.parse(inboxMemory, memory).quiet).toEqual(quiet('22:00', '07:00'))
    expect(v.is(older, memory)).toBe(true)
  })
})
