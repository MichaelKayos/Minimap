import { expect, it } from 'vitest'
import { independentAdopted } from '@src/shared/workflow/independent-review'

// Eine übernommene Empfehlung nicht ein zweites Mal ins Ticket schreiben (verified-delivery/09).

const verdict = { date: '2026-12-15', verdict: 'accept', reason: 'OK' } as const

it('erkennt die schon übernommene Empfehlung als jüngstes Urteil', () => {
  expect(independentAdopted({ comments: '- 2026-12-15, Review: abnehmen — OK' }, verdict)).toBe(true)
})
it('übernimmt erneut, wenn danach ein anderes Urteil steht oder keins', () => {
  const later = '- 2026-12-15, Review: abnehmen — OK\n- 2026-12-16, Review: zurückgeben — Fehler'
  expect(independentAdopted({ comments: later }, verdict)).toBe(false)
  expect(independentAdopted({ comments: '' }, verdict)).toBe(false)
})
