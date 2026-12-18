import * as v from 'valibot'
import { expect, it } from 'vitest'
import { reviewNoteChange, staleReviewAnchor } from '@src/shared/workflow/review-notes'

const anchor = { kind: 'lines', path: 'x.ts', start: 3, end: 4, side: 'old', text: 'a\nb' } as const
const note = { kind: 'note', revision: 'v1', text: 'Prüfen', anchor }
it('unterscheidet Seiten, Bereiche und Inhalt unabhängig vom Bearbeitungsstand', () => {
  expect(staleReviewAnchor(anchor, { ...anchor })).toBe(false)
  for (const delta of [{ side: 'new' as const }, { path: 'y.ts' }, { start: 2 }, { end: 5 }, { text: 'b\na' }]) {
    expect(staleReviewAnchor(anchor, { ...anchor, ...delta })).toBe(true)
  }
  expect(staleReviewAnchor(anchor, null)).toBe(true)
  expect(staleReviewAnchor({ kind: 'ticket' }, null)).toBe(false)
})
it('verwirft ungültige Zeilen, Pfade und untypisierte Kontexte', () => {
  const valid = (value: unknown) => v.is(reviewNoteChange, { kind: 'create', note: { ...note, anchor: value } })
  expect(valid(anchor)).toBe(true)
  for (const delta of [{ start: 0 }, { end: 2 }, { text: 'a' }, { path: '../x' }, { side: 'extra' }])
    expect(valid({ ...anchor, ...delta })).toBe(false)
  expect(valid({ kind: 'external', key: '1' })).toBe(false)
  for (const kind of ['criterion', 'test', 'element', 'region', 'runbook']) expect(valid({ kind, key: '1' })).toBe(true)
})
