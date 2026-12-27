// Ticket 29: Die Vorschau zeigt jedes Feld der Nutzlast, die gesendet würde, unverändert.
import { describe, expect, it } from 'vitest'
import { shareFieldsOf } from '@src/renderer/src/interactions/quiz-share-view'

const frame = {
  tasks: [{ id: 'protocol', kind: 'short_text' as const, question: 'Welches Protokoll?', points: 1, hint: false }]
}

describe('Felder der Vorschau beim Teilen', () => {
  it('zeigt bei aggregate jedes Feld mit seinem Wert', () => {
    const payload = { quizId: 'q', quizVersion: 2, attemptId: 'try-1', scope: 'aggregate', score: 2.5, possible: 4 }
    expect(shareFieldsOf(payload, frame)).toEqual([
      { name: 'quizId', value: 'q' },
      { name: 'quizVersion', value: '2' },
      { name: 'attemptId', value: 'try-1' },
      { name: 'scope', value: 'aggregate' },
      { name: 'score', value: '2.5' },
      { name: 'possible', value: '4' }
    ])
  })

  it('zeigt bei selected je Aufgabe die Antwort mit ihrer Frage', () => {
    const payload = {
      scope: 'selected',
      answers: [
        { itemId: 'protocol', answer: 'MCP' },
        { itemId: 'other', answer: ['a', 'b'] }
      ]
    }
    expect(shareFieldsOf(payload, frame)).toEqual([
      { name: 'scope', value: 'selected' },
      { name: 'answers/protocol', value: 'MCP', question: 'Welches Protokoll?' },
      { name: 'answers/other', value: '["a","b"]' }
    ])
  })
})
