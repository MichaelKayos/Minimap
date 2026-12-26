import { expect, it } from 'vitest'
import { withEarlier, withLatest } from '@src/renderer/src/phone/sessions/session-history'
import type { RemoteHistory } from '@src/shared/remote'
import type { HistoryEntry } from '@src/shared/session'

const part = (from: number, to: number, mark = ''): RemoteHistory => ({
  from,
  entries: Array.from({ length: to - from }, (_, index) => ({
    kind: 'message',
    role: 'assistant',
    text: `${from + index}${mark}`
  }))
})

it('hängt das neue Ende an und behält, was davor steht', () => {
  expect(withLatest(part(0, 5), part(3, 8))).toEqual(part(0, 8))
  expect(withLatest(part(0, 5), part(5, 6))).toEqual(part(0, 6))
  // Die letzte Antwort wuchs: Der neue Stand gilt.
  expect(withLatest(part(0, 5), part(4, 5, '!'))?.entries.at(-1)).toMatchObject({ text: '4!' })
})

it('verbindet nichts über eine Lücke oder mit einem kürzeren Verlauf', () => {
  expect(withLatest(part(0, 5), part(6, 8))).toBeUndefined()
  expect(withLatest(part(0, 5), part(0, 3))).toBeUndefined()
})

it('hält eine Frage nur für offen, solange das frische Ende sie nennt', () => {
  const ask: HistoryEntry = {
    kind: 'tool',
    name: 'Ask',
    subagent: false,
    questions: [{ question: 'Wie?', options: [] }]
  }
  const joined = withLatest({ from: 0, entries: [ask] }, part(1, 2))
  expect(joined?.entries[0]).toMatchObject({ kind: 'tool', questions: undefined })
})

it('setzt eine ältere Seite nur genau davor', () => {
  expect(withEarlier(part(5, 8), part(2, 5))).toEqual(part(2, 8))
  expect(withEarlier(part(5, 8), part(2, 4))).toEqual(part(5, 8))
})
