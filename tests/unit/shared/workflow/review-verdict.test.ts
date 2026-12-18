import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { readTicket } from '@src/shared/workflow/markdown'
import { latestReviewVerdict } from '@src/shared/workflow/review-verdict'

describe('Urteil der Review', () => {
  const accept = '- 2026-12-15, Review: abnehmen — Alle Belege stimmen.'
  const sendBack = '- 2026-12-15, Review: zurückgeben — Test fehlt.'
  it('nimmt die letzte gültige Zeile, auch am selben Tag und vor einem ungültigen Eintrag', () => {
    const comments = [accept, sendBack, '- 2026-12-16, Review: abnehmen —   '].join('\r\n')
    expect(latestReviewVerdict({ comments })).toEqual({ date: '2026-12-15', verdict: 'return', reason: 'Test fehlt.' })
    expect(latestReviewVerdict({ comments: sendBack + '\n' + accept })).toEqual({
      date: '2026-12-15',
      verdict: 'accept',
      reason: 'Alle Belege stimmen.'
    })
  })
  it('ignoriert Beispiele, andere Abschnitte und ungültige Daten', () => {
    const body = [
      '# 01: Test',
      accept,
      '## Comments',
      '~~~',
      sendBack,
      '~~~',
      '- 2026-02-30, Review: abnehmen — Gut',
      '## Answer',
      accept
    ].join('\n')
    const ticket = readTicket(entryPath('.scratch/f/issues/01-test.md'), body, 'hash')!
    expect(latestReviewVerdict(ticket)).toBeUndefined()
    expect(latestReviewVerdict({ comments: '' })).toBeUndefined()
  })
})
