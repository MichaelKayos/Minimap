/** Wann eine Fastlane die übrige Arbeit hält (workflows/88): Läufe, die Lücke dazwischen, unlesbares GitHub, zwei Fastlanes. */
import { describe, expect, it } from 'vitest'
import { byEntry, holding, type Lane, type LaneRun } from '@src/main/workflows/fastlane/lanes'

const MINUTE = 60_000
const END = 1000 * MINUTE
const run = (standing: LaneRun['standing'], at = END, since = END - 60 * MINUTE): LaneRun => ({ standing, at, since })
/** Ein Lesen, das so viele Minuten nach dem Ende des letzten Laufs begann. */
const read = (minutes: number, checking = false) => ({
  reading: { at: END + minutes * MINUTE, until: END + (minutes + 10) * MINUTE, checking }
})
const lane = (changes: Partial<Lane> = {}): Lane => ({
  key: 'org/demo#2',
  marked: true,
  runs: [run('completed')],
  waiting: [],
  ready: [],
  github: read(0),
  ...changes
})
/** Ob sie so viele Minuten nach dem Ende ihres letzten Laufs noch hält. */
const after = (minutes: number, changes: Partial<Lane> = {}, held = true) =>
  holding(lane(changes), held, END + minutes * MINUTE)

describe('Ein Ticket, das gleich starten kann', () => {
  const ready = [END - 60 * MINUTE]
  it('hält die Lücke auch neben einem, das dich braucht, aber nicht für immer', () => {
    const runs = [run('human'), run('left')]
    expect(after(29, { runs, ready, github: undefined })).toBe(true)
    expect(after(31, { runs, ready, github: undefined })).toBe(false)
  })

  it('beginnt keinen Halt', () => {
    expect(after(1, { ready }, false)).toBe(false)
  })

  it('bekommt seine halbe Stunde, sobald die Fastlane dran ist', () => {
    const next = lane({ runs: [], ready, github: undefined })
    expect(holding(next, true, END + 60 * MINUTE, END + 45 * MINUTE)).toBe(true)
    expect(holding(next, true, END + 76 * MINUTE, END + 45 * MINUTE)).toBe(false)
  })
})

describe('Ein Lauf an der Fastlane', () => {
  it.each([
    ['arbeitet', [run('working')], true],
    ['arbeitet neben einem, der dich braucht', [run('human'), run('working')], true],
    ['braucht dich', [run('human')], false],
    ['wurde abgebrochen', [run('left')], false],
    ['endete, und davor brach einer ab', [run('left', END - MINUTE), run('completed')], true],
    ['brach ab, und davor endete einer', [run('completed', END - MINUTE), run('left')], false],
    ['endete, und ein anderer braucht dich', [run('human', END - MINUTE), run('completed')], false]
  ] as const)('%s', (_, runs, holds) => {
    expect(after(1, { runs })).toBe(holds)
  })

  it('beginnt einen Halt nur, solange er arbeitet', () => {
    expect(after(1, {}, false)).toBe(false)
    expect(after(1, { runs: [run('working')] }, false)).toBe(true)
  })

  it('hält nichts mehr ohne Label, mit done oder nach dem Schließen', () => {
    expect(after(1, { marked: false, runs: [run('working')] })).toBe(false)
  })
})

describe('Die Lücke zwischen zwei Läufen', () => {
  it('hält, bis ein Lesen nach dem Ende nichts Neues brachte', () => {
    expect(after(1, { github: read(1) })).toBe(true)
    expect(after(3, { github: read(1) })).toBe(true)
    expect(after(3, { github: read(2.5) })).toBe(false)
  })

  it('hält, solange die CI läuft, aber nicht für immer', () => {
    expect(after(60, { github: read(59, true) })).toBe(true)
    expect(after(121, { github: read(120, true) })).toBe(false)
  })

  it('hält eine halbe Stunde, solange etwas wartet oder GitHub nicht lesbar ist', () => {
    const waiting = { waiting: [END], github: read(5) }
    expect(after(10, waiting)).toBe(true)
    expect(after(31, waiting)).toBe(false)
    expect(after(29, { github: { reading: undefined } })).toBe(true)
    expect(after(31, { github: { reading: undefined } })).toBe(false)
    expect(after(20, { github: read(1) })).toBe(true)
    expect(after(31, { github: read(1) })).toBe(false)
  })

  it('fragt bei einem Feature nicht nach GitHub', () => {
    expect(after(1, { github: undefined })).toBe(true)
    expect(after(3, { github: undefined })).toBe(false)
  })
})

describe('Eine unlesbare Marke', () => {
  it('beginnt keinen Halt und beendet keinen', () => {
    const runs = [run('working')]
    expect(after(1, { marked: undefined, runs }, false)).toBe(false)
    expect(after(1, { marked: undefined, runs }, true)).toBe(true)
  })

  it('macht aus einem angehaltenen Lauf keine Fastlane', () => {
    expect(after(1, { marked: undefined, runs: [run('halted'), run('working')] })).toBe(false)
  })
})

it('stellt den älteren Eintrag voran, ob er schon läuft oder noch wartet', () => {
  const older = lane({ key: 'b', runs: [], waiting: [5] })
  const younger = lane({ key: 'a', runs: [run('working', 20, 10)] })
  expect([younger, older].toSorted(byEntry).map(({ key }) => key)).toEqual(['b', 'a'])
})
