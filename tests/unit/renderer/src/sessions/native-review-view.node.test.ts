import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { NativeReview } from '@src/shared/sessions/native-review'
import { reviewBasis, reviewHints, selectedLine } from '@src/renderer/src/sessions/native-review-view'

const messages = messagesFor('de')
const words = messages.nativeChat.review
const review = {
  entry: 'src/a.ts',
  cwd: '/repo',
  source: 'eins\nzwei',
  version: 'v2',
  state: 'text',
  base: 'v1',
  diff: '',
  patch: '',
  partial: false
} as NativeReview

describe('Prüfung einer Datei in einer nativen Session (infrastructure/27)', () => {
  it('nennt die Grundlage je Ansicht', () => {
    expect(reviewBasis(undefined, 'source', words)).toBe('')
    expect(reviewBasis(review, 'source', words)).toBe(`${words.text} v2`)
    expect(reviewBasis({ ...review, base: null }, 'source', words)).toBe(`${words.text} v2 ${words.noBase}`)
    expect(reviewBasis(review, 'diff', words)).toBe(`${words.base} v1 · ${words.scope}`)
    expect(reviewBasis(review, 'patch', words)).toBe(words.patchBasis)
    expect(reviewBasis({ ...review, partial: true }, 'patch', words)).toBe(words.partial)
  })

  it('übernimmt eine gültige Zeile bis 4096 Zeichen', () => {
    expect(selectedLine('eins\nzwei', 2, true)).toBe('zwei')
    expect(selectedLine('eins\nzwei', 2, false)).toBeUndefined()
    expect(selectedLine('x'.repeat(4097), 1, true)).toBeUndefined()
    expect(selectedLine(null, 1, true)).toBeUndefined()
  })

  it('sammelt die Hinweise in fester Folge', () => {
    expect(reviewHints({ stale: false, tooLong: false, referenceFull: false }, messages)).toEqual([])
    expect(reviewHints({ stale: true, tooLong: true, referenceFull: true }, messages)).toEqual([
      { text: words.stale, role: 'status' },
      { text: words.longLine, role: 'status' },
      { text: messages.nativeReferences.limit, role: 'alert' }
    ])
  })
})
